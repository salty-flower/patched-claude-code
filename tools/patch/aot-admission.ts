#!/usr/bin/env bun
// Deterministically derive AOT releaseEligible from the obligation catalog,
// AOT target ledger, formal Mod/preload manifest, recorded maintainer admission,
// and verified AOT receipt facts. Fail closed on any missing or unsatisfied obligation.

import { createHash } from "node:crypto"
import { existsSync, lstatSync, readFileSync } from "node:fs"
import { join, resolve } from "node:path"
import { createCommand, runCli } from "../lib/cli"
import {
  catalogSha256,
  hasAnyPlatformAcknowledgement,
  isHostAuthorityFamily,
  loadPatchObligationLedger,
  loadPatchObligationRegistry,
  OBLIGATION_PLATFORMS,
  type ObligationPlatform,
  obligationKey,
  type PatchObligation,
  type PatchObligationDecision,
  type PatchObligationLedger,
  type PatchObligationRegistry,
  resolveDecisionAcknowledgement,
  validateAcknowledgement,
  validateRetirementBatch,
} from "../lib/patch-obligations"
import { type AotManifestFeature, packageSources, validateAotReceiptFeatures } from "./aot-package"

const DEFAULT_ROOT = process.env.PATCHED_CC_ROOT ?? resolve(import.meta.dir, "../..")

export type AotEditRecord = {
  name: string
  fileOffset: number
  original: string
  patched: string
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
  target: {
    version: string
    platform: ObligationPlatform
    stockSha256: string
  }
  preAdmissionArtifact: {
    executableSha256: string
    receiptSha256: string
  }
  aotEdits: number
  patches: number
  acknowledgements: AotMaintainerAdmissionAcknowledgement[]
  evidenceRecords: string[]
}

export type LoadedAotMaintainerAdmission = {
  record: AotMaintainerAdmissionRecord
  sha256: string
}

export type DeriveAotAdmissionInput = {
  root?: string
  version: string
  platform: ObligationPlatform
  inputHash: string
  executableSha256: string
  aotEdits: AotEditRecord[]
  hashes: Record<string, string>
  patches: AotManifestFeature[]
  registry?: PatchObligationRegistry
  ledger?: PatchObligationLedger
  manifestFeatures?: AotManifestFeature[]
  admissionRecord?: LoadedAotMaintainerAdmission | null
}

export type AotAdmissionReport = {
  schema: 1
  scope: "aot-obligation-admission"
  targetVersion: string
  platform: ObligationPlatform
  releaseEligible: boolean
  status: "passed" | "blocked"
  inputHash: string
  executableSha256: string
  totalRegistryObligations: number
  platformRequiredObligations: number
  outOfScopePlatformObligations: number
  satisfiedObligations: number
  blockedObligations: number
  dispositions: {
    ported: number
    upstream_equivalent: number
    retired: number
    missing_or_blocked: number
  }
  blockerCategories: {
    missingDisposition: string[]
    unacknowledgedLoss: string[]
    hostAuthorityViolation: string[]
    missingRealizationOrEdit: string[]
    missingEvidenceOrAdmission: string[]
  }
  errors: string[]
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function sha256Hex(data: Buffer | string): string {
  return createHash("sha256").update(data).digest("hex")
}

function isSha256Hex(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{64}$/.test(value)
}

function parseAotMaintainerAdmissionRecord(value: unknown, path: string): AotMaintainerAdmissionRecord {
  if (!isRecord(value)) throw new Error(`${path}: expected JSON object`)
  if (value.schemaVersion !== 1) throw new Error(`${path}: schemaVersion must be 1`)
  if (value.kind !== "aot-maintainer-admission-acknowledgement") {
    throw new Error(`${path}: unexpected kind ${String(value.kind)}`)
  }
  if (typeof value.date !== "string" || value.date.length === 0) throw new Error(`${path}: missing date`)
  if (!isRecord(value.target)) throw new Error(`${path}.target: expected object`)
  const targetVersion = value.target.version
  const targetPlatform = value.target.platform
  const stockSha256 = value.target.stockSha256
  if (typeof targetVersion !== "string" || targetVersion.length === 0) {
    throw new Error(`${path}.target.version: expected non-empty string`)
  }
  if (typeof targetPlatform !== "string" || !OBLIGATION_PLATFORMS.includes(targetPlatform as ObligationPlatform)) {
    throw new Error(`${path}.target.platform: unsupported platform ${String(targetPlatform)}`)
  }
  if (!isSha256Hex(stockSha256)) throw new Error(`${path}.target.stockSha256: expected lowercase SHA-256`)

  if (!isRecord(value.preAdmissionArtifact)) throw new Error(`${path}.preAdmissionArtifact: expected object`)
  const executableSha256 = value.preAdmissionArtifact.executableSha256
  const receiptSha256 = value.preAdmissionArtifact.receiptSha256
  if (!isSha256Hex(executableSha256)) {
    throw new Error(`${path}.preAdmissionArtifact.executableSha256: expected lowercase SHA-256`)
  }
  if (!isSha256Hex(receiptSha256)) {
    throw new Error(`${path}.preAdmissionArtifact.receiptSha256: expected lowercase SHA-256`)
  }

  if (typeof value.aotEdits !== "number" || !Number.isSafeInteger(value.aotEdits) || value.aotEdits <= 0) {
    throw new Error(`${path}.aotEdits: expected positive integer`)
  }
  if (typeof value.patches !== "number" || !Number.isSafeInteger(value.patches) || value.patches <= 0) {
    throw new Error(`${path}.patches: expected positive integer`)
  }

  if (!Array.isArray(value.acknowledgements) || value.acknowledgements.length === 0) {
    throw new Error(`${path}.acknowledgements: expected non-empty array`)
  }
  const seenAckIds = new Set<string>()
  const acknowledgements: AotMaintainerAdmissionAcknowledgement[] = []
  for (const [index, entry] of value.acknowledgements.entries()) {
    if (
      !isRecord(entry) ||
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

  if (!Array.isArray(value.evidenceRecords) || value.evidenceRecords.length === 0) {
    throw new Error(`${path}.evidenceRecords: expected non-empty array`)
  }
  const evidenceRecords: string[] = []
  const seenEvidence = new Set<string>()
  for (const [index, item] of value.evidenceRecords.entries()) {
    if (typeof item !== "string" || item.length === 0) {
      throw new Error(`${path}.evidenceRecords[${index}]: expected non-empty string`)
    }
    if (seenEvidence.has(item)) throw new Error(`${path}.evidenceRecords: duplicate ${item}`)
    seenEvidence.add(item)
    evidenceRecords.push(item)
  }

  return {
    schemaVersion: 1,
    kind: "aot-maintainer-admission-acknowledgement",
    date: value.date,
    target: {
      version: targetVersion,
      platform: targetPlatform as ObligationPlatform,
      stockSha256,
    },
    preAdmissionArtifact: {
      executableSha256,
      receiptSha256,
    },
    aotEdits: value.aotEdits,
    patches: value.patches,
    acknowledgements,
    evidenceRecords,
  }
}

export function loadAotMaintainerAdmissionRecord(
  root: string,
  relativePath: string,
  expectedSha256?: string,
): LoadedAotMaintainerAdmission {
  const fullPath = resolve(root, relativePath)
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

function validateAotEdits(edits: AotEditRecord[], errors: string[]): Map<string, AotEditRecord> {
  const byName = new Map<string, AotEditRecord>()
  if (!Array.isArray(edits) || edits.length === 0) {
    errors.push("aotEdits: expected non-empty edit inventory")
    return byName
  }
  const intervals: Array<{ name: string; start: number; end: number }> = []
  for (const [index, edit] of edits.entries()) {
    if (
      !isRecord(edit) ||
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

export function deriveAotAdmission(input: DeriveAotAdmissionInput): AotAdmissionReport {
  const root = input.root ?? DEFAULT_ROOT
  const errors: string[] = []
  const missingDisposition = new Set<string>()
  const unacknowledgedLoss = new Set<string>()
  const hostAuthorityViolation = new Set<string>()
  const missingRealizationOrEdit = new Set<string>()
  const missingEvidenceOrAdmission = new Set<string>()

  let registry: PatchObligationRegistry | undefined = input.registry
  if (!registry) {
    try {
      registry = loadPatchObligationRegistry(root)
    } catch (error) {
      errors.push(`registry: ${(error as Error).message}`)
    }
  }

  let ledger: PatchObligationLedger | undefined = input.ledger
  if (!ledger) {
    try {
      ledger = loadPatchObligationLedger(root, input.version)
    } catch (error) {
      errors.push(`ledger: ${(error as Error).message}`)
    }
  }

  const knownObligationIds = new Set<string>(registry ? registry.obligations.map(obligationKey) : [])

  if (!isSha256Hex(input.inputHash)) errors.push("receipt: invalid inputHash")
  if (!isSha256Hex(input.executableSha256)) errors.push("receipt: invalid executableSha256")
  if (!isRecord(input.hashes)) {
    errors.push("receipt: invalid hashes map")
  } else {
    for (const [file, digest] of Object.entries(input.hashes)) {
      if (!isSha256Hex(digest)) errors.push(`receipt.hashes[${file}]: invalid SHA-256`)
    }
    if (input.hashes.claude !== input.executableSha256) {
      errors.push("receipt: hashes.claude does not match executableSha256")
    }
    if (!isSha256Hex(input.hashes["anti-trace.js"])) {
      errors.push("receipt: missing anti-trace.js hash")
    }
  }

  const editsByName = validateAotEdits(input.aotEdits, errors)

  let validatedReceiptFeatures: AotManifestFeature[] = []
  try {
    validatedReceiptFeatures = validateAotReceiptFeatures(
      input.patches,
      isRecord(input.hashes) ? input.hashes : undefined,
      knownObligationIds.size > 0 ? knownObligationIds : undefined,
    )
  } catch (error) {
    errors.push(`receipt.patches: ${(error as Error).message}`)
  }

  let manifestFeatures: AotManifestFeature[] | undefined = input.manifestFeatures
  if (!manifestFeatures) {
    try {
      manifestFeatures = packageSources(undefined, {
        repoRoot: root,
        ...(knownObligationIds.size > 0 ? { knownObligationIds } : {}),
      }).patches
    } catch (error) {
      errors.push(`manifest: ${(error as Error).message}`)
    }
  }

  if (manifestFeatures && validatedReceiptFeatures.length > 0) {
    if (JSON.stringify(validatedReceiptFeatures) !== JSON.stringify(manifestFeatures)) {
      errors.push("receipt.patches: feature manifest drift from runtime/aot/manifest.toml")
    }
  }

  const featureByName = new Map<string, AotManifestFeature>()
  for (const feature of validatedReceiptFeatures) {
    featureByName.set(feature.name, feature)
  }

  if (!registry) {
    return buildReport(
      input,
      0,
      0,
      0,
      0,
      { ported: 0, upstream_equivalent: 0, retired: 0, missing_or_blocked: 0 },
      {
        missingDisposition,
        unacknowledgedLoss,
        hostAuthorityViolation,
        missingRealizationOrEdit,
        missingEvidenceOrAdmission,
      },
      errors,
    )
  }

  if (!registry.maintainerAcknowledgement) {
    errors.push("registry: missing maintainer acknowledgement")
  } else if (registry.maintainerAcknowledgement.catalogSha256 !== catalogSha256(registry)) {
    errors.push("registry: maintainer acknowledgement digest does not match the catalog")
  }

  const obligationByKey = new Map<string, PatchObligation>()
  for (const obligation of registry.obligations) {
    const key = obligationKey(obligation)
    if (obligationByKey.has(key)) errors.push(`${key}: duplicate registry obligation`)
    else obligationByKey.set(key, obligation)
  }

  const platformObligations = registry.obligations.filter((obligation) =>
    obligation.requiredPlatforms.includes(input.platform),
  )
  const outOfScopeCount = registry.obligations.length - platformObligations.length

  if (!ledger) {
    for (const obligation of platformObligations) {
      const key = obligationKey(obligation)
      missingDisposition.add(key)
      errors.push(`${key}: missing target disposition`)
    }
    return buildReport(
      input,
      registry.obligations.length,
      platformObligations.length,
      outOfScopeCount,
      0,
      { ported: 0, upstream_equivalent: 0, retired: 0, missing_or_blocked: platformObligations.length },
      {
        missingDisposition,
        unacknowledgedLoss,
        hostAuthorityViolation,
        missingRealizationOrEdit,
        missingEvidenceOrAdmission,
      },
      errors,
    )
  }

  if (ledger.targetVersion !== input.version) {
    errors.push(`ledger: targetVersion ${ledger.targetVersion} does not match ${input.version}`)
  }
  if (ledger.targetKind !== "aot") {
    errors.push(`ledger: targetKind must be "aot", got ${String(ledger.targetKind ?? "js-bundle")}`)
  }
  if (!ledger.targetPlatforms?.includes(input.platform)) {
    errors.push(`ledger: targetPlatforms does not include ${input.platform}`)
  }

  validateRetirementBatch(ledger, errors)

  const ledgerAdmissionBinding =
    ledger.aotAdmissionRecords?.[input.platform] ??
    (ledger.aotAdmissionRecords === undefined ? ledger.aotAdmissionRecord : undefined)

  let loadedAdmission: LoadedAotMaintainerAdmission | null = null
  if (input.admissionRecord !== undefined) {
    loadedAdmission = input.admissionRecord
    if (!loadedAdmission) {
      errors.push("admissionRecord: missing AOT maintainer admission record")
    } else if (ledgerAdmissionBinding && loadedAdmission.sha256 !== ledgerAdmissionBinding.sha256) {
      errors.push("admissionRecord: digest does not match ledger.aotAdmissionRecord.sha256")
    }
  } else if (!ledgerAdmissionBinding) {
    errors.push(`ledger: missing aotAdmissionRecord binding for ${input.platform}`)
  } else {
    try {
      loadedAdmission = loadAotMaintainerAdmissionRecord(
        root,
        ledgerAdmissionBinding.path,
        ledgerAdmissionBinding.sha256,
      )
    } catch (error) {
      errors.push(`admissionRecord: ${(error as Error).message}`)
    }
  }

  const knownAdmissionIds = new Set<string>()
  if (loadedAdmission) {
    const { record } = loadedAdmission
    if (record.target.version !== input.version) {
      errors.push(`admissionRecord: target version ${record.target.version} does not match ${input.version}`)
    }
    if (record.target.platform !== input.platform) {
      errors.push(`admissionRecord: target platform ${record.target.platform} does not match ${input.platform}`)
    }
    if (record.target.stockSha256 !== input.inputHash) {
      errors.push("admissionRecord: stockSha256 does not match inputHash")
    }
    if (record.preAdmissionArtifact.executableSha256 !== input.executableSha256) {
      errors.push("admissionRecord: executableSha256 does not match built executable")
    }
    if (record.aotEdits !== input.aotEdits.length) {
      errors.push(`admissionRecord: aotEdits count ${record.aotEdits} does not match ${input.aotEdits.length}`)
    }
    if (record.patches !== input.patches.length) {
      errors.push(`admissionRecord: patches count ${record.patches} does not match ${input.patches.length}`)
    }
    for (const ack of record.acknowledgements) knownAdmissionIds.add(ack.id)
    for (const evidencePath of record.evidenceRecords) {
      const fullPath = resolve(root, evidencePath)
      if (!existsSync(fullPath) || !lstatSync(fullPath).isFile()) {
        errors.push(`admissionRecord: missing evidence record ${evidencePath}`)
      }
    }
  }

  const decisionByKey = new Map<string, PatchObligationDecision>()
  for (const decision of ledger.decisions) {
    const key = obligationKey(decision)
    if (decisionByKey.has(key)) errors.push(`${key}: duplicate target decision`)
    else decisionByKey.set(key, decision)
    if (!obligationByKey.has(key)) errors.push(`${key}: decision references an unknown obligation`)
  }

  const blockerByKey = new Map<string, { reason: string; category: string }>()
  for (const blocker of ledger.knownBlockers ?? []) {
    const key = obligationKey(blocker)
    if (blockerByKey.has(key)) errors.push(`${key}: duplicate knownBlocker`)
    else blockerByKey.set(key, { reason: blocker.reason, category: blocker.category })
    if (!obligationByKey.has(key)) errors.push(`${key}: knownBlocker references an unknown obligation`)
    if (decisionByKey.has(key)) errors.push(`${key}: obligation cannot appear in both decisions and knownBlockers`)
  }

  const mappedManifestPairs = new Set<string>()
  const mappedNativeEdits = new Set<string>()
  let portedCount = 0
  let equivalentCount = 0
  let retiredCount = 0
  let missingOrBlockedCount = 0
  let satisfiedCount = 0

  for (const obligation of platformObligations) {
    const key = obligationKey(obligation)
    const decision = decisionByKey.get(key)
    if (!decision) {
      missingOrBlockedCount++
      missingDisposition.add(key)
      const blocker = blockerByKey.get(key)
      errors.push(
        blocker
          ? `${key}: missing target disposition (${blocker.category}: ${blocker.reason})`
          : `${key}: missing target disposition`,
      )
      continue
    }

    const beforeErrors = errors.length

    if (decision.disposition === "retired") {
      retiredCount++
      if (decision.realizations?.length) errors.push(`${key}: retired decision must not name realizations`)
      const platformAck = resolveDecisionAcknowledgement(decision, input.platform)
      if (platformAck) {
        const prevLen = errors.length
        validateAcknowledgement(key, decision, errors, input.platform)
        if (errors.length > prevLen) missingEvidenceOrAdmission.add(key)
      } else if (hasAnyPlatformAcknowledgement(decision) || !ledger.retirementAcknowledgement) {
        missingEvidenceOrAdmission.add(key)
        errors.push(`${key}: retired decision lacks maintainer acknowledgement for ${input.platform}`)
      }
    } else if (decision.disposition === "upstream_equivalent") {
      equivalentCount++
      if (decision.realizations?.length) errors.push(`${key}: upstream_equivalent decision must not name realizations`)
      const platformAck = resolveDecisionAcknowledgement(decision, input.platform)
      const prevLen = errors.length
      validateAcknowledgement(key, decision, errors, input.platform)
      if (errors.length > prevLen) missingEvidenceOrAdmission.add(key)
      for (const ref of platformAck?.evidenceRefs ?? []) {
        const refFile = ref.split("#")[0] ?? ref
        const fullPath = resolve(root, refFile)
        if (!existsSync(fullPath) || !lstatSync(fullPath).isFile()) {
          missingEvidenceOrAdmission.add(key)
          errors.push(`${key}: missing equivalence evidenceRef ${ref}`)
        }
      }
    } else {
      portedCount++
      const platformAck = resolveDecisionAcknowledgement(decision, input.platform)
      const platformRealizations = (decision.realizations ?? []).filter((realization) =>
        realization.platforms.includes(input.platform),
      )
      if (platformRealizations.length === 0) {
        missingRealizationOrEdit.add(key)
        errors.push(`${key}: ported decision has no realization covering ${input.platform}`)
      }

      let hasNativeRealization = false
      for (const realization of platformRealizations) {
        if (realization.kind === "aot-preload" || realization.kind === "aot-mod") {
          const expectedFeatureKind = realization.kind === "aot-preload" ? "preload" : "mod-hook"
          const feature = featureByName.get(realization.feature)
          if (!feature) {
            missingRealizationOrEdit.add(key)
            errors.push(`${key}: realization references unknown manifest feature ${realization.feature}`)
          } else {
            if (feature.kind !== expectedFeatureKind) {
              missingRealizationOrEdit.add(key)
              errors.push(
                `${key}: feature ${realization.feature} has kind ${feature.kind}, expected ${expectedFeatureKind}`,
              )
            }
            if (!feature.obligation_ids.includes(key)) {
              missingRealizationOrEdit.add(key)
              errors.push(`${key}: manifest feature ${realization.feature} does not list ${key} in obligation_ids`)
            }
            mappedManifestPairs.add(`${feature.name}::${key}`)
          }
        } else {
          hasNativeRealization = true
          for (const editName of realization.edits) {
            if (!editsByName.has(editName)) {
              missingRealizationOrEdit.add(key)
              errors.push(`${key}: missing aot-native edit ${editName} in receipt.aotEdits`)
            } else {
              mappedNativeEdits.add(editName)
            }
          }
        }
      }

      if (isHostAuthorityFamily(obligation.familyId) && !hasNativeRealization && !platformAck) {
        hostAuthorityViolation.add(key)
        errors.push(
          `${key}: ADR-0014 host-authority obligation cannot be satisfied by functional Mod realizations alone on ${input.platform}`,
        )
      }

      if (decision.knownLoss) {
        if (!platformAck) {
          unacknowledgedLoss.add(key)
          errors.push(`${key}: partial realization has unacknowledged loss (${decision.knownLoss})`)
        } else {
          const prevLen = errors.length
          validateAcknowledgement(key, decision, errors, input.platform)
          if (errors.length > prevLen) unacknowledgedLoss.add(key)
        }
      } else if (platformAck) {
        const prevLen = errors.length
        validateAcknowledgement(key, decision, errors, input.platform)
        if (errors.length > prevLen) missingEvidenceOrAdmission.add(key)
      }

      if (!decision.evidenceRefs?.length) {
        missingEvidenceOrAdmission.add(key)
        errors.push(`${key}: ported AOT decision requires evidenceRefs`)
      } else {
        for (const ref of decision.evidenceRefs) {
          const refFile = ref.split("#")[0] ?? ref
          const fullPath = resolve(root, refFile)
          if (!existsSync(fullPath) || !lstatSync(fullPath).isFile()) {
            missingEvidenceOrAdmission.add(key)
            errors.push(`${key}: missing evidenceRef ${ref}`)
          }
        }
      }

      for (const admissionId of decision.admissionRefs ?? []) {
        if (!knownAdmissionIds.has(admissionId)) {
          missingEvidenceOrAdmission.add(key)
          errors.push(`${key}: unknown admissionRef ${admissionId}`)
        }
      }
    }

    if (errors.length === beforeErrors) {
      satisfiedCount++
    }
  }

  for (const feature of validatedReceiptFeatures) {
    for (const id of feature.obligation_ids) {
      const pairKey = `${feature.name}::${id}`
      if (!mappedManifestPairs.has(pairKey)) {
        errors.push(`manifest feature ${feature.name}: obligation ${id} is not bound by a ported ledger realization`)
      }
    }
  }

  for (const editName of editsByName.keys()) {
    if (!mappedNativeEdits.has(editName)) {
      errors.push(`aotEdits: active binary edit ${editName} is not mapped to any ported obligation`)
    }
  }

  return buildReport(
    input,
    registry.obligations.length,
    platformObligations.length,
    outOfScopeCount,
    satisfiedCount,
    {
      ported: portedCount,
      upstream_equivalent: equivalentCount,
      retired: retiredCount,
      missing_or_blocked: missingOrBlockedCount,
    },
    {
      missingDisposition,
      unacknowledgedLoss,
      hostAuthorityViolation,
      missingRealizationOrEdit,
      missingEvidenceOrAdmission,
    },
    errors,
  )
}

function buildReport(
  input: DeriveAotAdmissionInput,
  totalRegistryObligations: number,
  platformRequiredObligations: number,
  outOfScopePlatformObligations: number,
  satisfiedObligations: number,
  dispositions: AotAdmissionReport["dispositions"],
  categories: {
    missingDisposition: Set<string>
    unacknowledgedLoss: Set<string>
    hostAuthorityViolation: Set<string>
    missingRealizationOrEdit: Set<string>
    missingEvidenceOrAdmission: Set<string>
  },
  errors: string[],
): AotAdmissionReport {
  const uniqueErrors = [...new Set(errors)].sort()
  const releaseEligible = uniqueErrors.length === 0
  return {
    schema: 1,
    scope: "aot-obligation-admission",
    targetVersion: input.version,
    platform: input.platform,
    releaseEligible,
    status: releaseEligible ? "passed" : "blocked",
    inputHash: input.inputHash,
    executableSha256: input.executableSha256,
    totalRegistryObligations,
    platformRequiredObligations,
    outOfScopePlatformObligations,
    satisfiedObligations: releaseEligible ? platformRequiredObligations : satisfiedObligations,
    blockedObligations: Math.max(0, platformRequiredObligations - satisfiedObligations),
    dispositions,
    blockerCategories: {
      missingDisposition: [...categories.missingDisposition].sort(),
      unacknowledgedLoss: [...categories.unacknowledgedLoss].sort(),
      hostAuthorityViolation: [...categories.hostAuthorityViolation].sort(),
      missingRealizationOrEdit: [...categories.missingRealizationOrEdit].sort(),
      missingEvidenceOrAdmission: [...categories.missingEvidenceOrAdmission].sort(),
    },
    errors: uniqueErrors,
  }
}

export function isAotReleaseEligible(input: DeriveAotAdmissionInput): boolean {
  return deriveAotAdmission(input).releaseEligible
}

export function deriveAotAdmissionFromReceipt(
  receiptPath: string,
  options: { root?: string } = {},
): AotAdmissionReport {
  const root = options.root ?? DEFAULT_ROOT
  const resolvedReceipt = resolve(root, receiptPath)
  if (!existsSync(resolvedReceipt) || !lstatSync(resolvedReceipt).isFile()) {
    throw new Error(`missing AOT receipt: ${resolvedReceipt}`)
  }
  const parsed = JSON.parse(readFileSync(resolvedReceipt, "utf8")) as unknown
  if (!isRecord(parsed)) throw new Error(`invalid AOT receipt JSON: ${resolvedReceipt}`)
  const version = typeof parsed.version === "string" ? parsed.version : ""
  const platformCandidate = typeof parsed.platform === "string" ? parsed.platform : ""
  if (!OBLIGATION_PLATFORMS.includes(platformCandidate as ObligationPlatform)) {
    throw new Error(`unsupported AOT receipt platform: ${platformCandidate}`)
  }
  const hashes = isRecord(parsed.hashes) ? (parsed.hashes as Record<string, string>) : {}
  return deriveAotAdmission({
    root,
    version,
    platform: platformCandidate as ObligationPlatform,
    inputHash: typeof parsed.inputHash === "string" ? parsed.inputHash : "",
    executableSha256: typeof hashes.claude === "string" ? hashes.claude : "",
    aotEdits: Array.isArray(parsed.aotEdits) ? (parsed.aotEdits as AotEditRecord[]) : [],
    hashes,
    patches: Array.isArray(parsed.patches) ? (parsed.patches as AotManifestFeature[]) : [],
  })
}

function main(): number {
  const program = createCommand("aot-admission")
    .option("--receipt <path>", "path to AOT receipt.json", join("dist", "aot", "2.1.347", "linux-x64", "receipt.json"))
    .option("--report-only", "exit 0 even when releaseEligible is false", false)
    .parse(process.argv.slice(2), { from: "user" })
  const opts = program.opts<{ receipt: string; reportOnly?: boolean }>()
  const report = deriveAotAdmissionFromReceipt(opts.receipt, { root: DEFAULT_ROOT })
  console.log(JSON.stringify(report, null, 2))
  return report.releaseEligible || opts.reportOnly ? 0 : 1
}

if (import.meta.main) runCli(main)
