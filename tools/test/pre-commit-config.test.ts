import { expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { DEFAULT_TARGET_VERSION } from "../lib/target"

const ROOT = join(import.meta.dir, "..", "..")

function hookBlock(id: string): string {
  const config = readFileSync(join(ROOT, ".pre-commit-config.yaml"), "utf8")
  const start = config.indexOf(`- id: ${id}\n`)
  expect(start).toBeGreaterThanOrEqual(0)
  const next = config.indexOf("\n      - id:", start + 1)
  return config.slice(start, next === -1 ? config.length : next)
}

test("pre-commit runs bounded sandbox-safe contract tests and exposes full suite on manual stage", () => {
  const toolsTest = hookBlock("tools-test")

  expect(toolsTest).toContain(`TARGET_VERSION="\${TARGET_VERSION:-${DEFAULT_TARGET_VERSION}}"`)
  expect(toolsTest).toContain("test/run-suite.ts --fail-fast --test-timeout-ms 30000 --file-timeout-ms 60000")
  expect(toolsTest).not.toContain("--timeout 0")
  expect(toolsTest).toContain("runtime/")
  expect(toolsTest).toContain("\\.github/workflows/.*\\.ya?ml")
  expect(toolsTest).toContain("\\.pre-commit-config\\.yaml")
  const files = toolsTest.match(/^\s+files: (.+)$/m)?.[1]
  if (!files) throw new Error("tools-test hook has no file matcher")
  const matcher = new RegExp(files)
  for (const path of [
    "aot/targets/2.1.358/darwin-arm64.json",
    "patch-obligations/versions/2.1.358.json",
    "runtime/aot/anti-trace.js",
    "tools/debug/aot-egress-gate.ts",
    "tools/runtime/workflow-history.ts",
    "tools/runtime/workflow-history-prompts.yaml",
    ".pre-commit-config.yaml",
  ]) {
    expect(matcher.test(path)).toBeTrue()
  }

  const fullManual = hookBlock("tools-test-full")
  expect(fullManual).toContain("stages: [manual]")
  expect(fullManual).toContain("bun run --cwd tools test")
})

test("pre-commit legacy JS patch hooks scope strictly to JS patch edits and reuse git-common staging", () => {
  for (const id of ["verify-patches", "render-and-smoke-current-target"]) {
    expect(hookBlock(id)).toContain(`version="\${TARGET_VERSION:-${DEFAULT_TARGET_VERSION}}"`)
  }
  const verifyBlock = hookBlock("verify-patches")
  expect(verifyBlock).toContain("git rev-parse --git-common-dir")
  const files = verifyBlock.match(/^\s+files: (.+)$/m)?.[1]
  if (!files) throw new Error("verify-patches hook has no file matcher")
  const matcher = new RegExp(files)
  expect(matcher.test("patches/per-model-endpoint.toml")).toBeTrue()
  expect(matcher.test("tools/patch/verify-patches.ts")).toBeTrue()
  expect(matcher.test("tools/patch/aot-darwin.ts")).toBeFalse()
  expect(matcher.test("tools/test/aot-egress-gate.test.ts")).toBeFalse()
  expect(matcher.test("justfile")).toBeFalse()
})
