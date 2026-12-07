import { afterAll, expect, test } from "bun:test"
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { patchApplies } from "../lib/apply-patches"
import { loadPatchEntriesFromFile } from "../lib/patch-files"
import { targetVersion } from "../lib/target"
import { renderRunnableBundle } from "./helpers/render-runnable-bundle"

// The resume patch must normalize the session model before deciding whether the
// 1M context setting applies, and the strip helper must receive that normalized
// value. A version that normalizes but then strips the configured value looks
// identical to a byte-level check and behaves differently at runtime.
//
// The assertion uses backreferences rather than fixed names: every identifier
// here is minified per target, so only the data flow is stable.

const ROOT = join(import.meta.dir, "..", "..")
const TARGET_VERSION = targetVersion()
const PATCH_FILE = "resume-1m-model-defaults.toml"
const tempDir = mkdtempSync(join(tmpdir(), "patched-cc-resume-static-"))

afterAll(() => {
  rmSync(tempDir, { recursive: true, force: true })
})

const RESOLVED_DEFAULT =
  /,__acc_resume_model=(?<configured>[\w$]+)\?\?(?<current>[\w$]+)\(\),(?<normalized>[\w$]+)=__acc_resume_model\?(?<normalize>[\w$]+)\(__acc_resume_model\):void 0,(?<bare>[\w$]+)=\k<normalized>\?(?<strip>[\w$]+)\(\k<normalized>\):void 0;/g

test("resume normalizes the session model and strips the normalized value", async () => {
  const entrypoint = await renderRunnableBundle({
    root: ROOT,
    version: TARGET_VERSION,
    outDir: tempDir,
    patchFiles: [PATCH_FILE],
  })
  const activePatches = loadPatchEntriesFromFile(join(ROOT, "patches", PATCH_FILE)).filter((patch) =>
    patchApplies(patch, TARGET_VERSION),
  )
  expect(activePatches.length).toBeGreaterThan(0)

  for (const platform of ["darwin-arm64", "linux-x64"] as const) {
    const graphDir = join(entrypoint, "..", "graph.patched", platform)
    const graph = readdirSync(graphDir)
      .filter((file) => file.endsWith(".js"))
      .map((file) => readFileSync(join(graphDir, file), "utf8"))
      .join("\n")

    const platformPatches = activePatches.filter(
      (patch) => !patch.platforms || patch.platforms.includes(platform),
    )
    expect(platformPatches).toHaveLength(1)
    expect(platformPatches[0]?.name).toStartWith("resume-detects-default-1m-after-alias-resolution-")

    const matches = [...graph.matchAll(RESOLVED_DEFAULT)]
    // The pattern ties the strip call to `normalized` through a backreference,
    // so a form that normalizes but then strips the configured value matches
    // zero times and fails here.
    expect(matches).toHaveLength(1)
    const groups = matches[0]?.groups
    expect(groups).toBeDefined()
    if (!groups) throw new Error(`${platform}: resume default guard did not expose its bindings`)
  }
}, 300_000)
