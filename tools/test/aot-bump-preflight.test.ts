import { expect, test } from "bun:test"
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import linuxBaseline from "../../docs/records/2026-12-26-aot-seam-baseline-2.1.358-linux-x64.json"
import {
  type BumpPreflightReport,
  buildEditInventory,
  compareToBaseline,
  createBaseline,
  formatPreflightSummary,
  preflightExitCode,
  type SeamBaseline,
  validateBaseline,
} from "../debug/aot/bump"
import { parseBumpCliArgs, runBumpPreflightCli } from "../debug/aot-bump-preflight"

const inputHash = linuxBaseline.input.sha256

const root = resolve(import.meta.dir, "../..")
const stockPath = resolve(root, "staging", linuxBaseline.version, "platform-merge", linuxBaseline.platform, "claude")
const hasStock = await Bun.file(stockPath).exists()
const stockTest = test.skipIf(!hasStock)

function baselineFixture(): SeamBaseline {
  return {
    schemaVersion: 1,
    tool: "aot-seam-baseline",
    version: "2.1.347",
    platform: "linux-x64",
    input: {
      sha256: "a".repeat(64),
      fileSize: 123,
      formatVersion: 6,
      stamp: "0011223344556677",
      identity: "8899aabbccddeeff",
      functionCount: 10,
    },
    seams: [
      {
        id: "tier2.unchanged",
        tier: "tier2",
        category: "test",
        status: "resolved",
        candidateCount: 1,
        candidates: [{ functionId: 1, bodyStart: "0x10", bodyEnd: "0x20" }],
      },
      {
        id: "tier1.regressed",
        tier: "tier1",
        category: "test",
        status: "resolved",
        candidateCount: 1,
        candidates: [{ functionId: 2, bodyStart: "0x30", bodyEnd: "0x40" }],
      },
      {
        id: "tier1.newly",
        tier: "tier1",
        category: "test",
        status: "missing",
        candidateCount: 0,
        candidates: [],
      },
      {
        id: "tier2.count_changed",
        tier: "tier2",
        category: "test",
        status: "resolved",
        candidateCount: 1,
        candidates: [{ functionId: 3, bodyStart: "0x50", bodyEnd: "0x60" }],
      },
      {
        id: "tier1.removed",
        tier: "tier1",
        category: "test",
        status: "resolved",
        candidateCount: 1,
        candidates: [{ functionId: 4, bodyStart: "0x70", bodyEnd: "0x80" }],
      },
    ],
  }
}

test("parseBumpCliArgs validates required options and rejects malformed input", () => {
  expect(() => parseBumpCliArgs(["--help"])).not.toThrow()
  expect(parseBumpCliArgs(["--help"])).toMatchObject({ help: true })
  expect(() => parseBumpCliArgs([])).toThrow("--version is required")
  expect(() => parseBumpCliArgs(["--version", "2.1.348"])).toThrow("--stock is required")
  expect(() => parseBumpCliArgs(["--version", "2.1.348", "--stock", "a.elF"])).toThrow("--expected-sha256 is required")
  expect(() =>
    parseBumpCliArgs(["--version", "next", "--stock", "a.elf", "--expected-sha256", "a".repeat(64)]),
  ).toThrow("invalid version label")
  expect(() => parseBumpCliArgs(["--version", "2.1.348", "--stock", "a.elf", "--expected-sha256", "abc"])).toThrow(
    "invalid expected SHA-256",
  )
  expect(() =>
    parseBumpCliArgs(["--version", "2.1.348", "--stock", "a.elf", "--expected-sha256", "a".repeat(64), "--nope"]),
  ).toThrow("unknown option")
  expect(() =>
    parseBumpCliArgs(["--version", "2.1.348", "--stock", "a.elf", "--expected-sha256", "a".repeat(64), "extra"]),
  ).toThrow("unexpected positional argument")
  expect(() => parseBumpCliArgs(["--version", "2.1.348", "--stock", "a.elf", "--expected-sha256"])).toThrow(
    "--expected-sha256 requires a value",
  )
  const parsed = parseBumpCliArgs([
    "--version",
    "2.1.348",
    "--stock",
    "new.elf",
    "--expected-sha256",
    "b".repeat(64),
    "--baseline",
    "base.json",
    "--receipt",
    "receipt.json",
    "--output",
    "out.json",
    "--write-baseline",
    "next-base.json",
    "--summary",
    "--allow-unresolved",
    "--allow-regressions",
  ])
  expect(parsed).toMatchObject({
    version: "2.1.348",
    stockPath: "new.elf",
    expectedSha256: "b".repeat(64),
    baselinePath: "base.json",
    receiptPath: "receipt.json",
    outputPath: "out.json",
    writeBaselinePath: "next-base.json",
    summary: true,
    allowUnresolved: true,
    allowRegressions: true,
  })
})

test("compareToBaseline reports regressions, new seams, count drift and unchanged seams", () => {
  const baseline = baselineFixture()
  const current = [
    {
      id: "tier2.unchanged",
      tier: "tier2" as const,
      category: "test",
      status: "resolved" as const,
      candidates: [{}],
    },
    { id: "tier1.regressed", tier: "tier1" as const, category: "test", status: "missing" as const, candidates: [] },
    { id: "tier1.newly", tier: "tier1" as const, category: "test", status: "resolved" as const, candidates: [{}] },
    {
      id: "tier2.count_changed",
      tier: "tier2" as const,
      category: "test",
      status: "resolved" as const,
      candidates: [{}, {}],
    },
    { id: "tier1.added", tier: "tier1" as const, category: "test", status: "resolved" as const, candidates: [{}] },
  ]
  const diff = compareToBaseline(current, baseline)
  expect(diff.regressions).toEqual([
    { id: "tier1.regressed", previousStatus: "resolved", currentStatus: "missing" },
    { id: "tier1.removed", previousStatus: "resolved", currentStatus: "removed" },
  ])
  expect(diff.newlyResolved).toEqual([{ id: "tier1.newly", previousStatus: "missing", currentStatus: "resolved" }])
  expect(diff.statusChanges).toEqual([
    { id: "tier1.newly", from: "missing", to: "resolved" },
    { id: "tier1.regressed", from: "resolved", to: "missing" },
  ])
  expect(diff.candidateCountChanges).toEqual([{ id: "tier2.count_changed", from: 1, to: 2 }])
  expect(diff.newSeams).toEqual(["tier1.added"])
  expect(diff.removedSeams).toEqual(["tier1.removed"])
  expect(diff.unchangedCount).toBe(1)
  expect(diff.baselineVersion).toBe("2.1.347")

  const withCalls = { ...baselineFixture(), recorderCallSites: 53 }
  const callDrift = compareToBaseline(current, withCalls, 54)
  expect(callDrift.recorderCallSitesChange).toEqual({ from: 53, to: 54 })
  expect(compareToBaseline(current, withCalls, 53).recorderCallSitesChange).toBeUndefined()
})

test("validateBaseline rejects malformed baseline manifests", () => {
  expect(validateBaseline(baselineFixture())).toEqual(baselineFixture())
  expect(validateBaseline({ ...baselineFixture(), platform: "darwin-arm64" })).toMatchObject({
    platform: "darwin-arm64",
  })
  const committedDarwinBaseline = validateBaseline(
    JSON.parse(
      readFileSync(resolve(root, "docs/records/2026-12-26-aot-seam-baseline-2.1.358-darwin-arm64.json"), "utf8"),
    ),
  )
  expect(committedDarwinBaseline.platform).toBe("darwin-arm64")
  expect(committedDarwinBaseline.seams).toHaveLength(42)
  expect(committedDarwinBaseline.seams.every((s) => s.status === "resolved")).toBe(true)

  expect(() => validateBaseline({})).toThrow("schemaVersion")
  expect(() => validateBaseline({ ...baselineFixture(), tool: "wrong" })).toThrow("tool must be aot-seam-baseline")
  expect(() => validateBaseline({ ...baselineFixture(), version: "latest" })).toThrow("invalid version label")
  expect(() => validateBaseline({ ...baselineFixture(), platform: "win32-x64" })).toThrow(
    "platform must be linux-x64 or darwin-arm64",
  )
  const invalidSeam = baselineFixture()
  invalidSeam.seams[0] = { ...invalidSeam.seams[0], candidateCount: 2 }
  expect(() => validateBaseline(invalidSeam)).toThrow("candidateCount mismatch")
})

test("buildEditInventory sorts names and groups families deterministically", () => {
  const inventory = buildEditInventory("old-receipt.json", {
    aotEdits: [
      { name: "tier1.otel.metrics" },
      { name: "tier1.profiler.startup" },
      { name: "analytics.pending" },
      { name: "thinking_display.render" },
    ],
  })
  expect(inventory).toEqual({
    source: "old-receipt.json",
    total: 4,
    families: [
      { prefix: "tier1", count: 2 },
      { prefix: "analytics", count: 1 },
      { prefix: "thinking_display", count: 1 },
    ],
    names: ["analytics.pending", "thinking_display.render", "tier1.otel.metrics", "tier1.profiler.startup"],
  })
  expect(() => buildEditInventory("bad.json", { aotEdits: [{}] })).toThrow("receipt edit name is invalid")
})

test("preflightExitCode fails closed on unresolved seams and baseline regressions", () => {
  const unresolved = { seamManifest: { summary: { allResolved: false } }, baselineComparison: null }
  expect(preflightExitCode(unresolved as unknown as BumpPreflightReport)).toBe(2)
  expect(preflightExitCode(unresolved as unknown as BumpPreflightReport, { allowUnresolved: true })).toBe(0)
  const regressed = {
    seamManifest: { summary: { allResolved: true } },
    baselineComparison: { regressions: [{ id: "x" }] },
  }
  expect(preflightExitCode(regressed as unknown as BumpPreflightReport)).toBe(3)
  expect(preflightExitCode(regressed as unknown as BumpPreflightReport, { allowRegressions: true })).toBe(0)
})

stockTest(
  "buildPreflightReport discovers all pinned seams, writes a baseline and inventories edits",
  () => {
    const dir = mkdtempSync(join(tmpdir(), "aot-bump-test-"))
    try {
      const receiptPath = join(dir, "receipt.json")
      writeFileSync(
        receiptPath,
        JSON.stringify({
          aotEdits: [
            { name: "tier1.test.a", fileOffset: 1, original: "aa", patched: "bb" },
            { name: "analytics.pending", fileOffset: 2, original: "cc", patched: "dd" },
            { name: "thinking_display.test", fileOffset: 3, original: "ee", patched: "ff" },
          ],
        }),
      )
      const baselinePath = join(dir, "baseline.json")
      const outputPath = join(dir, "report.json")
      const result = runBumpPreflightCli({
        help: false,
        version: "2.1.358",
        stockPath,
        expectedSha256: inputHash,
        receiptPath,
        outputPath,
        writeBaselinePath: baselinePath,
        summary: true,
        allowUnresolved: false,
        allowRegressions: false,
      })
      expect(result.exitCode).toBe(0)
      expect(result.report.seamManifest.summary).toMatchObject({
        totalSeams: 42,
        resolved: 42,
        ambiguous: 0,
        missing: 0,
        tier2Resolved: 10,
        tier1Resolved: 32,
        allResolved: true,
      })
      expect(result.report.editInventory?.total).toBe(3)
      expect(result.report.baselineComparison).toBeNull()
      expect(JSON.parse(readFileSync(outputPath, "utf8"))).toEqual(result.report)
      const baseline = validateBaseline(JSON.parse(readFileSync(baselinePath, "utf8")))
      expect(baseline).toEqual(validateBaseline(linuxBaseline))
      expect(baseline.version).toBe("2.1.358")
      expect(baseline.seams).toHaveLength(42)
      expect(baseline.input.sha256).toBe(inputHash)
      const comparison = compareToBaseline(result.report.seamManifest.seams, baseline)
      expect(comparison.regressions).toEqual([])
      expect(comparison.statusChanges).toEqual([])
      expect(comparison.unchangedCount).toBe(42)
      const summary = formatPreflightSummary(result.report)
      expect(summary).toContain("aot-bump-preflight v1 | 2.1.358 linux-x64")
      expect(summary).toContain("seams: 42/42 resolved")
      expect(summary).toContain("edits: 3 from")
      expect(summary).toContain("status: READY-FOR-REVIEW")
      expect(() => createBaseline(result.report.seamManifest, "bad")).toThrow("invalid version label")
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  },
  30000,
)

stockTest(
  "runBumpPreflightCli rejects a wrong stock SHA-256 pin",
  () => {
    expect(() =>
      runBumpPreflightCli({
        help: false,
        version: "2.1.358",
        stockPath,
        expectedSha256: "0".repeat(64),
        summary: false,
        allowUnresolved: false,
        allowRegressions: false,
      }),
    ).toThrow("input SHA-256 mismatch")
  },
  30000,
)
