import { expect, test } from "bun:test"
import { chmodSync, copyFileSync, mkdtempSync, readFileSync, rmSync } from "node:fs"
import { resolve } from "node:path"
import { directory, stock } from "../../patch/aot-linux"
import { packageSources } from "../../patch/aot-package"

const root = resolve(import.meta.dir, "../../..")
test("stock and packaged CLI agree on version with no preload diagnostics", () => {
  const home = mkdtempSync(resolve(root, "staging/aot-smoke-"))
  try {
    const control = resolve(home, "claude")
    copyFileSync(resolve(root, stock), control)
    chmodSync(control, 0o700)
    expect(new Bun.CryptoHasher("sha256").update(readFileSync(control)).digest("hex")).toBe(
      "4e4eea994ca6eb684ac161b897e1871aa286d900b57cd7a0a813c96cdc394fb9",
    )
    for (const binary of [control, resolve(root, directory, "claude")]) {
      const result = Bun.spawnSync([binary, "--version"], {
        cwd: home,
        env: { HOME: home, PATH: process.env.PATH, CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1" },
        timeout: 10000,
      })
      expect(result.stderr.toString()).toBe("")
      expect(result.exitCode).toBe(0)
      expect(result.stdout.toString()).toBe("2.1.347 (Claude Code)\n")
    }
  } finally {
    rmSync(home, { recursive: true, force: true })
  }
}, 25000)
test("a second application fails at the input pin", () => {
  const result = Bun.spawnSync([process.execPath, "tools/patch/aot-linux.ts", "build", resolve(directory, "claude")], {
    cwd: root,
  })
  expect(result.exitCode).not.toBe(0)
  expect(result.stderr.toString()).toContain("input must differ")
  const invalid = Bun.spawnSync([process.execPath, "tools/patch/aot-linux.ts", "build", "justfile"], { cwd: root })
  expect(invalid.exitCode).not.toBe(0)
  expect(invalid.stderr.toString()).toContain("stock SHA-256 mismatch")
})
test("reject missing, duplicated, misrouted or unanchored features", async () => {
  const source = await Bun.file(resolve(root, "runtime/aot/patches.toml")).text()
  const last = source.lastIndexOf("[[patches]]")
  for (const bad of [
    source.slice(0, last),
    source + source.slice(last),
    source.replace("prompt.compose", "ui.render"),
    source.replace("#L324", "#L325"),
    source.replace("matches = 1", "matches = 2"),
  ]) {
    expect(() => packageSources(bad)).toThrow()
  }
})

test("clean offline build matches the package and verification rejects producer and plugin drift", async () => {
  const cwd = mkdtempSync(resolve(root, "staging/aot-rebuild-"))
  try {
    const run = (mode: string) =>
      Bun.spawnSync([process.execPath, resolve(root, "tools/patch/aot-linux.ts"), mode, resolve(root, stock)], {
        cwd,
        timeout: 30000,
      })
    const built = run("build")
    expect(built.exitCode, built.stderr.toString()).toBe(0)
    const receipt = resolve(directory, "receipt.json")
    expect(readFileSync(resolve(cwd, directory, "receipt.json"), "utf8")).toBe(readFileSync(receipt, "utf8"))
    const binary = resolve(cwd, directory, "claude")
    const bytes = readFileSync(binary)
    const { aotEdits, releaseEligible } = await Bun.file(receipt).json()
    expect(releaseEligible).toBe(false)
    expect(aotEdits).toHaveLength(190)
    expect(
      aotEdits.find((edit: { name: string }) => edit.name === "subagent_preserve_tool_results.enable_all_subagents"),
    ).toEqual({
      name: "subagent_preserve_tool_results.enable_all_subagents",
      fileOffset: 0xaaef8e7,
      original: "488b9568feffff",
      patched: "418d5607909090",
    })
    expect(
      aotEdits.find((edit: { name: string }) => edit.name === "transcript_preserve_repl_history.skip_external_rewrite"),
    ).toEqual({
      name: "transcript_preserve_repl_history.skip_external_rewrite",
      fileOffset: 0x9ac105d,
      original: "e8787292ff",
      patched: "eb23909090",
    })
    const sample = readFileSync(resolve(root, "docs/records/2026-12-17-aot-analytics.tsv"), "utf8")
    const ranges = sample
      .trim()
      .split("\n")
      .slice(1)
      .flatMap((row) => row.split("\t")[9].split(","))
    expect(new Set(ranges).size).toBe(57)
    const openSample = readFileSync(resolve(root, "docs/records/2026-12-17-aot-analytics-open.tsv"), "utf8")
    const openRanges = openSample
      .trim()
      .split("\n")
      .slice(1)
      .flatMap((row) => row.split("\t")[10].split(","))
    expect(new Set(openRanges).size).toBe(25)
    const recorded = new Map<string, string>()
    for (const { name, fileOffset, patched } of aotEdits) {
      const end = fileOffset + patched.length / 2
      expect(bytes.toString("hex", fileOffset, end)).toBe(patched)
      if (!name.startsWith("analytics.")) continue
      recorded.set(`${fileOffset.toString(16)}-${end.toString(16)}`, name)
    }
    for (const range of [...ranges, ...openRanges]) expect(recorded.has(range)).toBe(true)
    const prompt = aotEdits.find((edit: { name: string }) => edit.name === "user_prompt")
    expect(prompt.fileOffset).toBe(0x9aba7c4)
    expect(bytes.toString("hex", prompt.fileOffset, prompt.fileOffset + 5)).toBe(prompt.patched)
    bytes.write(prompt.original, prompt.fileOffset, "hex")
    await Bun.write(binary, bytes)
    const reverted = run("verify")
    expect(reverted.exitCode).not.toBe(0)
    expect(reverted.stderr.toString()).toContain(`artifact drift: ${binary}`)
    copyFileSync(resolve(directory, "claude"), binary)
    const file = resolve(cwd, directory, "mods/hooks/register.js")
    await Bun.write(file, "")
    const verified = run("verify")
    expect(verified.exitCode).not.toBe(0)
    expect(verified.stderr.toString()).toContain("artifact drift")
    expect(readFileSync(file, "utf8")).toBe("")
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
}, 65000)
