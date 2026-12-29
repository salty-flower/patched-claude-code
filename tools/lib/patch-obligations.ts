import { strict as assert } from "node:assert"
import { createHash } from "node:crypto"
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { satisfies, valid } from "semver"
import { patchApplies } from "./apply-patches"
import { loadPatchEntriesFromDirectory, type PatchEntry } from "./patch-files"
import { loadStageManifest } from "./stage-manifest"

export const OBLIGATION_PLATFORMS = ["darwin-arm64", "linux-x64"] as const
export const TARGET_KINDS = ["js-bundle", "aot"] as const
export const AOT_REALIZATION_KINDS = ["aot-preload", "aot-mod", "aot-native"] as const
export const HOST_AUTHORITY_FAMILIES = [
  "anti-trace",
  "local-prompt-ablation",
  "account-email-context",
  "explicit-macos-keychain",
] as const
export const AOT_BLOCKER_CATEGORIES = [
  "unsupported_target_platform",
  "unported_native_required",
  "awaiting_equivalence_acknowledgement",
] as const
export const AOT_SURVEY_PROPOSALS = ["portable", "partial", "native-required", "retirement-proposed"] as const

export type ObligationPlatform = (typeof OBLIGATION_PLATFORMS)[number]
export type TargetKind = (typeof TARGET_KINDS)[number]
export type AotRealizationKind = (typeof AOT_REALIZATION_KINDS)[number]
export type AotBlockerCategory = (typeof AOT_BLOCKER_CATEGORIES)[number]
export type AotSurveyProposal = (typeof AOT_SURVEY_PROPOSALS)[number]
export type EvidenceClass = "static" | "runtime" | "real-os-runtime"
export type Disposition = "ported" | "upstream_equivalent" | "retired"

export type AotObligationRealization =
  | {
      kind: "aot-preload"
      feature: string
      platforms: ObligationPlatform[]
    }
  | {
      kind: "aot-mod"
      feature: string
      platforms: ObligationPlatform[]
    }
  | {
      kind: "aot-native"
      edits: string[]
      platforms: ObligationPlatform[]
    }

export type AotAdmissionRecordBinding = {
  path: string
  sha256: string
}

export type AotEditRecord = {
  name: string
  fileOffset: number
  original: string
  patched: string
}

export const AOT_FEATURE_KINDS = ["preload", "mod-hook"] as const
export type AotFeatureKind = (typeof AOT_FEATURE_KINDS)[number]

export type AotManifestFeature = {
  name: string
  kind: AotFeatureKind
  file: string
  events: string[]
  rationale_ref?: string
  obligation_ids: string[]
}

export type AotReceiptFeatureRecord = AotManifestFeature

const AOT_FEATURE_NAME_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const AOT_EVENT_NAME_RE = /^[a-z]+(?:\.[a-z]+)+$/
const AOT_OBLIGATION_ID_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*\/[a-z0-9]+(?:-[a-z0-9]+)*$/
const AOT_RATIONALE_REF_RE = /^(reference\/v2\.1\.88\/sources\/.+)#L(\d+)-L(\d+)$/
const AOT_ALLOWED_FEATURE_KEYS = new Set(["name", "kind", "file", "events", "rationale_ref", "obligation_ids"])

function assertUniqueFeatureStrings(values: unknown, label: string, pattern: RegExp, allowEmpty: boolean): string[] {
  assert(Array.isArray(values), `${label}: expected string array`)
  if (!allowEmpty) assert(values.length > 0, `${label}: must not be empty`)
  const seen = new Set<string>()
  const out: string[] = []
  for (const [index, item] of values.entries()) {
    assert(typeof item === "string" && pattern.test(item), `${label}[${index}]: invalid value ${String(item)}`)
    assert(!seen.has(item), `${label}: duplicate value ${item}`)
    seen.add(item)
    out.push(item)
  }
  return out
}

export function assertSafeAotRelativePath(file: unknown, label: string): string {
  assert(typeof file === "string" && file.length > 0, `${label}: expected non-empty path`)
  assert(!file.startsWith("/") && !file.includes("\\"), `${label}: path must be normalized relative`)
  const segments = file.split("/")
  assert(
    segments.every((segment) => segment.length > 0 && segment !== "." && segment !== ".."),
    `${label}: invalid path segment in ${file}`,
  )
  return file
}

export function normalizeAotFeatureShape(
  raw: unknown,
  label: string,
  knownObligationIds?: ReadonlySet<string>,
): AotManifestFeature {
  assert(isPlainRecord(raw), `${label}: expected feature object`)
  for (const key of Object.keys(raw)) {
    assert(AOT_ALLOWED_FEATURE_KEYS.has(key), `${label}: unsupported manifest field ${key}`)
  }
  const name = raw.name
  assert(
    typeof name === "string" && AOT_FEATURE_NAME_RE.test(name),
    `${label}.name: invalid feature name ${String(name)}`,
  )
  const kind = raw.kind
  assert(
    kind === "preload" || kind === "mod-hook",
    `${label}.kind: expected "preload" or "mod-hook", got ${String(kind)}`,
  )
  const file = assertSafeAotRelativePath(raw.file, `${label}.file`)
  if (kind === "preload") {
    assert.equal(file, "anti-trace.js", `${label}.file: preload feature must target anti-trace.js`)
  } else {
    assert.equal(file, `mods/hooks/${name}.js`, `${label}.file: mod-hook ${name} must target mods/hooks/${name}.js`)
  }
  const events = assertUniqueFeatureStrings(raw.events, `${label}.events`, AOT_EVENT_NAME_RE, kind === "preload")
  if (kind === "preload") {
    assert.equal(events.length, 0, `${label}.events: preload feature must not declare hook events`)
  }
  let rationaleRef: string | undefined
  if (raw.rationale_ref !== undefined) {
    assert(
      typeof raw.rationale_ref === "string" && AOT_RATIONALE_REF_RE.test(raw.rationale_ref),
      `${label}.rationale_ref: invalid reference ${String(raw.rationale_ref)}`,
    )
    rationaleRef = raw.rationale_ref
  }
  const obligationIds = assertUniqueFeatureStrings(
    raw.obligation_ids,
    `${label}.obligation_ids`,
    AOT_OBLIGATION_ID_RE,
    false,
  )
  if (knownObligationIds && knownObligationIds.size > 0) {
    for (const id of obligationIds) {
      assert(knownObligationIds.has(id), `${label}.obligation_ids: unknown obligation ${id}`)
    }
  }
  return {
    name,
    kind,
    file,
    events,
    ...(rationaleRef !== undefined ? { rationale_ref: rationaleRef } : {}),
    obligation_ids: obligationIds,
  }
}

export function validateAotReceiptFeatures(
  value: unknown,
  hashes?: Record<string, string>,
  knownObligationIds?: ReadonlySet<string>,
): AotManifestFeature[] {
  assert(Array.isArray(value) && value.length > 0, "invalid AOT receipt patches: expected non-empty array")
  const names = new Set<string>()
  const files = new Set<string>()
  let preloadCount = 0
  let modHookCount = 0
  const normalized: AotManifestFeature[] = []
  for (const [index, entry] of value.entries()) {
    let feature: AotManifestFeature
    try {
      feature = normalizeAotFeatureShape(entry, `receipt.patches[${index}]`, knownObligationIds)
    } catch (error) {
      throw new Error(`invalid AOT receipt patches entry: ${(error as Error).message}`)
    }
    if (names.has(feature.name)) {
      throw new Error(`invalid AOT receipt patches entry: duplicate feature name ${feature.name}`)
    }
    if (files.has(feature.file)) {
      throw new Error(`invalid AOT receipt patches entry: duplicate feature file ${feature.file}`)
    }
    if (hashes && (typeof hashes[feature.file] !== "string" || !/^[0-9a-f]{64}$/.test(hashes[feature.file] ?? ""))) {
      throw new Error(`invalid AOT receipt patches entry: missing receipt hash for ${feature.file}`)
    }
    names.add(feature.name)
    files.add(feature.file)
    if (feature.kind === "preload") preloadCount++
    else modHookCount++
    normalized.push(feature)
  }
  if (preloadCount !== 1 || modHookCount === 0) {
    throw new Error("invalid AOT receipt patches entry: expected one preload and at least one mod-hook feature")
  }
  return normalized
}

export function resolveGitHeadCommit(root: string): string | null {
  if (!existsSync(join(root, ".git"))) return null
  try {
    const res = Bun.spawnSync(["git", "rev-parse", "HEAD"], {
      cwd: root,
      stdout: "pipe",
      stderr: "pipe",
      timeout: 5_000,
    })
    if (res.exitCode !== 0) return null
    const head = res.stdout.toString("utf8").trim()
    return /^[0-9a-f]{40}$/.test(head) ? head : null
  } catch {
    return null
  }
}

export type AotMaintainerAdmissionAcknowledgement = {
  id: string
  scope: string
  disposition: string
}

export type AotMaintainerAdmissionRecord = {
  schemaVersion: 1
  kind: "aot-maintainer-admission-acknowledgement"
  date: string
  sourceCommit?: string
  sourceTreeSha256?: string
  target: {
    version: string
    platform: ObligationPlatform
    stockSha256: string
  }
  preAdmissionArtifact: {
    executableSha256: string
    receiptSha256: string
  }
  oracleReceipt?: AotAdmissionRecordBinding
  evidenceDigests?: Record<string, string>
  aotEdits: number
  patches: number
  acknowledgements: AotMaintainerAdmissionAcknowledgement[]
  evidenceRecords: string[]
}

export type LoadedAotMaintainerAdmission = {
  record: AotMaintainerAdmissionRecord
  sha256: string
}

export type DecisionDigestContext = {
  targetKind?: TargetKind
  targetVersion?: string
  targetPlatforms?: readonly ObligationPlatform[]
  evidenceRefs?: readonly string[]
}

export type AotObligationBlocker = {
  familyId: string
  invariantId: string
  category: AotBlockerCategory
  surveyProposal: AotSurveyProposal
  reason: string
  evidenceRefs?: string[]
}

export type PatchObligation = {
  familyId: string
  invariantId: string
  introducedVersion: string
  rationaleRefs: string[]
  requiredPlatforms: ObligationPlatform[]
  evidenceClass: EvidenceClass
  oracleIds: string[]
}

export type PatchObligationRegistry = {
  schema: 1
  baselineVersion: string
  obligations: PatchObligation[]
  maintainerAcknowledgement?: {
    approvedBy: string
    approvedAt: string
    catalogSha256: string
  }
}

export type MaintainerAcknowledgement = {
  decidedBy: string
  decidedAt: string
  reason: string
  evidenceRefs: string[]
  decisionSha256: string
}

type RetirementProposal = {
  reason: string
  evidenceRefs: string[]
}

type RetirementAcknowledgement = {
  approvedBy: string
  approvedAt: string
  proposalSha256: string
}

export type PatchObligationDecision = {
  familyId: string
  invariantId: string
  disposition: Disposition
  patchEntries?: string[]
  realizations?: AotObligationRealization[]
  knownLoss?: string
  evidenceRefs?: string[]
  admissionRefs?: string[]
  maintainerAcknowledgement?: MaintainerAcknowledgement
  platformAcknowledgements?: Partial<Record<ObligationPlatform, MaintainerAcknowledgement>>
}

export type PatchObligationLedger = {
  schema: 1
  targetVersion: string
  targetKind?: TargetKind
  targetPlatforms?: ObligationPlatform[]
  aotAdmissionRecord?: AotAdmissionRecordBinding
  aotAdmissionRecords?: Partial<Record<ObligationPlatform, AotAdmissionRecordBinding>>
  decisions: PatchObligationDecision[]
  knownBlockers?: AotObligationBlocker[]
  retirementProposal?: RetirementProposal
  retirementAcknowledgement?: RetirementAcknowledgement
}

export type OracleEvidenceResult = {
  oracleId: string
  evidenceClass: EvidenceClass
  outcome: "passed" | "failed" | "skipped"
  checks: string[]
}

export type PatchEvidenceReceipt = {
  schema: 2
  targetVersion: string
  sourceCommit: string
  sourceTreeSha256?: string
  platform: ObligationPlatform
  upstreamEntrypointSha256: string
  patchedEntrypointSha256: string
  selectedPatchEntries: string[]
  executedOracleIds: string[]
  evidenceClass: EvidenceClass
  outcome: "passed" | "failed"
  skippedOracleIds: string[]
  oracleResults: OracleEvidenceResult[]
}

export type PatchObligationReport = {
  schema: 1
  scope: "patch-obligation-admission"
  mode: "coverage" | "admission"
  targetVersion: string
  sourceCommit: string | null
  registryObligations: number
  decisions: number
  dispositions: Record<Disposition, number>
  receipts: number
  status: "passed" | "blocked"
  errors: string[]
}

export type VerifyPatchObligationsOptions = {
  root: string
  version: string
  mode: "coverage" | "admission"
  evidenceDir?: string
  sourceCommit?: string
  registry?: PatchObligationRegistry
  ledger?: PatchObligationLedger
  patches?: PatchEntry[]
  receipts?: PatchEvidenceReceipt[]
}

export function obligationKey(value: Pick<PatchObligation, "familyId" | "invariantId">): string {
  return `${value.familyId}/${value.invariantId}`
}

export function isHostAuthorityFamily(familyId: string): boolean {
  return (HOST_AUTHORITY_FAMILIES as readonly string[]).includes(familyId)
}

export function selectPatchEntriesForEvidence(
  ledger: PatchObligationLedger,
  patches: PatchEntry[],
  version: string,
  platform: ObligationPlatform,
): string[] {
  const selected = new Set<string>()
  for (const decision of ledger.decisions) {
    if (decision.disposition !== "ported") continue
    for (const name of decision.patchEntries ?? []) {
      const entry = patches.find((candidate) => candidate.name === name && patchApplies(candidate, version))
      if (entry && patchPlatforms(entry).includes(platform)) selected.add(name)
    }
  }
  return [...selected].sort()
}

export function loadPatchObligationRegistry(root: string): PatchObligationRegistry {
  const path = join(root, "patch-obligations", "registry.json")
  return parseRegistry(readJson(path), path)
}

export function loadPatchObligationLedger(root: string, version: string): PatchObligationLedger {
  const path = join(root, "patch-obligations", "versions", `${version}.json`)
  return parseLedger(readJson(path), path)
}

export function loadPatchEvidenceReceipts(directory: string): PatchEvidenceReceipt[] {
  if (!existsSync(directory)) return []
  return readdirSync(directory)
    .filter((file) => file.endsWith(".json"))
    .sort()
    .map((file) => {
      const path = join(directory, file)
      return parseReceipt(readJson(path), path)
    })
}

export function verifyPatchObligations(options: VerifyPatchObligationsOptions): PatchObligationReport {
  const registry = options.registry ?? loadPatchObligationRegistry(options.root)
  const ledger = options.ledger ?? loadPatchObligationLedger(options.root, options.version)
  const receipts = options.receipts ?? loadPatchEvidenceReceipts(options.evidenceDir ?? "")
  const errors: string[] = []
  const effectiveSourceCommit =
    options.sourceCommit ?? (ledger.targetKind === "aot" ? resolveGitHeadCommit(options.root) : null)
  const sourceCommit = effectiveSourceCommit ?? null

  if (ledger.targetVersion !== options.version) {
    errors.push(`ledger targetVersion ${ledger.targetVersion} does not match ${options.version}`)
  }
  if (!registry.maintainerAcknowledgement) {
    errors.push("registry: missing maintainer acknowledgement")
  } else if (registry.maintainerAcknowledgement.catalogSha256 !== catalogSha256(registry)) {
    errors.push("registry: maintainer acknowledgement digest does not match the catalog")
  }

  const obligationByKey = uniqueMap(registry.obligations, obligationKey, "registry obligation", errors)
  const decisionByKey = uniqueMap(ledger.decisions, obligationKey, "target decision", errors)
  validateRetirementBatch(ledger, errors)

  if (ledger.targetKind === "aot") {
    verifyAotLedgerObligations(options, ledger, obligationByKey, decisionByKey, errors)
  } else {
    const patches = options.patches ?? loadPatchEntriesFromDirectory(options.root)
    const activePatches = patches.filter((patch) => patchAppliesAtVersion(patch, options.version))
    const activeByName = uniqueMap(activePatches, ({ name }) => name, "active patch entry", errors)
    const mappedEntries = new Set<string>()

    for (const [key, obligation] of obligationByKey) {
      const decision = decisionByKey.get(key)
      if (!decision) {
        errors.push(`${key}: missing target disposition`)
        continue
      }
      if (decision.disposition === "ported") {
        if (!decision.patchEntries?.length) {
          errors.push(`${key}: ported disposition requires patchEntries`)
          continue
        }
        const coveredPlatforms = new Set<ObligationPlatform>()
        for (const entryName of decision.patchEntries) {
          const entry = activeByName.get(entryName)
          if (!entry) {
            errors.push(`${key}: patch entry ${entryName} is not active at ${options.version}`)
            continue
          }
          mappedEntries.add(entryName)
          for (const platform of patchPlatforms(entry)) coveredPlatforms.add(platform)
        }
        for (const platform of obligation.requiredPlatforms) {
          if (!coveredPlatforms.has(platform)) errors.push(`${key}: ported entries do not cover ${platform}`)
        }
      } else {
        if (decision.patchEntries?.length) errors.push(`${key}: ${decision.disposition} must not name patchEntries`)
        if (decision.disposition === "upstream_equivalent" || decision.maintainerAcknowledgement) {
          validateAcknowledgement(key, decision, errors)
        }
      }
    }

    for (const key of decisionByKey.keys()) {
      if (!obligationByKey.has(key)) errors.push(`${key}: decision references an unknown obligation`)
    }
    for (const entry of activePatches) {
      if (!mappedEntries.has(entry.name))
        errors.push(`${entry.name}: active patch entry is not mapped to an obligation`)
    }

    if (options.mode === "admission") {
      if (!sourceCommit) errors.push("admission requires a source commit")
      verifyEvidence(options, registry, ledger, receipts, activeByName, sourceCommit, errors)
    }
  }

  return {
    schema: 1,
    scope: "patch-obligation-admission",
    mode: options.mode,
    targetVersion: options.version,
    sourceCommit,
    registryObligations: registry.obligations.length,
    decisions: ledger.decisions.length,
    dispositions: {
      ported: ledger.decisions.filter(({ disposition }) => disposition === "ported").length,
      upstream_equivalent: ledger.decisions.filter(({ disposition }) => disposition === "upstream_equivalent").length,
      retired: ledger.decisions.filter(({ disposition }) => disposition === "retired").length,
    },
    receipts: receipts.length,
    status: errors.length === 0 ? "passed" : "blocked",
    errors: [...new Set(errors)].sort(),
  }
}

function verifyAotLedgerObligations(
  options: VerifyPatchObligationsOptions,
  ledger: PatchObligationLedger,
  obligationByKey: Map<string, PatchObligation>,
  decisionByKey: Map<string, PatchObligationDecision>,
  errors: string[],
): void {
  const targetPlatformsList = ledger.targetPlatforms ?? []
  const targetPlatforms = new Set<ObligationPlatform>(targetPlatformsList)
  if (targetPlatforms.size === 0) {
    errors.push("aot ledger: targetPlatforms must not be empty")
  }
  const ackContext: DecisionDigestContext = {
    targetKind: "aot",
    targetVersion: ledger.targetVersion,
    targetPlatforms: targetPlatformsList,
  }
  const blockerByKey = uniqueMap(ledger.knownBlockers ?? [], obligationKey, "known blocker", errors)
  for (const key of blockerByKey.keys()) {
    if (!obligationByKey.has(key)) errors.push(`${key}: knownBlocker references an unknown obligation`)
    if (decisionByKey.has(key)) errors.push(`${key}: obligation cannot appear in both decisions and knownBlockers`)
  }

  for (const [key, obligation] of obligationByKey) {
    const decision = decisionByKey.get(key)
    if (!decision) {
      const blocker = blockerByKey.get(key)
      errors.push(
        blocker
          ? `${key}: missing target disposition (${blocker.category}: ${blocker.reason})`
          : `${key}: missing target disposition`,
      )
      continue
    }
    if (decision.patchEntries?.length) {
      errors.push(`${key}: AOT decision must use realizations instead of patchEntries`)
    }
    if (decision.disposition === "ported") {
      if (!decision.realizations?.length) {
        errors.push(`${key}: ported AOT disposition requires realizations`)
        continue
      }
      const coveredPlatforms = new Set<ObligationPlatform>()
      const nativeCoveredPlatforms = new Set<ObligationPlatform>()
      for (const realization of decision.realizations) {
        for (const platform of realization.platforms) {
          if (!targetPlatforms.has(platform)) {
            errors.push(`${key}: realization platform ${platform} is outside ledger targetPlatforms`)
          }
          coveredPlatforms.add(platform)
          if (realization.kind === "aot-native") nativeCoveredPlatforms.add(platform)
        }
      }
      if (isHostAuthorityFamily(obligation.familyId)) {
        for (const platform of coveredPlatforms) {
          if (
            !nativeCoveredPlatforms.has(platform) &&
            !resolveDecisionAcknowledgement(decision, platform, ackContext)
          ) {
            errors.push(
              `${key}: ADR-0014 host-authority obligation requires aot-native realization or maintainerAcknowledgement on ${platform}`,
            )
          }
        }
      }
      if (decision.knownLoss) {
        for (const platform of coveredPlatforms) {
          if (!resolveDecisionAcknowledgement(decision, platform, ackContext)) {
            errors.push(`${key}: partial realization has unacknowledged loss (${decision.knownLoss})`)
          } else {
            validateAcknowledgement(key, decision, errors, platform, ackContext)
          }
        }
      } else {
        if (decision.maintainerAcknowledgement) {
          if (targetPlatforms.size > 1) {
            errors.push(`${key}: multi-platform AOT decision must use platformAcknowledgements`)
          } else {
            validateAcknowledgement(key, decision, errors, targetPlatformsList[0], ackContext)
          }
        }
        for (const platform of OBLIGATION_PLATFORMS) {
          if (decision.platformAcknowledgements?.[platform]) {
            validateAcknowledgement(key, decision, errors, platform, ackContext)
          }
        }
      }
      for (const platform of obligation.requiredPlatforms) {
        if (!coveredPlatforms.has(platform)) errors.push(`${key}: ported realizations do not cover ${platform}`)
      }
      if (options.mode === "admission") {
        if (!decision.evidenceRefs?.length) {
          errors.push(`${key}: ported AOT decision requires evidenceRefs`)
        } else {
          for (const ref of decision.evidenceRefs) {
            const refFile = ref.split("#")[0] ?? ref
            const fullPath = join(options.root, refFile)
            if (!existsSync(fullPath) || !lstatSync(fullPath).isFile()) {
              errors.push(`${key}: missing evidenceRef ${ref}`)
            }
          }
        }
        for (const platform of coveredPlatforms) {
          const platformAck = resolveDecisionAcknowledgement(decision, platform, ackContext)
          for (const ref of platformAck?.evidenceRefs ?? []) {
            const refFile = ref.split("#")[0] ?? ref
            const fullPath = join(options.root, refFile)
            if (!existsSync(fullPath) || !lstatSync(fullPath).isFile()) {
              errors.push(`${key}: missing acknowledgement evidenceRef ${ref}`)
            }
          }
        }
      }
    } else {
      if (decision.realizations?.length) errors.push(`${key}: ${decision.disposition} must not name realizations`)
      if (decision.knownLoss) errors.push(`${key}: ${decision.disposition} must not declare knownLoss`)
      if (decision.admissionRefs?.length) errors.push(`${key}: ${decision.disposition} must not name admissionRefs`)
      const requiredForTarget = obligation.requiredPlatforms.filter((platform) => targetPlatforms.has(platform))
      if (decision.disposition === "upstream_equivalent") {
        if (decision.maintainerAcknowledgement && targetPlatforms.size > 1) {
          errors.push(`${key}: multi-platform AOT upstream_equivalent decision must use platformAcknowledgements`)
        }
        for (const platform of requiredForTarget) {
          validateAcknowledgement(key, decision, errors, platform, ackContext)
          const platformAck = resolveDecisionAcknowledgement(decision, platform, ackContext)
          if (options.mode === "admission") {
            for (const ref of platformAck?.evidenceRefs ?? []) {
              const refFile = ref.split("#")[0] ?? ref
              const fullPath = join(options.root, refFile)
              if (!existsSync(fullPath) || !lstatSync(fullPath).isFile()) {
                errors.push(`${key}: missing equivalence evidenceRef ${ref}`)
              }
            }
          }
        }
      } else {
        // retired
        if (decision.maintainerAcknowledgement && targetPlatforms.size > 1) {
          errors.push(`${key}: multi-platform AOT retired decision must use platformAcknowledgements`)
        }
        if (hasAnyPlatformAcknowledgement(decision) || !ledger.retirementAcknowledgement) {
          for (const platform of requiredForTarget) {
            const platformAck = resolveDecisionAcknowledgement(decision, platform, ackContext)
            if (!platformAck) {
              errors.push(`${key}: retired decision lacks maintainer acknowledgement for ${platform}`)
            } else {
              validateAcknowledgement(key, decision, errors, platform, ackContext)
              if (options.mode === "admission") {
                for (const ref of platformAck.evidenceRefs) {
                  const refFile = ref.split("#")[0] ?? ref
                  const fullPath = join(options.root, refFile)
                  if (!existsSync(fullPath) || !lstatSync(fullPath).isFile()) {
                    errors.push(`${key}: missing retirement evidenceRef ${ref}`)
                  }
                }
              }
            }
          }
        } else if (decision.maintainerAcknowledgement) {
          validateAcknowledgement(key, decision, errors, targetPlatformsList[0], ackContext)
          if (options.mode === "admission") {
            for (const ref of decision.maintainerAcknowledgement.evidenceRefs) {
              const refFile = ref.split("#")[0] ?? ref
              const fullPath = join(options.root, refFile)
              if (!existsSync(fullPath) || !lstatSync(fullPath).isFile()) {
                errors.push(`${key}: missing retirement evidenceRef ${ref}`)
              }
            }
          }
        } else if (options.mode === "admission") {
          for (const ref of ledger.retirementProposal?.evidenceRefs ?? []) {
            const refFile = ref.split("#")[0] ?? ref
            const fullPath = join(options.root, refFile)
            if (!existsSync(fullPath) || !lstatSync(fullPath).isFile()) {
              errors.push(`retirements: missing retirementProposal evidenceRef ${ref}`)
            }
          }
        }
        for (const platform of OBLIGATION_PLATFORMS) {
          const extraAck = decision.platformAcknowledgements?.[platform]
          if (extraAck && !requiredForTarget.includes(platform)) {
            validateAcknowledgement(key, decision, errors, platform, ackContext)
            if (options.mode === "admission") {
              for (const ref of extraAck.evidenceRefs) {
                const refFile = ref.split("#")[0] ?? ref
                const fullPath = join(options.root, refFile)
                if (!existsSync(fullPath) || !lstatSync(fullPath).isFile()) {
                  errors.push(`${key}: missing retirement evidenceRef ${ref}`)
                }
              }
            }
          }
        }
      }
    }
  }

  for (const key of decisionByKey.keys()) {
    if (!obligationByKey.has(key)) errors.push(`${key}: decision references an unknown obligation`)
  }

  if (options.mode === "admission") {
    const candidateCommit = options.sourceCommit ?? resolveGitHeadCommit(options.root) ?? undefined
    if (!candidateCommit) errors.push("admission requires a source commit")
    const knownObligationIds = new Set<string>(obligationByKey.keys())
    for (const platform of targetPlatforms) {
      const binding = resolveLedgerAotAdmissionBinding(ledger, platform)
      let loadedAdmission: LoadedAotMaintainerAdmission | null = null
      if (!binding) {
        errors.push(`aot admission: missing aotAdmissionRecord binding for ${platform}`)
      } else {
        try {
          loadedAdmission = loadAotMaintainerAdmissionRecord(options.root, binding.path, binding.sha256)
        } catch (error) {
          errors.push(`aot admission: ${(error as Error).message}`)
        }
      }

      const record = loadedAdmission?.record ?? null
      const knownAdmissionIds = new Set<string>(record?.acknowledgements.map((ack) => ack.id) ?? [])
      if (record && binding) {
        if (record.target.version !== ledger.targetVersion) {
          errors.push(
            `aot admission: ${binding.path} target version ${record.target.version} does not match ${ledger.targetVersion}`,
          )
        }
        if (record.target.platform !== platform) {
          errors.push(
            `aot admission: ${binding.path} target platform ${record.target.platform} does not match ${platform}`,
          )
        }
      }

      const lockfilePath = join(options.root, "aot", "targets", ledger.targetVersion, `${platform}.json`)
      if (!existsSync(lockfilePath) || !lstatSync(lockfilePath).isFile()) {
        errors.push(`aot admission: missing target lockfile aot/targets/${ledger.targetVersion}/${platform}.json`)
      } else if (record && binding) {
        const lockParsed = readJson(lockfilePath)
        const lockObj = requiredRecord(lockParsed, lockfilePath)
        const stockObj = requiredRecord(lockObj.stock, `${lockfilePath}.stock`)
        if (stockObj.sha256 !== record.target.stockSha256) {
          errors.push(`aot admission: ${binding.path} stockSha256 does not match target lockfile for ${platform}`)
        }
      }

      const platformObligations = [...obligationByKey.values()].filter((o) => o.requiredPlatforms.includes(platform))
      const builtReceiptRel = join("dist", "aot", ledger.targetVersion, platform, "receipt.json")
      const builtReceiptPath = join(options.root, builtReceiptRel)
      if (!existsSync(builtReceiptPath) || !lstatSync(builtReceiptPath).isFile()) {
        errors.push(`aot admission: missing built AOT receipt ${builtReceiptRel}`)
      } else {
        const receiptParsed = requiredRecord(readJson(builtReceiptPath), builtReceiptRel)
        const hashes = isPlainRecord(receiptParsed.hashes) ? (receiptParsed.hashes as Record<string, string>) : {}
        const aotEdits = Array.isArray(receiptParsed.aotEdits) ? (receiptParsed.aotEdits as AotEditRecord[]) : []
        const patches = Array.isArray(receiptParsed.patches) ? receiptParsed.patches : []
        const executableSha256 = typeof hashes.claude === "string" ? hashes.claude : ""
        const inputHash = typeof receiptParsed.inputHash === "string" ? receiptParsed.inputHash : ""
        if (receiptParsed.version !== ledger.targetVersion) {
          errors.push(
            `aot admission: ${builtReceiptRel} version ${String(receiptParsed.version)} does not match ${ledger.targetVersion}`,
          )
        }
        if (receiptParsed.platform !== platform) {
          errors.push(
            `aot admission: ${builtReceiptRel} platform ${String(receiptParsed.platform)} does not match ${platform}`,
          )
        }

        const editsByName = validateAotEditsInventory(aotEdits, errors)
        const receiptFeatures = parseAotReceiptFeaturesInventory(patches, hashes, knownObligationIds, errors)
        validateAotPlatformReceiptRealizations({
          platform,
          platformObligations,
          decisionByKey,
          editsByName,
          receiptFeatures,
          knownAdmissionIds,
          verifyAdmissionRefs: record !== null,
          errors,
        })

        if (record && binding) {
          if (inputHash !== record.target.stockSha256) {
            errors.push(`aot admission: ${builtReceiptRel} inputHash does not match ${binding.path}`)
          }
          if (executableSha256 !== record.preAdmissionArtifact.executableSha256) {
            errors.push(`aot admission: ${builtReceiptRel} executableSha256 does not match ${binding.path}`)
          }
          if (aotEdits.length !== record.aotEdits) {
            errors.push(
              `aot admission: ${builtReceiptRel} aotEdits count ${aotEdits.length} does not match ${record.aotEdits}`,
            )
          }
          if (patches.length !== record.patches) {
            errors.push(
              `aot admission: ${builtReceiptRel} patches count ${patches.length} does not match ${record.patches}`,
            )
          }
          const canonicalReceiptSha = computeCanonicalPreAdmissionReceiptSha256({
            version: ledger.targetVersion,
            platform,
            inputHash,
            aotEdits,
            hashes,
            patches,
          })
          if (record.preAdmissionArtifact.receiptSha256 !== canonicalReceiptSha) {
            errors.push(
              `aot admission: ${binding.path} preAdmissionArtifact.receiptSha256 does not match canonical pre-admission receipt ${canonicalReceiptSha}`,
            )
          }
          verifyAotAdmissionProvenance({
            root: options.root,
            version: ledger.targetVersion,
            platform,
            inputHash,
            executableSha256,
            ...(candidateCommit ? { sourceCommit: candidateCommit } : {}),
            record,
            recordRelPath: binding.path,
            ledger,
            platformObligations,
            decisionByKey,
            ackContext,
            errors,
          })
        }
      }
    }
  }
}

export function resolveLedgerAotAdmissionBinding(
  ledger: PatchObligationLedger,
  platform: ObligationPlatform,
): AotAdmissionRecordBinding | undefined {
  if (ledger.aotAdmissionRecords?.[platform]) {
    return ledger.aotAdmissionRecords[platform]
  }
  if (ledger.aotAdmissionRecords === undefined && (ledger.targetPlatforms?.length ?? 0) <= 1) {
    return ledger.aotAdmissionRecord
  }
  return undefined
}

export function hasAnyPlatformAcknowledgement(decision: PatchObligationDecision): boolean {
  if (!decision.platformAcknowledgements) return false
  return OBLIGATION_PLATFORMS.some((platform) => decision.platformAcknowledgements?.[platform] !== undefined)
}

export function resolveDecisionAcknowledgement(
  decision: PatchObligationDecision,
  platform?: ObligationPlatform,
  context?: Pick<DecisionDigestContext, "targetKind" | "targetPlatforms">,
): MaintainerAcknowledgement | undefined {
  if (platform !== undefined) {
    if (decision.platformAcknowledgements?.[platform]) {
      return decision.platformAcknowledgements[platform]
    }
    if (hasAnyPlatformAcknowledgement(decision)) {
      return undefined
    }
    if (context?.targetKind === "aot" && (context.targetPlatforms?.length ?? 0) > 1) {
      return undefined
    }
  }
  return decision.maintainerAcknowledgement
}

export function validateRetirementBatch(ledger: PatchObligationLedger, errors: string[]): void {
  const batchRetirements = ledger.decisions.filter(
    (decision) =>
      decision.disposition === "retired" &&
      !decision.maintainerAcknowledgement &&
      !hasAnyPlatformAcknowledgement(decision),
  )
  if (batchRetirements.length === 0) return
  const proposal = ledger.retirementProposal
  if (!proposal) {
    errors.push("retirements: batch retirements require retirementProposal")
    return
  }
  if (!proposal.reason || proposal.evidenceRefs.length === 0) {
    errors.push("retirements: retirementProposal requires a reason and evidenceRefs")
  }
  const acknowledgement = ledger.retirementAcknowledgement
  if (!acknowledgement) {
    errors.push("retirements: proposal awaits sole-maintainer acknowledgement")
    return
  }
  if (!acknowledgement.approvedBy || !acknowledgement.approvedAt) {
    errors.push("retirements: maintainer acknowledgement is incomplete")
  }
  if (acknowledgement.proposalSha256 !== retirementProposalSha256(ledger)) {
    errors.push("retirements: maintainer acknowledgement digest does not match the proposal")
  }
}

export function requirePatchObligationAdmission(
  root: string,
  version: string,
  sourceCommit: string,
  resultFile = join(root, "dist", `patch-obligation-admission-${version}.json`),
): PatchObligationReport {
  const report = verifyPatchObligations({
    root,
    version,
    mode: "admission",
    sourceCommit,
    evidenceDir: join(root, "dist", "patch-obligation-evidence", version),
  })
  mkdirSync(dirname(resultFile), { recursive: true })
  writeFileSync(resultFile, `${JSON.stringify(report, null, 2)}\n`, { mode: 0o644 })
  if (report.status !== "passed") {
    throw new Error(`patch obligation admission blocked:\n${report.errors.map((error) => `- ${error}`).join("\n")}`)
  }
  return report
}

function verifyEvidence(
  options: VerifyPatchObligationsOptions,
  registry: PatchObligationRegistry,
  ledger: PatchObligationLedger,
  receipts: PatchEvidenceReceipt[],
  activeByName: Map<string, PatchEntry>,
  sourceCommit: string | null,
  errors: string[],
): void {
  const stage = loadStageManifest(options.root, options.version)
  if (!stage?.platforms?.length) {
    errors.push(`stage manifest for ${options.version} has no platform hashes`)
    return
  }
  const upstreamHashes = new Map(stage.platforms.map((platform) => [platform.platform, platform.entrypointSha256]))
  const patchedHashes = new Map<string, string>()
  for (const platform of OBLIGATION_PLATFORMS) {
    const path = join(options.root, "staging", options.version, "graph.patched", platform, "cli.js")
    if (!existsSync(path)) errors.push(`patched graph is missing for ${platform}: ${path}`)
    else patchedHashes.set(platform, sha256Hex(readFileSync(path)))
  }

  const decisions = new Map(ledger.decisions.map((decision) => [obligationKey(decision), decision]))
  const validReceipts: PatchEvidenceReceipt[] = []
  for (const receipt of receipts) {
    const platform = receipt && typeof receipt === "object" ? (receipt as { platform?: unknown }).platform : undefined
    const prefix = `receipt ${typeof platform === "string" ? platform : "unknown"}`
    const receiptErrors: string[] = []

    if (!receipt || typeof receipt !== "object" || Array.isArray(receipt)) {
      receiptErrors.push(`${prefix}: expected object`)
    } else {
      if (receipt.schema !== 2) {
        receiptErrors.push(`${prefix}: schema must be 2; regenerate receipt with current runner`)
      }
      if (receipt.targetVersion !== options.version) {
        receiptErrors.push(`${prefix}: stale target ${receipt.targetVersion}`)
      }
      if (receipt.sourceCommit !== sourceCommit) receiptErrors.push(`${prefix}: source commit mismatch`)
      if (receipt.upstreamEntrypointSha256 !== upstreamHashes.get(receipt.platform)) {
        receiptErrors.push(`${prefix}: upstream entrypoint hash mismatch`)
      }
      if (receipt.patchedEntrypointSha256 !== patchedHashes.get(receipt.platform)) {
        receiptErrors.push(`${prefix}: patched entrypoint hash mismatch`)
      }
      if (receipt.outcome !== "passed") receiptErrors.push(`${prefix}: outcome is ${receipt.outcome}`)
      if (!isEvidenceClassValue(receipt.evidenceClass)) {
        receiptErrors.push(`${prefix}: unsupported evidence class ${String(receipt.evidenceClass)}`)
      }

      const selectedPatchEntries = runtimeStringArray(
        receipt.selectedPatchEntries,
        `${prefix}.selectedPatchEntries`,
        receiptErrors,
      )
      if (selectedPatchEntries) {
        for (const name of selectedPatchEntries) {
          const entry = activeByName.get(name)
          if (!entry || !patchPlatforms(entry).includes(receipt.platform)) {
            receiptErrors.push(`${prefix}: selected inactive or wrong-platform patch entry ${name}`)
          }
        }
      }

      const oracleResults = Array.isArray(receipt.oracleResults) ? (receipt.oracleResults as unknown[]) : undefined
      if (!oracleResults) {
        receiptErrors.push(`${prefix}.oracleResults: expected array`)
      } else {
        const resultProjections: Array<{ oracleId: string; outcome: OracleEvidenceResult["outcome"] }> = []
        const resultById = new Map<string, OracleEvidenceResult>()
        for (const [index, value] of oracleResults.entries()) {
          const resultPath = `${prefix}.oracleResults[${index}]`
          if (!value || typeof value !== "object" || Array.isArray(value)) {
            receiptErrors.push(`${resultPath}: expected object`)
            continue
          }
          const record = value as Record<string, unknown>
          const oracleId = record.oracleId
          if (typeof oracleId !== "string" || oracleId.length === 0) {
            receiptErrors.push(`${resultPath}.oracleId: expected non-empty string`)
            continue
          }
          if (resultOutcomeIsValid(record.outcome)) {
            resultProjections.push({ oracleId, outcome: record.outcome })
          }
          if (resultById.has(oracleId)) {
            receiptErrors.push(`${prefix}: duplicate oracle result ${oracleId}`)
            continue
          }

          const resultEvidenceClass = record.evidenceClass
          let resultValid = true
          if (!isEvidenceClassValue(resultEvidenceClass)) {
            receiptErrors.push(`${resultPath}.evidenceClass: unsupported evidence class ${String(resultEvidenceClass)}`)
            resultValid = false
          }

          const resultOutcome = record.outcome
          if (resultOutcome !== "passed" && resultOutcome !== "failed" && resultOutcome !== "skipped") {
            receiptErrors.push(`${resultPath}.outcome: expected passed, failed, or skipped`)
            resultValid = false
          } else if (resultOutcome !== "passed") {
            receiptErrors.push(`${prefix}: oracle ${oracleId} outcome is ${resultOutcome}`)
          }

          const checks = runtimeStringArray(record.checks, `${resultPath}.checks`, receiptErrors)
          if (resultOutcome === "passed" && checks?.length === 0) {
            receiptErrors.push(`${resultPath}.checks: passed result requires at least one check`)
            resultValid = false
          }

          const obligation = registry.obligations.find(({ oracleIds }) => oracleIds.includes(oracleId))
          if (!obligation) {
            receiptErrors.push(`${prefix}: unknown oracle ${oracleId}`)
          } else {
            const decision = decisions.get(obligationKey(obligation))
            if (decision?.disposition === "retired") {
              receiptErrors.push(`${prefix}: retired oracle ${oracleId}`)
            } else if (decision?.disposition === "upstream_equivalent") {
              receiptErrors.push(
                `${prefix}: upstream-equivalent oracle ${oracleId} needs a decision acknowledgement, not a patch receipt`,
              )
            } else if (!obligation.requiredPlatforms.includes(receipt.platform)) {
              receiptErrors.push(`${prefix}: wrong-platform oracle ${oracleId} for ${receipt.platform}`)
            } else if (!decision) {
              receiptErrors.push(`${prefix}: oracle ${oracleId} has no target disposition`)
            }
          }

          if (
            resultValid &&
            isEvidenceClassValue(resultEvidenceClass) &&
            (resultOutcome === "passed" || resultOutcome === "failed" || resultOutcome === "skipped") &&
            checks
          ) {
            resultById.set(oracleId, {
              oracleId,
              evidenceClass: resultEvidenceClass,
              outcome: resultOutcome,
              checks,
            })
          }
        }

        const executedOracleIds = runtimeStringArray(
          receipt.executedOracleIds,
          `${prefix}.executedOracleIds`,
          receiptErrors,
        )
        const skippedOracleIds = runtimeStringArray(
          receipt.skippedOracleIds,
          `${prefix}.skippedOracleIds`,
          receiptErrors,
        )
        const expectedExecuted = resultProjections
          .filter(({ outcome }) => outcome !== "skipped")
          .map(({ oracleId }) => oracleId)
        const expectedSkipped = resultProjections
          .filter(({ outcome }) => outcome === "skipped")
          .map(({ oracleId }) => oracleId)
        if (executedOracleIds && !sameStringSet(executedOracleIds, expectedExecuted)) {
          receiptErrors.push(`${prefix}: executedOracleIds do not match oracleResults`)
        }
        if (skippedOracleIds && !sameStringSet(skippedOracleIds, expectedSkipped)) {
          receiptErrors.push(`${prefix}: skippedOracleIds do not match oracleResults`)
        }
        if (skippedOracleIds && skippedOracleIds.length > 0) {
          receiptErrors.push(`${prefix}: skipped oracles are not admissible`)
        }

        if (receiptErrors.length === 0) {
          validReceipts.push({ ...receipt, oracleResults: [...resultById.values()] })
        }
      }
    }
    errors.push(...receiptErrors)
  }

  for (const obligation of registry.obligations) {
    const key = obligationKey(obligation)
    const decision = decisions.get(key)
    if (!decision || decision.disposition !== "ported") continue
    for (const platform of obligation.requiredPlatforms) {
      const candidates = validReceipts.filter((receipt) => receipt.platform === platform)
      const satisfied = candidates.some((receipt) => {
        const results = new Map(receipt.oracleResults.map((result) => [result.oracleId, result]))
        if (
          !obligation.oracleIds.every((oracle) => {
            const result = results.get(oracle)
            return (
              result?.outcome === "passed" &&
              evidenceRank(result.evidenceClass) >= evidenceRank(obligation.evidenceClass)
            )
          })
        )
          return false
        return (
          decision.disposition !== "ported" ||
          (decision.patchEntries ?? [])
            .filter((name) => patchPlatforms(activeByName.get(name)).includes(platform))
            .every((name) => receipt.selectedPatchEntries.includes(name))
        )
      })
      if (!satisfied) errors.push(`${key}: missing ${obligation.evidenceClass} evidence for ${platform}`)
    }
  }
}

export function allowsLegacyLinux21347DecisionDigest(
  platform: ObligationPlatform | undefined,
  targetVersion: string | undefined,
  decidedAt: string,
): boolean {
  if (platform !== "linux-x64" || targetVersion !== "2.1.347") return false
  if (!/^\d{4}-\d{2}-\d{2}/.test(decidedAt)) return false
  return decidedAt.slice(0, 10) <= "2026-12-22"
}

export function allowsLegacyLinux21347AdmissionRecord(record: AotMaintainerAdmissionRecord): boolean {
  return (
    record.target.platform === "linux-x64" &&
    record.target.version === "2.1.347" &&
    /^\d{4}-\d{2}-\d{2}/.test(record.date) &&
    record.date.slice(0, 10) <= "2026-12-22"
  )
}

export const REQUIRED_AOT_ADMISSION_ACKNOWLEDGEMENTS: ReadonlyArray<{
  id: string
  disposition: string
}> = [
  { id: "a1a", disposition: "accepted_static_pre_construction" },
  { id: "a1b", disposition: "accepted_static_pre_construction" },
  { id: "a1c", disposition: "accepted_offline_boundary" },
  { id: "a2", disposition: "accepted_blocked_scope" },
  { id: "a3", disposition: "accepted_blocked_pre_telemetry" },
  { id: "a4", disposition: "accepted_final_obligation_dispositions" },
]

export const DARWIN_21347_STOCK_SHA256 = "5dc9dac5dede526b8c9fc7b8cceebc3c8b731f0bf705ba59b569897412894e57"
export const DARWIN_21347_PROPOSAL_DOC_PATH = "docs/records/2026-12-25-aot-darwin-admission-proposal.md"
export const PROTECTED_LINUX_21347_ADMISSION_RECORD_PATH = "docs/records/2026-12-22-aot-release-admission.json"

export function expectedDedicatedAotAdmissionRecordPattern(platform: ObligationPlatform): string {
  return platform === "darwin-arm64"
    ? "docs/records/YYYY-MM-DD-aot-darwin-release-admission.json"
    : "docs/records/YYYY-MM-DD-aot-linux-x64-release-admission.json"
}

export function expectedDedicatedAotOracleReceiptPattern(platform: ObligationPlatform): string {
  return platform === "darwin-arm64"
    ? "docs/records/YYYY-MM-DD-aot-darwin-oracle-receipt.json"
    : "docs/records/YYYY-MM-DD-aot-linux-x64-oracle-receipt.json"
}

export function hasSafeCanonicalRepoRelPath(relPath: string): boolean {
  return (
    relPath.length > 0 &&
    !relPath.includes("\0") &&
    !relPath.includes("\\") &&
    !relPath.startsWith("/") &&
    !relPath.startsWith("./") &&
    !relPath.includes("..")
  )
}

export function isDedicatedAotAdmissionRecordRelPath(platform: ObligationPlatform, relPath: string): boolean {
  if (!hasSafeCanonicalRepoRelPath(relPath)) return false
  if (relPath === PROTECTED_LINUX_21347_ADMISSION_RECORD_PATH) return false
  const pattern =
    platform === "darwin-arm64"
      ? /^docs\/records\/\d{4}-\d{2}-\d{2}-aot-darwin-release-admission\.json$/
      : /^docs\/records\/\d{4}-\d{2}-\d{2}-aot-linux-x64-release-admission\.json$/
  return pattern.test(relPath)
}

export function isDedicatedAotOracleReceiptRelPath(platform: ObligationPlatform, relPath: string): boolean {
  if (!hasSafeCanonicalRepoRelPath(relPath)) return false
  const pattern =
    platform === "darwin-arm64"
      ? /^docs\/records\/\d{4}-\d{2}-\d{2}-aot-darwin-oracle-receipt\.json$/
      : /^docs\/records\/\d{4}-\d{2}-\d{2}-aot-linux-x64-oracle-receipt\.json$/
  return pattern.test(relPath)
}

const DARWIN_STATIC_LOCKFILE_CHECK =
  "aot-target-lockfile.test.ts: verified 250-edit darwin-arm64 Mach-O lockfile and 14-feature manifest AST/runtime registrations for all 56 static ported obligations"
const DARWIN_21358_STATIC_LOCKFILE_CHECK =
  "aot-target-lockfile.test.ts: verified 257-edit darwin-arm64 Mach-O lockfile and 14-feature manifest AST/runtime registrations for all 56 static ported obligations"
const DARWIN_KC_ENTRYPOINT_CHECK =
  "aot-darwin-keychain.test.ts: entrypoint_guard, empty CLAUDE_CODE_KEYCHAIN_PATH, and missing-bridge mode-3 fail closed"
const DARWIN_KC_PREFETCH_CHECK =
  "aot-darwin-keychain.test.ts: disable_default_prefetch suppresses default-Keychain lookups across explicit, materialized, and FD modes"
const DARWIN_KC_STORAGE_CHECK =
  "aot-darwin-keychain.test.ts: storage_bridge OAuth isolation, slow overlapping native mutate, and propagate_write_failures"
const DARWIN_KC_LEGACY_CHECK =
  "aot-darwin-keychain.test.ts: legacy API-key sync/async read, write, -p x-api-key dispatch, delete, and outer delete error propagation"
const DARWIN_KC_DOCTOR_CHECK =
  "aot-darwin-keychain.test.ts: doctor_probe checks only selected Keychain and reports unavailable in materialized/FD modes"
const DARWIN_KC_EVAL_CHECK =
  "aot-darwin-keychain.test.ts: real claude plugin eval parent and FD-isolated child authenticate strictly from selected Keychain"
const DARWIN_PRIVACY_NATIVE_CHECK =
  "aot-darwin-privacy.test.ts: native Tier-2 + Tier-1 machine-code edits suppress raw API body OTel, assistant response OTel, and telemetry queues without preload"
const DARWIN_PRIVACY_TUI_CHECK =
  "aot-darwin-privacy.test.ts: interactive rendered PTY/TUI turn and /exit emit zero OTel, raw API body files, or telemetry spools"
const DARWIN_FUNC_INTERRUPT_CHECK =
  "aot-darwin-functional.test.ts: native-interrupt preserves Escape handoff and prevents double Ctrl+C background kills"
const DARWIN_FUNC_TOOLS_CHECK =
  "aot-darwin-functional.test.ts: native-tools-policy and packaged Mods uncap AskUserQuestion (6-question TUI batch), open channel gates, and register /later"
const DARWIN_FUNC_PROMPT_PRIVACY_CHECK =
  "aot-darwin-functional.test.ts: native-prompt-privacy gates GrowthBook served WebSearch text strictly on CLAUDE_CODE_ALLOW_SERVED_TOOL_TEXT=1 and verifies project_thread_author Mach-O literal"
const DARWIN_FUNC_PICKER_EFFORT_CHECK =
  "aot-darwin-functional.test.ts: native-picker-effort enables Opus 4.6 ultracode fallback, custom model slots 2..10, and model-effort-capabilities Mod"
const DARWIN_FUNC_MODEL_EFFORT_UI_CHECK =
  "aot-darwin-functional.test.ts: model-effort-ui isolates per-model session effort, guards CLI --effort, scopes slider non-persistently, and reports effort echoes"
const DARWIN_FUNC_STATUSLINE_CHECK =
  "aot-darwin-functional.test.ts: statusline-footer-control emits permission_mode and flat effort_level across mode cycling and null on non-effort models"
const DARWIN_FUNC_AGENT_HISTORY_CHECK =
  "aot-darwin-functional.test.ts: native-agent-history preserves subagent Read toolUseResult and REPL/virtual rows across interactive PTY session forks"
const DARWIN_FUNC_THINKING_CHECK =
  "aot-darwin-functional.test.ts: thinking-display defaults interactive sessions to summarized, renders expanded multiline blocks without blank glyphs, and flushes Read summary boundaries"
const DARWIN_FUNC_WEBSEARCH_CHECK =
  "aot-darwin-functional.test.ts: CLAUDE_CODE_WEB_SEARCH_MODEL routes WebSearch side query to explicit and alias models while preserving main turn model"
const DARWIN_FUNC_ACCOUNT_EMAIL_CHECK =
  "aot-darwin-functional.test.ts: account-email-context omits core userEmail across fresh, child, explicit, and resumed turns while preserving login state"
const DARWIN_FUNC_ABLATION_CHECK =
  "aot-darwin-functional.test.ts: local-prompt-ablation preserves CLAUDE_CODE_REMOVE_PROMPT_STRINGS deletion and establishes [] local admission when unset"
const DARWIN_FUNC_ROUTING_MODS_CHECK =
  "aot-darwin-functional.test.ts: per-model-endpoint, per-model-context-window, signature-block-custom-endpoint, resume-1m-model-defaults, system-prompt-section-overrides, and native AGENTS.md ordering verified on Darwin Mach-O"

export const DARWIN_21347_REQUIRED_ORACLE_CHECKS: Readonly<Record<string, readonly string[]>> = {
  "account-email-context/no-model-context-email": [DARWIN_FUNC_ACCOUNT_EMAIL_CHECK],
  "anti-trace/disable-raw-api-body-otel": [
    DARWIN_STATIC_LOCKFILE_CHECK,
    DARWIN_PRIVACY_NATIVE_CHECK,
    DARWIN_PRIVACY_TUI_CHECK,
  ],
  "anti-trace/neutralize-project-thread-author-marker": [
    DARWIN_STATIC_LOCKFILE_CHECK,
    DARWIN_FUNC_PROMPT_PRIVACY_CHECK,
  ],
  "anti-trace/require-explicit-assistant-response-otel": [
    DARWIN_STATIC_LOCKFILE_CHECK,
    DARWIN_PRIVACY_NATIVE_CHECK,
    DARWIN_PRIVACY_TUI_CHECK,
  ],
  "anti-trace/require-local-opt-in-for-served-tool-text": [
    DARWIN_STATIC_LOCKFILE_CHECK,
    DARWIN_FUNC_PROMPT_PRIVACY_CHECK,
  ],
  "ask-user-question-unlimited/ask-user-question-extended-description": [
    DARWIN_STATIC_LOCKFILE_CHECK,
    DARWIN_FUNC_TOOLS_CHECK,
  ],
  "ask-user-question-unlimited/ask-user-question-remove-extended-question-cap": [
    DARWIN_STATIC_LOCKFILE_CHECK,
    DARWIN_FUNC_TOOLS_CHECK,
  ],
  "ask-user-question-unlimited/ask-user-question-remove-standard-question-cap": [
    DARWIN_STATIC_LOCKFILE_CHECK,
    DARWIN_FUNC_TOOLS_CHECK,
  ],
  "ask-user-question-unlimited/ask-user-question-standard-host-description": [
    DARWIN_STATIC_LOCKFILE_CHECK,
    DARWIN_FUNC_TOOLS_CHECK,
  ],
  "ask-user-question-unlimited/ask-user-question-standard-sdk-description": [
    DARWIN_STATIC_LOCKFILE_CHECK,
    DARWIN_FUNC_TOOLS_CHECK,
  ],
  "ask-user-question-unlimited/ask-user-question-tool-description": [
    DARWIN_STATIC_LOCKFILE_CHECK,
    DARWIN_FUNC_TOOLS_CHECK,
  ],
  "ask-user-question-unlimited/ask-user-question-tool-prompt": [DARWIN_STATIC_LOCKFILE_CHECK, DARWIN_FUNC_TOOLS_CHECK],
  "ask-user-question-unlimited/unbounded-coherent-question-batch": [DARWIN_FUNC_TOOLS_CHECK],
  "channel-access/ask-user-question-channels-gate-askuser": [DARWIN_STATIC_LOCKFILE_CHECK, DARWIN_FUNC_TOOLS_CHECK],
  "channel-access/channels-feature-gate": [DARWIN_STATIC_LOCKFILE_CHECK, DARWIN_FUNC_TOOLS_CHECK],
  "channel-access/channels-provider-gate": [DARWIN_STATIC_LOCKFILE_CHECK, DARWIN_FUNC_TOOLS_CHECK],
  "custom-model-slots/append-second-custom-model-option": [
    DARWIN_STATIC_LOCKFILE_CHECK,
    DARWIN_FUNC_PICKER_EFFORT_CHECK,
  ],
  "custom-model-slots/custom-model-slot-applied-effort": [
    DARWIN_STATIC_LOCKFILE_CHECK,
    DARWIN_FUNC_PICKER_EFFORT_CHECK,
  ],
  "custom-model-slots/custom-model-slot-capabilities": [DARWIN_STATIC_LOCKFILE_CHECK, DARWIN_FUNC_PICKER_EFFORT_CHECK],
  "custom-model-slots/custom-model-slot-default-effort": [
    DARWIN_STATIC_LOCKFILE_CHECK,
    DARWIN_FUNC_PICKER_EFFORT_CHECK,
  ],
  "custom-model-slots/recognize-second-custom-model-option": [
    DARWIN_STATIC_LOCKFILE_CHECK,
    DARWIN_FUNC_PICKER_EFFORT_CHECK,
  ],
  "custom-model-slots/validate-second-custom-model-option-without-probe": [
    DARWIN_STATIC_LOCKFILE_CHECK,
    DARWIN_FUNC_PICKER_EFFORT_CHECK,
  ],
  "disable-background-agent-kill-on-global-interrupt/foreground-agent-handoff-before-cancel": [
    DARWIN_STATIC_LOCKFILE_CHECK,
    DARWIN_FUNC_INTERRUPT_CHECK,
  ],
  "disable-background-agent-kill-on-global-interrupt/global-interrupt-cancel-only": [
    DARWIN_STATIC_LOCKFILE_CHECK,
    DARWIN_FUNC_INTERRUPT_CHECK,
  ],
  "explicit-macos-keychain/explicit-macos-keychain-disable-default-prefetch": [DARWIN_KC_PREFETCH_CHECK],
  "explicit-macos-keychain/explicit-macos-keychain-doctor-probe": [DARWIN_KC_DOCTOR_CHECK],
  "explicit-macos-keychain/explicit-macos-keychain-entrypoint-guard": [DARWIN_KC_ENTRYPOINT_CHECK],
  "explicit-macos-keychain/explicit-macos-keychain-legacy-api-key-async-read": [DARWIN_KC_LEGACY_CHECK],
  "explicit-macos-keychain/explicit-macos-keychain-legacy-api-key-delete": [DARWIN_KC_LEGACY_CHECK],
  "explicit-macos-keychain/explicit-macos-keychain-legacy-api-key-sync-read": [DARWIN_KC_LEGACY_CHECK],
  "explicit-macos-keychain/explicit-macos-keychain-legacy-api-key-write": [DARWIN_KC_LEGACY_CHECK],
  "explicit-macos-keychain/explicit-macos-keychain-plugin-eval": [DARWIN_KC_EVAL_CHECK],
  "explicit-macos-keychain/explicit-macos-keychain-plugin-eval-child": [DARWIN_KC_EVAL_CHECK],
  "explicit-macos-keychain/explicit-macos-keychain-propagate-legacy-delete-failures": [DARWIN_KC_LEGACY_CHECK],
  "explicit-macos-keychain/explicit-macos-keychain-propagate-write-failures": [DARWIN_KC_STORAGE_CHECK],
  "explicit-macos-keychain/explicit-macos-keychain-storage-bridge": [DARWIN_KC_STORAGE_CHECK],
  "file-read-path-context/read-result-path-context": [DARWIN_STATIC_LOCKFILE_CHECK],
  "file-read-path-context/read-result-path-image": [DARWIN_STATIC_LOCKFILE_CHECK],
  "file-read-path-context/read-result-path-notebook": [DARWIN_STATIC_LOCKFILE_CHECK],
  "file-read-path-context/read-result-path-parts": [DARWIN_STATIC_LOCKFILE_CHECK],
  "file-read-path-context/read-result-path-pdf": [DARWIN_STATIC_LOCKFILE_CHECK],
  "file-read-path-context/read-result-path-text": [DARWIN_STATIC_LOCKFILE_CHECK],
  "later-command/later-command-suggestion-metadata": [DARWIN_STATIC_LOCKFILE_CHECK, DARWIN_FUNC_TOOLS_CHECK],
  "local-prompt-ablation/local-source-admission": [DARWIN_FUNC_ABLATION_CHECK],
  "local-prompt-ablation/telemetry-unreachable": [DARWIN_PRIVACY_NATIVE_CHECK, DARWIN_PRIVACY_TUI_CHECK],
  "model-effort-ui/inline-echo": [DARWIN_FUNC_MODEL_EFFORT_UI_CHECK],
  "model-effort-ui/model-echo": [DARWIN_FUNC_MODEL_EFFORT_UI_CHECK],
  "model-effort-ui/model-effort-current": [DARWIN_FUNC_MODEL_EFFORT_UI_CHECK],
  "model-effort-ui/model-import": [DARWIN_STATIC_LOCKFILE_CHECK, DARWIN_FUNC_MODEL_EFFORT_UI_CHECK],
  "model-effort-ui/slider-guard": [DARWIN_FUNC_MODEL_EFFORT_UI_CHECK],
  "model-effort-ui/slider-import": [DARWIN_STATIC_LOCKFILE_CHECK, DARWIN_FUNC_MODEL_EFFORT_UI_CHECK],
  "model-effort-ui/slider-initial": [DARWIN_FUNC_MODEL_EFFORT_UI_CHECK],
  "model-effort-ui/slider-scope": [DARWIN_FUNC_MODEL_EFFORT_UI_CHECK],
  "per-model-context-window/resolve-model-specific-context-window": [
    DARWIN_STATIC_LOCKFILE_CHECK,
    DARWIN_FUNC_ROUTING_MODS_CHECK,
  ],
  "per-model-endpoint/disable-default-base-url-guard": [DARWIN_STATIC_LOCKFILE_CHECK, DARWIN_FUNC_ROUTING_MODS_CHECK],
  "per-model-endpoint/inject-per-model-into-beta-count-tokens": [
    DARWIN_STATIC_LOCKFILE_CHECK,
    DARWIN_FUNC_ROUTING_MODS_CHECK,
  ],
  "per-model-endpoint/inject-per-model-into-beta-create": [
    DARWIN_STATIC_LOCKFILE_CHECK,
    DARWIN_FUNC_ROUTING_MODS_CHECK,
  ],
  "per-model-endpoint/inject-per-model-into-nonbeta-count-tokens": [
    DARWIN_STATIC_LOCKFILE_CHECK,
    DARWIN_FUNC_ROUTING_MODS_CHECK,
  ],
  "per-model-endpoint/inject-per-model-into-nonbeta-create": [
    DARWIN_STATIC_LOCKFILE_CHECK,
    DARWIN_FUNC_ROUTING_MODS_CHECK,
  ],
  "resume-1m-model-defaults/resume-detects-default-1m-after-alias-resolution": [
    DARWIN_STATIC_LOCKFILE_CHECK,
    DARWIN_FUNC_ROUTING_MODS_CHECK,
  ],
  "signature-block-custom-endpoint/strip-signatures-for-custom-base-url": [
    DARWIN_STATIC_LOCKFILE_CHECK,
    DARWIN_FUNC_ROUTING_MODS_CHECK,
  ],
  "statusline-footer-control/statusline-footer-control-command-length-mount": [
    DARWIN_STATIC_LOCKFILE_CHECK,
    DARWIN_FUNC_STATUSLINE_CHECK,
  ],
  "statusline-footer-control/statusline-footer-control-command-length-update": [
    DARWIN_STATIC_LOCKFILE_CHECK,
    DARWIN_FUNC_STATUSLINE_CHECK,
  ],
  "statusline-footer-control/statusline-json-effort-level": [
    DARWIN_STATIC_LOCKFILE_CHECK,
    DARWIN_FUNC_STATUSLINE_CHECK,
  ],
  "statusline-footer-control/statusline-json-permission-mode": [
    DARWIN_STATIC_LOCKFILE_CHECK,
    DARWIN_FUNC_STATUSLINE_CHECK,
  ],
  "subagent-preserve-tool-results/subagent-preserve-tool-results": [
    DARWIN_STATIC_LOCKFILE_CHECK,
    DARWIN_FUNC_AGENT_HISTORY_CHECK,
  ],
  "system-prompt-section-overrides/system-prompt-section-override-bridge": [
    DARWIN_STATIC_LOCKFILE_CHECK,
    DARWIN_FUNC_ROUTING_MODS_CHECK,
  ],
  "thinking-display/thinking-display-interactive-default": [DARWIN_FUNC_THINKING_CHECK],
  "thinking-display/thinking-preserve-summary-boundaries": [DARWIN_FUNC_THINKING_CHECK],
  "thinking-display/thinking-render-blocks": [DARWIN_STATIC_LOCKFILE_CHECK, DARWIN_FUNC_THINKING_CHECK],
  "thinking-display/thinking-render-expanded": [DARWIN_STATIC_LOCKFILE_CHECK, DARWIN_FUNC_THINKING_CHECK],
  "thinking-display/thinking-render-live-complete": [DARWIN_STATIC_LOCKFILE_CHECK, DARWIN_FUNC_THINKING_CHECK],
  "transcript-preserve-repl-history/transcript-preserve-repl-history": [
    DARWIN_STATIC_LOCKFILE_CHECK,
    DARWIN_FUNC_AGENT_HISTORY_CHECK,
  ],
  "ultracode-opus46-max/ultracode-capability-max-fallback": [
    DARWIN_STATIC_LOCKFILE_CHECK,
    DARWIN_FUNC_PICKER_EFFORT_CHECK,
  ],
  "ultracode-opus46-max/ultracode-help-menu-max-fallback": [
    DARWIN_STATIC_LOCKFILE_CHECK,
    DARWIN_FUNC_PICKER_EFFORT_CHECK,
  ],
  "ultracode-opus46-max/ultracode-model-picker-max-fallback": [
    DARWIN_STATIC_LOCKFILE_CHECK,
    DARWIN_FUNC_PICKER_EFFORT_CHECK,
  ],
  "ultracode-opus46-max/ultracode-model-picker-persist-max-fallback": [
    DARWIN_STATIC_LOCKFILE_CHECK,
    DARWIN_FUNC_PICKER_EFFORT_CHECK,
  ],
  "ultracode-opus46-max/ultracode-thin-client-usage-max-fallback": [
    DARWIN_STATIC_LOCKFILE_CHECK,
    DARWIN_FUNC_PICKER_EFFORT_CHECK,
  ],
  "ultracode-opus46-max/ultracode-usage-hint-max-fallback": [
    DARWIN_STATIC_LOCKFILE_CHECK,
    DARWIN_FUNC_PICKER_EFFORT_CHECK,
  ],
  "ultracode-opus46-max/ultracode-valid-options-max-fallback": [
    DARWIN_STATIC_LOCKFILE_CHECK,
    DARWIN_FUNC_PICKER_EFFORT_CHECK,
  ],
  "web-search-model/independent-search-model": [DARWIN_FUNC_WEBSEARCH_CHECK],
}

// The SDK now hydrates sessions in native code. Its real-OS check is mandatory for this target.
export const DARWIN_21358_REQUIRED_ORACLE_CHECKS: Readonly<Record<string, readonly string[]>> = {
  ...Object.fromEntries(
    Object.entries(DARWIN_21347_REQUIRED_ORACLE_CHECKS).map(([oracleId, checks]) => [
      oracleId,
      checks.map((check) => (check === DARWIN_STATIC_LOCKFILE_CHECK ? DARWIN_21358_STATIC_LOCKFILE_CHECK : check)),
    ]),
  ),
  "explicit-macos-keychain/explicit-macos-keychain-session-store-resume": [
    "aot-darwin-keychain.test.ts: compiled 2.1.358 Agent SDK query() SessionStore.load()/listSessions() hydration against empty ephemeral config dirs isolates selected Keychain with zero plaintext materialization or bare security calls",
  ],
}

export type ApprovedDarwinProposalDecision = {
  key: string
  disposition: Disposition
  knownLoss?: string
  evidenceRefs: string[]
  decisionSha256: string
}

export type ParsedApprovedDarwin21347Proposal = {
  acknowledgements: Map<string, AotMaintainerAdmissionAcknowledgement>
  decisions: Map<string, ApprovedDarwinProposalDecision>
}

function splitMarkdownTableRow(line: string): string[] {
  const trimmed = line.trim()
  if (!trimmed.startsWith("|") || !trimmed.endsWith("|")) {
    throw new Error(`invalid markdown table row: ${line}`)
  }
  const inner = trimmed.slice(1, -1)
  return inner.split(/(?<!\\)\|/).map((cell) => cell.trim().replaceAll("\\|", "|"))
}

function unwrapBackticks(value: string, label: string): string {
  const match = /^`([^`]+)`$/.exec(value.trim())
  if (!match?.[1]) {
    throw new Error(`expected backticked ${label}, got "${value}"`)
  }
  return match[1]
}

export function parseApprovedDarwin21347ProposalMarkdown(markdown: string): ParsedApprovedDarwin21347Proposal {
  const acknowledgements = new Map<string, AotMaintainerAdmissionAcknowledgement>()
  const decisions = new Map<string, ApprovedDarwinProposalDecision>()
  let section: "none" | "artifact-acks" | "decisions" = "none"
  let tableMode: "none" | "artifact-acks" | "disposition" | "known-loss" = "none"

  for (const rawLine of markdown.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (line.startsWith("## ")) {
      tableMode = "none"
      if (line.startsWith("## Proposed artifact admission acknowledgements")) {
        section = "artifact-acks"
      } else if (line.startsWith("## Proposed `darwin-arm64` decision acknowledgements")) {
        section = "decisions"
      } else {
        section = "none"
      }
      continue
    }
    if (line.startsWith("### ")) {
      tableMode = "none"
      continue
    }
    if (!line.startsWith("|")) continue

    const cells = splitMarkdownTableRow(line)
    if (cells.every((cell) => /^:?-+:?$/.test(cell))) {
      continue
    }
    if (section === "artifact-acks") {
      if (cells.length !== 3) {
        throw new Error(`expected 3 columns in artifact acknowledgement table, got ${cells.length}`)
      }
      if (cells[0] === "ID" && cells[1] === "Disposition" && cells[2] === "Scope") {
        tableMode = "artifact-acks"
        continue
      }
      if (tableMode !== "artifact-acks") continue
      const id = unwrapBackticks(cells[0] ?? "", "acknowledgement id")
      const disposition = unwrapBackticks(cells[1] ?? "", "acknowledgement disposition")
      const scope = (cells[2] ?? "").trim()
      if (scope.length === 0) {
        throw new Error(`empty artifact acknowledgement scope for ${id}`)
      }
      if (acknowledgements.has(id)) {
        throw new Error(`duplicate artifact acknowledgement ${id} in proposal markdown`)
      }
      acknowledgements.set(id, { id, disposition, scope })
      continue
    }

    if (section === "decisions") {
      if (cells.length !== 4) {
        throw new Error(`expected 4 columns in Darwin decision proposal table, got ${cells.length}`)
      }
      if (cells[0] === "Obligation" && cells[1] === "Proposed disposition") {
        tableMode = "disposition"
        continue
      }
      if (cells[0] === "Obligation" && cells[1] === "Known loss") {
        tableMode = "known-loss"
        continue
      }
      if (tableMode !== "disposition" && tableMode !== "known-loss") continue

      const key = unwrapBackticks(cells[0] ?? "", "obligation key")
      if (!AOT_OBLIGATION_ID_RE.test(key)) {
        throw new Error(`invalid obligation key "${key}" in proposal markdown`)
      }
      let disposition: Disposition
      let knownLoss: string | undefined
      if (tableMode === "known-loss") {
        disposition = "ported"
        knownLoss = (cells[1] ?? "").trim()
        if (!knownLoss) {
          throw new Error(`empty knownLoss for ${key} in proposal markdown`)
        }
      } else {
        const rawDisp = unwrapBackticks(cells[1] ?? "", "proposed disposition")
        if (rawDisp !== "ported" && rawDisp !== "upstream_equivalent" && rawDisp !== "retired") {
          throw new Error(`invalid proposed disposition "${rawDisp}" for ${key}`)
        }
        disposition = rawDisp
      }
      const evidenceCell = cells[2] ?? ""
      const evidenceRefs = [...evidenceCell.matchAll(/`([^`]+)`/g)].map((m) => m[1] ?? "").filter(Boolean)
      if (evidenceRefs.length === 0) {
        throw new Error(`missing evidenceRefs for ${key} in proposal markdown`)
      }
      const decisionSha = unwrapBackticks(cells[3] ?? "", "decisionSha256")
      if (!/^[0-9a-f]{64}$/.test(decisionSha)) {
        throw new Error(`invalid decisionSha256 "${decisionSha}" for ${key}`)
      }
      if (decisions.has(key)) {
        throw new Error(`duplicate Darwin decision "${key}" in proposal markdown`)
      }
      decisions.set(key, {
        key,
        disposition,
        ...(knownLoss !== undefined ? { knownLoss } : {}),
        evidenceRefs,
        decisionSha256: decisionSha,
      })
    }
  }

  if (acknowledgements.size !== REQUIRED_AOT_ADMISSION_ACKNOWLEDGEMENTS.length) {
    throw new Error(
      `expected ${REQUIRED_AOT_ADMISSION_ACKNOWLEDGEMENTS.length} artifact acknowledgements in proposal markdown, got ${acknowledgements.size}`,
    )
  }
  if (decisions.size !== 47) {
    throw new Error(`expected 47 Darwin decision acknowledgements in proposal markdown, got ${decisions.size}`)
  }
  return { acknowledgements, decisions }
}

export function isPlaceholderMaintainerIdentity(value: string): boolean {
  const trimmed = value.trim()
  if (trimmed.length === 0) return true
  return /(?:^|[-_\s])(?:pending|placeholder|todo|tbd|unsigned|draft|unapproved|agent|claude|codex|antigravity)(?:$|[-_\s])/i.test(
    trimmed,
  )
}

export function validateAcknowledgement(
  key: string,
  decision: PatchObligationDecision,
  errors: string[],
  platform?: ObligationPlatform,
  context?: DecisionDigestContext,
): void {
  const acknowledgement = resolveDecisionAcknowledgement(decision, platform, context)
  if (!acknowledgement) {
    errors.push(
      platform !== undefined && context?.targetKind === "aot"
        ? `${key}: non-ported disposition requires maintainerAcknowledgement for ${platform}`
        : `${key}: non-ported disposition requires maintainerAcknowledgement`,
    )
    return
  }
  if (!acknowledgement.decidedBy || !acknowledgement.decidedAt || !acknowledgement.reason) {
    errors.push(`${key}: maintainer acknowledgement is incomplete`)
  } else if (isPlaceholderMaintainerIdentity(acknowledgement.decidedBy)) {
    errors.push(
      `${key}: maintainer acknowledgement decidedBy "${acknowledgement.decidedBy}" is a placeholder or non-maintainer identity`,
    )
  }
  if (acknowledgement.evidenceRefs.length === 0) errors.push(`${key}: maintainer acknowledgement needs evidenceRefs`)
  if (context?.targetKind === "aot" && platform !== undefined) {
    const expectedV2 = aotPlatformDecisionSha256(decision, platform, {
      targetVersion: context.targetVersion ?? "",
      evidenceRefs: acknowledgement.evidenceRefs,
    })
    const matchesV2 = acknowledgement.decisionSha256 === expectedV2
    const matchesLegacyLinux =
      allowsLegacyLinux21347DecisionDigest(platform, context.targetVersion, acknowledgement.decidedAt) &&
      acknowledgement.decisionSha256 === legacyDecisionSha256(decision, platform)
    if (!matchesV2 && !matchesLegacyLinux) {
      errors.push(`${key}: maintainer acknowledgement digest does not match the decision`)
    }
    return
  }
  if (acknowledgement.decisionSha256 !== legacyDecisionSha256(decision, platform)) {
    errors.push(`${key}: maintainer acknowledgement digest does not match the decision`)
  }
}

export function legacyDecisionSha256(decision: PatchObligationDecision, platform?: ObligationPlatform): string {
  const realizations =
    platform !== undefined && decision.realizations !== undefined
      ? decision.realizations
          .filter((realization) => realization.platforms.includes(platform))
          .map((realization) => ({ ...realization, platforms: [platform] }))
      : (decision.realizations ?? [])
  const canonical =
    decision.realizations !== undefined || decision.knownLoss !== undefined
      ? JSON.stringify({
          familyId: decision.familyId,
          invariantId: decision.invariantId,
          disposition: decision.disposition,
          realizations,
          ...(decision.knownLoss !== undefined ? { knownLoss: decision.knownLoss } : {}),
        })
      : JSON.stringify({
          familyId: decision.familyId,
          invariantId: decision.invariantId,
          disposition: decision.disposition,
          patchEntries: decision.patchEntries ?? [],
        })
  return sha256Hex(Buffer.from(canonical))
}

export function aotPlatformDecisionSha256(
  decision: PatchObligationDecision,
  platform: ObligationPlatform,
  context: { targetVersion: string; evidenceRefs: readonly string[] },
): string {
  const realizations = (decision.realizations ?? [])
    .filter((realization) => realization.platforms.includes(platform))
    .map((realization) => ({ ...realization, platforms: [platform] }))
  const canonical = JSON.stringify({
    schema: 2,
    targetKind: "aot",
    targetVersion: context.targetVersion,
    platform,
    familyId: decision.familyId,
    invariantId: decision.invariantId,
    disposition: decision.disposition,
    realizations,
    ...(decision.knownLoss !== undefined ? { knownLoss: decision.knownLoss } : {}),
    evidenceRefs: [...context.evidenceRefs],
  })
  return sha256Hex(Buffer.from(canonical))
}

export function decisionSha256(
  decision: PatchObligationDecision,
  platform?: ObligationPlatform,
  context?: DecisionDigestContext,
): string {
  if (context?.targetKind === "aot" && platform !== undefined) {
    const evidenceRefs =
      context.evidenceRefs ??
      decision.platformAcknowledgements?.[platform]?.evidenceRefs ??
      decision.maintainerAcknowledgement?.evidenceRefs ??
      []
    return aotPlatformDecisionSha256(decision, platform, {
      targetVersion: context.targetVersion ?? "",
      evidenceRefs,
    })
  }
  return legacyDecisionSha256(decision, platform)
}

export function computeCanonicalPreAdmissionReceiptSha256(input: {
  version: string
  platform: ObligationPlatform
  inputHash: string
  aotEdits: AotEditRecord[]
  hashes: Record<string, string>
  patches: unknown[]
  orderedFileKeys?: readonly string[]
}): string {
  const orderedHashes: Record<string, string> = {}
  const claudeHash = input.hashes.claude
  if (typeof claudeHash === "string") {
    orderedHashes.claude = claudeHash
  }
  for (const key of input.orderedFileKeys ?? []) {
    const val = input.hashes[key]
    if (typeof val === "string" && !Object.hasOwn(orderedHashes, key)) {
      orderedHashes[key] = val
    }
  }
  for (const [key, value] of Object.entries(input.hashes)) {
    if (!Object.hasOwn(orderedHashes, key)) {
      orderedHashes[key] = value
    }
  }
  const preAdmissionReceipt = {
    version: input.version,
    platform: input.platform,
    releaseEligible: false,
    inputHash: input.inputHash,
    aotEdits: input.aotEdits,
    hashes: orderedHashes,
    patches: input.patches,
  }
  return sha256Hex(Buffer.from(`${JSON.stringify(preAdmissionReceipt, null, 2)}\n`, "utf8"))
}

export function parseAotMaintainerAdmissionRecord(value: unknown, path: string): AotMaintainerAdmissionRecord {
  const record = requiredRecord(value, path)
  if (record.schemaVersion !== 1) throw new Error(`${path}: schemaVersion must be 1`)
  if (record.kind !== "aot-maintainer-admission-acknowledgement") {
    throw new Error(`${path}: unexpected kind ${String(record.kind)}`)
  }
  const date = requiredString(record.date, `${path}: missing date`)
  let sourceCommit: string | undefined
  if (record.sourceCommit !== undefined) {
    sourceCommit = requiredString(record.sourceCommit, `${path}.sourceCommit`)
    if (!/^[0-9a-f]{40}$/.test(sourceCommit)) {
      throw new Error(`${path}.sourceCommit: expected 40-char lowercase hex commit SHA`)
    }
  }
  const sourceTreeSha256 =
    record.sourceTreeSha256 === undefined
      ? undefined
      : sha256String(record.sourceTreeSha256, `${path}.sourceTreeSha256`)
  const target = requiredRecord(record.target, `${path}.target`)
  const targetVersion = requiredString(target.version, `${path}.target.version`)
  const targetPlatform = platform(target.platform, `${path}.target.platform`)
  const stockSha256 = sha256String(target.stockSha256, `${path}.target.stockSha256`)

  const pre = requiredRecord(record.preAdmissionArtifact, `${path}.preAdmissionArtifact`)
  const executableSha256 = sha256String(pre.executableSha256, `${path}.preAdmissionArtifact.executableSha256`)
  const receiptSha256 = sha256String(pre.receiptSha256, `${path}.preAdmissionArtifact.receiptSha256`)

  const oracleReceipt =
    record.oracleReceipt === undefined
      ? undefined
      : parseAotAdmissionRecordBinding(record.oracleReceipt, `${path}.oracleReceipt`)

  let evidenceDigests: Record<string, string> | undefined
  if (record.evidenceDigests !== undefined) {
    const rawDigests = requiredRecord(record.evidenceDigests, `${path}.evidenceDigests`)
    evidenceDigests = {}
    for (const [refPath, digest] of Object.entries(rawDigests)) {
      if (refPath.length === 0) throw new Error(`${path}.evidenceDigests: empty file path key`)
      evidenceDigests[refPath] = sha256String(digest, `${path}.evidenceDigests[${refPath}]`)
    }
  }

  if (typeof record.aotEdits !== "number" || !Number.isSafeInteger(record.aotEdits) || record.aotEdits <= 0) {
    throw new Error(`${path}.aotEdits: expected positive integer`)
  }
  if (typeof record.patches !== "number" || !Number.isSafeInteger(record.patches) || record.patches <= 0) {
    throw new Error(`${path}.patches: expected positive integer`)
  }

  const rawAcks = requiredArray(record.acknowledgements, `${path}.acknowledgements`)
  if (rawAcks.length === 0) throw new Error(`${path}.acknowledgements: expected non-empty array`)
  const seenAckIds = new Set<string>()
  const acknowledgements: AotMaintainerAdmissionAcknowledgement[] = []
  for (const [index, entry] of rawAcks.entries()) {
    if (
      !isPlainRecord(entry) ||
      typeof entry.id !== "string" ||
      entry.id.length === 0 ||
      typeof entry.scope !== "string" ||
      entry.scope.length === 0 ||
      typeof entry.disposition !== "string" ||
      entry.disposition.length === 0
    ) {
      throw new Error(`${path}.acknowledgements[${index}]: invalid entry`)
    }
    if (seenAckIds.has(entry.id)) throw new Error(`${path}.acknowledgements: duplicate id ${entry.id}`)
    seenAckIds.add(entry.id)
    acknowledgements.push({ id: entry.id, scope: entry.scope, disposition: entry.disposition })
  }

  const evidenceRecords = stringArray(record.evidenceRecords, `${path}.evidenceRecords`, true)

  return {
    schemaVersion: 1,
    kind: "aot-maintainer-admission-acknowledgement",
    date,
    ...(sourceCommit !== undefined ? { sourceCommit } : {}),
    ...(sourceTreeSha256 !== undefined ? { sourceTreeSha256 } : {}),
    target: {
      version: targetVersion,
      platform: targetPlatform,
      stockSha256,
    },
    preAdmissionArtifact: {
      executableSha256,
      receiptSha256,
    },
    ...(oracleReceipt !== undefined ? { oracleReceipt } : {}),
    ...(evidenceDigests !== undefined ? { evidenceDigests } : {}),
    aotEdits: record.aotEdits,
    patches: record.patches,
    acknowledgements,
    evidenceRecords,
  }
}

export function loadAotMaintainerAdmissionRecord(
  root: string,
  relativePath: string,
  expectedSha256?: string,
): LoadedAotMaintainerAdmission {
  const fullPath = join(root, relativePath)
  if (!existsSync(fullPath) || !lstatSync(fullPath).isFile()) {
    throw new Error(`missing AOT maintainer admission record: ${relativePath}`)
  }
  const bytes = readFileSync(fullPath)
  const sha256 = sha256Hex(bytes)
  if (expectedSha256 !== undefined && sha256 !== expectedSha256) {
    throw new Error(
      `AOT maintainer admission SHA-256 mismatch for ${relativePath}: expected ${expectedSha256}, got ${sha256}`,
    )
  }
  const parsed = JSON.parse(bytes.toString("utf8")) as unknown
  return {
    record: parseAotMaintainerAdmissionRecord(parsed, relativePath),
    sha256,
  }
}

export function validateAotEditsInventory(edits: AotEditRecord[], errors: string[]): Map<string, AotEditRecord> {
  const byName = new Map<string, AotEditRecord>()
  if (!Array.isArray(edits) || edits.length === 0) {
    errors.push("aotEdits: expected non-empty edit inventory")
    return byName
  }
  const intervals: Array<{ name: string; start: number; end: number }> = []
  for (const [index, edit] of edits.entries()) {
    if (
      !isPlainRecord(edit) ||
      typeof edit.name !== "string" ||
      edit.name.length === 0 ||
      typeof edit.fileOffset !== "number" ||
      !Number.isSafeInteger(edit.fileOffset) ||
      edit.fileOffset < 0 ||
      typeof edit.original !== "string" ||
      typeof edit.patched !== "string" ||
      edit.original.length === 0 ||
      edit.original.length % 2 !== 0 ||
      edit.original.length !== edit.patched.length ||
      !/^[0-9a-f]+$/.test(edit.original) ||
      !/^[0-9a-f]+$/.test(edit.patched)
    ) {
      errors.push(`aotEdits[${index}]: invalid edit entry`)
      continue
    }
    if (byName.has(edit.name)) {
      errors.push(`aotEdits: duplicate edit name ${edit.name}`)
      continue
    }
    byName.set(edit.name, edit)
    intervals.push({ name: edit.name, start: edit.fileOffset, end: edit.fileOffset + edit.patched.length / 2 })
  }
  intervals.sort((left, right) => left.start - right.start || left.end - right.end)
  for (let index = 1; index < intervals.length; index++) {
    const previous = intervals[index - 1]
    const current = intervals[index]
    if (previous && current && current.start < previous.end) {
      errors.push(`aotEdits: overlapping byte interval between ${previous.name} and ${current.name}`)
    }
  }
  return byName
}

export function parseAotReceiptFeaturesInventory(
  patches: unknown,
  hashes: Record<string, string>,
  knownObligationIds: ReadonlySet<string>,
  errors: string[],
): AotReceiptFeatureRecord[] {
  try {
    return validateAotReceiptFeatures(patches, hashes, knownObligationIds.size > 0 ? knownObligationIds : undefined)
  } catch (error) {
    errors.push(`receipt.patches: ${(error as Error).message}`)
    return []
  }
}

export function validateAotPlatformReceiptRealizations(input: {
  platform: ObligationPlatform
  platformObligations: readonly PatchObligation[]
  decisionByKey: ReadonlyMap<string, PatchObligationDecision>
  editsByName: ReadonlyMap<string, AotEditRecord>
  receiptFeatures: readonly AotReceiptFeatureRecord[]
  knownAdmissionIds?: ReadonlySet<string>
  verifyAdmissionRefs?: boolean
  errors: string[]
  onMissingRealizationOrEdit?: (key: string) => void
  onMissingEvidenceOrAdmission?: (key: string) => void
}): void {
  const { errors } = input
  const featureByName = new Map<string, AotReceiptFeatureRecord>()
  for (const feature of input.receiptFeatures) {
    featureByName.set(feature.name, feature)
  }
  const mappedManifestPairs = new Set<string>()
  const mappedNativeEdits = new Set<string>()

  for (const obligation of input.platformObligations) {
    const key = obligationKey(obligation)
    const decision = input.decisionByKey.get(key)
    if (!decision || decision.disposition !== "ported") continue

    const platformRealizations = (decision.realizations ?? []).filter((realization) =>
      realization.platforms.includes(input.platform),
    )
    if (platformRealizations.length === 0) {
      input.onMissingRealizationOrEdit?.(key)
      errors.push(`${key}: ported decision has no realization covering ${input.platform}`)
    }

    for (const realization of platformRealizations) {
      if (realization.kind === "aot-preload" || realization.kind === "aot-mod") {
        const expectedFeatureKind = realization.kind === "aot-preload" ? "preload" : "mod-hook"
        const feature = featureByName.get(realization.feature)
        if (!feature) {
          input.onMissingRealizationOrEdit?.(key)
          errors.push(`${key}: realization references unknown manifest feature ${realization.feature}`)
        } else {
          if (feature.kind !== expectedFeatureKind) {
            input.onMissingRealizationOrEdit?.(key)
            errors.push(
              `${key}: feature ${realization.feature} has kind ${feature.kind}, expected ${expectedFeatureKind}`,
            )
          }
          if (!feature.obligation_ids.includes(key)) {
            input.onMissingRealizationOrEdit?.(key)
            errors.push(`${key}: manifest feature ${realization.feature} does not list ${key} in obligation_ids`)
          }
          mappedManifestPairs.add(`${feature.name}::${key}`)
        }
      } else {
        for (const editName of realization.edits) {
          if (!input.editsByName.has(editName)) {
            input.onMissingRealizationOrEdit?.(key)
            errors.push(`${key}: missing aot-native edit ${editName} in receipt.aotEdits`)
          } else {
            mappedNativeEdits.add(editName)
          }
        }
      }
    }

    if (input.verifyAdmissionRefs !== false) {
      for (const admissionId of decision.admissionRefs ?? []) {
        if (!input.knownAdmissionIds?.has(admissionId)) {
          input.onMissingEvidenceOrAdmission?.(key)
          errors.push(`${key}: unknown admissionRef ${admissionId}`)
        }
      }
    }
  }

  for (const feature of input.receiptFeatures) {
    for (const id of feature.obligation_ids) {
      const pairKey = `${feature.name}::${id}`
      if (!mappedManifestPairs.has(pairKey)) {
        errors.push(`manifest feature ${feature.name}: obligation ${id} is not bound by a ported ledger realization`)
      }
    }
  }

  for (const editName of input.editsByName.keys()) {
    if (!mappedNativeEdits.has(editName)) {
      errors.push(`aotEdits: active binary edit ${editName} is not mapped to any ported obligation`)
    }
  }
}

export function collectRequiredAotPlatformEvidenceFiles(input: {
  platform: ObligationPlatform
  ledger?: PatchObligationLedger
  record: AotMaintainerAdmissionRecord
  platformObligations: readonly PatchObligation[]
  decisionByKey: ReadonlyMap<string, PatchObligationDecision>
  ackContext: DecisionDigestContext
}): Set<string> {
  const requiredEvidenceFiles = new Set<string>(input.record.evidenceRecords)
  let usesBatchRetirement = false

  for (const obligation of input.platformObligations) {
    const decision = input.decisionByKey.get(obligationKey(obligation))
    if (!decision) continue
    const ack = resolveDecisionAcknowledgement(decision, input.platform, input.ackContext)
    for (const ref of ack?.evidenceRefs ?? []) {
      requiredEvidenceFiles.add(ref.split("#")[0] ?? ref)
    }
    if (decision.disposition === "ported") {
      for (const ref of decision.evidenceRefs ?? []) {
        requiredEvidenceFiles.add(ref.split("#")[0] ?? ref)
      }
    } else if (
      decision.disposition === "retired" &&
      !ack &&
      !hasAnyPlatformAcknowledgement(decision) &&
      input.ledger?.retirementProposal
    ) {
      usesBatchRetirement = true
    }
  }
  if (usesBatchRetirement) {
    for (const ref of input.ledger?.retirementProposal?.evidenceRefs ?? []) {
      requiredEvidenceFiles.add(ref.split("#")[0] ?? ref)
    }
  }
  return requiredEvidenceFiles
}

function parseGitZPaths(stdout: Uint8Array | Buffer): string[] {
  const text = Buffer.from(stdout).toString("utf8")
  if (text.length === 0) return []
  const entries = text.split("\0")
  if (entries[entries.length - 1] === "") entries.pop()
  return entries.filter((entry) => entry.length > 0)
}

function isAllowedSiblingDedicatedAdmissionPath(currentPlatform: ObligationPlatform, relPath: string): boolean {
  const siblingPlatform: ObligationPlatform = currentPlatform === "darwin-arm64" ? "linux-x64" : "darwin-arm64"
  return (
    isDedicatedAotAdmissionRecordRelPath(siblingPlatform, relPath) ||
    isDedicatedAotOracleReceiptRelPath(siblingPlatform, relPath)
  )
}

export function computeNonAdmissionTrackedTreeSha256(input: {
  root: string
  version: string
  platform: ObligationPlatform
  recordRelPath?: string
  oracleReceiptRelPath?: string
  treeRef?: string
}): string {
  const allowedAdmissionPaths = new Set<string>([
    `patch-obligations/versions/${input.version}.json`,
    ...(input.recordRelPath && isDedicatedAotAdmissionRecordRelPath(input.platform, input.recordRelPath)
      ? [input.recordRelPath]
      : []),
    ...(input.oracleReceiptRelPath && isDedicatedAotOracleReceiptRelPath(input.platform, input.oracleReceiptRelPath)
      ? [input.oracleReceiptRelPath]
      : []),
  ])
  const treeRef = input.treeRef ?? "HEAD"
  const lsTree = Bun.spawnSync(["git", "ls-tree", "-r", "--full-tree", "-z", treeRef], {
    cwd: input.root,
    stdout: "pipe",
    stderr: "pipe",
    timeout: 5_000,
  })
  if (lsTree.exitCode !== 0) {
    throw new Error(
      `failed to inspect git tree ${treeRef}: ${Buffer.from(lsTree.stderr).toString("utf8").trim() || `exit ${lsTree.exitCode}`}`,
    )
  }
  const entries = parseGitZPaths(lsTree.stdout)
  const canonicalRows: string[] = []
  for (const entry of entries) {
    const tabIdx = entry.indexOf("\t")
    if (tabIdx <= 0) {
      throw new Error(`malformed git ls-tree entry: ${entry}`)
    }
    const header = entry.slice(0, tabIdx)
    const relPath = entry.slice(tabIdx + 1)
    if (allowedAdmissionPaths.has(relPath) || isAllowedSiblingDedicatedAdmissionPath(input.platform, relPath)) continue
    canonicalRows.push(`${header}\t${relPath}\n`)
  }
  canonicalRows.sort((left, right) => (left < right ? -1 : left > right ? 1 : 0))
  return sha256Hex(Buffer.from(canonicalRows.join(""), "utf8"))
}

function verifyGitNonAdmissionTrackedTree(input: {
  root: string
  version: string
  platform: ObligationPlatform
  expectedTreeSha256: string
  candidateCommit: string
  recordRelPath?: string
  oracleReceiptRelPath?: string
  errors: string[]
}): void {
  const { root, version, platform, expectedTreeSha256, candidateCommit, errors } = input
  const allowedAdmissionPaths = new Set<string>([
    `patch-obligations/versions/${version}.json`,
    ...(input.recordRelPath && isDedicatedAotAdmissionRecordRelPath(platform, input.recordRelPath)
      ? [input.recordRelPath]
      : []),
    ...(input.oracleReceiptRelPath && isDedicatedAotOracleReceiptRelPath(platform, input.oracleReceiptRelPath)
      ? [input.oracleReceiptRelPath]
      : []),
  ])

  try {
    const actualTreeSha256 = computeNonAdmissionTrackedTreeSha256({
      root,
      version,
      platform,
      ...(input.recordRelPath ? { recordRelPath: input.recordRelPath } : {}),
      ...(input.oracleReceiptRelPath ? { oracleReceiptRelPath: input.oracleReceiptRelPath } : {}),
      treeRef: "HEAD",
    })
    if (actualTreeSha256 !== expectedTreeSha256) {
      errors.push(
        `admissionRecord: non-admission tracked tree SHA-256 ${actualTreeSha256} on candidate commit ${candidateCommit} does not match admitted sourceTreeSha256 ${expectedTreeSha256}`,
      )
    }
  } catch (error) {
    errors.push(`admissionRecord: ${(error as Error).message}`)
  }

  const dirtyHead = Bun.spawnSync(["git", "diff", "--no-renames", "--name-only", "-z", "HEAD"], {
    cwd: root,
    stdout: "pipe",
    stderr: "pipe",
    timeout: 5_000,
  })
  if (dirtyHead.exitCode !== 0) {
    errors.push(`admissionRecord: failed to inspect git working-tree status on ${candidateCommit}`)
    return
  }
  const disallowedDirty = parseGitZPaths(dirtyHead.stdout).filter(
    (entry) => !allowedAdmissionPaths.has(entry) && !isAllowedSiblingDedicatedAdmissionPath(platform, entry),
  )
  if (disallowedDirty.length > 0) {
    errors.push(
      `admissionRecord: dirty tracked non-admission paths on candidate commit ${candidateCommit}: ${[...new Set(disallowedDirty)].sort().join(", ")}`,
    )
  }
}

export function verifyAotAdmissionProvenance(input: {
  root: string
  version: string
  platform: ObligationPlatform
  inputHash: string
  executableSha256: string
  sourceCommit?: string
  record: AotMaintainerAdmissionRecord
  recordRelPath?: string
  ledger?: PatchObligationLedger
  platformObligations: readonly PatchObligation[]
  decisionByKey: ReadonlyMap<string, PatchObligationDecision>
  ackContext: DecisionDigestContext
  errors: string[]
}): void {
  const { record, errors } = input
  if (allowsLegacyLinux21347AdmissionRecord(record)) {
    return
  }

  const ackDispositionById = new Map(record.acknowledgements.map((ack) => [ack.id, ack.disposition]))
  for (const requiredAck of REQUIRED_AOT_ADMISSION_ACKNOWLEDGEMENTS) {
    const actualDisposition = ackDispositionById.get(requiredAck.id)
    if (!actualDisposition) {
      errors.push(`admissionRecord: missing required artifact acknowledgement ${requiredAck.id}`)
    } else if (actualDisposition !== requiredAck.disposition) {
      errors.push(
        `admissionRecord: artifact acknowledgement ${requiredAck.id} disposition "${actualDisposition}" does not match expected "${requiredAck.disposition}"`,
      )
    }
  }

  const isGitRepo = existsSync(join(input.root, ".git"))
  const validRecordRelPath =
    input.recordRelPath && isDedicatedAotAdmissionRecordRelPath(input.platform, input.recordRelPath)
      ? input.recordRelPath
      : undefined
  if (!validRecordRelPath) {
    errors.push(
      `admissionRecord: admission record path "${input.recordRelPath ?? "<missing>"}" must use dedicated ${input.platform} filename pattern ${expectedDedicatedAotAdmissionRecordPattern(input.platform)}`,
    )
  }
  const oracleReceiptPath = record.oracleReceipt?.path
  const validOracleReceiptRelPath =
    oracleReceiptPath && isDedicatedAotOracleReceiptRelPath(input.platform, oracleReceiptPath)
      ? oracleReceiptPath
      : undefined
  if (oracleReceiptPath !== undefined && !validOracleReceiptRelPath) {
    errors.push(
      `admissionRecord: oracleReceipt path "${oracleReceiptPath}" must use dedicated ${input.platform} filename pattern ${expectedDedicatedAotOracleReceiptPattern(input.platform)}`,
    )
  }
  if (isGitRepo) {
    const canonicalRoot = realpathSync(input.root)
    for (const dedicatedRel of [validRecordRelPath, validOracleReceiptRelPath]) {
      if (!dedicatedRel) continue
      const fullDedicated = join(input.root, dedicatedRel)
      if (existsSync(fullDedicated) && realpathSync(fullDedicated) !== join(canonicalRoot, dedicatedRel)) {
        errors.push(`admissionRecord: dedicated path ${dedicatedRel} must not traverse symlinks inside git root`)
      }
    }
  }

  const gitHead = isGitRepo ? resolveGitHeadCommit(input.root) : null
  if (isGitRepo && !gitHead) {
    errors.push(`admissionRecord: unable to resolve git HEAD for ${input.platform} ${input.version}`)
  }
  const candidateCommit = input.sourceCommit ?? gitHead
  if (!candidateCommit) {
    errors.push(`admissionRecord: candidate sourceCommit is required for ${input.platform} ${input.version}`)
  } else if (!/^[0-9a-f]{40}$/.test(candidateCommit)) {
    errors.push(`admissionRecord: invalid candidate sourceCommit ${candidateCommit}`)
  }
  if (input.sourceCommit && gitHead && input.sourceCommit !== gitHead) {
    errors.push(`admissionRecord: supplied sourceCommit ${input.sourceCommit} does not match git HEAD ${gitHead}`)
  }

  const validCandidate = candidateCommit && /^[0-9a-f]{40}$/.test(candidateCommit) ? candidateCommit : null
  if (!record.sourceCommit) {
    errors.push(`admissionRecord: sourceCommit is required for ${input.platform} ${input.version}`)
  }
  if (!record.sourceTreeSha256) {
    errors.push(`admissionRecord: sourceTreeSha256 is required for ${input.platform} ${input.version}`)
  }
  if (validCandidate) {
    if (!isGitRepo) {
      if (record.sourceCommit && record.sourceCommit !== validCandidate) {
        errors.push(`admissionRecord: sourceCommit ${record.sourceCommit} does not match ${validCandidate}`)
      }
    } else if (record.sourceTreeSha256 && (!input.sourceCommit || !gitHead || input.sourceCommit === gitHead)) {
      verifyGitNonAdmissionTrackedTree({
        root: input.root,
        version: input.version,
        platform: input.platform,
        expectedTreeSha256: record.sourceTreeSha256,
        candidateCommit: validCandidate,
        ...(validRecordRelPath ? { recordRelPath: validRecordRelPath } : {}),
        ...(validOracleReceiptRelPath ? { oracleReceiptRelPath: validOracleReceiptRelPath } : {}),
        errors,
      })
    }
  }

  const requiredEvidenceFiles = collectRequiredAotPlatformEvidenceFiles({
    platform: input.platform,
    ...(input.ledger ? { ledger: input.ledger } : {}),
    record,
    platformObligations: input.platformObligations,
    decisionByKey: input.decisionByKey,
    ackContext: input.ackContext,
  })

  if (!record.evidenceDigests) {
    errors.push(`admissionRecord: evidenceDigests is required for ${input.platform} ${input.version}`)
  } else {
    for (const refFile of requiredEvidenceFiles) {
      const expectedDigest = record.evidenceDigests[refFile]
      if (!expectedDigest) {
        errors.push(`admissionRecord: missing evidenceDigest for ${refFile}`)
        continue
      }
      const fullPath = join(input.root, refFile)
      if (!existsSync(fullPath) || !lstatSync(fullPath).isFile()) {
        errors.push(`admissionRecord: missing evidence file ${refFile}`)
        continue
      }
      const actualDigest = sha256Hex(readFileSync(fullPath))
      if (actualDigest !== expectedDigest) {
        errors.push(`admissionRecord: evidenceDigest mismatch for ${refFile}`)
      }
    }
  }

  const isPinnedDarwin21347 =
    input.version === "2.1.347" && input.platform === "darwin-arm64" && input.inputHash === DARWIN_21347_STOCK_SHA256

  if (isPinnedDarwin21347) {
    const proposalDocFull = join(input.root, DARWIN_21347_PROPOSAL_DOC_PATH)
    if (!existsSync(proposalDocFull) || !lstatSync(proposalDocFull).isFile()) {
      errors.push(`admissionRecord: missing approved Darwin proposal ${DARWIN_21347_PROPOSAL_DOC_PATH}`)
    } else {
      try {
        const approvedProposal = parseApprovedDarwin21347ProposalMarkdown(readFileSync(proposalDocFull, "utf8"))
        if (record.acknowledgements.length !== approvedProposal.acknowledgements.size) {
          errors.push(
            `admissionRecord: artifact acknowledgement count ${record.acknowledgements.length} does not match approved proposal ${DARWIN_21347_PROPOSAL_DOC_PATH} (${approvedProposal.acknowledgements.size})`,
          )
        }
        const actualAckById = new Map(record.acknowledgements.map((ack) => [ack.id, ack]))
        for (const [id, approvedAck] of approvedProposal.acknowledgements) {
          const actualAck = actualAckById.get(id)
          if (
            actualAck &&
            (actualAck.disposition !== approvedAck.disposition || actualAck.scope !== approvedAck.scope)
          ) {
            errors.push(
              `admissionRecord: artifact acknowledgement ${id} does not match approved proposal ${DARWIN_21347_PROPOSAL_DOC_PATH}`,
            )
          }
        }
        for (const actualAck of record.acknowledgements) {
          if (!approvedProposal.acknowledgements.has(actualAck.id)) {
            errors.push(
              `admissionRecord: unapproved artifact acknowledgement ${actualAck.id} absent from ${DARWIN_21347_PROPOSAL_DOC_PATH}`,
            )
          }
        }

        for (const [key, approvedDec] of approvedProposal.decisions) {
          const decision = input.decisionByKey.get(key)
          const actualDecAck = decision
            ? resolveDecisionAcknowledgement(decision, "darwin-arm64", input.ackContext)
            : undefined
          const refsMatch =
            actualDecAck !== undefined &&
            actualDecAck.evidenceRefs.length === approvedDec.evidenceRefs.length &&
            actualDecAck.evidenceRefs.every((ref, idx) => ref === approvedDec.evidenceRefs[idx])
          if (
            !decision ||
            decision.disposition !== approvedDec.disposition ||
            (decision.knownLoss ?? undefined) !== approvedDec.knownLoss ||
            !actualDecAck ||
            actualDecAck.decisionSha256 !== approvedDec.decisionSha256 ||
            !refsMatch
          ) {
            errors.push(
              `admissionRecord: darwin-arm64 decision acknowledgement for ${key} does not match approved proposal ${DARWIN_21347_PROPOSAL_DOC_PATH}`,
            )
          }
        }
        for (const [key, decision] of input.decisionByKey) {
          if (decision.platformAcknowledgements?.["darwin-arm64"] !== undefined) {
            if (!approvedProposal.decisions.has(key)) {
              errors.push(
                `admissionRecord: unapproved darwin-arm64 decision acknowledgement for ${key} absent from ${DARWIN_21347_PROPOSAL_DOC_PATH}`,
              )
            }
          }
        }
      } catch (error) {
        errors.push(
          `admissionRecord: invalid approved Darwin proposal ${DARWIN_21347_PROPOSAL_DOC_PATH}: ${(error as Error).message}`,
        )
      }
    }
  }

  if (!record.oracleReceipt) {
    errors.push(`admissionRecord: oracleReceipt is required for ${input.platform} ${input.version}`)
    return
  }

  const oraclePath = join(input.root, record.oracleReceipt.path)
  if (!existsSync(oraclePath) || !lstatSync(oraclePath).isFile()) {
    errors.push(`admissionRecord: missing oracleReceipt ${record.oracleReceipt.path}`)
    return
  }
  const oracleBytes = readFileSync(oraclePath)
  const oracleSha = sha256Hex(oracleBytes)
  if (oracleSha !== record.oracleReceipt.sha256) {
    errors.push(`admissionRecord: oracleReceipt SHA-256 mismatch for ${record.oracleReceipt.path}`)
    return
  }
  let parsedReceipt: PatchEvidenceReceipt
  try {
    parsedReceipt = parseReceipt(JSON.parse(oracleBytes.toString("utf8")) as unknown, record.oracleReceipt.path)
  } catch (error) {
    errors.push(`admissionRecord: invalid oracleReceipt ${(error as Error).message}`)
    return
  }

  if (parsedReceipt.targetVersion !== input.version) {
    errors.push(
      `admissionRecord: oracleReceipt targetVersion ${parsedReceipt.targetVersion} does not match ${input.version}`,
    )
  }
  if (parsedReceipt.platform !== input.platform) {
    errors.push(`admissionRecord: oracleReceipt platform ${parsedReceipt.platform} does not match ${input.platform}`)
  }
  if (record.sourceCommit && parsedReceipt.sourceCommit !== record.sourceCommit) {
    errors.push(
      `admissionRecord: oracleReceipt sourceCommit ${parsedReceipt.sourceCommit} does not match ${record.sourceCommit}`,
    )
  }
  if (!parsedReceipt.sourceTreeSha256) {
    errors.push(`admissionRecord: oracleReceipt sourceTreeSha256 is required for ${input.platform} ${input.version}`)
  } else if (record.sourceTreeSha256 && parsedReceipt.sourceTreeSha256 !== record.sourceTreeSha256) {
    errors.push(
      `admissionRecord: oracleReceipt sourceTreeSha256 ${parsedReceipt.sourceTreeSha256} does not match ${record.sourceTreeSha256}`,
    )
  }
  if (parsedReceipt.upstreamEntrypointSha256 !== input.inputHash) {
    errors.push("admissionRecord: oracleReceipt upstreamEntrypointSha256 does not match stock inputHash")
  }
  if (parsedReceipt.patchedEntrypointSha256 !== input.executableSha256) {
    errors.push("admissionRecord: oracleReceipt patchedEntrypointSha256 does not match built executableSha256")
  }
  if (parsedReceipt.outcome !== "passed") {
    errors.push(`admissionRecord: oracleReceipt outcome is ${parsedReceipt.outcome}`)
  }
  if (parsedReceipt.skippedOracleIds.length > 0) {
    errors.push("admissionRecord: oracleReceipt skipped oracles are not admissible")
  }

  const obligationByOracle = new Map<string, PatchObligation>()
  for (const obligation of input.platformObligations) {
    for (const oracleId of obligation.oracleIds) {
      obligationByOracle.set(oracleId, obligation)
    }
  }

  const resultByOracle = new Map<string, OracleEvidenceResult>()
  for (const res of parsedReceipt.oracleResults) {
    if (resultByOracle.has(res.oracleId)) {
      errors.push(`admissionRecord: duplicate oracleResult ${res.oracleId} in oracleReceipt`)
      continue
    }
    if (res.outcome !== "passed") {
      errors.push(`admissionRecord: oracle ${res.oracleId} outcome is ${res.outcome}`)
    }
    const owner = obligationByOracle.get(res.oracleId)
    if (!owner) {
      errors.push(`admissionRecord: unknown or wrong-platform oracle ${res.oracleId} in oracleReceipt`)
      continue
    }
    const decision = input.decisionByKey.get(obligationKey(owner))
    if (decision?.disposition === "retired" || decision?.disposition === "upstream_equivalent") {
      errors.push(`admissionRecord: ${decision.disposition} oracle ${res.oracleId} must not appear in oracleReceipt`)
      continue
    }
    resultByOracle.set(res.oracleId, res)
  }

  const expectedExecuted = parsedReceipt.oracleResults.filter((r) => r.outcome !== "skipped").map((r) => r.oracleId)
  const expectedSkipped = parsedReceipt.oracleResults.filter((r) => r.outcome === "skipped").map((r) => r.oracleId)
  if (!sameStringSet(parsedReceipt.executedOracleIds, expectedExecuted)) {
    errors.push("admissionRecord: oracleReceipt executedOracleIds do not match oracleResults")
  }
  if (!sameStringSet(parsedReceipt.skippedOracleIds, expectedSkipped)) {
    errors.push("admissionRecord: oracleReceipt skippedOracleIds do not match oracleResults")
  }

  const darwinChecks = isPinnedDarwin21347
    ? DARWIN_21347_REQUIRED_ORACLE_CHECKS
    : input.platform === "darwin-arm64" && input.version === "2.1.358"
      ? DARWIN_21358_REQUIRED_ORACLE_CHECKS
      : undefined
  if (darwinChecks) {
    for (const [oracleId, requiredChecks] of Object.entries(darwinChecks)) {
      const res = resultByOracle.get(oracleId)
      if (!res) {
        errors.push(`admissionRecord: oracleReceipt missing required Darwin oracle ${oracleId}`)
        continue
      }
      if (new Set(res.checks).size !== res.checks.length) {
        errors.push(`admissionRecord: oracleReceipt oracle ${oracleId} contains duplicate checks`)
      }
      for (const reqCheck of requiredChecks) {
        if (!res.checks.includes(reqCheck)) {
          errors.push(`admissionRecord: oracleReceipt oracle ${oracleId} missing required check "${reqCheck}"`)
        }
      }
      for (const actualCheck of res.checks) {
        if (!requiredChecks.includes(actualCheck)) {
          errors.push(`admissionRecord: oracleReceipt oracle ${oracleId} contains unregistered check "${actualCheck}"`)
        }
      }
    }
    for (const actualOracleId of resultByOracle.keys()) {
      if (!Object.hasOwn(darwinChecks, actualOracleId)) {
        errors.push(`admissionRecord: oracleReceipt contains unexpected Darwin oracle ${actualOracleId}`)
      }
    }
  }

  for (const obligation of input.platformObligations) {
    const key = obligationKey(obligation)
    const decision = input.decisionByKey.get(key)
    if (!decision || decision.disposition !== "ported") continue
    const satisfied = obligation.oracleIds.every((oracleId) => {
      const res = resultByOracle.get(oracleId)
      return (
        res !== undefined &&
        res.outcome === "passed" &&
        res.checks.length > 0 &&
        evidenceRank(res.evidenceClass) >= evidenceRank(obligation.evidenceClass)
      )
    })
    if (!satisfied) {
      errors.push(`${key}: missing ${obligation.evidenceClass} oracle execution evidence for ${input.platform}`)
    }
  }
}

export function retirementProposalSha256(ledger: PatchObligationLedger): string {
  const retirements = ledger.decisions
    .filter(
      (decision) =>
        decision.disposition === "retired" &&
        !decision.maintainerAcknowledgement &&
        !hasAnyPlatformAcknowledgement(decision),
    )
    .map(({ familyId, invariantId }) => ({ familyId, invariantId }))
    .sort((left, right) => obligationKey(left).localeCompare(obligationKey(right)))
  return sha256Hex(
    Buffer.from(
      JSON.stringify({
        retirements,
        reason: ledger.retirementProposal?.reason ?? "",
        evidenceRefs: [...(ledger.retirementProposal?.evidenceRefs ?? [])].sort(),
      }),
    ),
  )
}

export function catalogSha256(registry: PatchObligationRegistry): string {
  return sha256Hex(
    Buffer.from(
      JSON.stringify({
        baselineVersion: registry.baselineVersion,
        obligations: registry.obligations,
      }),
    ),
  )
}

function patchAppliesAtVersion(patch: PatchEntry, version: string): boolean {
  if (!patch.enabled) return false
  const range = patch.applies_to ?? patch.target_version
  return valid(range) ? range === version : satisfies(version, range)
}

function patchPlatforms(patch: PatchEntry | undefined): ObligationPlatform[] {
  if (!patch) return []
  const platforms = patch.platforms ?? [...OBLIGATION_PLATFORMS]
  return platforms.filter((platform): platform is ObligationPlatform =>
    OBLIGATION_PLATFORMS.includes(platform as ObligationPlatform),
  )
}

export function evidenceRank(value: EvidenceClass): number {
  return { static: 0, runtime: 1, "real-os-runtime": 2 }[value]
}

function uniqueMap<T>(values: T[], keyOf: (value: T) => string, label: string, errors: string[]): Map<string, T> {
  const result = new Map<string, T>()
  for (const value of values) {
    const key = keyOf(value)
    if (result.has(key)) errors.push(`${key}: duplicate ${label}`)
    else result.set(key, value)
  }
  return result
}

function parseRegistry(value: unknown, path: string): PatchObligationRegistry {
  const record = requiredRecord(value, path)
  if (record.schema !== 1) throw new Error(`${path}: schema must be 1`)
  const baselineVersion = requiredString(record.baselineVersion, `${path}.baselineVersion`)
  if (!valid(baselineVersion)) throw new Error(`${path}: invalid baselineVersion ${baselineVersion}`)
  const acknowledgement =
    record.maintainerAcknowledgement === undefined
      ? undefined
      : parseCatalogAcknowledgement(record.maintainerAcknowledgement, path)
  return {
    schema: 1,
    baselineVersion,
    obligations: requiredArray(record.obligations, `${path}.obligations`).map((item, index) =>
      parseObligation(item, `${path}.obligations[${index}]`),
    ),
    ...(acknowledgement ? { maintainerAcknowledgement: acknowledgement } : {}),
  }
}

function parseCatalogAcknowledgement(
  value: unknown,
  path: string,
): NonNullable<PatchObligationRegistry["maintainerAcknowledgement"]> {
  const record = requiredRecord(value, `${path}.maintainerAcknowledgement`)
  return {
    approvedBy: requiredString(record.approvedBy, `${path}.maintainerAcknowledgement.approvedBy`),
    approvedAt: requiredString(record.approvedAt, `${path}.maintainerAcknowledgement.approvedAt`),
    catalogSha256: sha256String(record.catalogSha256, `${path}.maintainerAcknowledgement.catalogSha256`),
  }
}

function parseObligation(value: unknown, path: string): PatchObligation {
  const record = requiredRecord(value, path)
  return {
    familyId: stableId(record.familyId, `${path}.familyId`),
    invariantId: stableId(record.invariantId, `${path}.invariantId`),
    introducedVersion: semverString(record.introducedVersion, `${path}.introducedVersion`),
    rationaleRefs: stringArray(record.rationaleRefs, `${path}.rationaleRefs`, true),
    requiredPlatforms: platformArray(record.requiredPlatforms, `${path}.requiredPlatforms`),
    evidenceClass: evidenceClass(record.evidenceClass, `${path}.evidenceClass`),
    oracleIds: stringArray(record.oracleIds, `${path}.oracleIds`, true),
  }
}

function parseLedger(value: unknown, path: string): PatchObligationLedger {
  const record = requiredRecord(value, path)
  if (record.schema !== 1) throw new Error(`${path}: schema must be 1`)
  let targetKind: TargetKind | undefined
  if (record.targetKind !== undefined) {
    const candidate = requiredString(record.targetKind, `${path}.targetKind`)
    if (!TARGET_KINDS.includes(candidate as TargetKind)) {
      throw new Error(`${path}.targetKind: unsupported targetKind ${candidate}`)
    }
    targetKind = candidate as TargetKind
  }
  const isAot = targetKind === "aot"
  if (!isAot) {
    for (const aotOnlyField of [
      "targetPlatforms",
      "aotAdmissionRecord",
      "aotAdmissionRecords",
      "knownBlockers",
    ] as const) {
      if (record[aotOnlyField] !== undefined) {
        throw new Error(`${path}.${aotOnlyField}: only valid when targetKind is "aot"`)
      }
    }
  }
  const targetPlatforms = isAot ? platformArray(record.targetPlatforms, `${path}.targetPlatforms`) : undefined
  const aotAdmissionRecord =
    isAot && record.aotAdmissionRecord !== undefined
      ? parseAotAdmissionRecordBinding(record.aotAdmissionRecord, `${path}.aotAdmissionRecord`)
      : undefined
  const aotAdmissionRecords =
    isAot && record.aotAdmissionRecords !== undefined
      ? parseAotAdmissionRecordsMap(record.aotAdmissionRecords, `${path}.aotAdmissionRecords`)
      : undefined
  const knownBlockers =
    isAot && record.knownBlockers !== undefined
      ? requiredArray(record.knownBlockers, `${path}.knownBlockers`).map((item, index) =>
          parseAotBlocker(item, `${path}.knownBlockers[${index}]`),
        )
      : undefined
  const retirementProposal =
    record.retirementProposal === undefined ? undefined : parseRetirementProposal(record.retirementProposal, path)
  const retirementAcknowledgement =
    record.retirementAcknowledgement === undefined
      ? undefined
      : parseRetirementAcknowledgement(record.retirementAcknowledgement, path)
  return {
    schema: 1,
    targetVersion: semverString(record.targetVersion, `${path}.targetVersion`),
    ...(targetKind ? { targetKind } : {}),
    ...(targetPlatforms ? { targetPlatforms } : {}),
    ...(aotAdmissionRecord ? { aotAdmissionRecord } : {}),
    ...(aotAdmissionRecords ? { aotAdmissionRecords } : {}),
    decisions: requiredArray(record.decisions, `${path}.decisions`).map((item, index) =>
      parseDecision(item, `${path}.decisions[${index}]`, isAot),
    ),
    ...(knownBlockers ? { knownBlockers } : {}),
    ...(retirementProposal ? { retirementProposal } : {}),
    ...(retirementAcknowledgement ? { retirementAcknowledgement } : {}),
  }
}

function parseAotAdmissionRecordBinding(value: unknown, path: string): AotAdmissionRecordBinding {
  const record = requiredRecord(value, path)
  return {
    path: requiredString(record.path, `${path}.path`),
    sha256: sha256String(record.sha256, `${path}.sha256`),
  }
}

function parseAotAdmissionRecordsMap(
  value: unknown,
  path: string,
): Partial<Record<ObligationPlatform, AotAdmissionRecordBinding>> {
  const record = requiredRecord(value, path)
  const out: Partial<Record<ObligationPlatform, AotAdmissionRecordBinding>> = {}
  for (const [key, entry] of Object.entries(record)) {
    const plat = platform(key, `${path}.${key}`)
    out[plat] = parseAotAdmissionRecordBinding(entry, `${path}.${plat}`)
  }
  return out
}

function parseAotBlocker(value: unknown, path: string): AotObligationBlocker {
  const record = requiredRecord(value, path)
  const category = requiredString(record.category, `${path}.category`)
  if (!AOT_BLOCKER_CATEGORIES.includes(category as AotBlockerCategory)) {
    throw new Error(`${path}.category: unsupported blocker category ${category}`)
  }
  const surveyProposal = requiredString(record.surveyProposal, `${path}.surveyProposal`)
  if (!AOT_SURVEY_PROPOSALS.includes(surveyProposal as AotSurveyProposal)) {
    throw new Error(`${path}.surveyProposal: unsupported survey proposal ${surveyProposal}`)
  }
  return {
    familyId: stableId(record.familyId, `${path}.familyId`),
    invariantId: stableId(record.invariantId, `${path}.invariantId`),
    category: category as AotBlockerCategory,
    surveyProposal: surveyProposal as AotSurveyProposal,
    reason: requiredString(record.reason, `${path}.reason`),
    ...(record.evidenceRefs === undefined
      ? {}
      : { evidenceRefs: stringArray(record.evidenceRefs, `${path}.evidenceRefs`, true) }),
  }
}

function parseAotRealization(value: unknown, path: string): AotObligationRealization {
  const record = requiredRecord(value, path)
  const kind = requiredString(record.kind, `${path}.kind`)
  if (!AOT_REALIZATION_KINDS.includes(kind as AotRealizationKind)) {
    throw new Error(`${path}.kind: unsupported realization kind ${kind}`)
  }
  const platforms = platformArray(record.platforms, `${path}.platforms`)
  if (kind === "aot-preload" || kind === "aot-mod") {
    if (record.edits !== undefined) throw new Error(`${path}.edits: not valid for ${kind}`)
    return {
      kind,
      feature: stableId(record.feature, `${path}.feature`),
      platforms,
    }
  }
  if (record.feature !== undefined) throw new Error(`${path}.feature: not valid for aot-native`)
  return {
    kind: "aot-native",
    edits: stringArray(record.edits, `${path}.edits`, true),
    platforms,
  }
}

function parseRetirementProposal(value: unknown, path: string): RetirementProposal {
  const record = requiredRecord(value, path)
  return {
    reason: requiredString(record.reason, `${path}.retirementProposal.reason`),
    evidenceRefs: stringArray(record.evidenceRefs, `${path}.retirementProposal.evidenceRefs`, true),
  }
}

function parseRetirementAcknowledgement(value: unknown, path: string): RetirementAcknowledgement {
  const record = requiredRecord(value, `${path}.retirementAcknowledgement`)
  return {
    approvedBy: requiredString(record.approvedBy, `${path}.retirementAcknowledgement.approvedBy`),
    approvedAt: requiredString(record.approvedAt, `${path}.retirementAcknowledgement.approvedAt`),
    proposalSha256: sha256String(record.proposalSha256, `${path}.retirementAcknowledgement.proposalSha256`),
  }
}

function parseDecision(value: unknown, path: string, isAot = false): PatchObligationDecision {
  const record = requiredRecord(value, path)
  const disposition = requiredString(record.disposition, `${path}.disposition`)
  if (!new Set<Disposition>(["ported", "upstream_equivalent", "retired"]).has(disposition as Disposition)) {
    throw new Error(`${path}.disposition: invalid disposition ${disposition}`)
  }
  if (!isAot) {
    for (const aotField of [
      "realizations",
      "knownLoss",
      "evidenceRefs",
      "admissionRefs",
      "platformAcknowledgements",
    ] as const) {
      if (record[aotField] !== undefined) {
        throw new Error(`${path}.${aotField}: only valid when ledger targetKind is "aot"`)
      }
    }
  } else if (record.patchEntries !== undefined) {
    throw new Error(`${path}.patchEntries: AOT ledger decisions must use realizations instead of patchEntries`)
  }
  return {
    familyId: stableId(record.familyId, `${path}.familyId`),
    invariantId: stableId(record.invariantId, `${path}.invariantId`),
    disposition: disposition as Disposition,
    ...(record.patchEntries === undefined
      ? {}
      : { patchEntries: stringArray(record.patchEntries, `${path}.patchEntries`, true) }),
    ...(record.realizations === undefined
      ? {}
      : {
          realizations: requiredArray(record.realizations, `${path}.realizations`).map((item, index) =>
            parseAotRealization(item, `${path}.realizations[${index}]`),
          ),
        }),
    ...(record.knownLoss === undefined ? {} : { knownLoss: requiredString(record.knownLoss, `${path}.knownLoss`) }),
    ...(record.evidenceRefs === undefined
      ? {}
      : { evidenceRefs: stringArray(record.evidenceRefs, `${path}.evidenceRefs`, true) }),
    ...(record.admissionRefs === undefined
      ? {}
      : { admissionRefs: stringArray(record.admissionRefs, `${path}.admissionRefs`, true) }),
    ...(record.maintainerAcknowledgement === undefined
      ? {}
      : { maintainerAcknowledgement: parseAcknowledgement(record.maintainerAcknowledgement, path) }),
    ...(record.platformAcknowledgements === undefined
      ? {}
      : {
          platformAcknowledgements: parsePlatformAcknowledgementsMap(
            record.platformAcknowledgements,
            `${path}.platformAcknowledgements`,
          ),
        }),
  }
}

function parsePlatformAcknowledgementsMap(
  value: unknown,
  path: string,
): Partial<Record<ObligationPlatform, MaintainerAcknowledgement>> {
  const record = requiredRecord(value, path)
  const out: Partial<Record<ObligationPlatform, MaintainerAcknowledgement>> = {}
  for (const [key, entry] of Object.entries(record)) {
    const plat = platform(key, `${path}.${key}`)
    out[plat] = parseNamedAcknowledgement(entry, `${path}.${plat}`)
  }
  return out
}

function parseNamedAcknowledgement(value: unknown, path: string): MaintainerAcknowledgement {
  const record = requiredRecord(value, path)
  return {
    decidedBy: requiredString(record.decidedBy, `${path}.decidedBy`),
    decidedAt: requiredString(record.decidedAt, `${path}.decidedAt`),
    reason: requiredString(record.reason, `${path}.reason`),
    evidenceRefs: stringArray(record.evidenceRefs, `${path}.evidenceRefs`, true),
    decisionSha256: sha256String(record.decisionSha256, `${path}.decisionSha256`),
  }
}

function parseAcknowledgement(value: unknown, path: string): MaintainerAcknowledgement {
  const record = requiredRecord(value, `${path}.maintainerAcknowledgement`)
  return {
    decidedBy: requiredString(record.decidedBy, `${path}.maintainerAcknowledgement.decidedBy`),
    decidedAt: requiredString(record.decidedAt, `${path}.maintainerAcknowledgement.decidedAt`),
    reason: requiredString(record.reason, `${path}.maintainerAcknowledgement.reason`),
    evidenceRefs: stringArray(record.evidenceRefs, `${path}.evidenceRefs`, true),
    decisionSha256: sha256String(record.decisionSha256, `${path}.maintainerAcknowledgement.decisionSha256`),
  }
}

export function parsePatchEvidenceReceipt(value: unknown, path: string): PatchEvidenceReceipt {
  return parseReceipt(value, path)
}

function parseReceipt(value: unknown, path: string): PatchEvidenceReceipt {
  const record = requiredRecord(value, path)
  if (record.schema !== 2) throw new Error(`${path}: schema must be 2; regenerate receipt with current runner`)
  const outcome = requiredString(record.outcome, `${path}.outcome`)
  if (outcome !== "passed" && outcome !== "failed") throw new Error(`${path}.outcome: expected passed or failed`)
  const sourceTreeSha256 =
    record.sourceTreeSha256 === undefined
      ? undefined
      : sha256String(record.sourceTreeSha256, `${path}.sourceTreeSha256`)
  return {
    schema: 2,
    targetVersion: semverString(record.targetVersion, `${path}.targetVersion`),
    sourceCommit: requiredString(record.sourceCommit, `${path}.sourceCommit`),
    ...(sourceTreeSha256 !== undefined ? { sourceTreeSha256 } : {}),
    platform: platform(record.platform, `${path}.platform`),
    upstreamEntrypointSha256: sha256String(record.upstreamEntrypointSha256, `${path}.upstreamEntrypointSha256`),
    patchedEntrypointSha256: sha256String(record.patchedEntrypointSha256, `${path}.patchedEntrypointSha256`),
    selectedPatchEntries: stringArray(record.selectedPatchEntries, `${path}.selectedPatchEntries`),
    executedOracleIds: stringArray(record.executedOracleIds, `${path}.executedOracleIds`),
    evidenceClass: evidenceClass(record.evidenceClass, `${path}.evidenceClass`),
    outcome,
    skippedOracleIds: stringArray(record.skippedOracleIds, `${path}.skippedOracleIds`),
    oracleResults: requiredArray(record.oracleResults, `${path}.oracleResults`).map((item, index) =>
      parseOracleEvidenceResult(item, `${path}.oracleResults[${index}]`),
    ),
  }
}

function parseOracleEvidenceResult(value: unknown, path: string): OracleEvidenceResult {
  const record = requiredRecord(value, path)
  const outcome = requiredString(record.outcome, `${path}.outcome`)
  if (outcome !== "passed" && outcome !== "failed" && outcome !== "skipped") {
    throw new Error(`${path}.outcome: expected passed, failed, or skipped`)
  }
  const checks = stringArray(record.checks, `${path}.checks`)
  if (outcome === "passed" && checks.length === 0) {
    throw new Error(`${path}.checks: passed result requires at least one check`)
  }
  return {
    oracleId: requiredString(record.oracleId, `${path}.oracleId`),
    evidenceClass: evidenceClass(record.evidenceClass, `${path}.evidenceClass`),
    outcome,
    checks,
  }
}

function readJson(path: string): unknown {
  if (!existsSync(path)) throw new Error(`missing patch obligation file: ${path}`)
  return JSON.parse(readFileSync(path, "utf8")) as unknown
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function requiredRecord(value: unknown, path: string): Record<string, unknown> {
  if (!isPlainRecord(value)) throw new Error(`${path}: expected object`)
  return value
}

function requiredArray(value: unknown, path: string): unknown[] {
  if (!Array.isArray(value)) throw new Error(`${path}: expected array`)
  return value
}

function requiredString(value: unknown, path: string): string {
  if (typeof value !== "string" || value.length === 0) throw new Error(`${path}: expected non-empty string`)
  return value
}

function stringArray(value: unknown, path: string, nonEmpty = false): string[] {
  const values = requiredArray(value, path).map((item, index) => requiredString(item, `${path}[${index}]`))
  if (nonEmpty && values.length === 0) throw new Error(`${path}: must not be empty`)
  if (new Set(values).size !== values.length) throw new Error(`${path}: duplicate values`)
  return values
}

function stableId(value: unknown, path: string): string {
  const id = requiredString(value, path)
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) throw new Error(`${path}: expected stable kebab-case ID`)
  return id
}

function semverString(value: unknown, path: string): string {
  const version = requiredString(value, path)
  if (!valid(version)) throw new Error(`${path}: expected explicit semver`)
  return version
}

function platform(value: unknown, path: string): ObligationPlatform {
  const candidate = requiredString(value, path)
  if (!OBLIGATION_PLATFORMS.includes(candidate as ObligationPlatform))
    throw new Error(`${path}: unsupported platform ${candidate}`)
  return candidate as ObligationPlatform
}

function platformArray(value: unknown, path: string): ObligationPlatform[] {
  const platforms = requiredArray(value, path).map((item, index) => platform(item, `${path}[${index}]`))
  if (platforms.length === 0) throw new Error(`${path}: must not be empty`)
  if (new Set(platforms).size !== platforms.length) throw new Error(`${path}: duplicate values`)
  return platforms
}

function evidenceClass(value: unknown, path: string): EvidenceClass {
  const candidate = requiredString(value, path)
  if (!isEvidenceClassValue(candidate)) {
    throw new Error(`${path}: unsupported evidence class ${candidate}`)
  }
  return candidate
}

function isEvidenceClassValue(value: unknown): value is EvidenceClass {
  return value === "static" || value === "runtime" || value === "real-os-runtime"
}

function resultOutcomeIsValid(value: unknown): value is OracleEvidenceResult["outcome"] {
  return value === "passed" || value === "failed" || value === "skipped"
}

function runtimeStringArray(value: unknown, path: string, errors: string[]): string[] | undefined {
  if (!Array.isArray(value)) {
    errors.push(`${path}: expected array`)
    return undefined
  }
  const values: string[] = []
  for (const [index, item] of value.entries()) {
    if (typeof item !== "string" || item.length === 0) {
      errors.push(`${path}[${index}]: expected non-empty string`)
      return undefined
    }
    values.push(item)
  }
  if (new Set(values).size !== values.length) {
    errors.push(`${path}: duplicate values`)
    return undefined
  }
  return values
}

function sameStringSet(left: string[], right: string[]): boolean {
  if (left.length !== right.length) return false
  const expected = new Set(right)
  return left.every((value) => expected.has(value))
}

function sha256String(value: unknown, path: string): string {
  const digest = requiredString(value, path)
  if (!/^[a-f0-9]{64}$/.test(digest)) throw new Error(`${path}: expected lowercase SHA-256`)
  return digest
}

function sha256Hex(bytes: Buffer): string {
  return createHash("sha256").update(bytes).digest("hex")
}
