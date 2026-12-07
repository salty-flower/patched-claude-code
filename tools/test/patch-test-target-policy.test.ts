import { expect, test } from "bun:test"
import { readdirSync, readFileSync } from "node:fs"
import { join, relative } from "node:path"
import { findVersionDispatches, findingFingerprint } from "../lib/test-version-dispatch"
import type { VersionDispatchFinding } from "../lib/test-version-dispatch"

// Report-only stage of the version-dispatch guard.
//
// A target bump should not force edits to executable tests. The 2.1.332 bump
// touched sixteen paths under tools/test because tests branched on the target
// version to pick a minified symbol, a chunk name, or a fixture entry. This
// audit measures those sites so the remaining ones can be reviewed.
//
// It asserts the audit itself: the detector runs over every test source and
// fingerprint counts are real. It does NOT reject new dispatch. Enforcement was
// considered and deliberately deferred: a finding counts a recognized version
// predicate or lookup, while the regression that matters is a test that must
// change when the bundle's symbols change. Those are not the same set, so
// gating this count as "no new symbol coupling" would overstate what it checks.
// The bump review in docs/guides/Bumping-Target.md carries that judgement
// instead.
//
// Known limitation, accepted for this stage: the version predicate itself is
// reported, but reusing an already-detected boolean to pick a new symbol is
// not. `targetUses332ThinkingLayout ? "aa" : "bb"` added next to existing uses
// keeps every key unchanged.

const ROOT = join(import.meta.dir, "..", "..")
const TEST_ROOT = join(ROOT, "tools", "test")

function collectTestSources(directory: string): string[] {
  const files: string[] = []
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name)
    if (entry.isDirectory()) {
      files.push(...collectTestSources(path))
    } else if (entry.name.endsWith(".ts")) {
      files.push(path)
    }
  }
  return files
}

function scanTree(): VersionDispatchFinding[] {
  const findings: VersionDispatchFinding[] = []
  for (const path of collectTestSources(TEST_ROOT).sort()) {
    findings.push(...findVersionDispatches(relative(ROOT, path), readFileSync(path, "utf8")))
  }
  return findings
}

test("the audit reads every test source without a parse failure", () => {
  const sources = collectTestSources(TEST_ROOT)
  expect(sources.length).toBeGreaterThan(100)
  expect(() => scanTree()).not.toThrow()
})

test("current dispatch baseline is measured, not assumed", () => {
  const findings = scanTree()

  // Detector shape coverage is asserted in test-version-dispatch.test.ts against
  // synthetic sources. The tree itself only has to be measured here: a shrinking
  // baseline is the goal, so this test must not require any form to remain.

  // Fingerprints separate sites rather than collapsing to a handful of keys.
  // A fully migrated tree has zero sites; the ratio only has to hold while
  // sites remain, so this is not a floor that rewards keeping debt around.
  const keyCount = (subset: typeof findings) => new Set(subset.map(findingFingerprint)).size
  if (findings.length > 0) expect(keyCount(findings)).toBeGreaterThan(findings.length / 2)

  const summary = [...findings.reduce((counts, finding) => {
    counts.set(finding.file, (counts.get(finding.file) ?? 0) + 1)
    return counts
  }, new Map<string, number>())]
    .sort((a, b) => b[1] - a[1])
    .map(([file, count]) => `  ${String(count).padStart(4)}  ${file}`)
    .join("\n")
  console.log(
    `version dispatch, live: ${findings.length} sites, ${keyCount(findings)} keys, ` +
      `${new Set(findings.map((finding) => finding.file)).size} files\n${summary}`,
  )
})
