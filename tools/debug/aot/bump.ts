// Read-only bump preflight for future Linux x64 BUNAOT01 releases.
// Reuses the deterministic privacy seam locator and never executes target code.
import { locateSeams, type SeamManifest, type SeamStatus } from "./seam-finder"

const VERSION_PATTERN = /^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/
const SHA256_PATTERN = /^[0-9a-f]{64}$/

function ensure(ok: unknown, message: string): asserts ok {
  if (!ok) throw new Error(message)
}

const byString = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)

export type BaselineSeamCandidate = {
  functionId: number
  bodyStart: string
  bodyEnd: string
}

export type BaselineSeam = {
  id: string
  tier: "tier1" | "tier2"
  category: string
  status: SeamStatus
  candidateCount: number
  candidates: BaselineSeamCandidate[]
}

export type AotSeamPlatform = "linux-x64" | "darwin-arm64"

export type SeamBaseline = {
  schemaVersion: 1
  tool: "aot-seam-baseline"
  version: string
  platform: AotSeamPlatform
  recorderCallSites?: number
  input: {
    sha256: string
    fileSize: number
    formatVersion: number
    stamp: string
    identity: string
    functionCount: number
  }
  seams: BaselineSeam[]
}

export type EditInventory = {
  source: string
  total: number
  families: { prefix: string; count: number }[]
  names: string[]
}

export type BaselineSeamStatus = SeamStatus | "removed"

export type BaselineComparison = {
  baselineVersion: string
  baselineSha256: string
  statusChanges: { id: string; from: SeamStatus; to: SeamStatus }[]
  regressions: { id: string; previousStatus: SeamStatus; currentStatus: BaselineSeamStatus }[]
  newlyResolved: { id: string; previousStatus: SeamStatus; currentStatus: SeamStatus }[]
  candidateCountChanges: { id: string; from: number; to: number }[]
  recorderCallSitesChange?: { from: number; to: number }
  newSeams: string[]
  removedSeams: string[]
  unchangedCount: number
}

export type BumpPreflightReport = {
  schemaVersion: 1
  tool: "aot-bump-preflight"
  version: string
  platform: AotSeamPlatform
  input: SeamManifest["input"]
  hostPreload: SeamManifest["hostPreload"]
  seamManifest: SeamManifest
  baselineComparison: BaselineComparison | null
  editInventory: EditInventory | null
  readiness: {
    seamsAllResolved: boolean
    baselineRegressions: number
    readyForReview: boolean
  }
  nextSteps: string[]
}

type ComparableSeam = {
  id: string
  tier: "tier1" | "tier2"
  category: string
  status: SeamStatus
  candidates: readonly unknown[]
}

export function assertVersion(version: string): void {
  ensure(VERSION_PATTERN.test(version), `invalid version label: ${version}`)
}

export function assertSha256(sha: string): void {
  ensure(SHA256_PATTERN.test(sha), `invalid expected SHA-256: ${sha}`)
}

export function createBaseline(
  manifest: SeamManifest,
  version: string,
  platform: AotSeamPlatform = "linux-x64",
): SeamBaseline {
  ensure(manifest.tool === "aot-seam-finder", "unexpected seam manifest tool")
  ensure(manifest.schemaVersion === 1, "unexpected seam manifest schema version")
  assertVersion(version)
  const seams = [...manifest.seams]
    .sort((a, b) => byString(a.id, b.id))
    .map((seam) => ({
      id: seam.id,
      tier: seam.tier,
      category: seam.category,
      status: seam.status,
      candidateCount: seam.candidates.length,
      candidates: seam.candidates.map((candidate) => ({
        functionId: candidate.functionId,
        bodyStart: candidate.bodyStart,
        bodyEnd: candidate.bodyEnd,
      })),
    }))
  return {
    schemaVersion: 1,
    tool: "aot-seam-baseline",
    version,
    platform,
    recorderCallSites: manifest.summary.recorderCallSites,
    input: {
      sha256: manifest.input.sha256,
      fileSize: manifest.input.fileSize,
      formatVersion: manifest.input.formatVersion,
      stamp: manifest.input.stamp,
      identity: manifest.input.identity,
      functionCount: manifest.input.functionCount,
    },
    seams,
  }
}

export function validateBaseline(data: unknown): SeamBaseline {
  ensure(typeof data === "object" && data !== null, "baseline must be a JSON object")
  const baseline = data as Partial<SeamBaseline>
  ensure(baseline.schemaVersion === 1, "unsupported baseline schemaVersion")
  ensure(baseline.tool === "aot-seam-baseline", "baseline tool must be aot-seam-baseline")
  assertVersion(baseline.version ?? "")
  ensure(
    baseline.platform === "linux-x64" || baseline.platform === "darwin-arm64",
    "baseline platform must be linux-x64 or darwin-arm64",
  )
  ensure(
    baseline.recorderCallSites === undefined ||
      (Number.isSafeInteger(baseline.recorderCallSites) && baseline.recorderCallSites >= 0),
    "baseline recorderCallSites must be a non-negative integer",
  )
  ensure(typeof baseline.input === "object" && baseline.input !== null, "baseline input is required")
  assertSha256(baseline.input.sha256 ?? "")
  ensure(
    Number.isSafeInteger(baseline.input.fileSize) &&
      Number.isSafeInteger(baseline.input.formatVersion) &&
      Number.isSafeInteger(baseline.input.functionCount) &&
      typeof baseline.input.stamp === "string" &&
      typeof baseline.input.identity === "string",
    "baseline input metadata is invalid",
  )
  ensure(Array.isArray(baseline.seams), "baseline seams must be an array")
  for (const seam of baseline.seams) {
    ensure(typeof seam === "object" && seam !== null, "baseline seam entry is invalid")
    ensure(typeof seam.id === "string" && seam.id.length > 0, "baseline seam id is invalid")
    ensure(seam.tier === "tier1" || seam.tier === "tier2", `invalid baseline seam tier: ${seam.id}`)
    ensure(typeof seam.category === "string", `invalid baseline seam category: ${seam.id}`)
    ensure(
      seam.status === "resolved" || seam.status === "ambiguous" || seam.status === "missing",
      `invalid baseline seam status: ${seam.id}`,
    )
    ensure(Array.isArray(seam.candidates), `invalid baseline seam candidates: ${seam.id}`)
    ensure(
      Number.isSafeInteger(seam.candidateCount) && seam.candidateCount === seam.candidates.length,
      `baseline candidateCount mismatch: ${seam.id}`,
    )
  }
  return baseline as SeamBaseline
}

export function compareToBaseline(
  current: readonly ComparableSeam[],
  baseline: SeamBaseline,
  currentRecorderCallSites?: number,
): BaselineComparison {
  const previous = new Map(baseline.seams.map((seam) => [seam.id, seam]))
  const now = new Map(current.map((seam) => [seam.id, seam]))
  const ids = [...new Set([...previous.keys(), ...now.keys()])].sort(byString)
  const statusChanges: BaselineComparison["statusChanges"] = []
  const regressions: BaselineComparison["regressions"] = []
  const newlyResolved: BaselineComparison["newlyResolved"] = []
  const candidateCountChanges: BaselineComparison["candidateCountChanges"] = []
  const newSeams: string[] = []
  const removedSeams: string[] = []
  let unchangedCount = 0

  for (const id of ids) {
    const before = previous.get(id)
    const after = now.get(id)
    if (!before) {
      newSeams.push(id)
      continue
    }
    if (!after) {
      removedSeams.push(id)
      if (before.status === "resolved") {
        regressions.push({ id, previousStatus: before.status, currentStatus: "removed" })
      }
      continue
    }
    if (before.status !== after.status) {
      statusChanges.push({ id, from: before.status, to: after.status })
      if (before.status === "resolved" && after.status !== "resolved") {
        regressions.push({ id, previousStatus: before.status, currentStatus: after.status })
      } else if (before.status !== "resolved" && after.status === "resolved") {
        newlyResolved.push({ id, previousStatus: before.status, currentStatus: after.status })
      }
    }
    if (before.candidateCount !== after.candidates.length && before.status === after.status) {
      candidateCountChanges.push({ id, from: before.candidateCount, to: after.candidates.length })
    } else if (before.status === after.status) {
      unchangedCount++
    }
  }

  const recorderCallSitesChange =
    baseline.recorderCallSites !== undefined &&
    currentRecorderCallSites !== undefined &&
    baseline.recorderCallSites !== currentRecorderCallSites
      ? { from: baseline.recorderCallSites, to: currentRecorderCallSites }
      : undefined

  return {
    baselineVersion: baseline.version,
    baselineSha256: baseline.input.sha256,
    statusChanges,
    regressions,
    newlyResolved,
    candidateCountChanges,
    ...(recorderCallSitesChange ? { recorderCallSitesChange } : {}),
    newSeams,
    removedSeams,
    unchangedCount,
  }
}

function editFamily(name: string): string {
  const dot = name.indexOf(".")
  const dash = name.indexOf("-")
  const cut = [dot, dash].filter((index) => index > 0)
  return cut.length > 0 ? name.slice(0, Math.min(...cut)) : name
}

export function buildEditInventory(source: string, data: unknown): EditInventory {
  ensure(typeof data === "object" && data !== null, "receipt must be a JSON object")
  const edits = (data as { aotEdits?: unknown }).aotEdits
  ensure(Array.isArray(edits), "receipt aotEdits must be an array")
  const names: string[] = []
  const counts = new Map<string, number>()
  for (const edit of edits) {
    ensure(typeof edit === "object" && edit !== null, "receipt edit entry is invalid")
    const name = (edit as { name?: unknown }).name
    ensure(typeof name === "string" && name.length > 0, "receipt edit name is invalid")
    names.push(name)
    const family = editFamily(name)
    counts.set(family, (counts.get(family) ?? 0) + 1)
  }
  names.sort(byString)
  const families = [...counts.entries()]
    .map(([prefix, count]) => ({ prefix, count }))
    .sort((a, b) => b.count - a.count || byString(a.prefix, b.prefix))
  return { source, total: names.length, families, names }
}

export function bumpNextSteps(version: string): string[] {
  return [
    `Review the ${version} seam manifest: resolve missing/ambiguous seams and inspect candidate anchors with objdump before editing.`,
    "Update the pinned stock path, output directory, input SHA-256, probe SHA-256, AOT file offset, and edit offsets in tools/patch/aot-linux.ts.",
    "Re-anchor Tier-2 choke-point edits first, then baseline and surface Tier-1 edits, then functional and Mod-backed edits; keep intervals disjoint.",
    "Run just aot-probe and update the probe digest; run just aot-build and just aot-verify; update runtime/aot/manifest.toml and packaging routes if features change.",
    "Run paired tests, just aot-producer-check, just aot-test, just typecheck, and just check; update receipt hashes and backlog evidence.",
    "Keep releaseEligible false until the maintainer records ADR-0014 admission and ADR-0007 decisions.",
  ]
}

export type PreflightInput = {
  version: string
  stockPath: string
  expectedSha256: string
  file: Buffer
  baseline?: SeamBaseline
  receipt?: { source: string; data: unknown }
}

export function buildPreflightReport(input: PreflightInput): BumpPreflightReport {
  assertVersion(input.version)
  assertSha256(input.expectedSha256)
  const platform: AotSeamPlatform =
    input.file.length >= 32 && input.file.readUInt32LE(0) === 0xfeedfacf ? "darwin-arm64" : "linux-x64"
  if (input.baseline) {
    ensure(
      input.baseline.platform === platform,
      `baseline platform mismatch: ${input.baseline.platform} vs ${platform}`,
    )
  }
  const manifest = locateSeams(input.file, {
    inputPath: input.stockPath,
    expectedSha256: input.expectedSha256,
  })
  const baselineComparison = input.baseline
    ? compareToBaseline(manifest.seams, input.baseline, manifest.summary.recorderCallSites)
    : null
  const editInventory = input.receipt ? buildEditInventory(input.receipt.source, input.receipt.data) : null
  return {
    schemaVersion: 1,
    tool: "aot-bump-preflight",
    version: input.version,
    platform,
    input: manifest.input,
    hostPreload: manifest.hostPreload,
    seamManifest: manifest,
    baselineComparison,
    editInventory,
    readiness: {
      seamsAllResolved: manifest.summary.allResolved,
      baselineRegressions: baselineComparison?.regressions.length ?? 0,
      readyForReview: manifest.summary.allResolved && (baselineComparison?.regressions.length ?? 0) === 0,
    },
    nextSteps: bumpNextSteps(input.version),
  }
}

export function preflightExitCode(
  report: BumpPreflightReport,
  options: { allowUnresolved?: boolean; allowRegressions?: boolean } = {},
): number {
  if (!report.seamManifest.summary.allResolved && !options.allowUnresolved) return 2
  if ((report.baselineComparison?.regressions.length ?? 0) > 0 && !options.allowRegressions) return 3
  return 0
}

export function formatPreflightSummary(report: BumpPreflightReport): string {
  const manifest = report.seamManifest
  const summary = manifest.summary
  const preload = report.hostPreload
  const lines = [
    `aot-bump-preflight v${report.schemaVersion} | ${report.version} ${report.platform} | sha256=${manifest.input.sha256} | functions=${manifest.input.functionCount}`,
    `seams: ${summary.resolved}/${summary.totalSeams} resolved (tier2=${summary.tier2Resolved}/${summary.tier2Total}, tier1=${summary.tier1Resolved}/${summary.tier1Total}, ambiguous=${summary.ambiguous}, missing=${summary.missing}, recorderCalls=${summary.recorderCallSites})`,
    `host preload: aotFlags=${preload.aotHeader.noCompileFunctionSourceByte}/${preload.aotHeader.compileInspectorByte} existingPreload=${preload.standalone.hasExistingPreload} modules=${preload.standalone.moduleCount}`,
  ]
  if (report.baselineComparison) {
    const diff = report.baselineComparison
    const recDiff = diff.recorderCallSitesChange
      ? ` recorderCallSites=${diff.recorderCallSitesChange.from}->${diff.recorderCallSitesChange.to}`
      : ""
    lines.push(
      `baseline: ${diff.baselineVersion} (${diff.baselineSha256.slice(0, 12)}) regressions=${diff.regressions.length} statusChanges=${diff.statusChanges.length} candidateCountChanges=${diff.candidateCountChanges.length}${recDiff} newlyResolved=${diff.newlyResolved.length} new=${diff.newSeams.length} removed=${diff.removedSeams.length}`,
    )
  } else {
    lines.push("baseline: none")
  }
  if (report.editInventory) {
    const inventory = report.editInventory
    lines.push(
      `edits: ${inventory.total} from ${inventory.source} (${inventory.families.length} prefixes, top=${inventory.families
        .slice(0, 3)
        .map((family) => `${family.prefix}:${family.count}`)
        .join(",")})`,
    )
  } else {
    lines.push("edits: none")
  }
  lines.push(
    `status: ${report.readiness.readyForReview ? "READY-FOR-REVIEW" : report.readiness.seamsAllResolved ? "BLOCKED-BASELINE-REGRESSIONS" : "BLOCKED-UNRESOLVED-SEAMS"}`,
  )
  return lines.join("\n")
}
