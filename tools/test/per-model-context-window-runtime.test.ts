import { afterAll, expect, test } from "bun:test"
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { targetVersion } from "../lib/target"
import { injectContextWindowHarness } from "./adapters/per-model-context-window"
import { hostGraphPlatform, renderRunnableBundle } from "./helpers/render-runnable-bundle"

const ROOT = join(import.meta.dir, "..", "..")
const TARGET_VERSION = targetVersion()
const tempDir = mkdtempSync(join(tmpdir(), "patched-cc-model-context-"))

afterAll(() => {
  rmSync(tempDir, { recursive: true, force: true })
})

test("model-specific context windows follow the active model", async () => {
  const entrypoint = await renderRunnableBundle({
    root: ROOT,
    version: TARGET_VERSION,
    outDir: join(tempDir, "rendered"),
    patchFiles: ["per-model-context-window.toml"],
    platforms: "host",
  })
  const harnessEntrypoint = injectContextWindowHarness(entrypoint, hostGraphPlatform())

  const proc = Bun.spawn({
    cmd: [process.execPath, harnessEntrypoint],
    env: {
      ...process.env,
      CLAUDE_CODE_MAX_CONTEXT_TOKENS_alpha_model: "131072",
      CLAUDE_CODE_MAX_CONTEXT_TOKENS_beta_model: "262144",
      CLAUDE_CODE_MAX_CONTEXT_TOKENS: "345678",
      CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
    },
    stdout: "pipe",
    stderr: "pipe",
  })
  const [stdout, stderr, exitCode] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ])

  expect(stderr).toBe("")
  expect(exitCode).toBe(0)
  expect(JSON.parse(stdout)).toEqual({
    alpha: 131072,
    beta: 262144,
    tagged: 131072,
    fallback: 345678,
  })
}, 60_000)
