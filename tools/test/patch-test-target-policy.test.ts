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
// audit finds those sites so the migration can proceed in reviewable slices and
// a ratchet can be installed on top of a measured baseline.
//
// It asserts the audit itself: the detector runs over every test source, the
// baseline is non-empty, and fingerprint counts are real. It does NOT reject
// new dispatch yet; that switch is a separate, reviewed step.
//
// Known limitation, accepted for this stage: the version predicate itself is
// reported, but reusing an already-detected boolean to pick a new symbol is
// not. `targetUses332ThinkingLayout ? "aa" : "bb"` added next to existing uses
// keeps every key unchanged. Enforcement must close that gap before the guard
// can claim "no new symbol dispatch"; until then the report is an inventory, not
// a gate.

const ROOT = join(import.meta.dir, "..", "..")
const TEST_ROOT = join(ROOT, "tools", "test")

// Frozen replay of historical targets. These select old symbols on purpose and
// are excluded from the migration, not from the report.
const HISTORIC_PREFIX = "tools/test/historic/"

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
  const live = findings.filter((finding) => !finding.file.startsWith(HISTORIC_PREFIX))
  const kinds = new Set(findings.map((finding) => finding.kind))

  // Every dispatch form the guard knows about is exercised by the tree today.
  // If a form disappears entirely, the detector or its fixtures regressed.
  expect(kinds).toEqual(new Set(["equality", "range", "membership", "table"]))

  // The two files that absorbed most of the last bump must keep reporting.
  const liveFiles = new Set(live.map((finding) => finding.file))
  expect(liveFiles.has("tools/test/statusline-hide-builtin-footer-cli.test.ts")).toBe(true)
  expect(liveFiles.has("tools/test/thinking-display-patch.test.ts")).toBe(true)

  // Fingerprints separate sites: 389 findings do not collapse to a handful of
  // keys. This is the property a ratchet would rely on, so assert it directly
  // rather than comparing a set with itself.
  const keys = new Map<string, number>()
  for (const finding of findings) keys.set(findingFingerprint(finding), (keys.get(findingFingerprint(finding)) ?? 0) + 1)
  expect(keys.size).toBeGreaterThan(findings.length / 2)

  const summary = [...live.reduce((counts, finding) => {
    counts.set(finding.file, (counts.get(finding.file) ?? 0) + 1)
    return counts
  }, new Map<string, number>())]
    .sort((a, b) => b[1] - a[1])
    .map(([file, count]) => `  ${String(count).padStart(4)}  ${file}`)
    .join("\n")
  console.log(
    `version dispatch baseline: ${findings.length} sites (${findings.length - live.length} historic), ` +
      `${keys.size} fingerprints across ${liveFiles.size} live files\n${summary}`,
  )
})
