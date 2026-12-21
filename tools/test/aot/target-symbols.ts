import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import type { AotTargetLockfile } from "../../patch/aot/target"
import { target as defaultTarget } from "../../patch/aot-linux"

type GdbSymbolsFile = {
  schema: 1
  version: string
  platform: string
  symbols: Record<string, string>
}

const root = resolve(import.meta.dir, "../../..")
const cache = new Map<string, Map<string, number>>()

function symbolsPath(target: AotTargetLockfile): string {
  return resolve(root, "aot/targets", target.version, `${target.platform}.gdb-symbols.json`)
}

function loadSymbols(target: AotTargetLockfile = defaultTarget): Map<string, number> {
  const file = symbolsPath(target)
  const cached = cache.get(file)
  if (cached) return cached
  const parsed = JSON.parse(readFileSync(file, "utf8")) as GdbSymbolsFile
  if (
    parsed.schema !== 1 ||
    parsed.version !== target.version ||
    parsed.platform !== target.platform ||
    typeof parsed.symbols !== "object" ||
    parsed.symbols === null
  ) {
    throw new Error(`invalid GDB symbols lockfile: ${file}`)
  }
  const symbols = new Map<string, number>()
  for (const [id, raw] of Object.entries(parsed.symbols)) {
    if (typeof raw !== "string" || !/^0x[0-9a-f]+$/.test(raw)) {
      throw new Error(`invalid GDB symbol offset for ${id}: ${String(raw)}`)
    }
    symbols.set(id, Number.parseInt(raw, 16))
  }
  cache.set(file, symbols)
  return symbols
}

export function sym(id: string, target: AotTargetLockfile = defaultTarget): number {
  const offset = loadSymbols(target).get(id)
  if (offset === undefined) throw new Error(`unknown AOT GDB symbol: ${id}`)
  return offset
}

export function hx(id: string, target: AotTargetLockfile = defaultTarget): string {
  return `0x${sym(id, target).toString(16)}`
}

export function whex(id: string, delta = 0, target: AotTargetLockfile = defaultTarget): string {
  return (sym(id, target) + delta).toString(16)
}

export function bp(id: string, target: AotTargetLockfile = defaultTarget): readonly [number, string] {
  return [sym(id, target), id]
}

export function editOffset(name: string, target: AotTargetLockfile = defaultTarget): number {
  for (const group of target.editGroups) {
    for (const edit of group.edits) {
      if (edit.name === name) return edit.fileOffset
    }
  }
  throw new Error(`unknown AOT edit: ${name}`)
}

export function observeSymbolArgs(
  target: AotTargetLockfile = defaultTarget,
  script = resolve(import.meta.dir, "observe.gdb"),
): string[] {
  const source = readFileSync(script, "utf8")
  const ids = [...new Set([...source.matchAll(/\$SYM_([A-Za-z0-9_]+)/g)].map((match) => match[1]))]
  return ids.flatMap((id) => ["-iex", `set $SYM_${id} = ${hx(id, target)}`])
}
