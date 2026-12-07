import { afterAll, expect, test } from "bun:test"
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { targetVersion } from "../lib/target"
import { hostGraphPlatform, renderRunnableBundle } from "./helpers/render-runnable-bundle"

const ROOT = join(import.meta.dir, "..", "..")
const TARGET_VERSION = targetVersion()
const tempDir = mkdtempSync(join(tmpdir(), "patched-cc-model-context-"))

afterAll(() => {
  rmSync(tempDir, { recursive: true, force: true })
})

function injectContextWindowHarness(source: string): string {
  const resolverMatch = source.match(
    /function ([A-Za-z_$][\w$]*)\([A-Za-z_$][\w$]*,[A-Za-z_$][\w$]*(?:,[A-Za-z_$][\w$]*=\{context1mBeta:[^{}]+\})?\)\{let __acc_model_context_key=/,
  )
  if (!resolverMatch?.[1] || resolverMatch.index === undefined) {
    throw new Error("could not locate graph context-window resolver")
  }
  const initializer = source
    .slice(resolverMatch.index)
    .match(/var ([A-Za-z_$][\w$]*)=[A-Za-z_$][\w$]*\(\(\)=>\{/)?.[1]
  const exportIndex = source.lastIndexOf("export{")
  if (exportIndex === -1) throw new Error("could not locate graph module exports")
  const resolver = resolverMatch[1]
  const policy = ",{context1mBeta:false,longContextCredits:false}"
  const harness = `${initializer ? `${initializer}();` : ""}console.log(JSON.stringify({alpha:${resolver}("alpha/model",[]${policy}),beta:${resolver}("beta-model",[]${policy}),tagged:${resolver}("alpha/model[1m]",[]${policy}),fallback:${resolver}("unconfigured-model",[]${policy})}));process.exit(0);`
  return `${source.slice(0, exportIndex)}${harness}${source.slice(exportIndex)}`
}

test("model-specific context windows follow the active model", async () => {
  const entrypoint = await renderRunnableBundle({
    root: ROOT,
    version: TARGET_VERSION,
    outDir: join(tempDir, "rendered"),
    patchFiles: ["per-model-context-window.toml"],
    platforms: "host",
  })
  const graphDir = join(entrypoint, "..", "graph.patched", hostGraphPlatform())
  const graphFile = readdirSync(graphDir)
    .filter((file) => file.endsWith(".js"))
    .map((file) => join(graphDir, file))
    .find((file) => /__acc_model_context_key/.test(readFileSync(file, "utf8")))
  if (!graphFile) throw new Error("could not locate patched context-window graph module")
  writeFileSync(graphFile, injectContextWindowHarness(readFileSync(graphFile, "utf8")))
  const harnessEntrypoint = graphFile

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
