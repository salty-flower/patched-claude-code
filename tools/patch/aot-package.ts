import { strict as assert } from "node:assert"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { loadPatchEntriesFromFile } from "../lib/patch-files"

const routes = new Map([
  ["anti-trace", "compileExecArgv"],
  ["system-prompt-section-overrides", "prompt.compose"],
  ["file-read-path-context", "ui.render"],
  ["later-command", "session.start"],
  ["per-model-endpoint", "http.fetch"],
  ["local-prompt-ablation", "session.start"],
  ["per-model-context-window", "turn.step"],
  ["resume-1m-model-defaults", "http.fetch"],
  ["signature-block-custom-endpoint", "http.fetch"],
  ["web-search-model", "http.fetch"],
  ["account-email-context", "prompt.context"],
  ["ask-user-question-unlimited", "tool.describe"],
  ["channel-access", "tool.offer"],
  ["model-effort-capabilities", "session.start"],
])
const root = resolve(import.meta.dir, "../../runtime/aot")
const read = (path: string) => readFileSync(resolve(root, path))
export function packageSources(toml = read("patches.toml").toString()) {
  const { patches } = Bun.TOML.parse(toml) as {
    patches: {
      name: string
      locator_pattern: string
      expected_matches: number
      replacement: string
      rationale_ref: string
    }[]
  }
  const remaining = new Map(routes)
  const files = new Map<string, Buffer>()
  for (const path of ["mods/.claude-plugin/plugin.json", "mods/hooks/hooks.json", "mods/hooks/register.js"])
    files.set(path, read(path))
  assert.deepEqual(JSON.parse(read("mods/hooks/hooks.json").toString()), { modules: ["./register.js"] })
  for (const patch of patches) {
    const { name, rationale_ref, locator_pattern, replacement } = patch
    assert(remaining.has(name), `duplicate or unknown AOT patch: ${name}`)
    assert.equal(locator_pattern, remaining.get(name))
    remaining.delete(name)
    assert.equal(patch.expected_matches, 1)
    const host = name === "anti-trace"
    assert.equal(replacement, host ? "anti-trace.js" : `mods/hooks/${name}.js`)
    const entries = loadPatchEntriesFromFile(resolve(root, "../../patches", `${name}.toml`))
    assert(
      entries.some((e) => e.rationale_ref === rationale_ref),
      `unanchored: ${name}`,
    )
    const ref = /^(reference\/v2\.1\.88\/sources\/.+)#L(\d+)-L(\d+)$/.exec(rationale_ref)
    assert(
      ref &&
        +ref[2] > 0 &&
        +ref[2] <= +ref[3] &&
        +ref[3] <=
          readFileSync(resolve(root, "../..", ref[1]), "utf8")
            .trimEnd()
            .split("\n").length,
      `invalid range: ${name}`,
    )
    const bytes = read(replacement)
    if (!host) {
      assert.equal(bytes.toString().split(`on("${locator_pattern}"`).length, 2, `expected one registration in ${name}`)
    }
    files.set(replacement, bytes)
  }
  assert.equal(remaining.size, 0, "missing AOT patch")
  return { files, patches }
}

export async function verifyRegistrations() {
  const { register } = await import(resolve(root, "mods/hooks/register.js"))
  const events: string[] = []
  register((name: string) => events.push(name), { sectionId: "test", expectedSha256: "test", replacement: "test" })
  assert.deepEqual(events.sort(), expectedEvents)
}

const expectedEvents = [
  "command.run",
  "command.run",
  "http.fetch",
  "http.fetch",
  "http.fetch",
  "http.fetch",
  "http.fetch",
  "prompt.compose",
  "prompt.compose",
  "prompt.compose",
  "prompt.context",
  "prompt.section",
  "session.start",
  "session.start",
  "session.start",
  "session.start",
  "tool.describe",
  "tool.offer",
  "turn.step",
  "ui.render",
].sort()
