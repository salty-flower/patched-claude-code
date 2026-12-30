#!/usr/bin/env bun
// Build the deterministic Darwin arm64 2.1.347 ADR-0007 admission proposal,
// execute real-OS Darwin AOT oracle suites into a callback-backed schema-2 PatchEvidenceReceipt,
// and (only when explicitly invoked after sole-maintainer sign-off) materialize
// the 3 Commit-B admission files allowed by verifyGitAdmissionCommitLineage.

import { strict as assert } from "node:assert"
import { createHash } from "node:crypto"
import {
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join, resolve } from "node:path"
import { createCommand, runCli } from "../lib/cli"
import {
  type AotMaintainerAdmissionAcknowledgement,
  type AotMaintainerAdmissionRecord,
  aotPlatformDecisionSha256,
  collectRequiredAotPlatformEvidenceFiles,
  computeCanonicalPreAdmissionReceiptSha256,
  computeNonAdmissionTrackedTreeSha256,
  DARWIN_21347_PROPOSAL_DOC_PATH,
  DARWIN_21347_REQUIRED_ORACLE_CHECKS,
  DARWIN_21347_STOCK_SHA256,
  DARWIN_21358_REQUIRED_ORACLE_CHECKS,
  type DecisionDigestContext,
  type Disposition,
  type EvidenceClass,
  evidenceRank,
  expectedDedicatedAotAdmissionRecordPattern,
  expectedDedicatedAotOracleReceiptPattern,
  hasSafeCanonicalRepoRelPath,
  isDedicatedAotAdmissionRecordRelPath,
  isDedicatedAotOracleReceiptRelPath,
  isPlaceholderMaintainerIdentity,
  loadAotMaintainerAdmissionRecord,
  loadPatchObligationLedger,
  loadPatchObligationRegistry,
  type MaintainerAcknowledgement,
  type OracleEvidenceResult,
  obligationKey,
  type PatchEvidenceReceipt,
  type PatchObligation,
  type PatchObligationDecision,
  type PatchObligationLedger,
  type PatchObligationRegistry,
  PROTECTED_LINUX_21347_ADMISSION_RECORD_PATH,
  parseApprovedDarwin21347ProposalMarkdown,
  parsePatchEvidenceReceipt,
  REQUIRED_AOT_ADMISSION_ACKNOWLEDGEMENTS,
  resolveGitHeadCommit,
  verifyPatchObligations,
} from "../lib/patch-obligations"
import { type OracleCheck, readOracleChecks } from "../test/helpers/oracle-evidence"
import { loadTargetLockfile, selectTargetEdits } from "./aot/target"
import { deriveAotAdmissionFromReceipt } from "./aot-admission"
import { composeTargetPreloadSource, packageSources } from "./aot-package"

export {
  DARWIN_21347_PROPOSAL_DOC_PATH,
  DARWIN_21347_REQUIRED_ORACLE_CHECKS,
  DARWIN_21347_STOCK_SHA256,
  parseApprovedDarwin21347ProposalMarkdown,
}

const DEFAULT_ROOT = process.env.PATCHED_CC_ROOT ?? resolve(import.meta.dir, "../..")

export const DARWIN_21347_VERSION = "2.1.347"
export const DARWIN_21347_PLATFORM = "darwin-arm64" as const
export const DARWIN_21347_PROBE_SHA256 = "cdd7a0680b0919318659bab047a667e7fa2021aeea6269251488a4813a4ce8d9"
export const DARWIN_21347_EXECUTABLE_SHA256 = "71795ae40e99e5784dc61cd1414112461e5246e45e704a83b5f701976f1afd9a"
export const DARWIN_21347_PRELOAD_SHA256 = "671955b4c121e78679a01293ed6e017b94634864f92ac7e3a9513f2c6f36bc75"
export const DARWIN_21347_PRE_ADMISSION_RECEIPT_SHA256 =
  "faedc0eaa393d3a91e3b0b32d20f62138448c5707cd8ede9684d7a778c751453"

export const DARWIN_21347_KEYCHAIN_DOC_PATH = "docs/records/2026-12-24-aot-darwin-keychain.md"
export const DEFAULT_DARWIN_21347_ADMISSION_RECORD_PATH = "docs/records/2026-12-25-aot-darwin-release-admission.json"
export const DEFAULT_DARWIN_21347_ORACLE_RECEIPT_PATH = "docs/records/2026-12-25-aot-darwin-oracle-receipt.json"

export const DARWIN_ORACLE_SUITES = [
  "tools/test/aot-darwin-keychain.test.ts",
  "tools/test/aot-macho.test.ts",
  "tools/test/aot-target-lockfile.test.ts",
  "tools/test/aot-obligations.test.ts",
  "tools/test/aot-darwin-privacy.test.ts",
  "tools/test/aot-darwin-functional.test.ts",
] as const

export const DARWIN_21347_ADMISSION_ACKNOWLEDGEMENTS: readonly AotMaintainerAdmissionAcknowledgement[] = [
  {
    id: "a1a",
    scope:
      "Darwin arm64 OAuth sign-in/refresh/callback, tenant-transition, and explicit-Keychain auth Tier-1 static branches",
    disposition: "accepted_static_pre_construction",
  },
  {
    id: "a1b",
    scope: "Darwin arm64 offline-blocked feedback_survey recorder and caller sites",
    disposition: "accepted_static_pre_construction",
  },
  {
    id: "a1c",
    scope:
      "Darwin arm64 Datadog remote intake response/gzip-retry boundary, BigQuery OAuth 401 refresh recovery, dead-code USER_TYPE=ant endpoint override, and static-census limits for computed targets",
    disposition: "accepted_offline_boundary",
  },
  {
    id: "a2",
    scope:
      "Darwin arm64 blocked or scope-limited worker live paths: daemon remoteControl live bridge, scheduled cloud poll, Chrome AEAD localPairing sealed reply, CCR session-tunnel relay, attach-serve post-gate, and self-hosted runner/proxy plus --ant-* tooling",
    disposition: "accepted_blocked_scope",
  },
  {
    id: "a3",
    scope: "Darwin arm64 --voice-call-helper pre-telemetry native voice-call.node path excluded from automated tests",
    disposition: "accepted_blocked_pre_telemetry",
  },
  {
    id: "a4",
    scope:
      "Darwin arm64 2.1.347 obligation dispositions aligned with Paseo/Agent SDK primary product scope: 22 TUI/later/workflow-history/auto-mode retirements, 8 upstream-equivalence decisions including standalone AOT Agent SDK SessionStore DCE and Paseo split-config resume/continue, 17 partial-loss and host-authority Mod acknowledgements, and 12 explicit-macos-keychain native/preload realizations for the 250-edit Mach-O artifact",
    disposition: "accepted_final_obligation_dispositions",
  },
] as const

export const DARWIN_21347_EVIDENCE_RECORDS = [
  "docs/records/2026-12-17-aot-native-privacy.md",
  "docs/records/2026-12-17-aot-analytics-callers.md",
  "docs/records/2026-12-20-aot-tier1-surfaces.md",
  "docs/records/2026-12-20-aot-worker-entrypoints.md",
  "docs/records/2026-12-20-aot-local-tier1-recorders.md",
  "docs/records/2026-12-20-aot-local-tier1-surveys.md",
  "docs/records/2026-12-20-aot-local-tier1-exporters-trace.md",
  "docs/records/2026-12-21-aot-arch-cleanup.md",
  "docs/records/2026-12-21-aot-linux-prompt-effort.md",
  DARWIN_21347_KEYCHAIN_DOC_PATH,
  DARWIN_21347_PROPOSAL_DOC_PATH,
] as const

export type DarwinProposedDecisionRow = {
  key: string
  familyId: string
  invariantId: string
  category: "session-store-equivalence" | "multi-platform-equivalence" | "partial-loss-ported" | "paseo-scope-retired"
  disposition: Disposition
  knownLoss?: string
  reason: string
  evidenceRefs: string[]
  decisionSha256: string
}

export type Darwin21347AdmissionProposal = {
  version: string
  platform: "darwin-arm64"
  sourceCommit: string
  sourceTreeSha256: string
  date: string
  decidedBy: string
  admissionRecordPath: string
  oracleReceiptPath: string
  proposedRows: DarwinProposedDecisionRow[]
  oracleReceipt: PatchEvidenceReceipt
  oracleReceiptJson: string
  oracleReceiptSha256: string
  admissionRecord: AotMaintainerAdmissionRecord
  admissionRecordJson: string
  admissionRecordSha256: string
  ledger: PatchObligationLedger
  ledgerJson: string
}

type SpecEntry = {
  category: DarwinProposedDecisionRow["category"]
  reason: string
  evidenceRefs: string[]
}

const EQUIVALENCE_SPECS: Record<string, SpecEntry> = {
  "explicit-macos-keychain/explicit-macos-keychain-session-store-resume": {
    category: "session-store-equivalence",
    reason:
      "Maintainer accepted upstream-equivalence for explicit-macos-keychain-session-store-resume on standalone 2.1.347 Darwin arm64 AOT under the Paseo/Agent SDK scope: 309,100-body disassembly against 2.1.337 chunk-fn7rfrzm.js and empty-directory runtime DCE probe confirm Bun AOT dead-code-eliminated the 2.1.337 SessionStore.load() temp-dir .credentials.json copier and bare security fallback from compiled query() (body#228040, whose sole internal caller is scheduledTasks body#228595), while compiled TranscriptMirrorBatcher SessionStore.append(), zero-hydration native body#228129 --resume and --continue turns, and split-config CLAUDE_SECURESTORAGE_CONFIG_DIR ephemeral --resume and --continue subprocesses authenticate strictly from the selected Keychain with unreadable .credentials.json decoys and zero bare security calls (external unbundled @anthropic-ai/claude-agent-sdk JS host hydration lies outside the standalone binary artifact).",
    evidenceRefs: [
      DARWIN_21347_KEYCHAIN_DOC_PATH,
      "tools/test/aot-darwin-keychain.test.ts",
      DARWIN_21347_PROPOSAL_DOC_PATH,
    ],
  },
  "agent-memory-discovery/agents-md-native-hook-load": {
    category: "multi-platform-equivalence",
    reason:
      "Maintainer accepted upstream-equivalence for 2.1.347 Darwin arm64 AOT: stock and patched Mach-O binaries both execute the built-in agents-md discovery path and load ancestor, project, and nested AGENTS.md in order without CLAUDE.md.",
    evidenceRefs: [
      "docs/records/2026-12-17-aot-routing-context-family-map.md",
      "docs/records/2026-09-24-2.1.281-agents-md-hook-obligation.md",
      "tools/test/aot-darwin-functional.test.ts",
      DARWIN_21347_PROPOSAL_DOC_PATH,
    ],
  },
  "anti-trace/require-local-opt-in-for-served-tool-text-list": {
    category: "multi-platform-equivalence",
    reason:
      "Maintainer accepted upstream-equivalence for 2.1.347 Darwin arm64 AOT: upstream removed served Agent-list configuration in 2.1.310+, leaving compiled local prompt guidance while served Agent description gating remains natively ported.",
    evidenceRefs: [
      "docs/records/2026-10-24-2.1.310-maintainer-review.md",
      "docs/records/2026-10-24-2.1.310-target-bump.md",
      "tools/test/aot-darwin-functional.test.ts",
      DARWIN_21347_PROPOSAL_DOC_PATH,
    ],
  },
  "fable-model-picker/oauth-primary-picker-shows-local-fable": {
    category: "multi-platform-equivalence",
    reason:
      "Maintainer accepted upstream-equivalence for 2.1.347 Darwin arm64 AOT: the compiled OAuth primary picker includes the local Fable row natively alongside ported custom model slots.",
    evidenceRefs: [
      "docs/records/2026-09-24-2.1.281-obligation-decisions.md",
      "docs/records/2026-12-19-aot-native-picker-effort.md",
      "tools/test/aot-darwin-functional.test.ts",
      DARWIN_21347_PROPOSAL_DOC_PATH,
    ],
  },
  "fable-model-picker/oauth-standard-picker-shows-local-fable": {
    category: "multi-platform-equivalence",
    reason:
      "Maintainer accepted upstream-equivalence for 2.1.347 Darwin arm64 AOT: the compiled OAuth standard picker includes the local Fable row natively alongside ported custom model slots.",
    evidenceRefs: [
      "docs/records/2026-09-24-2.1.281-obligation-decisions.md",
      "docs/records/2026-12-19-aot-native-picker-effort.md",
      "tools/test/aot-darwin-functional.test.ts",
      DARWIN_21347_PROPOSAL_DOC_PATH,
    ],
  },
  "file-read-path-context/read-result-path-unchanged": {
    category: "multi-platform-equivalence",
    reason:
      "Maintainer accepted upstream-equivalence for 2.1.347 Darwin arm64 AOT: upstream removed the file_unchanged Read result schema, producer, and renderer in 2.1.318+, while active Read path-context variants remain ported.",
    evidenceRefs: [
      "docs/records/2026-11-04-2.1.318-maintainer-review.md",
      "docs/records/2026-11-04-2.1.318-target-bump.md",
      "tools/test/aot-darwin-functional.test.ts",
      DARWIN_21347_PROPOSAL_DOC_PATH,
    ],
  },
  "ultracode-opus46-max/ultracode-effort-notification-max-fallback": {
    category: "multi-platform-equivalence",
    reason:
      "Maintainer accepted upstream-equivalence for 2.1.347 Darwin arm64 AOT: upstream 2.1.285+ displays active effort with a separate Ultracode marker while capability max fallback is natively ported.",
    evidenceRefs: [
      "docs/records/2026-09-30-2.1.285-ultracode-decisions.md",
      "docs/records/2026-12-19-aot-native-picker-effort.md",
      "tools/test/aot-darwin-functional.test.ts",
      DARWIN_21347_PROPOSAL_DOC_PATH,
    ],
  },
  "ultracode-opus46-max/ultracode-settings-report-max-fallback": {
    category: "multi-platform-equivalence",
    reason:
      "Maintainer accepted upstream-equivalence for 2.1.347 Darwin arm64 AOT: upstream 2.1.285+ reports active Ultracode independently of effort through the natively ported capability fallback gate.",
    evidenceRefs: [
      "docs/records/2026-09-30-2.1.285-ultracode-decisions.md",
      "docs/records/2026-12-19-aot-native-picker-effort.md",
      "tools/test/aot-darwin-functional.test.ts",
      DARWIN_21347_PROPOSAL_DOC_PATH,
    ],
  },
}

function sha256Hex(input: Buffer | string): string {
  return createHash("sha256").update(input).digest("hex")
}

function adaptLinuxReasonToDarwin(linuxReason: string): string {
  return linuxReason.replaceAll("Linux x64 AOT", "Darwin arm64 AOT").replaceAll("Linux x64", "Darwin arm64")
}

function dedupeStrings(items: readonly string[]): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const item of items) {
    if (!seen.has(item)) {
      seen.add(item)
      out.push(item)
    }
  }
  return out
}

function maxEvidenceClass(left: EvidenceClass, right: EvidenceClass): EvidenceClass {
  return evidenceRank(left) >= evidenceRank(right) ? left : right
}

function collectPortedDarwinOracles(
  registry: PatchObligationRegistry,
  ledger: Pick<PatchObligationLedger, "decisions">,
): Map<string, PatchObligation> {
  const decisionByKey = new Map(ledger.decisions.map((decision) => [obligationKey(decision), decision]))
  const portedByOracle = new Map<string, PatchObligation>()
  for (const obligation of registry.obligations) {
    if (!obligation.requiredPlatforms.includes(DARWIN_21347_PLATFORM)) continue
    const decision = decisionByKey.get(obligationKey(obligation))
    if (!decision || decision.disposition !== "ported") continue
    for (const oracleId of obligation.oracleIds) {
      portedByOracle.set(oracleId, obligation)
    }
  }
  return portedByOracle
}

type DarwinChecks = {
  root?: string
  sourceCommit: string
  sourceTreeSha256?: string
  admissionRecordPath?: string
  oracleReceiptPath?: string
  checks: readonly OracleCheck[]
  registry?: PatchObligationRegistry
  ledger?: Pick<PatchObligationLedger, "decisions">
}

export function assembleDarwin21347OracleReceiptFromChecks(options: DarwinChecks): PatchEvidenceReceipt {
  return assembleDarwinReceipt(
    {
      ...options,
      admissionRecordPath: options.admissionRecordPath ?? DEFAULT_DARWIN_21347_ADMISSION_RECORD_PATH,
      oracleReceiptPath: options.oracleReceiptPath ?? DEFAULT_DARWIN_21347_ORACLE_RECEIPT_PATH,
    },
    {
      version: DARWIN_21347_VERSION,
      stock: DARWIN_21347_STOCK_SHA256,
      executable: DARWIN_21347_EXECUTABLE_SHA256,
      roster: DARWIN_21347_REQUIRED_ORACLE_CHECKS,
    },
  )
}

function assembleDarwinReceipt(
  options: DarwinChecks,
  target: { version: string; stock: string; executable: string; roster: Readonly<Record<string, readonly string[]>> },
): PatchEvidenceReceipt {
  const root = options.root ?? DEFAULT_ROOT
  assert(
    /^[0-9a-f]{40}$/.test(options.sourceCommit),
    `expected 40-char lowercase hex sourceCommit, got ${options.sourceCommit}`,
  )
  const registry = options.registry ?? loadPatchObligationRegistry(root)
  const ledger = options.ledger ?? loadPatchObligationLedger(root, target.version)
  const fullLedger = "aotAdmissionRecords" in ledger ? (ledger as PatchObligationLedger) : undefined
  const boundDarwinRecordRel =
    options.admissionRecordPath ?? fullLedger?.aotAdmissionRecords?.[DARWIN_21347_PLATFORM]?.path
  let boundDarwinOracleRel = options.oracleReceiptPath
  if (!boundDarwinOracleRel && boundDarwinRecordRel && existsSync(join(root, boundDarwinRecordRel))) {
    try {
      const rawRec = JSON.parse(readFileSync(join(root, boundDarwinRecordRel), "utf8")) as {
        oracleReceipt?: { path?: string }
      }
      boundDarwinOracleRel = rawRec.oracleReceipt?.path
    } catch {
      // Ignore unparseable prior record during evidence assembly
    }
  }
  let sourceTreeSha256 = options.sourceTreeSha256
  if (sourceTreeSha256 !== undefined) {
    assert(
      /^[0-9a-f]{64}$/.test(sourceTreeSha256),
      `expected 64-char lowercase hex sourceTreeSha256, got ${sourceTreeSha256}`,
    )
  } else if (existsSync(join(root, ".git"))) {
    sourceTreeSha256 = computeNonAdmissionTrackedTreeSha256({
      root,
      version: target.version,
      platform: DARWIN_21347_PLATFORM,
      recordRelPath: boundDarwinRecordRel,
      oracleReceiptRelPath: boundDarwinOracleRel,
      treeRef: options.sourceCommit,
    })
  } else {
    throw new Error("Darwin receipt assembly requires sourceTreeSha256 outside a git repository")
  }
  const portedByOracle = collectPortedDarwinOracles(registry, ledger)

  const expectedOracleIds = Object.keys(target.roster).sort()
  const actualPortedOracleIds = [...portedByOracle.keys()].sort()
  assert.deepEqual(
    expectedOracleIds,
    actualPortedOracleIds,
    "Darwin oracle roster drifted from ported Darwin obligations",
  )

  if (options.checks.length === 0) {
    throw new Error("no Darwin oracle observations were recorded in PCC_ORACLE_RESULTS_FILE")
  }

  const observedByOracle = new Map<string, Map<string, EvidenceClass>>()
  for (const obs of options.checks) {
    if (obs.platform !== DARWIN_21347_PLATFORM) {
      throw new Error(`unexpected platform "${obs.platform}" in Darwin oracle check "${obs.check}"`)
    }
    if (obs.outcome !== "passed") {
      throw new Error(`Darwin oracle observation failed or was skipped (${obs.outcome}): ${obs.check}`)
    }
    for (const oracleId of obs.oracleIds) {
      const requiredChecks = target.roster[oracleId]
      if (!requiredChecks || !portedByOracle.has(oracleId)) {
        throw new Error(`unexpected or non-ported Darwin oracle observation "${oracleId}" (${obs.check})`)
      }
      if (!requiredChecks.includes(obs.check)) {
        throw new Error(`unregistered check "${obs.check}" emitted for Darwin oracle "${oracleId}"`)
      }
      let checkMap = observedByOracle.get(oracleId)
      if (!checkMap) {
        checkMap = new Map<string, EvidenceClass>()
        observedByOracle.set(oracleId, checkMap)
      }
      if (checkMap.has(obs.check)) {
        throw new Error(`duplicate Darwin oracle observation for "${oracleId}": ${obs.check}`)
      }
      checkMap.set(obs.check, obs.evidenceClass)
    }
  }

  const oracleResults: OracleEvidenceResult[] = []
  let receiptMaxClass: EvidenceClass = "static"

  for (const [oracleId, obligation] of portedByOracle) {
    const requiredChecks = target.roster[oracleId]
    assert(requiredChecks && requiredChecks.length > 0, `missing required check roster for ${oracleId}`)
    const checkMap = observedByOracle.get(oracleId)
    if (!checkMap) {
      throw new Error(`missing all oracle observations for "${oracleId}"`)
    }
    let bestClass: EvidenceClass | null = null
    const orderedChecks: string[] = []
    for (const reqCheck of requiredChecks) {
      const cls = checkMap.get(reqCheck)
      if (!cls) {
        throw new Error(`missing required oracle observation for "${oracleId}": ${reqCheck}`)
      }
      orderedChecks.push(reqCheck)
      bestClass = bestClass ? maxEvidenceClass(bestClass, cls) : cls
    }
    if (!bestClass || evidenceRank(bestClass) < evidenceRank(obligation.evidenceClass)) {
      throw new Error(
        `insufficient evidenceClass "${String(bestClass)}" for "${oracleId}" (requires at least "${obligation.evidenceClass}")`,
      )
    }
    receiptMaxClass = maxEvidenceClass(receiptMaxClass, bestClass)
    oracleResults.push({
      oracleId,
      evidenceClass: bestClass,
      outcome: "passed",
      checks: orderedChecks,
    })
  }

  return {
    schema: 2,
    targetVersion: target.version,
    sourceCommit: options.sourceCommit,
    sourceTreeSha256,
    platform: DARWIN_21347_PLATFORM,
    upstreamEntrypointSha256: target.stock,
    patchedEntrypointSha256: target.executable,
    selectedPatchEntries: [],
    executedOracleIds: oracleResults.map((result) => result.oracleId),
    evidenceClass: receiptMaxClass,
    outcome: "passed",
    skippedOracleIds: [],
    oracleResults,
  }
}

export function validateDarwin21347OracleReceiptAgainstRoster(options: {
  receipt: PatchEvidenceReceipt
  expectedSourceCommit: string
  expectedSourceTreeSha256?: string
  registry: PatchObligationRegistry
  ledger: Pick<PatchObligationLedger, "decisions">
}): void {
  const { receipt, expectedSourceCommit, expectedSourceTreeSha256, registry, ledger } = options
  if (receipt.schema !== 2) throw new Error(`oracleReceipt: expected schema 2, got ${String(receipt.schema)}`)
  if (receipt.targetVersion !== DARWIN_21347_VERSION) {
    throw new Error(`oracleReceipt: targetVersion ${receipt.targetVersion} !== ${DARWIN_21347_VERSION}`)
  }
  if (receipt.platform !== DARWIN_21347_PLATFORM) {
    throw new Error(`oracleReceipt: platform ${receipt.platform} !== ${DARWIN_21347_PLATFORM}`)
  }
  if (receipt.sourceCommit !== expectedSourceCommit) {
    throw new Error(`oracleReceipt: sourceCommit ${receipt.sourceCommit} !== ${expectedSourceCommit}`)
  }
  if (!receipt.sourceTreeSha256 || !/^[0-9a-f]{64}$/.test(receipt.sourceTreeSha256)) {
    throw new Error("oracleReceipt: sourceTreeSha256 is required")
  }
  if (expectedSourceTreeSha256 !== undefined && receipt.sourceTreeSha256 !== expectedSourceTreeSha256) {
    throw new Error(`oracleReceipt: sourceTreeSha256 ${receipt.sourceTreeSha256} !== ${expectedSourceTreeSha256}`)
  }
  if (receipt.upstreamEntrypointSha256 !== DARWIN_21347_STOCK_SHA256) {
    throw new Error("oracleReceipt: upstreamEntrypointSha256 mismatch")
  }
  if (receipt.patchedEntrypointSha256 !== DARWIN_21347_EXECUTABLE_SHA256) {
    throw new Error("oracleReceipt: patchedEntrypointSha256 mismatch")
  }
  if (receipt.outcome !== "passed") {
    throw new Error(`oracleReceipt: outcome is ${receipt.outcome}`)
  }
  if (receipt.skippedOracleIds.length > 0) {
    throw new Error("oracleReceipt: skipped oracles are not admissible")
  }

  const portedByOracle = collectPortedDarwinOracles(registry, ledger)
  const expectedOracleIds = Object.keys(DARWIN_21347_REQUIRED_ORACLE_CHECKS).sort()
  assert.deepEqual(expectedOracleIds, [...portedByOracle.keys()].sort())

  if (receipt.oracleResults.length !== expectedOracleIds.length) {
    throw new Error(
      `oracleReceipt: expected ${expectedOracleIds.length} oracleResults, got ${receipt.oracleResults.length}`,
    )
  }
  const seen = new Map<string, OracleEvidenceResult>()
  for (const res of receipt.oracleResults) {
    if (seen.has(res.oracleId)) {
      throw new Error(`oracleReceipt: duplicate oracleResult ${res.oracleId}`)
    }
    seen.set(res.oracleId, res)
  }

  for (const [oracleId, obligation] of portedByOracle) {
    const res = seen.get(oracleId)
    if (!res) throw new Error(`oracleReceipt: missing oracleResult for ${oracleId}`)
    if (res.outcome !== "passed") {
      throw new Error(`oracleReceipt: oracleResult ${oracleId} outcome is ${res.outcome}`)
    }
    if (evidenceRank(res.evidenceClass) < evidenceRank(obligation.evidenceClass)) {
      throw new Error(
        `oracleReceipt: oracleResult ${oracleId} evidenceClass ${res.evidenceClass} < ${obligation.evidenceClass}`,
      )
    }
    const requiredChecks = DARWIN_21347_REQUIRED_ORACLE_CHECKS[oracleId] ?? []
    if (new Set(res.checks).size !== res.checks.length) {
      throw new Error(`oracleReceipt: oracleResult ${oracleId} contains duplicate checks`)
    }
    for (const reqCheck of requiredChecks) {
      if (!res.checks.includes(reqCheck)) {
        throw new Error(`oracleReceipt: oracleResult ${oracleId} missing required check "${reqCheck}"`)
      }
    }
    for (const actualCheck of res.checks) {
      if (!requiredChecks.includes(actualCheck)) {
        throw new Error(`oracleReceipt: oracleResult ${oracleId} contains unregistered check "${actualCheck}"`)
      }
    }
  }

  const executedSorted = [...receipt.executedOracleIds].sort()
  if (JSON.stringify(executedSorted) !== JSON.stringify(expectedOracleIds)) {
    throw new Error("oracleReceipt: executedOracleIds do not match ported Darwin oracle roster")
  }
}

export function verifyDarwin21347PreAdmissionArtifact(root = DEFAULT_ROOT): void {
  const darwinTarget = loadTargetLockfile(join(root, "aot/targets/2.1.347/darwin-arm64.json"))
  assert.equal(darwinTarget.stock.sha256, DARWIN_21347_STOCK_SHA256, "Darwin stock SHA-256 drift")
  assert.equal(darwinTarget.probe.sha256, DARWIN_21347_PROBE_SHA256, "Darwin probe SHA-256 drift")
  const darwinEdits = selectTargetEdits(darwinTarget, false)
  assert.equal(darwinEdits.length, 250, "expected 250 Darwin AOT edits")

  const registry = loadPatchObligationRegistry(root)
  const knownObligationIds = new Set(registry.obligations.map(obligationKey))
  const { files, patches } = packageSources(undefined, { repoRoot: root, knownObligationIds })
  assert.equal(patches.length, 14, "expected 14 AOT manifest features")
  const composedPreload = composeTargetPreloadSource(files, darwinTarget.preload, { repoRoot: root })
  assert(composedPreload, "missing composed Darwin preload")
  const preloadSha = sha256Hex(composedPreload)
  assert.equal(preloadSha, DARWIN_21347_PRELOAD_SHA256, "composed Darwin preload SHA-256 drift")

  const hashes: Record<string, string> = { claude: DARWIN_21347_EXECUTABLE_SHA256 }
  for (const [file, bytes] of files) {
    hashes[file] = file === "anti-trace.js" ? preloadSha : sha256Hex(bytes)
  }
  const canonicalPreReceiptSha = computeCanonicalPreAdmissionReceiptSha256({
    version: DARWIN_21347_VERSION,
    platform: DARWIN_21347_PLATFORM,
    inputHash: DARWIN_21347_STOCK_SHA256,
    aotEdits: darwinEdits,
    hashes,
    patches,
    orderedFileKeys: [...files.keys()],
  })
  assert.equal(
    canonicalPreReceiptSha,
    DARWIN_21347_PRE_ADMISSION_RECEIPT_SHA256,
    "canonical Darwin pre-admission receipt SHA-256 drift",
  )
}

export function runDarwinOracleEvidence(options: { root?: string; sourceCommit?: string; outputPath?: string }): {
  receipt: PatchEvidenceReceipt
  json: string
  sha256: string
} {
  const root = options.root ?? DEFAULT_ROOT
  const preHead = verifyCleanTrackedGitHead(root, "evidence")
  if (options.sourceCommit !== undefined && options.sourceCommit !== preHead) {
    throw new Error(`evidence: --source-commit ${options.sourceCommit} does not match clean git HEAD ${preHead}`)
  }
  if (process.platform !== "darwin" || process.arch !== "arm64") {
    throw new Error(
      `darwin-arm64 AOT oracle evidence must run on real darwin-arm64 hardware; current host is ${process.platform}-${process.arch}`,
    )
  }
  if (options.outputPath) {
    rmSync(options.outputPath, { force: true })
  }

  const target = loadTargetLockfile(join(root, "aot/targets/2.1.358/darwin-arm64.json"))
  assert.equal(target.version, "2.1.358")
  const verifyBin = Bun.spawnSync([process.execPath, "tools/patch/aot-darwin.ts", "verify"], {
    cwd: root,
    stdout: "pipe",
    stderr: "pipe",
    timeout: 60_000,
  })
  if (verifyBin.exitCode !== 0) {
    throw new Error(`aot-darwin.ts verify failed:\n${verifyBin.stderr.toString("utf8")}`)
  }

  const builtClaudePath = join(root, target.output.directory, target.output.binaryName)
  const executable = sha256Hex(readFileSync(builtClaudePath))
  const runDir = mkdtempSync(join(tmpdir(), "pcc-darwin-oracle-"))
  const resultsFile = join(runDir, "oracle-checks.jsonl")
  writeFileSync(resultsFile, "", { mode: 0o600 })

  let receipt: PatchEvidenceReceipt
  try {
    for (const suite of DARWIN_ORACLE_SUITES) {
      const run = Bun.spawnSync([process.execPath, "test", "--timeout", "0", join(root, suite)], {
        cwd: root,
        stdout: "inherit",
        stderr: "inherit",
        timeout: 900_000,
        env: {
          ...process.env,
          PCC_ORACLE_RESULTS_FILE: resultsFile,
          PCC_VERIFY_PLATFORM: DARWIN_21347_PLATFORM,
        },
      })
      if (run.exitCode !== 0) {
        throw new Error(`Darwin AOT oracle suite failed (${suite}, exit ${run.exitCode})`)
      }
    }

    const postHead = verifyCleanTrackedGitHead(root, "evidence")
    if (postHead !== preHead) {
      throw new Error(`evidence: git HEAD changed during oracle execution (${preHead} -> ${postHead})`)
    }

    const checks = readOracleChecks(resultsFile)
    assert.equal(
      sha256Hex(readFileSync(builtClaudePath)),
      executable,
      "Darwin executable changed during evidence capture",
    )
    receipt = assembleDarwinReceipt(
      { root, sourceCommit: preHead, checks },
      { version: target.version, stock: target.stock.sha256, executable, roster: DARWIN_21358_REQUIRED_ORACLE_CHECKS },
    )
  } finally {
    rmSync(runDir, { recursive: true, force: true })
  }

  const json = `${JSON.stringify(receipt, null, 2)}\n`
  const sha256 = sha256Hex(json)
  if (options.outputPath) {
    mkdirSync(dirname(options.outputPath), { recursive: true })
    writeFileSync(options.outputPath, json, { mode: 0o644 })
  }
  return { receipt, json, sha256 }
}

export function buildDarwin21347ProposedRows(options?: { root?: string; date?: string; decidedBy?: string }): {
  proposedRows: DarwinProposedDecisionRow[]
  nextLedger: PatchObligationLedger
} {
  const root = options?.root ?? DEFAULT_ROOT
  const date = options?.date ?? "2026-12-25"
  const decidedBy = options?.decidedBy ?? "pending-sole-maintainer"

  const baseLedger = loadPatchObligationLedger(root, DARWIN_21347_VERSION)
  const nextLedger = structuredClone(baseLedger)

  const sessionStoreKey = "explicit-macos-keychain/explicit-macos-keychain-session-store-resume"
  nextLedger.knownBlockers = (nextLedger.knownBlockers ?? []).filter(
    (blocker) => obligationKey(blocker) !== sessionStoreKey,
  )
  if (nextLedger.knownBlockers.length === 0) {
    delete nextLedger.knownBlockers
  }
  if (!nextLedger.decisions.some((decision) => obligationKey(decision) === sessionStoreKey)) {
    nextLedger.decisions.push({
      familyId: "explicit-macos-keychain",
      invariantId: "explicit-macos-keychain-session-store-resume",
      disposition: "upstream_equivalent",
    })
  }
  nextLedger.decisions.sort((left, right) => obligationKey(left).localeCompare(obligationKey(right)))

  const proposedRows: DarwinProposedDecisionRow[] = []

  for (const decision of nextLedger.decisions) {
    const key = obligationKey(decision)
    const eqSpec = EQUIVALENCE_SPECS[key]
    if (decision.disposition === "upstream_equivalent") {
      assert(eqSpec, `missing Darwin equivalence proposal spec for ${key}`)
      const evidenceRefs = dedupeStrings(eqSpec.evidenceRefs)
      const digest = aotPlatformDecisionSha256(decision, DARWIN_21347_PLATFORM, {
        targetVersion: DARWIN_21347_VERSION,
        evidenceRefs,
      })
      const ack: MaintainerAcknowledgement = {
        decidedBy,
        decidedAt: date,
        reason: eqSpec.reason,
        evidenceRefs,
        decisionSha256: digest,
      }
      decision.platformAcknowledgements = {
        ...(decision.platformAcknowledgements ?? {}),
        [DARWIN_21347_PLATFORM]: ack,
      }
      proposedRows.push({
        key,
        familyId: decision.familyId,
        invariantId: decision.invariantId,
        category: eqSpec.category,
        disposition: decision.disposition,
        reason: eqSpec.reason,
        evidenceRefs,
        decisionSha256: digest,
      })
      continue
    }

    if (decision.disposition === "ported" && decision.knownLoss) {
      const linuxAck = decision.platformAcknowledgements?.["linux-x64"]
      assert(linuxAck, `expected existing linux-x64 acknowledgement on partial-loss decision ${key}`)
      const darwinDecisionEvidence = (decision.evidenceRefs ?? []).filter((ref) => !ref.startsWith("tools/test/aot/"))
      const evidenceRefs = dedupeStrings([...darwinDecisionEvidence, DARWIN_21347_PROPOSAL_DOC_PATH])
      const reason = adaptLinuxReasonToDarwin(linuxAck.reason)
      const digest = aotPlatformDecisionSha256(decision, DARWIN_21347_PLATFORM, {
        targetVersion: DARWIN_21347_VERSION,
        evidenceRefs,
      })
      decision.platformAcknowledgements = {
        ...(decision.platformAcknowledgements ?? {}),
        [DARWIN_21347_PLATFORM]: {
          decidedBy,
          decidedAt: date,
          reason,
          evidenceRefs,
          decisionSha256: digest,
        },
      }
      proposedRows.push({
        key,
        familyId: decision.familyId,
        invariantId: decision.invariantId,
        category: "partial-loss-ported",
        disposition: decision.disposition,
        knownLoss: decision.knownLoss,
        reason,
        evidenceRefs,
        decisionSha256: digest,
      })
      continue
    }

    if (decision.disposition === "retired" && decision.platformAcknowledgements?.["linux-x64"]) {
      const linuxAck = decision.platformAcknowledgements["linux-x64"]
      const evidenceRefs = dedupeStrings([...linuxAck.evidenceRefs, DARWIN_21347_PROPOSAL_DOC_PATH])
      const reason = adaptLinuxReasonToDarwin(linuxAck.reason)
      const digest = aotPlatformDecisionSha256(decision, DARWIN_21347_PLATFORM, {
        targetVersion: DARWIN_21347_VERSION,
        evidenceRefs,
      })
      decision.platformAcknowledgements = {
        ...decision.platformAcknowledgements,
        [DARWIN_21347_PLATFORM]: {
          decidedBy,
          decidedAt: date,
          reason,
          evidenceRefs,
          decisionSha256: digest,
        },
      }
      proposedRows.push({
        key,
        familyId: decision.familyId,
        invariantId: decision.invariantId,
        category: "paseo-scope-retired",
        disposition: decision.disposition,
        reason,
        evidenceRefs,
        decisionSha256: digest,
      })
    }
  }

  assert.equal(proposedRows.length, 47, `expected 47 Darwin platformAcknowledgements, got ${proposedRows.length}`)
  return { proposedRows, nextLedger }
}

export function buildDarwin21347AdmissionProposal(options: {
  root?: string
  sourceCommit: string
  sourceTreeSha256?: string
  oracleReceipt: PatchEvidenceReceipt
  date?: string
  decidedBy?: string
  admissionRecordPath?: string
  oracleReceiptPath?: string
  extraFileDigests?: Readonly<Record<string, string>>
}): Darwin21347AdmissionProposal {
  const root = options.root ?? DEFAULT_ROOT
  const sourceCommit = options.sourceCommit
  assert(/^[0-9a-f]{40}$/.test(sourceCommit), `expected 40-char lowercase hex sourceCommit, got ${sourceCommit}`)
  const date = options.date ?? "2026-12-25"
  const decidedBy = options.decidedBy ?? "pending-sole-maintainer"
  const admissionRecordPath = options.admissionRecordPath ?? DEFAULT_DARWIN_21347_ADMISSION_RECORD_PATH
  const oracleReceiptPath = options.oracleReceiptPath ?? DEFAULT_DARWIN_21347_ORACLE_RECEIPT_PATH
  const sourceTreeSha256 =
    options.sourceTreeSha256 ??
    options.oracleReceipt.sourceTreeSha256 ??
    (existsSync(join(root, ".git"))
      ? computeNonAdmissionTrackedTreeSha256({
          root,
          version: DARWIN_21347_VERSION,
          platform: DARWIN_21347_PLATFORM,
          recordRelPath: admissionRecordPath,
          oracleReceiptRelPath: oracleReceiptPath,
          treeRef: sourceCommit,
        })
      : undefined)
  assert(
    typeof sourceTreeSha256 === "string" && /^[0-9a-f]{64}$/.test(sourceTreeSha256),
    `expected 64-char lowercase hex sourceTreeSha256, got ${String(sourceTreeSha256)}`,
  )

  verifyDarwin21347PreAdmissionArtifact(root)

  const registry = loadPatchObligationRegistry(root)
  const { proposedRows, nextLedger } = buildDarwin21347ProposedRows({ root, date, decidedBy })

  const oracleReceipt: PatchEvidenceReceipt = {
    ...options.oracleReceipt,
    sourceTreeSha256,
  }
  validateDarwin21347OracleReceiptAgainstRoster({
    receipt: oracleReceipt,
    expectedSourceCommit: sourceCommit,
    expectedSourceTreeSha256: sourceTreeSha256,
    registry,
    ledger: nextLedger,
  })
  const oracleReceiptJson = `${JSON.stringify(oracleReceipt, null, 2)}\n`
  const oracleReceiptSha256 = sha256Hex(oracleReceiptJson)

  const platformObligations: PatchObligation[] = registry.obligations.filter((obligation) =>
    obligation.requiredPlatforms.includes(DARWIN_21347_PLATFORM),
  )
  const decisionByKey = new Map<string, PatchObligationDecision>(
    nextLedger.decisions.map((decision) => [obligationKey(decision), decision]),
  )
  const ackContext: DecisionDigestContext = {
    targetKind: "aot",
    targetVersion: DARWIN_21347_VERSION,
    targetPlatforms: nextLedger.targetPlatforms ?? ["darwin-arm64", "linux-x64"],
  }

  const draftRecord: AotMaintainerAdmissionRecord = {
    schemaVersion: 1,
    kind: "aot-maintainer-admission-acknowledgement",
    date,
    sourceCommit,
    sourceTreeSha256,
    target: {
      version: DARWIN_21347_VERSION,
      platform: DARWIN_21347_PLATFORM,
      stockSha256: DARWIN_21347_STOCK_SHA256,
    },
    preAdmissionArtifact: {
      executableSha256: DARWIN_21347_EXECUTABLE_SHA256,
      receiptSha256: DARWIN_21347_PRE_ADMISSION_RECEIPT_SHA256,
    },
    oracleReceipt: {
      path: oracleReceiptPath,
      sha256: oracleReceiptSha256,
    },
    evidenceDigests: {},
    aotEdits: 250,
    patches: 14,
    acknowledgements: [...DARWIN_21347_ADMISSION_ACKNOWLEDGEMENTS],
    evidenceRecords: [...DARWIN_21347_EVIDENCE_RECORDS],
  }

  const requiredEvidenceFiles = [
    ...collectRequiredAotPlatformEvidenceFiles({
      platform: DARWIN_21347_PLATFORM,
      ledger: nextLedger,
      record: draftRecord,
      platformObligations,
      decisionByKey,
      ackContext,
    }),
  ].sort()

  const evidenceDigests: Record<string, string> = {}
  for (const relPath of requiredEvidenceFiles) {
    const override = options.extraFileDigests?.[relPath]
    if (override) {
      evidenceDigests[relPath] = override
      continue
    }
    const fullPath = join(root, relPath)
    if (!existsSync(fullPath) || !lstatSync(fullPath).isFile()) {
      throw new Error(`missing required Darwin admission evidence file on disk: ${relPath}`)
    }
    evidenceDigests[relPath] = sha256Hex(readFileSync(fullPath))
  }

  const admissionRecord: AotMaintainerAdmissionRecord = {
    ...draftRecord,
    evidenceDigests,
  }
  const admissionRecordJson = `${JSON.stringify(admissionRecord, null, 2)}\n`
  const admissionRecordSha256 = sha256Hex(admissionRecordJson)

  nextLedger.aotAdmissionRecords = {
    ...(nextLedger.aotAdmissionRecords ?? {}),
    [DARWIN_21347_PLATFORM]: {
      path: admissionRecordPath,
      sha256: admissionRecordSha256,
    },
  }
  const ledgerJson = `${JSON.stringify(nextLedger, null, 2)}\n`

  return {
    version: DARWIN_21347_VERSION,
    platform: DARWIN_21347_PLATFORM,
    sourceCommit,
    sourceTreeSha256,
    date,
    decidedBy,
    admissionRecordPath,
    oracleReceiptPath,
    proposedRows,
    oracleReceipt,
    oracleReceiptJson,
    oracleReceiptSha256,
    admissionRecord,
    admissionRecordJson,
    admissionRecordSha256,
    ledger: nextLedger,
    ledgerJson,
  }
}

export function renderDarwin21347AdmissionProposalMarkdown(input: {
  proposedRows: readonly DarwinProposedDecisionRow[]
  acknowledgements?: readonly AotMaintainerAdmissionAcknowledgement[]
  admissionRecord?: Pick<AotMaintainerAdmissionRecord, "acknowledgements">
}): string {
  const byCategory = (cat: DarwinProposedDecisionRow["category"]) =>
    input.proposedRows.filter((row) => row.category === cat)

  const acknowledgements =
    input.admissionRecord?.acknowledgements ?? input.acknowledgements ?? DARWIN_21347_ADMISSION_ACKNOWLEDGEMENTS
  const sessionRows = byCategory("session-store-equivalence")
  const eqRows = byCategory("multi-platform-equivalence")
  const lossRows = byCategory("partial-loss-ported")
  const retiredRows = byCategory("paseo-scope-retired")

  const lines: string[] = [
    "# Darwin arm64 2.1.347 AOT ADR-0007 release admission proposal",
    "",
    "## Governing boundary",
    "",
    "Under [ADR-0007](../decisions/0007-limit-agent-authority-to-proposals.md), this record proposes the complete `47`-decision `darwin-arm64` `platformAcknowledgements` set (`schema: 2` digests) and `a1a`–`a4` artifact admission scope for `2.1.347` without recording sole-maintainer signatures.",
    "[2.1.347.json](../../patch-obligations/versions/2.1.347.json) and `dist/aot/2.1.347/darwin-arm64/receipt.json` remain `releaseEligible: false` until the sole maintainer approves these exact decision digests and commits the three Commit-B admission JSON files (`patch-obligations/versions/2.1.347.json`, `docs/records/<date>-aot-darwin-release-admission.json`, and `docs/records/<date>-aot-darwin-oracle-receipt.json`).",
    "",
    "## Post-signing lifecycle and merge lineage",
    "",
    "- **Commit A (`releaseEligible: false`)**: commits tested Darwin AOT runtime/test changes and this proposal; `evidence` runs the `6` Darwin verification suites on real `darwin-arm64` hardware and assembles the `81`-oracle `PatchEvidenceReceipt` from `PCC_ORACLE_RESULTS_FILE` callbacks bound to Commit A's `sourceCommit` and non-admission tracked tree digest `sourceTreeSha256`.",
    "- **Commit B (`apply-approved`)**: verifies a clean Git working tree at Commit A, validates the callback-backed `oracleReceipt` and `sourceTreeSha256`, matches all `47` decision digests and `6` `a1a`–`a4` artifact acknowledgements against this committed proposal, runs both admission verifiers in a temporary overlay, and writes only the `3` allowed Commit-B files; `bun tools/patch/aot-darwin.ts build` then refreshes local `dist/aot/2.1.347/darwin-arm64/receipt.json`.",
    "- **Merge strategy**: because admission provenance binds the canonical non-admission tracked tree digest `sourceTreeSha256` (all tracked `(mode, blob, path)` entries excluding the `3` dedicated admission JSON files), PRs carrying Commit A + Commit B preserve `releaseEligible: true` across **Squash & Merge (`gh pr merge --squash`)**, **Rebase & Merge (`gh pr merge --rebase`)**, and **Merge Commit (`gh pr merge --merge`)** onto an unchanged `main` base.",
    "- **Subsequent commits**: any later non-admission Commit C changes `sourceTreeSha256` and automatically returns `darwin-arm64` `releaseEligible: false` without breaking repository verification suites.",
    "",
    "## Target and pre-admission artifact binding",
    "",
    "| Binding | Digest / Count |",
    "| --- | --- |",
    `| Target version / platform | \`${DARWIN_21347_VERSION}\` / \`${DARWIN_21347_PLATFORM}\` (\`macho64-arm64\`) |`,
    `| Stock Mach-O SHA-256 | \`${DARWIN_21347_STOCK_SHA256}\` |`,
    `| Probe Mach-O SHA-256 | \`${DARWIN_21347_PROBE_SHA256}\` |`,
    `| Pre-admission patched Mach-O SHA-256 | \`${DARWIN_21347_EXECUTABLE_SHA256}\` |`,
    `| Composed Darwin preload SHA-256 (\`anti-trace.js\` + \`macos-keychain.js\`) | \`${DARWIN_21347_PRELOAD_SHA256}\` |`,
    `| Canonical pre-admission \`receipt.json\` SHA-256 (\`releaseEligible: false\`) | \`${DARWIN_21347_PRE_ADMISSION_RECEIPT_SHA256}\` |`,
    "| Active binary edit / manifest inventory | `250` `aotEdits` across `15` edit groups, `14` manifest features |",
    "| Platform obligation accounting (`169` total) | `81` `ported` (`12` `real-os-runtime`, `13` `runtime`, `56` `static`) + `8` `upstream_equivalent` + `80` `retired` (`58` acknowledged `2.1.301` batch + `22` Paseo-scope platform retirements) |",
    "",
    "## Proposed artifact admission acknowledgements (`a1a`–`a4`)",
    "",
    "| ID | Disposition | Scope |",
    "| --- | --- | --- |",
    ...acknowledgements.map((ack) => `| \`${ack.id}\` | \`${ack.disposition}\` | ${ack.scope} |`),
    "",
    "## Proposed `darwin-arm64` decision acknowledgements (`47` `schema: 2` digests)",
    "",
    "### 1. Agent SDK `SessionStore` upstream equivalence (`1` decision, resolved from `knownBlockers`)",
    "",
    "| Obligation | Proposed disposition | Evidence | `schema: 2` `decisionSha256` |",
    "| --- | --- | --- | --- |",
    ...sessionRows.map(
      (row) =>
        `| \`${row.key}\` | \`${row.disposition}\` | ${row.evidenceRefs.map((ref) => `\`${ref}\``).join(", ")} | \`${row.decisionSha256}\` |`,
    ),
    "",
    "### 2. Multi-platform upstream-equivalence alignments (`7` decisions)",
    "",
    "| Obligation | Proposed disposition | Evidence | `schema: 2` `decisionSha256` |",
    "| --- | --- | --- | --- |",
    ...eqRows.map(
      (row) =>
        `| \`${row.key}\` | \`${row.disposition}\` | ${row.evidenceRefs.map((ref) => `\`${ref}\``).join(", ")} | \`${row.decisionSha256}\` |`,
    ),
    "",
    "### 3. Ported partial-loss and ADR-0014 Mod boundary acknowledgements (`17` decisions)",
    "",
    "| Obligation | Known loss | Evidence | `schema: 2` `decisionSha256` |",
    "| --- | --- | --- | --- |",
    ...lossRows.map(
      (row) =>
        `| \`${row.key}\` | ${(row.knownLoss ?? "").replaceAll("|", "\\|")} | ${row.evidenceRefs.map((ref) => `\`${ref}\``).join(", ")} | \`${row.decisionSha256}\` |`,
    ),
    "",
    "### 4. Paseo / Agent SDK primary-scope platform retirements (`22` decisions)",
    "",
    "| Obligation | Proposed disposition | Evidence | `schema: 2` `decisionSha256` |",
    "| --- | --- | --- | --- |",
    ...retiredRows.map(
      (row) =>
        `| \`${row.key}\` | \`${row.disposition}\` | ${row.evidenceRefs.map((ref) => `\`${ref}\``).join(", ")} | \`${row.decisionSha256}\` |`,
    ),
    "",
  ]
  return lines.join("\n")
}

function lstatIfExists(path: string): ReturnType<typeof lstatSync> | null {
  try {
    return lstatSync(path)
  } catch {
    return null
  }
}

export function validateCanonicalAdmissionRecordOutputPath(
  root: string,
  relPath: string,
  flagName: "--admission-record-out" | "--oracle-receipt-out",
): string {
  const expectedExample =
    flagName === "--admission-record-out"
      ? expectedDedicatedAotAdmissionRecordPattern("darwin-arm64")
      : expectedDedicatedAotOracleReceiptPattern("darwin-arm64")
  if (!hasSafeCanonicalRepoRelPath(relPath)) {
    throw new Error(`${flagName}: output path "${relPath}" must be a canonical repo-relative ${expectedExample} file`)
  }
  if (relPath === PROTECTED_LINUX_21347_ADMISSION_RECORD_PATH) {
    throw new Error(`${flagName}: refusing to overwrite protected Linux admission record ${relPath}`)
  }
  const matchesDedicated =
    flagName === "--admission-record-out"
      ? isDedicatedAotAdmissionRecordRelPath("darwin-arm64", relPath)
      : isDedicatedAotOracleReceiptRelPath("darwin-arm64", relPath)
  if (!matchesDedicated) {
    throw new Error(`${flagName}: output path "${relPath}" must use dedicated filename pattern ${expectedExample}`)
  }
  const canonicalRoot = realpathSync(root)
  const recordsDir = join(root, "docs/records")
  const recordsStat = lstatIfExists(recordsDir)
  if (!recordsStat || recordsStat.isSymbolicLink() || !recordsStat.isDirectory()) {
    throw new Error(`${flagName}: docs/records must be a real directory inside ${root}`)
  }
  const canonicalRecordsDir = realpathSync(recordsDir)
  if (canonicalRecordsDir !== join(canonicalRoot, "docs/records")) {
    throw new Error(`${flagName}: docs/records resolves outside canonical repository root`)
  }
  const targetFull = join(root, relPath)
  const existingStat = lstatIfExists(targetFull)
  if (existingStat?.isSymbolicLink()) {
    throw new Error(`${flagName}: refusing to write through symlink ${relPath}`)
  }
  return relPath
}

export function verifyCleanTrackedGitHead(root: string, callerLabel = "apply-approved"): string {
  if (!existsSync(join(root, ".git"))) {
    throw new Error(`${callerLabel} requires a git repository or worktree at ${root}`)
  }
  const gitHead = resolveGitHeadCommit(root)
  if (!gitHead || !/^[0-9a-f]{40}$/.test(gitHead)) {
    throw new Error(`${callerLabel}: unable to resolve 40-char git HEAD commit in ${root}`)
  }
  const status = Bun.spawnSync(["git", "status", "--porcelain", "--untracked-files=no", "-z"], {
    cwd: root,
    stdout: "pipe",
    stderr: "pipe",
    timeout: 5_000,
  })
  if (status.exitCode !== 0) {
    throw new Error(`${callerLabel}: failed to inspect git working-tree status: ${status.stderr.toString("utf8")}`)
  }
  if (status.stdout.byteLength > 0) {
    throw new Error(`${callerLabel}: tracked git working tree must be clean (dirty tracked files detected)`)
  }
  return gitHead
}

function verifyCandidateProposalInTempOverlay(
  root: string,
  gitHead: string,
  proposal: Darwin21347AdmissionProposal,
): void {
  const registry = loadPatchObligationRegistry(root)
  const overlay = mkdtempSync(join(tmpdir(), "pcc-apply-approved-verify-"))
  try {
    for (const topDir of ["aot", "runtime", "reference", "tools", "patches"] as const) {
      symlinkSync(resolve(root, topDir), join(overlay, topDir))
    }
    mkdirSync(join(overlay, "docs/records"), { recursive: true })
    for (const docsSub of ["decisions", "rules", "guides", "research"] as const) {
      if (existsSync(resolve(root, "docs", docsSub))) {
        symlinkSync(resolve(root, "docs", docsSub), join(overlay, "docs", docsSub))
      }
    }
    for (const entry of readdirSync(resolve(root, "docs/records"))) {
      const src = resolve(root, "docs/records", entry)
      if (lstatSync(src).isFile()) {
        copyFileSync(src, join(overlay, "docs/records", entry))
      }
    }
    mkdirSync(join(overlay, "patch-obligations/versions"), { recursive: true })
    copyFileSync(resolve(root, "patch-obligations/registry.json"), join(overlay, "patch-obligations/registry.json"))
    for (const entry of readdirSync(resolve(root, "patch-obligations/versions"))) {
      if (entry === "2.1.347.json") continue
      const src = resolve(root, "patch-obligations/versions", entry)
      if (lstatSync(src).isFile()) {
        copyFileSync(src, join(overlay, "patch-obligations/versions", entry))
      }
    }

    for (const [relPath, content] of [
      [proposal.oracleReceiptPath, proposal.oracleReceiptJson],
      [proposal.admissionRecordPath, proposal.admissionRecordJson],
      ["patch-obligations/versions/2.1.347.json", proposal.ledgerJson],
    ] as const) {
      const targetFile = join(overlay, relPath)
      rmSync(targetFile, { force: true })
      mkdirSync(dirname(targetFile), { recursive: true })
      writeFileSync(targetFile, content, { mode: 0o644 })
    }

    const knownObligationIds = new Set(registry.obligations.map(obligationKey))
    const { files, patches } = packageSources(undefined, { repoRoot: root, knownObligationIds })
    const linuxTarget = loadTargetLockfile(resolve(root, "aot/targets/2.1.347/linux-x64.json"))
    const darwinTarget = loadTargetLockfile(resolve(root, "aot/targets/2.1.347/darwin-arm64.json"))
    const linuxBinding = proposal.ledger.aotAdmissionRecords?.["linux-x64"]
    assert(linuxBinding, "missing linux-x64 admission binding in candidate ledger")
    const linuxLoaded = loadAotMaintainerAdmissionRecord(root, linuxBinding.path, linuxBinding.sha256)

    const linuxHashes: Record<string, string> = {
      claude: linuxLoaded.record.preAdmissionArtifact.executableSha256,
    }
    for (const [fKey, fBytes] of files) {
      linuxHashes[fKey] = sha256Hex(fBytes)
    }

    const darwinPreload = composeTargetPreloadSource(files, darwinTarget.preload, { repoRoot: root })
    assert(darwinPreload, "missing composed Darwin preload")
    const darwinHashes: Record<string, string> = {
      claude: DARWIN_21347_EXECUTABLE_SHA256,
    }
    for (const [fKey, fBytes] of files) {
      darwinHashes[fKey] = sha256Hex(fKey === "anti-trace.js" ? darwinPreload : fBytes)
    }

    mkdirSync(join(overlay, "dist/aot/2.1.347/linux-x64"), { recursive: true })
    mkdirSync(join(overlay, "dist/aot/2.1.347/darwin-arm64"), { recursive: true })
    writeFileSync(
      join(overlay, "dist/aot/2.1.347/linux-x64/receipt.json"),
      `${JSON.stringify(
        {
          version: "2.1.347",
          platform: "linux-x64",
          releaseEligible: true,
          inputHash: linuxLoaded.record.target.stockSha256,
          aotEdits: selectTargetEdits(linuxTarget, false),
          hashes: linuxHashes,
          patches,
        },
        null,
        2,
      )}\n`,
    )
    writeFileSync(
      join(overlay, "dist/aot/2.1.347/darwin-arm64/receipt.json"),
      `${JSON.stringify(
        {
          version: "2.1.347",
          platform: "darwin-arm64",
          releaseEligible: false,
          inputHash: darwinTarget.stock.sha256,
          aotEdits: selectTargetEdits(darwinTarget, false),
          hashes: darwinHashes,
          patches,
        },
        null,
        2,
      )}\n`,
    )

    const darwinDerive = deriveAotAdmissionFromReceipt("dist/aot/2.1.347/darwin-arm64/receipt.json", {
      root: overlay,
      sourceCommit: gitHead,
    })
    if (!darwinDerive.releaseEligible || darwinDerive.errors.length > 0) {
      throw new Error(`apply-approved: Darwin deriveAotAdmission failed:\n${darwinDerive.errors.join("\n")}`)
    }

    const linuxDerive = deriveAotAdmissionFromReceipt("dist/aot/2.1.347/linux-x64/receipt.json", {
      root: overlay,
      sourceCommit: gitHead,
    })
    if (!linuxDerive.releaseEligible || linuxDerive.errors.length > 0) {
      throw new Error(`apply-approved: Linux deriveAotAdmission failed:\n${linuxDerive.errors.join("\n")}`)
    }

    for (const mode of ["coverage", "admission"] as const) {
      const report = verifyPatchObligations({
        root: overlay,
        version: DARWIN_21347_VERSION,
        mode,
        sourceCommit: gitHead,
        registry,
      })
      if (report.status !== "passed" || report.errors.length > 0) {
        throw new Error(`apply-approved: verifyPatchObligations (${mode}) failed:\n${report.errors.join("\n")}`)
      }
    }
  } finally {
    rmSync(overlay, { recursive: true, force: true })
  }
}

export function applyApprovedDarwin21347Admission(options: {
  root?: string
  decidedBy: string
  oracleReceipt: unknown
  date?: string
  admissionRecordOut?: string
  oracleReceiptOut?: string
}): Darwin21347AdmissionProposal {
  const root = options.root ?? DEFAULT_ROOT
  const decidedBy = options.decidedBy.trim()
  if (isPlaceholderMaintainerIdentity(decidedBy)) {
    throw new Error(`apply-approved: decidedBy "${options.decidedBy}" is a placeholder or non-maintainer identity`)
  }
  const date = options.date ?? "2026-12-25"
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new Error(`apply-approved: expected YYYY-MM-DD date, got "${date}"`)
  }

  const admissionRecordOut = validateCanonicalAdmissionRecordOutputPath(
    root,
    options.admissionRecordOut ?? DEFAULT_DARWIN_21347_ADMISSION_RECORD_PATH,
    "--admission-record-out",
  )
  const oracleReceiptOut = validateCanonicalAdmissionRecordOutputPath(
    root,
    options.oracleReceiptOut ?? DEFAULT_DARWIN_21347_ORACLE_RECEIPT_PATH,
    "--oracle-receipt-out",
  )
  if (admissionRecordOut === oracleReceiptOut) {
    throw new Error("apply-approved: --admission-record-out and --oracle-receipt-out must name distinct files")
  }
  const ledgerPath = join(root, "patch-obligations/versions/2.1.347.json")
  const ledgerStat = lstatIfExists(ledgerPath)
  if (!ledgerStat || ledgerStat.isSymbolicLink() || !ledgerStat.isFile()) {
    throw new Error("apply-approved: patch-obligations/versions/2.1.347.json must be a regular file")
  }

  const gitHead = verifyCleanTrackedGitHead(root)
  const parsedOracleReceipt = parsePatchEvidenceReceipt(options.oracleReceipt, "oracleReceiptIn")
  if (parsedOracleReceipt.sourceCommit !== gitHead) {
    throw new Error(
      `apply-approved: oracleReceipt.sourceCommit ${parsedOracleReceipt.sourceCommit} does not match clean git HEAD ${gitHead}`,
    )
  }
  const admittedSourceTreeSha256 = computeNonAdmissionTrackedTreeSha256({
    root,
    version: DARWIN_21347_VERSION,
    platform: DARWIN_21347_PLATFORM,
    recordRelPath: admissionRecordOut,
    oracleReceiptRelPath: oracleReceiptOut,
    treeRef: gitHead,
  })
  if (
    admissionRecordOut === DEFAULT_DARWIN_21347_ADMISSION_RECORD_PATH &&
    oracleReceiptOut === DEFAULT_DARWIN_21347_ORACLE_RECEIPT_PATH &&
    parsedOracleReceipt.sourceTreeSha256 !== undefined &&
    parsedOracleReceipt.sourceTreeSha256 !== admittedSourceTreeSha256
  ) {
    throw new Error(
      `apply-approved: oracleReceipt.sourceTreeSha256 ${parsedOracleReceipt.sourceTreeSha256} does not match clean git HEAD tree ${admittedSourceTreeSha256}`,
    )
  }

  const proposal = buildDarwin21347AdmissionProposal({
    root,
    sourceCommit: gitHead,
    sourceTreeSha256: admittedSourceTreeSha256,
    date,
    decidedBy,
    admissionRecordPath: admissionRecordOut,
    oracleReceiptPath: oracleReceiptOut,
    oracleReceipt: {
      ...parsedOracleReceipt,
      sourceTreeSha256: admittedSourceTreeSha256,
    },
  })

  // Enforce all 6 required artifact acknowledgements before comparing against the committed proposal Markdown.
  const ackById = new Map(proposal.admissionRecord.acknowledgements.map((ack) => [ack.id, ack.disposition]))
  for (const reqAck of REQUIRED_AOT_ADMISSION_ACKNOWLEDGEMENTS) {
    if (ackById.get(reqAck.id) !== reqAck.disposition) {
      throw new Error(`apply-approved: missing or mismatched required artifact acknowledgement ${reqAck.id}`)
    }
  }

  const proposalDocFull = join(root, DARWIN_21347_PROPOSAL_DOC_PATH)
  const proposalDocStat = lstatIfExists(proposalDocFull)
  if (!proposalDocStat || proposalDocStat.isSymbolicLink() || !proposalDocStat.isFile()) {
    throw new Error(`apply-approved: missing committed proposal document ${DARWIN_21347_PROPOSAL_DOC_PATH}`)
  }
  const committedProposalMarkdown = readFileSync(proposalDocFull, "utf8")
  const expectedProposalMarkdown = renderDarwin21347AdmissionProposalMarkdown(proposal)
  if (committedProposalMarkdown !== expectedProposalMarkdown) {
    throw new Error(
      `apply-approved: candidate decisions or artifact acknowledgements do not match committed ${DARWIN_21347_PROPOSAL_DOC_PATH}`,
    )
  }

  verifyCandidateProposalInTempOverlay(root, gitHead, proposal)

  for (const [relPath, content] of [
    [proposal.oracleReceiptPath, proposal.oracleReceiptJson],
    [proposal.admissionRecordPath, proposal.admissionRecordJson],
    ["patch-obligations/versions/2.1.347.json", proposal.ledgerJson],
  ] as const) {
    const full = join(root, relPath)
    mkdirSync(dirname(full), { recursive: true })
    writeFileSync(full, content, { mode: 0o644 })
  }

  return proposal
}

function main(): number {
  const program = createCommand("aot-darwin-admission-proposal")
  program
    .command("evidence")
    .description("Execute real-OS Darwin arm64 AOT verification suites and emit a schema-2 PatchEvidenceReceipt")
    .requiredOption("--output <path>", "output JSON path for the schema-2 Darwin PatchEvidenceReceipt")
    .option("--source-commit <sha>", "candidate git commit SHA (defaults to git HEAD)")
    .action((opts: { output: string; sourceCommit?: string }) => {
      const result = runDarwinOracleEvidence({
        root: DEFAULT_ROOT,
        outputPath: resolve(DEFAULT_ROOT, opts.output),
        ...(opts.sourceCommit ? { sourceCommit: opts.sourceCommit } : {}),
      })
      console.log(
        JSON.stringify(
          {
            output: resolve(DEFAULT_ROOT, opts.output),
            sha256: result.sha256,
            sourceCommit: result.receipt.sourceCommit,
            executedOracles: result.receipt.executedOracleIds.length,
          },
          null,
          2,
        ),
      )
    })

  program
    .command("propose")
    .description("Render the unsigned Darwin 2.1.347 ADR-0007 proposal Markdown and optional candidate JSON bundle")
    .option("--source-commit <sha>", "tested candidate commit SHA (defaults to git HEAD)")
    .option("--date <yyyy-mm-dd>", "proposal / decision date", "2026-12-25")
    .option("--oracle-receipt <path>", "existing execution-backed schema-2 Darwin PatchEvidenceReceipt JSON to bind")
    .option("--markdown-out <path>", "write rendered proposal Markdown to path")
    .option("--json-out <path>", "write candidate admission + ledger bundle JSON to path (requires --oracle-receipt)")
    .action(
      (opts: {
        sourceCommit?: string
        date: string
        oracleReceipt?: string
        markdownOut?: string
        jsonOut?: string
      }) => {
        if (opts.jsonOut && !opts.oracleReceipt) {
          throw new Error("propose --json-out requires an execution-backed --oracle-receipt <path>")
        }
        verifyDarwin21347PreAdmissionArtifact(DEFAULT_ROOT)
        const sourceCommit = opts.sourceCommit ?? resolveGitHeadCommit(DEFAULT_ROOT) ?? "0".repeat(40)
        const { proposedRows } = buildDarwin21347ProposedRows({
          root: DEFAULT_ROOT,
          date: opts.date,
        })
        const markdown = renderDarwin21347AdmissionProposalMarkdown({
          proposedRows,
          acknowledgements: DARWIN_21347_ADMISSION_ACKNOWLEDGEMENTS,
        })
        if (opts.markdownOut) {
          const fullMdPath = resolve(DEFAULT_ROOT, opts.markdownOut)
          mkdirSync(dirname(fullMdPath), { recursive: true })
          writeFileSync(fullMdPath, markdown, { mode: 0o644 })
        }
        const mdSha = sha256Hex(Buffer.from(markdown, "utf8"))

        if (!opts.oracleReceipt) {
          console.log(
            JSON.stringify(
              {
                sourceCommit,
                proposedDecisions: proposedRows.length,
                proposalDocSha256: mdSha,
              },
              null,
              2,
            ),
          )
          return
        }

        const loadedOracle = parsePatchEvidenceReceipt(
          JSON.parse(readFileSync(resolve(DEFAULT_ROOT, opts.oracleReceipt), "utf8")) as unknown,
          opts.oracleReceipt,
        )
        const finalProposal = buildDarwin21347AdmissionProposal({
          root: DEFAULT_ROOT,
          sourceCommit,
          date: opts.date,
          oracleReceipt: loadedOracle,
          extraFileDigests: {
            [DARWIN_21347_PROPOSAL_DOC_PATH]: mdSha,
          },
        })
        if (opts.jsonOut) {
          const fullJsonOut = resolve(DEFAULT_ROOT, opts.jsonOut)
          mkdirSync(dirname(fullJsonOut), { recursive: true })
          writeFileSync(
            fullJsonOut,
            `${JSON.stringify(
              {
                sourceCommit: finalProposal.sourceCommit,
                date: finalProposal.date,
                proposedDecisionCount: finalProposal.proposedRows.length,
                admissionRecordPath: finalProposal.admissionRecordPath,
                admissionRecordSha256: finalProposal.admissionRecordSha256,
                oracleReceiptPath: finalProposal.oracleReceiptPath,
                oracleReceiptSha256: finalProposal.oracleReceiptSha256,
                admissionRecord: finalProposal.admissionRecord,
              },
              null,
              2,
            )}\n`,
            { mode: 0o644 },
          )
        }
        console.log(
          JSON.stringify(
            {
              sourceCommit: finalProposal.sourceCommit,
              proposedDecisions: finalProposal.proposedRows.length,
              proposalDocSha256: mdSha,
              candidateAdmissionRecordSha256: finalProposal.admissionRecordSha256,
              candidateOracleReceiptSha256: finalProposal.oracleReceiptSha256,
            },
            null,
            2,
          ),
        )
      },
    )

  program
    .command("apply-approved")
    .description(
      "Maintainer-authorized Commit-B writer: writes ONLY the 3 allowed admission JSON files bound to tested Commit A",
    )
    .requiredOption("--decided-by <maintainer>", "sole-maintainer identifier after explicit approval")
    .requiredOption("--oracle-receipt-in <path>", "verified schema-2 Darwin oracleReceipt JSON produced on Commit A")
    .option("--date <yyyy-mm-dd>", "maintainer approval date", "2026-12-25")
    .option(
      "--admission-record-out <path>",
      "repo-relative path for Darwin admission record",
      DEFAULT_DARWIN_21347_ADMISSION_RECORD_PATH,
    )
    .option(
      "--oracle-receipt-out <path>",
      "repo-relative path for bound Darwin oracle receipt",
      DEFAULT_DARWIN_21347_ORACLE_RECEIPT_PATH,
    )
    .action(
      (opts: {
        decidedBy: string
        oracleReceiptIn: string
        date: string
        admissionRecordOut: string
        oracleReceiptOut: string
      }) => {
        const rawOracle = JSON.parse(readFileSync(resolve(DEFAULT_ROOT, opts.oracleReceiptIn), "utf8")) as unknown
        const proposal = applyApprovedDarwin21347Admission({
          root: DEFAULT_ROOT,
          decidedBy: opts.decidedBy,
          oracleReceipt: rawOracle,
          date: opts.date,
          admissionRecordOut: opts.admissionRecordOut,
          oracleReceiptOut: opts.oracleReceiptOut,
        })
        console.log(
          JSON.stringify(
            {
              sourceCommit: proposal.sourceCommit,
              decidedBy: proposal.decidedBy,
              date: proposal.date,
              oracleReceipt: { path: proposal.oracleReceiptPath, sha256: proposal.oracleReceiptSha256 },
              admissionRecord: { path: proposal.admissionRecordPath, sha256: proposal.admissionRecordSha256 },
              updatedLedger: "patch-obligations/versions/2.1.347.json",
            },
            null,
            2,
          ),
        )
      },
    )

  program.parse(process.argv.slice(2), { from: "user" })
  return 0
}

if (import.meta.main) runCli(main)
