import { readFileSync } from "node:fs"
import { check } from "./bytes"

export type ContainerFormat = "elf64-x86_64" | "macho64-arm64"
export type AotMode = "probe" | "build" | "verify"

export type AotEdit = {
  name: string
  fileOffset: number
  original: string
  patched: string
}

export type AotEditGroup = {
  id: string
  description?: string
  applyInProbe: boolean
  edits: AotEdit[]
}

export type AotTargetLockfile = {
  schema: 1
  version: string
  platform: string
  os: string
  arch: string
  format: ContainerFormat
  stock: {
    path: string
    sha256: string
    binaryName: string
  }
  output: {
    directory: string
    binaryName: string
    probeBinaryName: string
  }
  preload: {
    moduleName: string
    sourceFile: string
    appendSourceFiles?: string[]
  }
  probe: {
    moduleName: string
    marker: string
    source: string
    sha256: string
  }
  aot: {
    magic: string
    fileOffset: number
  }
  editGroups: AotEditGroup[]
}

const SUPPORTED_FORMATS = new Set<ContainerFormat>(["elf64-x86_64", "macho64-arm64"])
const SHA256_RE = /^[0-9a-f]{64}$/
const HEX_RE = /^[0-9a-f]+$/

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function requireNonEmptyString(value: unknown, field: string): string {
  check(typeof value === "string" && value.length > 0, `invalid ${field}: expected non-empty string`)
  return value
}

function requireSha256(value: unknown, field: string): string {
  const hex = requireNonEmptyString(value, field)
  check(SHA256_RE.test(hex), `invalid ${field}: expected 64-char lowercase hex sha256`)
  return hex
}

function requireSafeNonNegativeInt(value: unknown, field: string): number {
  check(typeof value === "number" && Number.isSafeInteger(value) && value >= 0, `invalid ${field}: expected safe uint`)
  return value
}

function requireBoolean(value: unknown, field: string): boolean {
  check(typeof value === "boolean", `invalid ${field}: expected boolean`)
  return value
}

export function parseTargetLockfile(raw: unknown, sourceLabel = "AOT target lockfile"): AotTargetLockfile {
  check(isRecord(raw), `${sourceLabel}: root must be an object`)
  check(raw.schema === 1, `${sourceLabel}: unsupported schema ${String(raw.schema)}`)

  const version = requireNonEmptyString(raw.version, `${sourceLabel}.version`)
  const platform = requireNonEmptyString(raw.platform, `${sourceLabel}.platform`)
  const os = requireNonEmptyString(raw.os, `${sourceLabel}.os`)
  const arch = requireNonEmptyString(raw.arch, `${sourceLabel}.arch`)
  const format = requireNonEmptyString(raw.format, `${sourceLabel}.format`) as ContainerFormat
  check(SUPPORTED_FORMATS.has(format), `${sourceLabel}: unsupported format ${format}`)

  check(isRecord(raw.stock), `${sourceLabel}.stock: expected object`)
  const stock = {
    path: requireNonEmptyString(raw.stock.path, `${sourceLabel}.stock.path`),
    sha256: requireSha256(raw.stock.sha256, `${sourceLabel}.stock.sha256`),
    binaryName: requireNonEmptyString(raw.stock.binaryName, `${sourceLabel}.stock.binaryName`),
  }

  check(isRecord(raw.output), `${sourceLabel}.output: expected object`)
  const output = {
    directory: requireNonEmptyString(raw.output.directory, `${sourceLabel}.output.directory`),
    binaryName: requireNonEmptyString(raw.output.binaryName, `${sourceLabel}.output.binaryName`),
    probeBinaryName: requireNonEmptyString(raw.output.probeBinaryName, `${sourceLabel}.output.probeBinaryName`),
  }
  check(
    output.binaryName !== output.probeBinaryName,
    `${sourceLabel}.output: binaryName must differ from probeBinaryName`,
  )

  check(isRecord(raw.preload), `${sourceLabel}.preload: expected object`)
  const preloadSourceFile = requireNonEmptyString(raw.preload.sourceFile, `${sourceLabel}.preload.sourceFile`)
  let appendSourceFiles: string[] | undefined
  if (raw.preload.appendSourceFiles !== undefined) {
    check(
      Array.isArray(raw.preload.appendSourceFiles) && raw.preload.appendSourceFiles.length > 0,
      `${sourceLabel}.preload.appendSourceFiles: expected non-empty array`,
    )
    const seenAppend = new Set<string>()
    appendSourceFiles = raw.preload.appendSourceFiles.map((item, idx) => {
      const path = requireNonEmptyString(item, `${sourceLabel}.preload.appendSourceFiles[${idx}]`)
      check(
        !path.startsWith("/") &&
          !path.includes("\\") &&
          path.endsWith(".js") &&
          path !== preloadSourceFile &&
          path.split("/").every((seg) => seg.length > 0 && seg !== "." && seg !== ".."),
        `${sourceLabel}.preload.appendSourceFiles[${idx}]: invalid relative JS path ${path}`,
      )
      check(!seenAppend.has(path), `${sourceLabel}.preload.appendSourceFiles: duplicate ${path}`)
      seenAppend.add(path)
      return path
    })
  }
  const preload = {
    moduleName: requireNonEmptyString(raw.preload.moduleName, `${sourceLabel}.preload.moduleName`),
    sourceFile: preloadSourceFile,
    ...(appendSourceFiles ? { appendSourceFiles } : {}),
  }

  check(isRecord(raw.probe), `${sourceLabel}.probe: expected object`)
  const probe = {
    moduleName: requireNonEmptyString(raw.probe.moduleName, `${sourceLabel}.probe.moduleName`),
    marker: requireNonEmptyString(raw.probe.marker, `${sourceLabel}.probe.marker`),
    source: requireNonEmptyString(raw.probe.source, `${sourceLabel}.probe.source`),
    sha256: requireSha256(raw.probe.sha256, `${sourceLabel}.probe.sha256`),
  }
  check(probe.moduleName !== preload.moduleName, `${sourceLabel}: probe.moduleName must differ from preload.moduleName`)
  check(!Buffer.from(probe.source).includes(0), `${sourceLabel}.probe.source: must not contain NUL byte`)

  check(isRecord(raw.aot), `${sourceLabel}.aot: expected object`)
  const magic = requireNonEmptyString(raw.aot.magic, `${sourceLabel}.aot.magic`)
  check(
    Buffer.byteLength(magic, "ascii") === 8 && magic.length === 8,
    `${sourceLabel}.aot.magic: expected 8-byte ASCII`,
  )
  const aotFileOffset = requireSafeNonNegativeInt(raw.aot.fileOffset, `${sourceLabel}.aot.fileOffset`)
  const aot = { magic, fileOffset: aotFileOffset }

  check(
    Array.isArray(raw.editGroups) && raw.editGroups.length > 0,
    `${sourceLabel}.editGroups: expected non-empty array`,
  )

  const seenGroupIds = new Set<string>()
  const seenEditNames = new Set<string>()
  const editRanges: { start: number; end: number; name: string }[] = []
  let hasProbeGroup = false

  const editGroups: AotEditGroup[] = raw.editGroups.map((rawGroup, groupIndex) => {
    const groupField = `${sourceLabel}.editGroups[${groupIndex}]`
    check(isRecord(rawGroup), `${groupField}: expected object`)
    const id = requireNonEmptyString(rawGroup.id, `${groupField}.id`)
    check(!seenGroupIds.has(id), `${sourceLabel}: duplicate edit group id: ${id}`)
    seenGroupIds.add(id)

    let description: string | undefined
    if (rawGroup.description !== undefined) {
      check(typeof rawGroup.description === "string", `${groupField}.description: expected string`)
      description = rawGroup.description
    }

    const applyInProbe = requireBoolean(rawGroup.applyInProbe, `${groupField}.applyInProbe`)
    if (applyInProbe) hasProbeGroup = true

    check(Array.isArray(rawGroup.edits) && rawGroup.edits.length > 0, `${groupField}.edits: expected non-empty array`)
    const edits: AotEdit[] = rawGroup.edits.map((rawEdit, editIndex) => {
      const editField = `${groupField}.edits[${editIndex}]`
      check(isRecord(rawEdit), `${editField}: expected object`)
      const name = requireNonEmptyString(rawEdit.name, `${editField}.name`)
      check(!seenEditNames.has(name), `duplicate AOT edit name: ${name}`)
      seenEditNames.add(name)

      const fileOffset = requireSafeNonNegativeInt(rawEdit.fileOffset, `${editField}.fileOffset`)
      check(fileOffset >= aotFileOffset, `AOT edit ${name} fileOffset precedes aot.fileOffset`)

      const original = requireNonEmptyString(rawEdit.original, `${editField}.original`)
      const patched = requireNonEmptyString(rawEdit.patched, `${editField}.patched`)
      check(
        original.length > 0 && original.length % 2 === 0 && original.length === patched.length,
        `bad hex length for ${name}`,
      )
      check(HEX_RE.test(original) && HEX_RE.test(patched), `invalid lowercase hex for ${name}`)

      editRanges.push({ start: fileOffset, end: fileOffset + original.length / 2, name })
      return { name, fileOffset, original, patched }
    })

    return description === undefined ? { id, applyInProbe, edits } : { id, description, applyInProbe, edits }
  })

  check(hasProbeGroup, `${sourceLabel}: at least one edit group must set applyInProbe: true`)

  editRanges.sort((a, b) => a.start - b.start)
  for (let i = 1; i < editRanges.length; i++) {
    check(
      editRanges[i].start >= editRanges[i - 1].end,
      `overlapping AOT edits: ${editRanges[i - 1].name} and ${editRanges[i].name}`,
    )
  }

  return {
    schema: 1,
    version,
    platform,
    os,
    arch,
    format,
    stock,
    output,
    preload,
    probe,
    aot,
    editGroups,
  }
}

export function loadTargetLockfile(path: string): AotTargetLockfile {
  const raw = JSON.parse(readFileSync(path, "utf8")) as unknown
  return parseTargetLockfile(raw, path)
}

export function selectTargetEdits(target: AotTargetLockfile, probe: boolean): AotEdit[] {
  const selected: AotEdit[] = []
  for (const group of target.editGroups) {
    if (probe && !group.applyInProbe) continue
    for (const edit of group.edits) {
      selected.push({
        name: edit.name,
        fileOffset: edit.fileOffset,
        original: edit.original,
        patched: edit.patched,
      })
    }
  }
  return selected
}
