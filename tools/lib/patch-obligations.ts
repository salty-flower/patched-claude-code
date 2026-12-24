import { createHash } from "node:crypto"
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs"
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
  const sourceCommit = options.sourceCommit ?? null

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
  const targetPlatforms = new Set<ObligationPlatform>(ledger.targetPlatforms ?? [])
  if (targetPlatforms.size === 0) {
    errors.push("aot ledger: targetPlatforms must not be empty")
  }
  const blockerByKey = uniqueMap(ledger.knownBlockers ?? [], obligationKey, "known blocker", errors)
  for (const key of blockerByKey.keys()) {
    if (!obligationByKey.has(key)) errors.push(`${key}: knownBlocker references an unknown obligation`)
    if (decisionByKey.has(key)) errors.push(`${key}: obligation cannot appear in both decisions and knownBlockers`)
  }

  for (const [key, obligation] of obligationByKey) {
    const decision = decisionByKey.get(key)
    if (!decision) {
      errors.push(`${key}: missing target disposition`)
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
          if (!nativeCoveredPlatforms.has(platform) && !resolveDecisionAcknowledgement(decision, platform)) {
            errors.push(
              `${key}: ADR-0014 host-authority obligation requires aot-native realization or maintainerAcknowledgement on ${platform}`,
            )
          }
        }
      }
      if (decision.knownLoss) {
        for (const platform of coveredPlatforms) {
          if (!resolveDecisionAcknowledgement(decision, platform)) {
            errors.push(`${key}: partial realization has unacknowledged loss (${decision.knownLoss})`)
          } else {
            validateAcknowledgement(key, decision, errors, platform)
          }
        }
      } else {
        if (decision.maintainerAcknowledgement) validateAcknowledgement(key, decision, errors)
        for (const platform of OBLIGATION_PLATFORMS) {
          if (decision.platformAcknowledgements?.[platform]) {
            validateAcknowledgement(key, decision, errors, platform)
          }
        }
      }
      for (const platform of obligation.requiredPlatforms) {
        if (!coveredPlatforms.has(platform)) errors.push(`${key}: ported realizations do not cover ${platform}`)
      }
      if (options.mode === "admission") {
        if (!decision.evidenceRefs?.length) {
          errors.push(`${key}: ported AOT admission requires evidenceRefs`)
        } else {
          for (const ref of decision.evidenceRefs) {
            const fullPath = join(options.root, ref)
            if (!existsSync(fullPath) || !lstatSync(fullPath).isFile()) {
              errors.push(`${key}: missing evidenceRef ${ref}`)
            }
          }
        }
      }
    } else {
      if (decision.realizations?.length) errors.push(`${key}: ${decision.disposition} must not name realizations`)
      if (decision.knownLoss) errors.push(`${key}: ${decision.disposition} must not declare knownLoss`)
      if (decision.admissionRefs?.length) errors.push(`${key}: ${decision.disposition} must not name admissionRefs`)
      if (decision.disposition === "upstream_equivalent") {
        const requiredForTarget = obligation.requiredPlatforms.filter((platform) => targetPlatforms.has(platform))
        for (const platform of requiredForTarget) {
          validateAcknowledgement(key, decision, errors, platform)
        }
      } else {
        if (decision.maintainerAcknowledgement) validateAcknowledgement(key, decision, errors)
        for (const platform of OBLIGATION_PLATFORMS) {
          if (decision.platformAcknowledgements?.[platform]) {
            validateAcknowledgement(key, decision, errors, platform)
          }
        }
      }
    }
  }

  for (const key of decisionByKey.keys()) {
    if (!obligationByKey.has(key)) errors.push(`${key}: decision references an unknown obligation`)
  }

  if (options.mode === "admission") {
    for (const platform of targetPlatforms) {
      const binding =
        ledger.aotAdmissionRecords?.[platform] ??
        (ledger.aotAdmissionRecords === undefined ? ledger.aotAdmissionRecord : undefined)
      if (!binding) {
        errors.push(`aot admission: missing aotAdmissionRecord binding for ${platform}`)
      } else {
        const recordPath = join(options.root, binding.path)
        if (!existsSync(recordPath) || !lstatSync(recordPath).isFile()) {
          errors.push(`aot admission: missing admission record ${binding.path}`)
        } else {
          const digest = sha256Hex(readFileSync(recordPath))
          if (digest !== binding.sha256) {
            errors.push(`aot admission: digest mismatch for ${binding.path}`)
          }
        }
      }
    }
  }
}

export function hasAnyPlatformAcknowledgement(decision: PatchObligationDecision): boolean {
  if (!decision.platformAcknowledgements) return false
  return OBLIGATION_PLATFORMS.some((platform) => decision.platformAcknowledgements?.[platform] !== undefined)
}

export function resolveDecisionAcknowledgement(
  decision: PatchObligationDecision,
  platform?: ObligationPlatform,
): MaintainerAcknowledgement | undefined {
  if (platform !== undefined && decision.platformAcknowledgements?.[platform]) {
    return decision.platformAcknowledgements[platform]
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

export function validateAcknowledgement(
  key: string,
  decision: PatchObligationDecision,
  errors: string[],
  platform?: ObligationPlatform,
): void {
  const acknowledgement = resolveDecisionAcknowledgement(decision, platform)
  if (!acknowledgement) {
    errors.push(`${key}: non-ported disposition requires maintainerAcknowledgement`)
    return
  }
  if (!acknowledgement.decidedBy || !acknowledgement.decidedAt || !acknowledgement.reason) {
    errors.push(`${key}: maintainer acknowledgement is incomplete`)
  }
  if (acknowledgement.evidenceRefs.length === 0) errors.push(`${key}: maintainer acknowledgement needs evidenceRefs`)
  if (acknowledgement.decisionSha256 !== decisionSha256(decision, platform)) {
    errors.push(`${key}: maintainer acknowledgement digest does not match the decision`)
  }
}

export function decisionSha256(decision: PatchObligationDecision, platform?: ObligationPlatform): string {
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

function evidenceRank(value: EvidenceClass): number {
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

function parseReceipt(value: unknown, path: string): PatchEvidenceReceipt {
  const record = requiredRecord(value, path)
  if (record.schema !== 2) throw new Error(`${path}: schema must be 2; regenerate receipt with current runner`)
  const outcome = requiredString(record.outcome, `${path}.outcome`)
  if (outcome !== "passed" && outcome !== "failed") throw new Error(`${path}.outcome: expected passed or failed`)
  return {
    schema: 2,
    targetVersion: semverString(record.targetVersion, `${path}.targetVersion`),
    sourceCommit: requiredString(record.sourceCommit, `${path}.sourceCommit`),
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

function requiredRecord(value: unknown, path: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error(`${path}: expected object`)
  return value as Record<string, unknown>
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
