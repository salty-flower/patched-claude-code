import { expect } from "bun:test"
import { readFileSync, renameSync } from "node:fs"
import { resolve } from "node:path"
import { hx, observeSymbolArgs } from "./target-symbols"

export const debuggerArgs = (
  log: "host.log" | "native.log" = "native.log",
  mode?: "analytics" | "pending" | "pending-tail" | "pty" | "pty-analytics",
) => [
  "gdb",
  "-nx",
  "-batch",
  "--return-child-result",
  "-iex",
  `set logging file ${log}`,
  "-iex",
  `set $analytics = ${Number(mode === "analytics" || mode === "pty-analytics")}`,
  "-iex",
  `set $pending = ${Number(mode === "pending" || mode === "pending-tail")}`,
  "-iex",
  `set $pending_tail = ${Number(mode === "pending-tail")}`,
  "-iex",
  `set $pty = ${Number(mode === "pty" || mode === "pty-analytics")}`,
  ...observeSymbolArgs(),
  "-x",
  resolve(import.meta.dir, "observe.gdb"),
  "--args",
]

export function checkNative(
  home: string,
  stock: boolean,
  run: string,
  exit: number,
  witnesses: string[],
  tier2Entries: string[] = [],
) {
  const path = resolve(home, run === "pty-host" ? "host.log" : "native.log")
  const log = readFileSync(path, "utf8")
  if (run === "analytics") expect(log).toContain("attachment sampling selected\n")
  // GDB appends by default. Never let a previous process satisfy a resume control.
  renameSync(path, resolve(home, `native-${run}.log`))
  const events = log.split("\n").filter((line) => line.startsWith("AOT "))
  const tier2 = log.split("\n").filter((line) => line.startsWith("AOT-T2 "))
  expect(events.filter((line) => line === "AOT live")).toHaveLength(1)
  expect(events.at(-1)).toBe(`AOT exit ${exit}`)
  if (!stock) {
    // Zero Tier-1 producer hits and zero post-guard queue/sink/dispatch/OTel effects.
    expect(events).toEqual(["AOT live", `AOT exit ${exit}`])
    for (const entry of tier2Entries) {
      expect(tier2).toContain(`AOT-T2 ${entry}`)
    }
    return
  }
  const queue =
    run === "worker" || run === "analytics" || run === "transition"
      ? ["pending-allocation", "early-queue"]
      : run === "pty-host"
        ? ["settings-builder", "pending-allocation", "early-queue"]
        : [`constructor ${hx("otel_blrp_ctor_caller_return").slice(2)}`, "enqueue", "appended"]
  for (const witness of [...queue, ...witnesses]) {
    expect(events).toContain(`AOT ${witness}`)
  }
}
