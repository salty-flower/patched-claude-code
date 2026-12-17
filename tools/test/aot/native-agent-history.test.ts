import { afterAll, expect, test } from "bun:test"
import { chmodSync, copyFileSync, mkdtempSync, rmSync } from "node:fs"
import { resolve } from "node:path"
import { directory, stock } from "../../patch/aot-linux"

const root = resolve(import.meta.dir, "../../..")
const suite = mkdtempSync(resolve(root, "staging/aot-agent-history-"))
const control = resolve(suite, "claude")
const patched = resolve(root, directory, "claude")
const pty = resolve(root, "tools/test/background-agent-interrupt-pty.ts")

copyFileSync(resolve(root, stock), control)
chmodSync(control, 0o700)
afterAll(() => rmSync(suite, { recursive: true, force: true }))

function runInterrupt(binary: string, interrupt: "escape" | "ctrl_c") {
  const result = Bun.spawnSync([process.execPath, pty, "--binary", binary, "--interrupt", interrupt], {
    cwd: root,
    timeout: 65000,
    stdout: "pipe",
    stderr: "pipe",
  })
  return {
    code: result.exitCode,
    output: `${result.stdout.toString()}\n${result.stderr.toString()}`,
  }
}

test("Escape keeps the native foreground handoff in stock and patched", () => {
  for (const binary of [control, patched]) {
    const run = runInterrupt(binary, "escape")
    expect(run.code, run.output).toBe(0)
    expect(run.output).toContain("ok: Esc handed off three synchronous agents")
  }
}, 140000)

test("double Ctrl+C leaves background agents connected only in the patched binary", () => {
  const stockRun = runInterrupt(control, "ctrl_c")
  expect(stockRun.code, stockRun.output).not.toBe(0)
  expect(stockRun.output).toMatch(/Background agents stopped|killed a background agent/)
  const patchedRun = runInterrupt(patched, "ctrl_c")
  expect(patchedRun.code, patchedRun.output).toBe(0)
  expect(patchedRun.output).toContain("ok: Ctrl+C handed off three synchronous agents")
}, 140000)
