import { expect, test } from "bun:test"
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import {
  finalizeSetSeam,
  finalizeUniqueSeam,
  locateSeams,
  type SeamCandidate,
  type SeamManifest,
  WORKER_FLAGS,
} from "../debug/aot/seam-finder"
import { parseCliArgs } from "../debug/aot-seam-finder"
import { inputHash, stock } from "../patch/aot-linux"

const root = resolve(import.meta.dir, "../..")
const stockPath = resolve(root, stock)
const cliPath = resolve(root, "tools/debug/aot-seam-finder.ts")
const hasStock = await Bun.file(stockPath).exists()
const stockTest = test.skipIf(!hasStock)

let cachedStockBuffer: Buffer | null = null
let cachedManifest: SeamManifest | null = null

function loadStockBuffer(): Buffer {
  if (!cachedStockBuffer) cachedStockBuffer = readFileSync(stockPath)
  return cachedStockBuffer
}

function loadPinnedManifest(): SeamManifest {
  if (!cachedManifest) {
    cachedManifest = locateSeams(loadStockBuffer(), {
      inputPath: stock,
      validateOracle: "2.1.347",
    })
  }
  return cachedManifest
}

function fakeCandidate(bodyIndex: number, functionId: number, start: number): SeamCandidate {
  return {
    bodyIndex,
    functionId,
    bodyStart: `0x${start.toString(16)}`,
    bodyEnd: `0x${(start + 64).toString(16)}`,
    byteLength: 64,
    name: null,
    incomingDirectCalls: 1,
    matchedEvidence: ["test:marker"],
    anchors: [
      {
        kind: "body_entry",
        label: "entry",
        fileOffset: `0x${start.toString(16)}`,
        endOffset: `0x${(start + 64).toString(16)}`,
        byteLength: 64,
      },
    ],
  }
}

test("finalizeUniqueSeam and finalizeSetSeam report missing and ambiguous seams as failures", () => {
  const missingUnique = finalizeUniqueSeam({
    id: "tier2.test.missing",
    tier: "tier2",
    category: "test",
    description: "missing unique seam",
    signature: "test",
    candidates: [],
    requiredWitnesses: ["witness"],
  })
  expect(missingUnique).toMatchObject({ status: "missing", ambiguityCount: 1, confidence: "low" })

  const ambiguousUnique = finalizeUniqueSeam({
    id: "tier2.test.ambiguous",
    tier: "tier2",
    category: "test",
    description: "ambiguous unique seam",
    signature: "test",
    candidates: [fakeCandidate(20, 200, 0x9000200), fakeCandidate(10, 100, 0x9000100)],
    requiredWitnesses: ["witness"],
  })
  expect(ambiguousUnique).toMatchObject({ status: "ambiguous", ambiguityCount: 1, confidence: "low" })
  expect(ambiguousUnique.candidates.map((c) => c.bodyIndex)).toEqual([10, 20])

  const resolvedUnique = finalizeUniqueSeam({
    id: "tier2.test.resolved",
    tier: "tier2",
    category: "test",
    description: "resolved unique seam",
    signature: "test",
    candidates: [fakeCandidate(10, 100, 0x9000100)],
    requiredWitnesses: ["witness"],
  })
  expect(resolvedUnique).toMatchObject({ status: "resolved", ambiguityCount: 0, confidence: "high" })

  const missingSet = finalizeSetSeam({
    id: "tier1.test.set_missing",
    tier: "tier1",
    category: "test",
    description: "set missing required marker",
    signature: "test",
    candidates: [fakeCandidate(10, 100, 0x9000100)],
    requiredMarkers: ["marker_a", "marker_b"],
    foundMarkers: new Set(["marker_a"]),
    requiredWitnesses: ["witness"],
  })
  expect(missingSet).toMatchObject({ status: "missing", ambiguityCount: 1, confidence: "low" })
  expect(missingSet.notes?.[0]).toContain("marker_b")
})

test("parseCliArgs validates options fail-closed", () => {
  expect(() => parseCliArgs(["--unknown-flag"])).toThrow("unknown option")
  expect(() => parseCliArgs(["--expected-sha256"])).toThrow("requires a 64-character hex value")
  expect(() => parseCliArgs(["--validate-oracle", "9.9.9"])).toThrow("unsupported oracle version")
  expect(() => parseCliArgs(["a", "b"])).toThrow("unexpected extra positional argument")
  const ok = parseCliArgs(["--summary", "--validate-oracle", "2.1.347", "--allow-unresolved", "foo.elf"])
  expect(ok).toMatchObject({
    inputPath: "foo.elf",
    summary: true,
    allowUnresolved: true,
    options: { validateOracle: "2.1.347" },
  })
})

stockTest(
  "rediscovers all Tier-2 choke points and Tier-1 surfaces on pinned 2.1.347 ELF with zero ambiguity",
  () => {
    const manifest = loadPinnedManifest()
    expect(manifest.schemaVersion).toBe(1)
    expect(manifest.tool).toBe("aot-seam-finder")
    expect(manifest.input).toMatchObject({
      sha256: inputHash,
      pinned: true,
      profile: "stock",
      imageBase: "0x51ca000",
      codeBase: "0x89d2000",
      formatVersion: 6,
      functionCount: 308127,
    })
    expect(manifest.summary).toMatchObject({
      allResolved: true,
      ambiguous: 0,
      missing: 0,
      tier2Total: 10,
      tier2Resolved: 10,
      recorderCallSites: 53,
    })
    expect(manifest.summary.resolved).toBe(manifest.summary.totalSeams)
    expect(manifest.oracleValidation).toEqual({
      version: "2.1.347",
      passed: true,
      checkedCount: 31,
      mismatches: [],
    })

    const byId = new Map(manifest.seams.map((s) => [s.id, s]))

    // Tier-2 structural choke points
    expect(byId.get("tier2.analytics.sync_wrapper")?.candidates[0]).toMatchObject({
      functionId: 6538,
      bodyStart: "0x8e68732",
      bodyEnd: "0x8e6880a",
      incomingDirectCalls: 3580,
    })
    expect(byId.get("tier2.analytics.async_wrapper")?.candidates[0]).toMatchObject({
      functionId: 473386,
      bodyStart: "0x8f5cde2",
      bodyEnd: "0x8f5ce96",
      incomingDirectCalls: 54,
    })
    expect(
      byId
        .get("tier2.analytics.async_wrapper")
        ?.candidates[0].anchors.find((a) => a.label === "async_completion_bypass"),
    ).toMatchObject({
      fileOffset: "0x8f5ce00",
      resumeOffset: "0x8f5ce4e",
    })
    expect(byId.get("tier2.analytics.pending_enqueue")?.candidates[0]).toMatchObject({
      functionId: 6540,
      bodyStart: "0x8e6880a",
      bodyEnd: "0x8e68960",
      incomingDirectCalls: 181,
    })
    expect(byId.get("tier2.otel.recorder_wrapper")?.candidates[0]).toMatchObject({
      functionId: 39251,
      bodyStart: "0x9586390",
      bodyEnd: "0x95863ba",
      incomingDirectCalls: 49,
    })
    expect(byId.get("tier2.otel.recorder_body")?.candidates[0]).toMatchObject({
      functionId: 476744,
      bodyStart: "0x95863ba",
      bodyEnd: "0x9586a70",
      incomingDirectCalls: 5,
    })
    expect(byId.get("tier2.otel.blrp_constructor")?.candidates[0]).toMatchObject({
      functionId: 30860,
      bodyStart: "0x8efba84",
      bodyEnd: "0x8efc17c",
      incomingDirectCalls: 7,
    })
    expect(byId.get("tier2.otel.blrp_enqueue")?.candidates[0]).toMatchObject({
      functionId: 30867,
      bodyStart: "0x8fa980e",
      bodyEnd: "0x8fa9a80",
    })
    expect(
      byId.get("tier2.otel.blrp_enqueue")?.candidates[0].anchors.find((a) => a.kind === "internal_entry"),
    ).toMatchObject({
      fileOffset: "0x8fa9814",
    })
    expect(byId.get("tier2.otel.logger_emit")?.candidates[0]).toMatchObject({
      functionId: 39282,
      bodyStart: "0x9587938",
      bodyEnd: "0x958828c",
    })
    expect(manifest.hostPreload.aotHeader).toMatchObject({
      fileOffset: "0x51ca000",
      noCompileFunctionSourceOffset: "0x51ca059",
      noCompileFunctionSourceByte: "01",
      compileInspectorOffset: "0x51ca05c",
      compileInspectorByte: "00",
    })
    expect(manifest.hostPreload.standalone.hasExistingPreload).toBe(false)
    const workerEvidence = new Set(
      byId.get("tier2.host.worker_entrypoints")?.candidates.flatMap((c) => c.matchedEvidence) ?? [],
    )
    for (const flag of WORKER_FLAGS) {
      expect(workerEvidence.has(`flag:${flag}`)).toBe(true)
    }

    // Tier-1 sensitive surfaces
    expect(manifest.recorderCallSites.filter((c) => c.targetKind === "wrapper")).toHaveLength(49)
    expect(manifest.recorderCallSites.filter((c) => c.targetKind === "body")).toHaveLength(4)
    expect(byId.get("tier1.event.recorder_callers_all")?.candidates).toHaveLength(46)

    // Profiler startup gates
    const startupAnchors = byId.get("tier1.profiler.startup")?.candidates[0].anchors ?? []
    expect(startupAnchors.map((a) => [a.label, a.fileOffset])).toContainEqual([
      "profiler_detailed_env_gate",
      "0x8cc8f8f",
    ])
    expect(startupAnchors.map((a) => [a.label, a.fileOffset])).toContainEqual([
      "profiler_sample_draw_gate",
      "0x8cc8faa",
    ])

    // Internal error recursion guard
    expect(
      byId.get("tier1.event.internal_error")?.candidates[0].anchors.find((a) => a.kind === "branch_guard"),
    ).toMatchObject({
      fileOffset: "0xbc14fe2",
      resumeOffset: "0xbc150b6",
    })

    // Trace propagation includes the three known patched helpers plus propagator caller fn#71582
    const traceStarts = new Set(
      byId.get("tier1.trace_propagation.traceparent_tracestate")?.candidates.map((c) => c.bodyStart) ?? [],
    )
    for (const expectedStart of ["0x9fe2e4c", "0x971015e", "0xb62e492", "0x9dcd4a4"]) {
      expect(traceStarts.has(expectedStart)).toBe(true)
    }

    // OTel metrics/spans, readers/exporters, Prometheus, error reporting, and 1P spool
    expect(byId.get("tier1.otel.metrics_and_spans")?.candidates.length).toBeGreaterThanOrEqual(9)
    expect(byId.get("tier1.otel.readers_and_exporters")?.candidates.map((c) => c.functionId)).toContain(485045)
    expect(byId.get("tier1.exporter.prometheus")?.candidates.map((c) => c.functionId)).toContain(485045)
    expect(byId.get("tier1.error_reporting")?.candidates.length).toBeGreaterThanOrEqual(8)
    expect(byId.get("tier1.spool.failed_events")?.candidates.map((c) => c.bodyStart)).toEqual([
      "0x8efd02e",
      "0x938259a",
      "0xb943ffc",
    ])

    // Every seam records required witnesses and deterministic ordering
    const ids = manifest.seams.map((s) => s.id)
    expect(ids).toEqual([...ids].sort((a, b) => a.localeCompare(b)))
    for (const seam of manifest.seams) {
      expect(seam.requiredWitnesses.length).toBeGreaterThan(0)
      const bodyIndices = seam.candidates.map((c) => c.bodyIndex)
      expect(bodyIndices).toEqual([...bodyIndices].sort((a, b) => a - b))
      for (const c of seam.candidates) {
        const offsets = c.anchors.map((a) => Number.parseInt(a.fileOffset, 16))
        expect(offsets).toEqual([...offsets].sort((a, b) => a - b))
      }
    }
    const callPcs = manifest.recorderCallSites.map((s) => Number.parseInt(s.pc, 16))
    expect(callPcs).toEqual([...callPcs].sort((a, b) => a - b))
  },
  30000,
)

stockTest(
  "produces byte-identical deterministic JSON across repeated runs and CLI output",
  () => {
    const file = loadStockBuffer()
    const first = JSON.stringify(locateSeams(file, { inputPath: stock, validateOracle: "2.1.347" }), null, 2)
    const second = JSON.stringify(locateSeams(file, { inputPath: stock, validateOracle: "2.1.347" }), null, 2)
    expect(first).toBe(second)

    const dir = mkdtempSync(join(tmpdir(), "aot-seam-finder-"))
    try {
      const outPath = join(dir, "manifest.json")
      const run = Bun.spawnSync(["bun", cliPath, "--validate-oracle", "2.1.347", "--output", outPath, stock], {
        cwd: root,
      })
      expect(run.exitCode, run.stderr.toString()).toBe(0)
      expect(readFileSync(outPath, "utf8")).toBe(`${first}\n`)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  },
  30000,
)

stockTest(
  "fails closed on malformed ELF, hash mismatch, corrupted trailer, and broken BUNAOT01 metadata",
  () => {
    // Non-ELF / empty / truncated inputs fail closed even with allowUnpinned
    expect(() => locateSeams(Buffer.alloc(0), { allowUnpinned: true })).toThrow()
    expect(() => locateSeams(Buffer.from("not an elf binary"), { allowUnpinned: true })).toThrow()

    const file = loadStockBuffer()

    // Hash mismatch fails closed in default pinned mode
    const wrongHash = "0".repeat(64)
    expect(() => locateSeams(file, { expectedSha256: wrongHash })).toThrow("SHA-256 mismatch")
    expect(() => locateSeams(file, { expectedSha256: "not-a-hash" })).toThrow("expected SHA-256 format")

    // Single flipped byte in stock binary fails default pinned SHA-256 check
    const mutatedHash = Buffer.from(file)
    mutatedHash[0x8e68732] ^= 0xff
    expect(() => locateSeams(mutatedHash)).toThrow("SHA-256 mismatch")

    // Truncated binary fails closed even with allowUnpinned
    expect(() => locateSeams(file.subarray(0, 0x10000), { allowUnpinned: true })).toThrow()

    // Corrupted BUNAOT01 magic fails closed even with allowUnpinned
    const badMagic = Buffer.from(file)
    badMagic.write("BADMAGIC", 0x51ca000, "ascii")
    expect(() => locateSeams(badMagic, { allowUnpinned: true })).toThrow("magic")

    // Corrupted Bun standalone trailer fails closed even with allowUnpinned
    const manifest = loadPinnedManifest()
    const trailerOff = Number.parseInt(manifest.hostPreload.standalone.trailerFileOffset, 16)
    const badTrailer = Buffer.from(file)
    badTrailer[trailerOff] ^= 0xff
    expect(() => locateSeams(badTrailer, { allowUnpinned: true })).toThrow("trailer")

    // CLI fails closed with exit code 1 on hash mismatch
    const cliFail = Bun.spawnSync(["bun", cliPath, "--expected-sha256", wrongHash, stock], { cwd: root })
    expect(cliFail.exitCode).toBe(1)
    expect(cliFail.stderr.toString()).toContain("SHA-256 mismatch")
  },
  30000,
)

stockTest(
  "reports missing seam as failure and exits non-zero from CLI when a choke-point signature is broken",
  () => {
    // Mutate the pending-record flag store (`48 c7 46 28 06`) inside sync_wrapper
    // in an in-memory copy so sync_wrapper no longer matches its signature.
    const broken = Buffer.from(loadStockBuffer())
    const syncPendingCall = 0x8e687c4
    expect(broken.toString("hex", syncPendingCall - 11, syncPendingCall - 7)).toBe("48c74628")
    broken.writeUInt32LE(0x90909090, syncPendingCall - 11)

    const result = locateSeams(broken, { allowUnpinned: true })
    expect(result.summary.allResolved).toBe(false)
    expect(result.summary.missing).toBeGreaterThanOrEqual(1)
    const syncSeam = result.seams.find((s) => s.id === "tier2.analytics.sync_wrapper")
    expect(syncSeam).toMatchObject({ status: "missing", ambiguityCount: 1, candidates: [] })

    // Verify CLI fail-closed exit code 2 (and opt-in --allow-unresolved exit code 0)
    const dir = mkdtempSync(join(tmpdir(), "aot-seam-broken-"))
    try {
      const brokenPath = join(dir, "claude.broken")
      writeFileSync(brokenPath, broken)
      const failRun = Bun.spawnSync(["bun", cliPath, "--allow-unpinned", "--summary", brokenPath], { cwd: root })
      expect(failRun.exitCode).toBe(2)
      expect(failRun.stderr.toString()).toContain("missing seams")

      const inspectRun = Bun.spawnSync(
        ["bun", cliPath, "--allow-unpinned", "--allow-unresolved", "--summary", brokenPath],
        { cwd: root },
      )
      expect(inspectRun.exitCode).toBe(0)
      expect(inspectRun.stdout.toString()).toContain("tier2\tmissing\ttier2.analytics.sync_wrapper")
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  },
  45000,
)
