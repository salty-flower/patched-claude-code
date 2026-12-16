import { expect } from "bun:test"
import { readFileSync, renameSync } from "node:fs"
import { resolve } from "node:path"

export const debuggerArgs = [
  "gdb",
  "-nx",
  "-batch",
  "--return-child-result",
  "-x",
  resolve(import.meta.dir, "observe.gdb"),
  "--args",
]

export function checkNative(home: string, stock: boolean, run: string, exit: number, witnesses: string[]) {
  const path = resolve(home, "native.log")
  const log = readFileSync(path, "utf8")
  // GDB appends by default. Never let a previous process satisfy a resume control.
  renameSync(path, resolve(home, `native-${run}.log`))
  const events = log.split("\n").filter((line) => line.startsWith("AOT "))
  expect(events.filter((line) => line === "AOT live")).toHaveLength(1)
  expect(events.at(-1)).toBe(`AOT exit ${exit}`)
  if (!stock) {
    expect(events).toEqual(["AOT live", `AOT exit ${exit}`])
    return
  }
  for (const witness of ["constructor 8eebd2d", "enqueue", "appended", ...witnesses]) {
    expect(events).toContain(`AOT ${witness}`)
  }
}
