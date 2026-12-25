import { expect, test } from "bun:test"
import { createHash } from "node:crypto"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { verifyAotSurvey } from "../debug/check-aot-survey"
import {
  aotPlatformDecisionSha256,
  catalogSha256,
  computeCanonicalPreAdmissionReceiptSha256,
  decisionSha256,
  loadPatchObligationLedger,
  loadPatchObligationRegistry,
  obligationKey,
  type PatchEvidenceReceipt,
  type PatchObligationLedger,
  type PatchObligationRegistry,
  retirementProposalSha256,
  verifyPatchObligations,
} from "../lib/patch-obligations"
import { loadTargetLockfile, selectTargetEdits } from "../patch/aot/target"
import {
  type AotEditRecord,
  type AotMaintainerAdmissionRecord,
  deriveAotAdmission,
  deriveAotAdmissionFromReceipt,
  isAotReleaseEligible,
  loadAotMaintainerAdmissionRecord,
} from "../patch/aot-admission"
import {
  type AotManifestFeature,
  composeTargetPreloadSource,
  packageSources,
  verifyRegistrations,
} from "../patch/aot-package"
import { assertRequestedPlatformMatchesTargetAndReceipt } from "../patch/aot-release-package"

const root = resolve(import.meta.dir, "../..")
const survey = await Bun.file(resolve(root, "docs/research/2026-12-16-aot-obligations.tsv")).text()

test("every 2.1.337 obligation has a 2.1.347 proposal and retains its original decision, platforms and owners", () => {
  expect(verifyAotSurvey(survey)).toBe(169)
})

test("an omission or duplicate cannot count as coverage", () => {
  const [header, first, ...rest] = survey.split("\n")
  expect(() => verifyAotSurvey([header, ...rest].join("\n"))).toThrow()
  expect(() => verifyAotSurvey([header, first, first, ...rest].join("\n"))).toThrow(/repeated obligation/)
})

test("proposals cannot record an equivalence decision or omit a partial port's loss", () => {
  expect(() => verifyAotSurvey(survey.replace("\tportable\t", "\tupstream_equivalent\t"))).toThrow(/Invalid proposal/)
  expect(() => verifyAotSurvey(survey.replace(" Loss: ", " "))).toThrow(/Missing loss/)
})

test("a Mod cannot satisfy host telemetry obligations", () => {
  const changed = survey.replace(/(anti-trace\tdisable-raw-api-body-otel\t.*\t)native-required\t/, "$1portable\t")
  expect(() => verifyAotSurvey(changed)).toThrow(/Host authority required/)
})

test("formal AOT manifest validates AST and runtime event registrations and rejects legacy or malformed entries", async () => {
  const manifestText = readFileSync(resolve(root, "runtime/aot/manifest.toml"), "utf8")
  const { files, patches } = packageSources(manifestText)
  await verifyRegistrations(manifestText)
  expect(patches).toHaveLength(14)
  expect(files.size).toBe(17)
  expect(patches.filter((feature) => feature.kind === "preload").map((feature) => feature.name)).toEqual(["anti-trace"])
  expect(patches.find((feature) => feature.name === "local-prompt-ablation")?.events).toEqual([
    "session.start",
    "command.run",
    "prompt.section",
  ])
  expect(patches.find((feature) => feature.name === "account-email-context")?.events).toEqual([
    "prompt.context",
    "http.fetch",
  ])
  expect(patches.find((feature) => feature.name === "model-effort-capabilities")?.events).toEqual([
    "session.start",
    "prompt.compose",
  ])

  const last = manifestText.lastIndexOf("[[features]]")
  for (const invalid of [
    manifestText.replace("schema = 1", "schema = 2"),
    manifestText.replaceAll("[[features]]", "[[patches]]"),
    manifestText.slice(0, last),
    manifestText + manifestText.slice(last),
    manifestText.replace('events = ["prompt.compose"]', 'events = ["ui.render"]'),
    manifestText.replace(
      'events = ["session.start", "command.run", "prompt.compose", "turn.step"]',
      'events = ["turn.step"]',
    ),
    manifestText.replace('events = ["prompt.compose"]', 'events = ["prompt.compose", "prompt.compose"]'),
    manifestText.replace("events = []", 'events = ["session.start"]'),
    manifestText.replace("#L324-L326", "#L327-L326"),
    manifestText.replace("#L324-L326", "#L324-L99999"),
    manifestText.replace("anti-trace/disable-raw-api-body-otel", "anti-trace/unknown-obligation"),
    `${manifestText}\nlocator_pattern = "http.fetch"\n`,
  ]) {
    expect(() => packageSources(invalid)).toThrow()
  }
})

function extractLinuxAotEdits(): AotEditRecord[] {
  const target = loadTargetLockfile(resolve(root, "aot/targets/2.1.347/linux-x64.json"))
  return selectTargetEdits(target, false)
}

function extractDarwinAotEdits(): AotEditRecord[] {
  const target = loadTargetLockfile(resolve(root, "aot/targets/2.1.347/darwin-arm64.json"))
  return selectTargetEdits(target, false)
}

test("2.1.347 AOT ledger accounts for all 169 obligations across Linux and Darwin, keeps Linux release eligible, and fails closed on Darwin ADR-0007 gates", () => {
  const registry = loadPatchObligationRegistry(root)
  const ledger = loadPatchObligationLedger(root, "2.1.347")
  expect(ledger.targetKind).toBe("aot")
  expect(ledger.targetPlatforms).toEqual(["darwin-arm64", "linux-x64"])
  expect(ledger.decisions).toHaveLength(168)
  expect(ledger.knownBlockers).toHaveLength(1)
  expect(ledger.decisions.length + (ledger.knownBlockers?.length ?? 0)).toBe(registry.obligations.length)

  const coveredKeys = new Set([
    ...ledger.decisions.map(obligationKey),
    ...(ledger.knownBlockers ?? []).map(obligationKey),
  ])
  expect(coveredKeys.size).toBe(169)
  expect(retirementProposalSha256(ledger)).toBe(ledger.retirementAcknowledgement?.proposalSha256 ?? "")

  const admissionBinding = ledger.aotAdmissionRecords?.["linux-x64"] ?? ledger.aotAdmissionRecord
  if (!admissionBinding) throw new Error("missing Linux aotAdmissionRecord in 2.1.347 ledger")
  const loadedAdmission = loadAotMaintainerAdmissionRecord(root, admissionBinding.path, admissionBinding.sha256)
  expect(loadedAdmission.record.aotEdits).toBe(223)
  expect(loadedAdmission.record.patches).toBe(14)

  const { files, patches } = packageSources()
  const edits = extractLinuxAotEdits()
  expect(edits).toHaveLength(223)

  const executableSha256 = loadedAdmission.record.preAdmissionArtifact.executableSha256
  const hashes: Record<string, string> = { claude: executableSha256 }
  for (const [file, bytes] of files) {
    hashes[file] = createHash("sha256").update(bytes).digest("hex")
  }

  const report = deriveAotAdmission({
    root,
    version: "2.1.347",
    platform: "linux-x64",
    inputHash: loadedAdmission.record.target.stockSha256,
    executableSha256,
    aotEdits: edits,
    hashes,
    patches,
    registry,
    ledger,
    manifestFeatures: patches,
    admissionRecord: loadedAdmission,
  })

  expect(report.releaseEligible).toBe(true)
  expect(report.status).toBe("passed")
  expect(report.totalRegistryObligations).toBe(169)
  expect(report.platformRequiredObligations).toBe(155)
  expect(report.outOfScopePlatformObligations).toBe(14)
  expect(report.satisfiedObligations).toBe(155)
  expect(report.blockedObligations).toBe(0)
  expect(report.blockerCategories.missingDisposition).toEqual([])
  expect(report.blockerCategories.unacknowledgedLoss).toEqual([])
  expect(report.errors).toEqual([])
  expect(report.blockerCategories.hostAuthorityViolation).toEqual([])
  expect(report.blockerCategories.missingRealizationOrEdit).toEqual([])
  expect(report.blockerCategories.missingEvidenceOrAdmission).toEqual([])

  // Darwin arm64 binds all 250 binary edits and 14 manifest features with zero missing realizations,
  // while failing closed strictly on sole-maintainer ADR-0007 acknowledgements.
  const darwinTarget = loadTargetLockfile(resolve(root, "aot/targets/2.1.347/darwin-arm64.json"))
  const darwinEdits = extractDarwinAotEdits()
  expect(darwinEdits).toHaveLength(250)
  const darwinPreload = composeTargetPreloadSource(files, darwinTarget.preload, { repoRoot: root })
  if (!darwinPreload) throw new Error("missing composed Darwin preload source")
  const darwinHashes: Record<string, string> = {
    ...hashes,
    claude: "71795ae40e99e5784dc61cd1414112461e5246e45e704a83b5f701976f1afd9a",
    "anti-trace.js": createHash("sha256").update(darwinPreload).digest("hex"),
  }

  const darwinReport = deriveAotAdmission({
    root,
    version: "2.1.347",
    platform: "darwin-arm64",
    inputHash: darwinTarget.stock.sha256,
    executableSha256: darwinHashes.claude,
    aotEdits: darwinEdits,
    hashes: darwinHashes,
    patches,
    registry,
    ledger,
    manifestFeatures: patches,
  })

  expect(darwinReport.releaseEligible).toBe(false)
  expect(darwinReport.status).toBe("blocked")
  expect(darwinReport.totalRegistryObligations).toBe(169)
  expect(darwinReport.platformRequiredObligations).toBe(169)
  expect(darwinReport.outOfScopePlatformObligations).toBe(0)
  expect(darwinReport.blockerCategories.missingRealizationOrEdit).toEqual([])
  expect(darwinReport.blockerCategories.missingDisposition).toEqual([
    "explicit-macos-keychain/explicit-macos-keychain-session-store-resume",
  ])
  expect(darwinReport.errors.filter((e) => e.startsWith("aotEdits:"))).toEqual([])
  expect(darwinReport.errors.filter((e) => e.startsWith("manifest feature"))).toEqual([])
  expect(darwinReport.errors).toContain("ledger: missing aotAdmissionRecord binding for darwin-arm64")
})

function syntheticPassingFixture() {
  const version = "2.1.347"
  const stockSha256 = "1".repeat(64)
  const executableSha256 = "2".repeat(64)
  const preloadHash = "3".repeat(64)
  const modHash = "4".repeat(64)

  const manifestFeatures: AotManifestFeature[] = [
    {
      name: "anti-trace",
      kind: "preload",
      file: "anti-trace.js",
      events: [],
      rationale_ref: "reference/v2.1.88/sources/src/utils/telemetry/instrumentation.ts#L324-L326",
      obligation_ids: ["anti-trace/disable-raw-api-body-otel"],
    },
    {
      name: "file-read-path-context",
      kind: "mod-hook",
      file: "mods/hooks/file-read-path-context.js",
      events: ["ui.render"],
      rationale_ref: "reference/v2.1.88/sources/src/tools/FileReadTool/UI.tsx#L118-L127",
      obligation_ids: ["file-read-path-context/read-result-path-text"],
    },
  ]

  const aotEdits: AotEditRecord[] = [
    { name: "api_request.input", fileOffset: 0x100, original: "4157535548", patched: "418d460ac3" },
    { name: "thinking_display.render_blocks", fileOffset: 0x200, original: "7517", patched: "eb17" },
  ]

  const hashes: Record<string, string> = {
    claude: executableSha256,
    "anti-trace.js": preloadHash,
    "mods/hooks/file-read-path-context.js": modHash,
  }

  const registry: PatchObligationRegistry = {
    schema: 1,
    baselineVersion: "2.1.88",
    obligations: [
      {
        familyId: "anti-trace",
        invariantId: "disable-raw-api-body-otel",
        introducedVersion: "2.1.197",
        rationaleRefs: ["reference/v2.1.88/sources/src/utils/telemetry/instrumentation.ts#L324-L326"],
        requiredPlatforms: ["darwin-arm64", "linux-x64"],
        evidenceClass: "runtime",
        oracleIds: ["anti-trace/disable-raw-api-body-otel"],
      },
      {
        familyId: "file-read-path-context",
        invariantId: "read-result-path-text",
        introducedVersion: "2.1.281",
        rationaleRefs: ["reference/v2.1.88/sources/src/tools/FileReadTool/UI.tsx#L118-L127"],
        requiredPlatforms: ["darwin-arm64", "linux-x64"],
        evidenceClass: "runtime",
        oracleIds: ["file-read-path-context/read-result-path-text"],
      },
      {
        familyId: "thinking-display",
        invariantId: "thinking-render-blocks",
        introducedVersion: "2.1.304",
        rationaleRefs: ["reference/v2.1.88/sources/src/components/Message.tsx#L539-L558"],
        requiredPlatforms: ["darwin-arm64", "linux-x64"],
        evidenceClass: "runtime",
        oracleIds: ["thinking-display/thinking-render-blocks"],
      },
      {
        familyId: "fable-model-picker",
        invariantId: "oauth-primary-picker-shows-local-fable",
        introducedVersion: "2.1.197",
        rationaleRefs: ["reference/v2.1.88/sources/src/components/ModelPicker.tsx#L68-L76"],
        requiredPlatforms: ["darwin-arm64", "linux-x64"],
        evidenceClass: "runtime",
        oracleIds: ["fable-model-picker/oauth-primary-picker-shows-local-fable"],
      },
      {
        familyId: "mcp-result-rendering",
        invariantId: "mcp-result-render-string-full",
        introducedVersion: "2.1.133",
        rationaleRefs: ["reference/v2.1.88/sources/src/components/Message.tsx#L1-L10"],
        requiredPlatforms: ["darwin-arm64", "linux-x64"],
        evidenceClass: "static",
        oracleIds: ["mcp-result-rendering/mcp-result-render-string-full"],
      },
      {
        familyId: "explicit-macos-keychain",
        invariantId: "explicit-macos-keychain-storage-bridge",
        introducedVersion: "2.1.220",
        rationaleRefs: ["reference/v2.1.88/sources/src/utils/secureStorage/index.ts#L1-L17"],
        requiredPlatforms: ["darwin-arm64"],
        evidenceClass: "real-os-runtime",
        oracleIds: ["explicit-macos-keychain/explicit-macos-keychain-storage-bridge"],
      },
    ],
  }
  registry.maintainerAcknowledgement = {
    approvedBy: "sole-maintainer",
    approvedAt: "2026-11-23",
    catalogSha256: catalogSha256(registry),
  }

  const partialReadDecision: PatchObligationLedger["decisions"][number] = {
    familyId: "file-read-path-context",
    invariantId: "read-result-path-text",
    disposition: "ported",
    realizations: [{ kind: "aot-mod", feature: "file-read-path-context", platforms: ["linux-x64"] }],
    knownLoss: "grouped compact rows keep the native Read count summary without per-result basenames",
    evidenceRefs: ["tools/test/aot/mods.test.ts"],
  }
  partialReadDecision.maintainerAcknowledgement = {
    decidedBy: "sole-maintainer",
    decidedAt: "2026-12-21",
    reason: "Accepted grouped Read count summary on Linux x64 AOT.",
    evidenceRefs: ["docs/rules/AOT-Patches.md"],
    decisionSha256: decisionSha256(partialReadDecision),
  }

  const equivalentDecision: PatchObligationLedger["decisions"][number] = {
    familyId: "fable-model-picker",
    invariantId: "oauth-primary-picker-shows-local-fable",
    disposition: "upstream_equivalent",
  }
  equivalentDecision.maintainerAcknowledgement = {
    decidedBy: "sole-maintainer",
    decidedAt: "2026-12-21",
    reason: "Rechecked native OAuth primary Fable row on 2.1.347 Linux x64.",
    evidenceRefs: ["docs/records/2026-12-19-aot-native-picker-effort.md"],
    decisionSha256: decisionSha256(equivalentDecision),
  }

  const receiptSha256 = computeCanonicalPreAdmissionReceiptSha256({
    version,
    platform: "linux-x64",
    inputHash: stockSha256,
    aotEdits,
    hashes,
    patches: manifestFeatures,
    orderedFileKeys: manifestFeatures.map((f) => f.file),
  })

  const admissionRecord: AotMaintainerAdmissionRecord = {
    schemaVersion: 1,
    kind: "aot-maintainer-admission-acknowledgement",
    date: "2026-12-21",
    target: {
      version,
      platform: "linux-x64",
      stockSha256,
    },
    preAdmissionArtifact: {
      executableSha256,
      receiptSha256,
    },
    aotEdits: aotEdits.length,
    patches: manifestFeatures.length,
    acknowledgements: [{ id: "a1a", scope: "Tier-1 offline OAuth branch", disposition: "accepted_static" }],
    evidenceRecords: ["docs/records/2026-12-17-aot-native-privacy.md"],
  }
  const admissionSha256 = createHash("sha256").update(JSON.stringify(admissionRecord)).digest("hex")

  const ledger: PatchObligationLedger = {
    schema: 1,
    targetVersion: version,
    targetKind: "aot",
    targetPlatforms: ["linux-x64"],
    aotAdmissionRecord: {
      path: "docs/records/2026-12-21-aot-release-admission.json",
      sha256: admissionSha256,
    },
    decisions: [
      {
        familyId: "anti-trace",
        invariantId: "disable-raw-api-body-otel",
        disposition: "ported",
        realizations: [
          { kind: "aot-preload", feature: "anti-trace", platforms: ["linux-x64"] },
          { kind: "aot-native", edits: ["api_request.input"], platforms: ["linux-x64"] },
        ],
        evidenceRefs: ["tools/test/aot/privacy.test.ts"],
        admissionRefs: ["a1a"],
      },
      partialReadDecision,
      {
        familyId: "thinking-display",
        invariantId: "thinking-render-blocks",
        disposition: "ported",
        realizations: [{ kind: "aot-native", edits: ["thinking_display.render_blocks"], platforms: ["linux-x64"] }],
        evidenceRefs: ["tools/test/aot/native-thinking.test.ts"],
      },
      equivalentDecision,
      {
        familyId: "mcp-result-rendering",
        invariantId: "mcp-result-render-string-full",
        disposition: "retired",
      },
    ],
    knownBlockers: [
      {
        familyId: "explicit-macos-keychain",
        invariantId: "explicit-macos-keychain-storage-bridge",
        category: "unsupported_target_platform",
        surveyProposal: "native-required",
        reason: "Darwin arm64 only.",
      },
    ],
    retirementProposal: {
      reason: "Retain prior retirement.",
      evidenceRefs: ["docs/records/2026-09-24-2.1.281-obligation-decisions.md"],
    },
  }
  ledger.retirementAcknowledgement = {
    approvedBy: "sole-maintainer",
    approvedAt: "2026-10-20",
    proposalSha256: retirementProposalSha256(ledger),
  }

  return {
    root,
    version,
    platform: "linux-x64" as const,
    inputHash: stockSha256,
    executableSha256,
    aotEdits,
    hashes,
    patches: manifestFeatures,
    registry,
    ledger,
    manifestFeatures,
    admissionRecord: { record: admissionRecord, sha256: admissionSha256 },
  }
}

test("deriveAotAdmission passes when all target-platform obligations and bindings hold, and fails closed on every mutation", () => {
  const base = syntheticPassingFixture()
  const passed = deriveAotAdmission(base)
  expect(passed.releaseEligible).toBe(true)
  expect(passed.status).toBe("passed")
  expect(passed.errors).toEqual([])
  expect(passed.outOfScopePlatformObligations).toBe(1)
  expect(isAotReleaseEligible(base)).toBe(true)

  // 1. Missing Linux obligation disposition fails closed.
  const omitted = structuredClone(base)
  omitted.ledger.decisions = omitted.ledger.decisions.filter((d) => d.familyId !== "thinking-display")
  omitted.aotEdits = omitted.aotEdits.filter((e) => e.name !== "thinking_display.render_blocks")
  omitted.admissionRecord.record.aotEdits = omitted.aotEdits.length
  const omittedReport = deriveAotAdmission(omitted)
  expect(omittedReport.releaseEligible).toBe(false)
  expect(omittedReport.blockerCategories.missingDisposition).toContain("thinking-display/thinking-render-blocks")

  // 2. Unacknowledged partial loss fails closed.
  const unackLoss = structuredClone(base)
  const partial = unackLoss.ledger.decisions.find((d) => d.invariantId === "read-result-path-text")
  if (!partial) throw new Error("missing partial fixture decision")
  delete partial.maintainerAcknowledgement
  const unackReport = deriveAotAdmission(unackLoss)
  expect(unackReport.releaseEligible).toBe(false)
  expect(unackReport.blockerCategories.unacknowledgedLoss).toContain("file-read-path-context/read-result-path-text")

  // 3. Mutating knownLoss invalidates the maintainer acknowledgement digest.
  const driftedLoss = structuredClone(base)
  const driftedPartial = driftedLoss.ledger.decisions.find((d) => d.invariantId === "read-result-path-text")
  if (!driftedPartial) throw new Error("missing partial fixture decision")
  driftedPartial.knownLoss = "broadened loss without re-approval"
  const driftedLossReport = deriveAotAdmission(driftedLoss)
  expect(driftedLossReport.releaseEligible).toBe(false)
  expect(driftedLossReport.errors).toContain(
    "file-read-path-context/read-result-path-text: maintainer acknowledgement digest does not match the decision",
  )

  // 4. ADR-0014 host-authority obligation realized by Mod alone fails closed.
  const modOnlyPrivacy = structuredClone(base)
  const antiTrace = modOnlyPrivacy.ledger.decisions.find((d) => d.familyId === "anti-trace")
  if (!antiTrace) throw new Error("missing anti-trace fixture decision")
  antiTrace.realizations = [{ kind: "aot-mod", feature: "file-read-path-context", platforms: ["linux-x64"] }]
  const modOnlyReport = deriveAotAdmission(modOnlyPrivacy)
  expect(modOnlyReport.releaseEligible).toBe(false)
  expect(modOnlyReport.blockerCategories.hostAuthorityViolation).toContain("anti-trace/disable-raw-api-body-otel")

  // 5. Missing binary edit or unmapped extra binary edit fails closed.
  const unmappedEdit = structuredClone(base)
  unmappedEdit.aotEdits.push({ name: "unmapped.edit", fileOffset: 0x300, original: "90", patched: "c3" })
  unmappedEdit.admissionRecord.record.aotEdits = unmappedEdit.aotEdits.length
  const unmappedReport = deriveAotAdmission(unmappedEdit)
  expect(unmappedReport.releaseEligible).toBe(false)
  expect(unmappedReport.errors).toContain(
    "aotEdits: active binary edit unmapped.edit is not mapped to any ported obligation",
  )

  // 6. Executable hash drift from maintainer admission record fails closed.
  const driftedBinary = structuredClone(base)
  driftedBinary.executableSha256 = "f".repeat(64)
  driftedBinary.hashes.claude = "f".repeat(64)
  const driftedBinaryReport = deriveAotAdmission(driftedBinary)
  expect(driftedBinaryReport.releaseEligible).toBe(false)
  expect(driftedBinaryReport.errors).toContain("admissionRecord: executableSha256 does not match built executable")

  // 7. Mod or preload hash drift (or fabricated receiptSha256) with unchanged executableSha256 fails closed.
  const driftedMod = structuredClone(base)
  driftedMod.hashes["mods/hooks/file-read-path-context.js"] = "e".repeat(64)
  const driftedModReport = deriveAotAdmission(driftedMod)
  expect(driftedModReport.releaseEligible).toBe(false)
  expect(
    driftedModReport.errors.some(
      (e) =>
        e.includes("preAdmissionArtifact.receiptSha256") &&
        e.includes("does not match canonical pre-admission receipt"),
    ),
  ).toBe(true)

  const driftedPreload = structuredClone(base)
  driftedPreload.hashes["anti-trace.js"] = "d".repeat(64)
  const driftedPreloadReport = deriveAotAdmission(driftedPreload)
  expect(driftedPreloadReport.releaseEligible).toBe(false)
  expect(
    driftedPreloadReport.errors.some(
      (e) =>
        e.includes("preAdmissionArtifact.receiptSha256") &&
        e.includes("does not match canonical pre-admission receipt"),
    ),
  ).toBe(true)

  const fabricatedReceiptDigest = structuredClone(base)
  fabricatedReceiptDigest.admissionRecord.record.preAdmissionArtifact.receiptSha256 = "5".repeat(64)
  fabricatedReceiptDigest.admissionRecord.sha256 = createHash("sha256")
    .update(JSON.stringify(fabricatedReceiptDigest.admissionRecord.record))
    .digest("hex")
  fabricatedReceiptDigest.ledger.aotAdmissionRecord = {
    path: "docs/records/2026-12-21-aot-release-admission.json",
    sha256: fabricatedReceiptDigest.admissionRecord.sha256,
  }
  const fabricatedReceiptReport = deriveAotAdmission(fabricatedReceiptDigest)
  expect(fabricatedReceiptReport.releaseEligible).toBe(false)
  expect(
    fabricatedReceiptReport.errors.some(
      (e) =>
        e.includes("preAdmissionArtifact.receiptSha256") &&
        e.includes("does not match canonical pre-admission receipt"),
    ),
  ).toBe(true)

  // 8. Injecting admissionRecord without a corresponding ledger binding fails closed.
  const unboundInjection = structuredClone(base)
  delete unboundInjection.ledger.aotAdmissionRecord
  delete unboundInjection.ledger.aotAdmissionRecords
  const unboundReport = deriveAotAdmission(unboundInjection)
  expect(unboundReport.releaseEligible).toBe(false)
  expect(unboundReport.errors).toContain("ledger: missing aotAdmissionRecord binding for linux-x64")
})

test("Linux acknowledgements and admission records cannot be replayed on Darwin, and post-2026-12-22 AOT admission enforces oracle receipts and evidence digests", () => {
  const { mkdtempSync, mkdirSync, rmSync, writeFileSync } = require("node:fs") as typeof import("node:fs")
  const { tmpdir } = require("node:os") as typeof import("node:os")
  const { join } = require("node:path") as typeof import("node:path")

  // 1. Replaying a real 2.1.347 Linux equivalence or retirement acknowledgement under darwin-arm64 is rejected
  //    by BOTH deriveAotAdmission and verifyPatchObligations.
  const realRegistry = loadPatchObligationRegistry(root)
  const realLedger = loadPatchObligationLedger(root, "2.1.347")
  const replayedLedger = structuredClone(realLedger)

  const eqDecision = replayedLedger.decisions.find(
    (d) => obligationKey(d) === "agent-memory-discovery/agents-md-native-hook-load",
  )
  const retDecision = replayedLedger.decisions.find(
    (d) => obligationKey(d) === "auto-mode-local-classifier/per-call-classifier-fallback",
  )
  if (!eqDecision?.platformAcknowledgements?.["linux-x64"] || !retDecision?.platformAcknowledgements?.["linux-x64"]) {
    throw new Error("expected Linux platformAcknowledgements in 2.1.347 ledger")
  }
  eqDecision.platformAcknowledgements["darwin-arm64"] = structuredClone(
    eqDecision.platformAcknowledgements["linux-x64"],
  )
  retDecision.platformAcknowledgements["darwin-arm64"] = structuredClone(
    retDecision.platformAcknowledgements["linux-x64"],
  )

  const coverageReplay = verifyPatchObligations({
    root,
    version: "2.1.347",
    mode: "coverage",
    registry: realRegistry,
    ledger: replayedLedger,
  })
  expect(coverageReplay.status).toBe("blocked")
  expect(coverageReplay.errors).toContain(
    "agent-memory-discovery/agents-md-native-hook-load: maintainer acknowledgement digest does not match the decision",
  )
  expect(coverageReplay.errors).toContain(
    "auto-mode-local-classifier/per-call-classifier-fallback: maintainer acknowledgement digest does not match the decision",
  )

  const darwinTarget = loadTargetLockfile(resolve(root, "aot/targets/2.1.347/darwin-arm64.json"))
  const { files, patches } = packageSources()
  const darwinPreload = composeTargetPreloadSource(files, darwinTarget.preload, { repoRoot: root })
  if (!darwinPreload) throw new Error("missing composed Darwin preload")
  const replayExecHash = "3".repeat(64)
  const darwinHashes: Record<string, string> = { claude: replayExecHash }
  for (const [f, bytes] of files) {
    darwinHashes[f] = createHash("sha256")
      .update(f === "anti-trace.js" ? darwinPreload : bytes)
      .digest("hex")
  }
  const admissionReplay = deriveAotAdmission({
    root,
    version: "2.1.347",
    platform: "darwin-arm64",
    inputHash: darwinTarget.stock.sha256,
    executableSha256: replayExecHash,
    aotEdits: extractDarwinAotEdits(),
    hashes: darwinHashes,
    patches,
    registry: realRegistry,
    ledger: replayedLedger,
    manifestFeatures: patches,
  })
  expect(admissionReplay.releaseEligible).toBe(false)
  expect(admissionReplay.errors).toContain(
    "agent-memory-discovery/agents-md-native-hook-load: maintainer acknowledgement digest does not match the decision",
  )
  expect(admissionReplay.errors).toContain(
    "auto-mode-local-classifier/per-call-classifier-fallback: maintainer acknowledgement digest does not match the decision",
  )

  // 2. Packager explicitly rejects cross-wired target/receipt platforms.
  const linuxTarget = loadTargetLockfile(resolve(root, "aot/targets/2.1.347/linux-x64.json"))
  expect(() => assertRequestedPlatformMatchesTargetAndReceipt("darwin-arm64", linuxTarget)).toThrow(
    /AOT packaging platform mismatch/,
  )
  expect(() =>
    assertRequestedPlatformMatchesTargetAndReceipt("darwin-arm64", darwinTarget, { platform: "linux-x64" }),
  ).toThrow(/AOT packaging platform mismatch/)

  // 3. Darwin / post-2026-12-22 AOT admission enforces sourceCommit, live evidenceDigests, and schema-2 oracleReceipt
  //    across both deriveAotAdmission and verifyPatchObligations({ mode: "admission" }).
  const tmp = mkdtempSync(join(tmpdir(), "pcc-aot-darwin-adm-"))
  try {
    const version = "2.1.347"
    const sourceCommit = "a".repeat(40)
    const stockSha256 = "b".repeat(64)
    const executableSha256 = "c".repeat(64)
    const preloadSha256 = "d".repeat(64)

    mkdirSync(join(tmp, "aot/targets/2.1.347"), { recursive: true })
    mkdirSync(join(tmp, "dist/aot/2.1.347/darwin-arm64"), { recursive: true })
    mkdirSync(join(tmp, "docs/records"), { recursive: true })
    mkdirSync(join(tmp, "tools/test"), { recursive: true })

    writeFileSync(
      join(tmp, "aot/targets/2.1.347/darwin-arm64.json"),
      JSON.stringify({ version, platform: "darwin-arm64", stock: { sha256: stockSha256 } }),
    )
    const evidenceRecordRel = "docs/records/darwin-keychain-audit.md"
    const testEvidenceRel = "tools/test/darwin-keychain-oracle.test.ts"
    const eqEvidenceRel = "docs/records/darwin-eq.md"
    writeFileSync(join(tmp, evidenceRecordRel), "# Darwin Keychain Audit\n")
    writeFileSync(join(tmp, testEvidenceRel), "// Real-OS Keychain oracle test\n")
    writeFileSync(join(tmp, eqEvidenceRel), "# Darwin Equivalence\n")

    const shaFile = (rel: string) =>
      createHash("sha256")
        .update(readFileSync(join(tmp, rel)))
        .digest("hex")

    const modSha256 = "e".repeat(64)

    const manifestFeatures: AotManifestFeature[] = [
      {
        name: "anti-trace",
        kind: "preload",
        file: "anti-trace.js",
        events: [],
        rationale_ref: "reference/v2.1.88/sources/src/utils/telemetry/instrumentation.ts#L324-L326",
        obligation_ids: ["explicit-macos-keychain/explicit-macos-keychain-storage-bridge"],
      },
      {
        name: "file-read-path-context",
        kind: "mod-hook",
        file: "mods/hooks/file-read-path-context.js",
        events: ["ui.render"],
        rationale_ref: "reference/v2.1.88/sources/src/tools/FileReadTool/UI.tsx#L118-L127",
        obligation_ids: ["file-read-path-context/read-result-path-text"],
      },
    ]
    const aotEdits: AotEditRecord[] = [
      { name: "explicit_macos_keychain.storage_bridge", fileOffset: 0x100, original: "00000014", patched: "01000014" },
    ]
    const hashes: Record<string, string> = {
      claude: executableSha256,
      "anti-trace.js": preloadSha256,
      "mods/hooks/file-read-path-context.js": modSha256,
    }
    const preReceiptObj = {
      version,
      platform: "darwin-arm64",
      releaseEligible: false,
      inputHash: stockSha256,
      aotEdits,
      hashes,
      patches: manifestFeatures,
    }
    const preReceiptJson = `${JSON.stringify(preReceiptObj, null, 2)}\n`
    writeFileSync(join(tmp, "dist/aot/2.1.347/darwin-arm64/receipt.json"), preReceiptJson)
    const preReceiptSha = createHash("sha256").update(preReceiptJson).digest("hex")

    const oracleReceiptRel = "docs/records/darwin-oracle-receipt.json"
    const oracleReceipt: PatchEvidenceReceipt = {
      schema: 2,
      targetVersion: version,
      sourceCommit,
      platform: "darwin-arm64",
      upstreamEntrypointSha256: stockSha256,
      patchedEntrypointSha256: executableSha256,
      selectedPatchEntries: [],
      executedOracleIds: [
        "explicit-macos-keychain/explicit-macos-keychain-storage-bridge",
        "file-read-path-context/read-result-path-text",
      ],
      evidenceClass: "real-os-runtime",
      outcome: "passed",
      skippedOracleIds: [],
      oracleResults: [
        {
          oracleId: "explicit-macos-keychain/explicit-macos-keychain-storage-bridge",
          evidenceClass: "real-os-runtime",
          outcome: "passed",
          checks: ["isolated temp Keychain read/write/delete passed with zero bare security calls"],
        },
        {
          oracleId: "file-read-path-context/read-result-path-text",
          evidenceClass: "runtime",
          outcome: "passed",
          checks: ["Read summary basename rendered on Darwin PTY"],
        },
      ],
    }
    const oracleReceiptBytes = Buffer.from(`${JSON.stringify(oracleReceipt, null, 2)}\n`)
    writeFileSync(join(tmp, oracleReceiptRel), oracleReceiptBytes)

    const miniRegistry: PatchObligationRegistry = {
      schema: 1,
      baselineVersion: "2.1.88",
      obligations: [
        {
          familyId: "explicit-macos-keychain",
          invariantId: "explicit-macos-keychain-storage-bridge",
          introducedVersion: "2.1.220",
          rationaleRefs: ["reference/v2.1.88/sources/src/utils/secureStorage/index.ts#L1-L17"],
          requiredPlatforms: ["darwin-arm64"],
          evidenceClass: "real-os-runtime",
          oracleIds: ["explicit-macos-keychain/explicit-macos-keychain-storage-bridge"],
        },
        {
          familyId: "file-read-path-context",
          invariantId: "read-result-path-text",
          introducedVersion: "2.1.281",
          rationaleRefs: ["reference/v2.1.88/sources/src/tools/FileReadTool/UI.tsx#L118-L127"],
          requiredPlatforms: ["darwin-arm64"],
          evidenceClass: "runtime",
          oracleIds: ["file-read-path-context/read-result-path-text"],
        },
        {
          familyId: "fable-model-picker",
          invariantId: "oauth-primary-picker-shows-local-fable",
          introducedVersion: "2.1.197",
          rationaleRefs: ["reference/v2.1.88/sources/src/components/ModelPicker.tsx#L68-L76"],
          requiredPlatforms: ["darwin-arm64"],
          evidenceClass: "runtime",
          oracleIds: ["fable-model-picker/oauth-primary-picker-shows-local-fable"],
        },
      ],
    }
    miniRegistry.maintainerAcknowledgement = {
      approvedBy: "sole-maintainer",
      approvedAt: "2026-11-23",
      catalogSha256: catalogSha256(miniRegistry),
    }

    const darwinEqDecision: PatchObligationLedger["decisions"][number] = {
      familyId: "fable-model-picker",
      invariantId: "oauth-primary-picker-shows-local-fable",
      disposition: "upstream_equivalent",
    }
    darwinEqDecision.platformAcknowledgements = {
      "darwin-arm64": {
        decidedBy: "sole-maintainer",
        decidedAt: "2026-12-25",
        reason: "Verified on Darwin arm64 2.1.347.",
        evidenceRefs: [eqEvidenceRel],
        decisionSha256: aotPlatformDecisionSha256(darwinEqDecision, "darwin-arm64", {
          targetVersion: version,
          evidenceRefs: [eqEvidenceRel],
        }),
      },
    }

    const darwinRecordRel = "docs/records/2026-12-25-aot-darwin-admission.json"
    const darwinRecord: AotMaintainerAdmissionRecord = {
      schemaVersion: 1,
      kind: "aot-maintainer-admission-acknowledgement",
      date: "2026-12-25",
      sourceCommit,
      target: {
        version,
        platform: "darwin-arm64",
        stockSha256,
      },
      preAdmissionArtifact: {
        executableSha256,
        receiptSha256: preReceiptSha,
      },
      oracleReceipt: {
        path: oracleReceiptRel,
        sha256: createHash("sha256").update(oracleReceiptBytes).digest("hex"),
      },
      evidenceDigests: {
        [evidenceRecordRel]: shaFile(evidenceRecordRel),
        [testEvidenceRel]: shaFile(testEvidenceRel),
        [eqEvidenceRel]: shaFile(eqEvidenceRel),
      },
      aotEdits: 1,
      patches: 2,
      acknowledgements: [{ id: "d1", scope: "Darwin Keychain admission", disposition: "accepted" }],
      evidenceRecords: [evidenceRecordRel],
    }
    const darwinRecordBytes = Buffer.from(`${JSON.stringify(darwinRecord, null, 2)}\n`)
    writeFileSync(join(tmp, darwinRecordRel), darwinRecordBytes)
    const darwinRecordSha = createHash("sha256").update(darwinRecordBytes).digest("hex")

    const miniLedger: PatchObligationLedger = {
      schema: 1,
      targetVersion: version,
      targetKind: "aot",
      targetPlatforms: ["darwin-arm64"],
      aotAdmissionRecords: {
        "darwin-arm64": {
          path: darwinRecordRel,
          sha256: darwinRecordSha,
        },
      },
      decisions: [
        {
          familyId: "explicit-macos-keychain",
          invariantId: "explicit-macos-keychain-storage-bridge",
          disposition: "ported",
          realizations: [
            { kind: "aot-preload", feature: "anti-trace", platforms: ["darwin-arm64"] },
            {
              kind: "aot-native",
              edits: ["explicit_macos_keychain.storage_bridge"],
              platforms: ["darwin-arm64"],
            },
          ],
          evidenceRefs: [testEvidenceRel],
          admissionRefs: ["d1"],
        },
        {
          familyId: "file-read-path-context",
          invariantId: "read-result-path-text",
          disposition: "ported",
          realizations: [{ kind: "aot-mod", feature: "file-read-path-context", platforms: ["darwin-arm64"] }],
          evidenceRefs: [testEvidenceRel],
        },
        darwinEqDecision,
      ],
    }

    const darwinPass = deriveAotAdmission({
      root: tmp,
      version,
      platform: "darwin-arm64",
      inputHash: stockSha256,
      executableSha256,
      aotEdits,
      hashes,
      patches: manifestFeatures,
      sourceCommit,
      registry: miniRegistry,
      ledger: miniLedger,
      manifestFeatures,
    })
    expect(darwinPass.releaseEligible).toBe(true)
    expect(darwinPass.errors).toEqual([])

    const verifyPass = verifyPatchObligations({
      root: tmp,
      version,
      mode: "admission",
      sourceCommit,
      registry: miniRegistry,
      ledger: miniLedger,
    })
    expect(verifyPass.status).toBe("passed")
    expect(verifyPass.errors).toEqual([])

    // [B1] Negative cross-commit replay checks:
    // 1) Explicit candidate commit !== record/oracleReceipt commit A fails closed in BOTH verifiers.
    const otherCommit = "f".repeat(40)
    const explicitReplayAdm = deriveAotAdmission({
      root: tmp,
      version,
      platform: "darwin-arm64",
      inputHash: stockSha256,
      executableSha256,
      aotEdits,
      hashes,
      patches: manifestFeatures,
      sourceCommit: otherCommit,
      registry: miniRegistry,
      ledger: miniLedger,
      manifestFeatures,
    })
    expect(explicitReplayAdm.releaseEligible).toBe(false)
    expect(explicitReplayAdm.errors).toContain(
      `admissionRecord: sourceCommit ${sourceCommit} does not match ${otherCommit}`,
    )

    const explicitReplayVerify = verifyPatchObligations({
      root: tmp,
      version,
      mode: "admission",
      sourceCommit: otherCommit,
      registry: miniRegistry,
      ledger: miniLedger,
    })
    expect(explicitReplayVerify.status).toBe("blocked")
    expect(explicitReplayVerify.errors).toContain(
      `admissionRecord: sourceCommit ${sourceCommit} does not match ${otherCommit}`,
    )

    // 2) Omitting sourceCommit outside a git repo fails closed instead of silently skipping commit comparison!
    const missingCandidateAdm = deriveAotAdmission({
      root: tmp,
      version,
      platform: "darwin-arm64",
      inputHash: stockSha256,
      executableSha256,
      aotEdits,
      hashes,
      patches: manifestFeatures,
      registry: miniRegistry,
      ledger: miniLedger,
      manifestFeatures,
    })
    expect(missingCandidateAdm.releaseEligible).toBe(false)
    expect(missingCandidateAdm.errors).toContain(
      "admissionRecord: candidate sourceCommit is required for darwin-arm64 2.1.347",
    )

    // 3) Real-Git lifecycle test (positive committed admission + negative cross-commit replay):
    //    - Commit A commits the tested lockfile, runtime/manifest files, and evidence documents.
    //    - Commit B commits ONLY the signed admission record, oracleReceipt (bound to Commit A), and ledger update.
    //      Clean checkout at Commit B MUST PASS across deriveAotAdmission, deriveAotAdmissionFromReceipt,
    //      and verifyPatchObligations({ mode: "admission" })!
    //    - Commit C touches a non-admission file (`README.md`) without changing artifact bytes:
    //      ALL verifiers MUST FAIL CLOSED on Commit C (including when spoofing `--source-commit <commitB>`)!
    const gitEnv = {
      ...process.env,
      GIT_AUTHOR_NAME: "Test",
      GIT_AUTHOR_EMAIL: "test@example.invalid",
      GIT_COMMITTER_NAME: "Test",
      GIT_COMMITTER_EMAIL: "test@example.invalid",
    }
    const runGit = (args: string[]) => {
      const r = Bun.spawnSync(["git", ...args], { cwd: tmp, env: gitEnv, stdout: "pipe", stderr: "pipe" })
      expect(r.exitCode, r.stderr.toString()).toBe(0)
      return r.stdout.toString("utf8").trim()
    }

    mkdirSync(join(tmp, "patch-obligations/versions"), { recursive: true })
    mkdirSync(join(tmp, "docs/backlog"), { recursive: true })
    mkdirSync(join(tmp, "runtime/aot/mods/.claude-plugin"), { recursive: true })
    mkdirSync(join(tmp, "runtime/aot/mods/hooks"), { recursive: true })
    writeFileSync(join(tmp, ".gitignore"), "dist/\n")
    writeFileSync(join(tmp, "patch-obligations/registry.json"), `${JSON.stringify(miniRegistry, null, 2)}\n`)
    // Minimal matching runtime/aot/manifest.toml + hook files so deriveAotAdmissionFromReceipt(packageSources) succeeds in tmp!
    writeFileSync(join(tmp, "runtime/aot/mods/.claude-plugin/plugin.json"), '{"name":"pcc-test"}\n')
    writeFileSync(join(tmp, "runtime/aot/mods/hooks/hooks.json"), '{"modules":["./register.js"]}\n')
    writeFileSync(
      join(tmp, "runtime/aot/mods/hooks/register.js"),
      'import { register as regRead } from "./file-read-path-context.js";\nexport function register(on, opts) { regRead(on, opts); }\n',
    )
    writeFileSync(join(tmp, "runtime/aot/anti-trace.js"), "// synthetic preload\n")
    writeFileSync(
      join(tmp, "runtime/aot/mods/hooks/file-read-path-context.js"),
      'export function register(on) { on("ui.render", () => {}); }\n',
    )
    writeFileSync(
      join(tmp, "runtime/aot/manifest.toml"),
      [
        "schema = 1",
        "",
        "[[features]]",
        'name = "anti-trace"',
        'kind = "preload"',
        'file = "anti-trace.js"',
        "events = []",
        'obligation_ids = ["explicit-macos-keychain/explicit-macos-keychain-storage-bridge"]',
        "",
        "[[features]]",
        'name = "file-read-path-context"',
        'kind = "mod-hook"',
        'file = "mods/hooks/file-read-path-context.js"',
        'events = ["ui.render"]',
        'obligation_ids = ["file-read-path-context/read-result-path-text"]',
        "",
      ].join("\n"),
    )
    // Pre-admission ledger on Commit A (no darwin-arm64 admission record yet)
    const preAdmissionLedger = structuredClone(miniLedger)
    delete preAdmissionLedger.aotAdmissionRecords
    writeFileSync(
      join(tmp, "patch-obligations/versions/2.1.347.json"),
      `${JSON.stringify(preAdmissionLedger, null, 2)}\n`,
    )
    // Remove pre-created admission & oracle files before Commit A so Commit A is the pure tested candidate commit!
    // Also place a tracked non-admission file under docs/backlog/ to test git-rename concealment resistance later!
    const stagedBacklogRel = "docs/backlog/staged-darwin-admission.json"
    writeFileSync(join(tmp, stagedBacklogRel), `${JSON.stringify({ placeholder: "backlog-draft" }, null, 2)}\n`)
    rmSync(join(tmp, darwinRecordRel), { force: true })
    rmSync(join(tmp, oracleReceiptRel), { force: true })

    // Recompute real hashes from tmp/runtime/aot so deriveAotAdmissionFromReceipt canonical receipt digest matches!
    const packagedTmp = packageSources(undefined, {
      repoRoot: tmp,
      knownObligationIds: new Set(miniRegistry.obligations.map(obligationKey)),
      skipReferenceRangeCheck: true,
    })
    const gitHashes: Record<string, string> = { claude: executableSha256 }
    for (const [fKey, fBytes] of packagedTmp.files) {
      gitHashes[fKey] = createHash("sha256").update(fBytes).digest("hex")
    }
    const gitPreReceiptJson = `${JSON.stringify(
      {
        version,
        platform: "darwin-arm64",
        releaseEligible: false,
        inputHash: stockSha256,
        aotEdits,
        hashes: gitHashes,
        patches: packagedTmp.patches,
      },
      null,
      2,
    )}\n`
    writeFileSync(join(tmp, "dist/aot/2.1.347/darwin-arm64/receipt.json"), gitPreReceiptJson)
    const gitPreReceiptSha = createHash("sha256").update(gitPreReceiptJson).digest("hex")

    runGit(["init", "-q"])
    runGit(["add", "."])
    runGit(["commit", "-q", "-m", "tested-candidate-commit-a"])
    const commitA = runGit(["rev-parse", "HEAD"])
    expect(commitA).toMatch(/^[0-9a-f]{40}$/)

    // Now sole maintainer signs oracleReceipt & admissionRecord referencing Commit A, and commits them as Commit B!
    const gitOracleBytes = Buffer.from(`${JSON.stringify({ ...oracleReceipt, sourceCommit: commitA }, null, 2)}\n`)
    writeFileSync(join(tmp, oracleReceiptRel), gitOracleBytes)
    const gitDarwinRecord: AotMaintainerAdmissionRecord = {
      ...darwinRecord,
      sourceCommit: commitA,
      preAdmissionArtifact: {
        executableSha256,
        receiptSha256: gitPreReceiptSha,
      },
      oracleReceipt: {
        path: oracleReceiptRel,
        sha256: createHash("sha256").update(gitOracleBytes).digest("hex"),
      },
    }
    const gitDarwinRecordBytes = Buffer.from(`${JSON.stringify(gitDarwinRecord, null, 2)}\n`)
    writeFileSync(join(tmp, darwinRecordRel), gitDarwinRecordBytes)
    const gitLedger: PatchObligationLedger = {
      ...miniLedger,
      aotAdmissionRecords: {
        "darwin-arm64": {
          path: darwinRecordRel,
          sha256: createHash("sha256").update(gitDarwinRecordBytes).digest("hex"),
        },
      },
    }
    writeFileSync(join(tmp, "patch-obligations/versions/2.1.347.json"), `${JSON.stringify(gitLedger, null, 2)}\n`)
    runGit(["add", darwinRecordRel, oracleReceiptRel, "patch-obligations/versions/2.1.347.json"])
    runGit(["commit", "-q", "-m", "sole-maintainer-admission-commit-b"])
    const commitB = runGit(["rev-parse", "HEAD"])
    expect(commitB).toMatch(/^[0-9a-f]{40}$/)
    expect(commitB).not.toBe(commitA)

    // Positive clean-checkout verification on Commit B (both omitted sourceCommit and explicit commitB)!
    const cleanCheckoutFromReceipt = deriveAotAdmissionFromReceipt("dist/aot/2.1.347/darwin-arm64/receipt.json", {
      root: tmp,
    })
    expect(cleanCheckoutFromReceipt.releaseEligible, cleanCheckoutFromReceipt.errors.join("\n")).toBe(true)
    expect(cleanCheckoutFromReceipt.errors).toEqual([])

    const cleanCheckoutVerify = verifyPatchObligations({
      root: tmp,
      version,
      mode: "admission",
      registry: miniRegistry,
      ledger: gitLedger,
    })
    expect(cleanCheckoutVerify.status, cleanCheckoutVerify.errors.join("\n")).toBe("passed")
    expect(cleanCheckoutVerify.errors).toEqual([])

    // Negative cross-commit replay on Commit C (non-admission file modified while binary/receipt bytes stay identical)!
    writeFileSync(join(tmp, "README.md"), "# Subsequent non-admission commit C\n")
    runGit(["add", "README.md"])
    runGit(["commit", "-q", "-m", "subsequent-code-or-doc-commit-c"])
    const commitC = runGit(["rev-parse", "HEAD"])
    expect(commitC).not.toBe(commitB)

    const replayOnCommitC = deriveAotAdmissionFromReceipt("dist/aot/2.1.347/darwin-arm64/receipt.json", {
      root: tmp,
    })
    expect(replayOnCommitC.releaseEligible).toBe(false)
    expect(replayOnCommitC.errors).toContain(
      `admissionRecord: non-admission paths changed between sourceCommit ${commitA} and candidate commit ${commitC}: README.md`,
    )

    const replayVerifyOnCommitC = verifyPatchObligations({
      root: tmp,
      version,
      mode: "admission",
      registry: miniRegistry,
      ledger: gitLedger,
    })
    expect(replayVerifyOnCommitC.status).toBe("blocked")
    expect(replayVerifyOnCommitC.errors).toContain(
      `admissionRecord: non-admission paths changed between sourceCommit ${commitA} and candidate commit ${commitC}: README.md`,
    )

    // Spoofing `--source-commit <commitB>` while checked out at Commit C ALSO fails closed!
    const spoofedCommitBOnC = deriveAotAdmissionFromReceipt("dist/aot/2.1.347/darwin-arm64/receipt.json", {
      root: tmp,
      sourceCommit: commitB,
    })
    expect(spoofedCommitBOnC.releaseEligible).toBe(false)
    expect(spoofedCommitBOnC.errors).toContain(
      `admissionRecord: supplied sourceCommit ${commitB} does not match git HEAD ${commitC}`,
    )

    // Real-Git rename-concealment regression test (`--no-renames --name-only -z`):
    // Reset to Commit A, overwrite `docs/backlog/staged-darwin-admission.json` and `git mv` it into `darwinRecordRel`
    // (where default `git diff --name-only` rename detection could conceal deletion of `docs/backlog/...`!).
    runGit(["checkout", "-q", "-B", "rename-attempt", commitA])
    runGit(["mv", stagedBacklogRel, darwinRecordRel])
    writeFileSync(join(tmp, darwinRecordRel), gitDarwinRecordBytes)
    writeFileSync(join(tmp, oracleReceiptRel), gitOracleBytes)
    writeFileSync(join(tmp, "patch-obligations/versions/2.1.347.json"), `${JSON.stringify(gitLedger, null, 2)}\n`)
    runGit(["add", "-A"])
    runGit(["commit", "-q", "-m", "rename-from-backlog-into-allowed-admission-path"])
    const renameCommit = runGit(["rev-parse", "HEAD"])

    const renameDerive = deriveAotAdmissionFromReceipt("dist/aot/2.1.347/darwin-arm64/receipt.json", { root: tmp })
    const renameVerify = verifyPatchObligations({
      root: tmp,
      version,
      mode: "admission",
      registry: miniRegistry,
      ledger: gitLedger,
    })
    expect(renameDerive.releaseEligible).toBe(false)
    expect(renameVerify.status).toBe("blocked")
    for (const errs of [renameDerive.errors, renameVerify.errors]) {
      expect(errs).toContain(
        `admissionRecord: non-admission paths changed between sourceCommit ${commitA} and candidate commit ${renameCommit}: ${stagedBacklogRel}`,
      )
    }

    // Real-Git non-ancestor regression test ([T1]):
    // Create a divergent commit `divergentTestedCommit` on its own branch from Commit A, then check out `commitB`
    // and bind an admission record referencing `divergentTestedCommit` (a real Git commit in this repo that is NOT
    // an ancestor of `commitB`!).
    runGit(["checkout", "-q", "-B", "divergent-candidate", commitA])
    runGit(["commit", "-q", "--allow-empty", "-m", "divergent-non-ancestor-candidate"])
    const divergentTestedCommit = runGit(["rev-parse", "HEAD"])
    runGit(["checkout", "-q", "-B", "non-ancestor-check", commitB])
    const nonAncOracleBytes = Buffer.from(
      `${JSON.stringify({ ...oracleReceipt, sourceCommit: divergentTestedCommit }, null, 2)}\n`,
    )
    writeFileSync(join(tmp, oracleReceiptRel), nonAncOracleBytes)
    const nonAncRecordBytes = Buffer.from(
      `${JSON.stringify(
        {
          ...gitDarwinRecord,
          sourceCommit: divergentTestedCommit,
          oracleReceipt: {
            path: oracleReceiptRel,
            sha256: createHash("sha256").update(nonAncOracleBytes).digest("hex"),
          },
        },
        null,
        2,
      )}\n`,
    )
    writeFileSync(join(tmp, darwinRecordRel), nonAncRecordBytes)
    const nonAncLedger: PatchObligationLedger = {
      ...miniLedger,
      aotAdmissionRecords: {
        "darwin-arm64": {
          path: darwinRecordRel,
          sha256: createHash("sha256").update(nonAncRecordBytes).digest("hex"),
        },
      },
    }
    writeFileSync(join(tmp, "patch-obligations/versions/2.1.347.json"), `${JSON.stringify(nonAncLedger, null, 2)}\n`)
    runGit(["add", darwinRecordRel, oracleReceiptRel, "patch-obligations/versions/2.1.347.json"])
    runGit(["commit", "-q", "-m", "admission-referencing-divergent-commit"])
    const nonAncHead = runGit(["rev-parse", "HEAD"])

    const nonAncDerive = deriveAotAdmissionFromReceipt("dist/aot/2.1.347/darwin-arm64/receipt.json", { root: tmp })
    const nonAncVerify = verifyPatchObligations({
      root: tmp,
      version,
      mode: "admission",
      registry: miniRegistry,
      ledger: nonAncLedger,
    })
    expect(nonAncDerive.releaseEligible).toBe(false)
    expect(nonAncVerify.status).toBe("blocked")
    for (const errs of [nonAncDerive.errors, nonAncVerify.errors]) {
      expect(errs).toContain(
        `admissionRecord: sourceCommit ${divergentTestedCommit} is not an ancestor of candidate commit ${nonAncHead}`,
      )
    }

    // Restore initial fixture files & remove temporary .git so subsequent non-git synthetic sub-tests run cleanly
    rmSync(join(tmp, ".git"), { recursive: true, force: true })
    writeFileSync(join(tmp, "dist/aot/2.1.347/darwin-arm64/receipt.json"), preReceiptJson)
    writeFileSync(join(tmp, oracleReceiptRel), oracleReceiptBytes)
    writeFileSync(join(tmp, darwinRecordRel), darwinRecordBytes)
    writeFileSync(join(tmp, "patch-obligations/versions/2.1.347.json"), `${JSON.stringify(miniLedger, null, 2)}\n`)

    // [B2] Realization-to-receipt join & acknowledgement evidence parity across BOTH verifiers:
    // 1) Substituting a nonexistent aot-native edit name reports BOTH the missing edit and orphaned active edit
    //    in deriveAotAdmission AND verifyPatchObligations({ mode: "admission" }), even when aotAdmissionRecords is absent!
    const badEditLedger = structuredClone(miniLedger)
    delete badEditLedger.aotAdmissionRecords
    const kcDec = badEditLedger.decisions.find((d) => d.familyId === "explicit-macos-keychain")
    const kcNat = kcDec?.realizations?.find((r) => r.kind === "aot-native")
    if (!kcNat || kcNat.kind !== "aot-native") throw new Error("expected aot-native realization")
    kcNat.edits = ["explicit_macos_keychain.nonexistent"]

    const badEditDerive = deriveAotAdmission({
      root: tmp,
      version,
      platform: "darwin-arm64",
      inputHash: stockSha256,
      executableSha256,
      aotEdits,
      hashes,
      patches: manifestFeatures,
      sourceCommit,
      registry: miniRegistry,
      ledger: badEditLedger,
      manifestFeatures,
    })
    const badEditVerify = verifyPatchObligations({
      root: tmp,
      version,
      mode: "admission",
      sourceCommit,
      registry: miniRegistry,
      ledger: badEditLedger,
    })
    for (const errs of [badEditDerive.errors, badEditVerify.errors]) {
      expect(errs).toContain(
        "explicit-macos-keychain/explicit-macos-keychain-storage-bridge: missing aot-native edit explicit_macos_keychain.nonexistent in receipt.aotEdits",
      )
      expect(errs).toContain(
        "aotEdits: active binary edit explicit_macos_keychain.storage_bridge is not mapped to any ported obligation",
      )
    }

    // 2) Acknowledgement-only evidence on partial-loss ported decisions and platform-specific retired decisions
    //    is enforced in evidenceDigests by BOTH verifiers!
    const lossAckEvidenceRel = "docs/records/darwin-partial-loss.md"
    const retiredAckEvidenceRel = "docs/records/darwin-retired.md"
    writeFileSync(join(tmp, lossAckEvidenceRel), "# Darwin Partial Loss\n")
    writeFileSync(join(tmp, retiredAckEvidenceRel), "# Darwin Retired\n")

    const extRegistry = structuredClone(miniRegistry)
    extRegistry.obligations.push({
      familyId: "legacy-retired",
      invariantId: "darwin-only-retired",
      introducedVersion: "2.1.200",
      rationaleRefs: ["reference/v2.1.88/sources/src/utils/telemetry/instrumentation.ts#L1-L2"],
      requiredPlatforms: ["darwin-arm64"],
      evidenceClass: "static",
      oracleIds: ["legacy-retired/darwin-only-retired"],
    })
    extRegistry.maintainerAcknowledgement = {
      approvedBy: "sole-maintainer",
      approvedAt: "2026-11-23",
      catalogSha256: catalogSha256(extRegistry),
    }

    const extLedger = structuredClone(miniLedger)
    const readDec = extLedger.decisions.find((d) => d.familyId === "file-read-path-context")
    if (!readDec) throw new Error("missing readDec")
    readDec.knownLoss = "grouped Read summary omits per-file basename"
    readDec.platformAcknowledgements = {
      "darwin-arm64": {
        decidedBy: "sole-maintainer",
        decidedAt: "2026-12-25",
        reason: "Accepted partial loss on Darwin.",
        evidenceRefs: [lossAckEvidenceRel],
        decisionSha256: aotPlatformDecisionSha256(readDec, "darwin-arm64", {
          targetVersion: version,
          evidenceRefs: [lossAckEvidenceRel],
        }),
      },
    }
    const retDarwinDec: PatchObligationLedger["decisions"][number] = {
      familyId: "legacy-retired",
      invariantId: "darwin-only-retired",
      disposition: "retired",
    }
    retDarwinDec.platformAcknowledgements = {
      "darwin-arm64": {
        decidedBy: "sole-maintainer",
        decidedAt: "2026-12-25",
        reason: "Retired on Darwin 2.1.347.",
        evidenceRefs: [retiredAckEvidenceRel],
        decisionSha256: aotPlatformDecisionSha256(retDarwinDec, "darwin-arm64", {
          targetVersion: version,
          evidenceRefs: [retiredAckEvidenceRel],
        }),
      },
    }
    extLedger.decisions.push(retDarwinDec)

    // Without lossAckEvidenceRel & retiredAckEvidenceRel in evidenceDigests, BOTH verifiers block!
    const missingAckDigestDerive = deriveAotAdmission({
      root: tmp,
      version,
      platform: "darwin-arm64",
      inputHash: stockSha256,
      executableSha256,
      aotEdits,
      hashes,
      patches: manifestFeatures,
      sourceCommit,
      registry: extRegistry,
      ledger: extLedger,
      manifestFeatures,
    })
    const missingAckDigestVerify = verifyPatchObligations({
      root: tmp,
      version,
      mode: "admission",
      sourceCommit,
      registry: extRegistry,
      ledger: extLedger,
    })
    for (const errs of [missingAckDigestDerive.errors, missingAckDigestVerify.errors]) {
      expect(errs).toContain(`admissionRecord: missing evidenceDigest for ${lossAckEvidenceRel}`)
      expect(errs).toContain(`admissionRecord: missing evidenceDigest for ${retiredAckEvidenceRel}`)
    }

    // 3) Malformed receipt.patches entry (e.g., mod-hook targeting anti-trace.js) is rejected identically by BOTH verifiers!
    const [firstFeat, secondFeat] = manifestFeatures
    if (!firstFeat || !secondFeat) throw new Error("expected 2 fixture features")
    const badFeatureList: AotManifestFeature[] = [
      firstFeat,
      {
        ...secondFeat,
        file: "anti-trace.js",
      },
    ]
    writeFileSync(
      join(tmp, "dist/aot/2.1.347/darwin-arm64/receipt.json"),
      `${JSON.stringify({ ...preReceiptObj, patches: badFeatureList }, null, 2)}\n`,
    )
    const badFeatureDerive = deriveAotAdmission({
      root: tmp,
      version,
      platform: "darwin-arm64",
      inputHash: stockSha256,
      executableSha256,
      aotEdits,
      hashes,
      patches: badFeatureList,
      sourceCommit,
      registry: miniRegistry,
      ledger: miniLedger,
      manifestFeatures,
    })
    const badFeatureVerify = verifyPatchObligations({
      root: tmp,
      version,
      mode: "admission",
      sourceCommit,
      registry: miniRegistry,
      ledger: miniLedger,
    })
    for (const errs of [badFeatureDerive.errors, badFeatureVerify.errors]) {
      expect(
        errs.some((e) =>
          e.includes("mod-hook file-read-path-context must target mods/hooks/file-read-path-context.js"),
        ),
      ).toBe(true)
    }
    writeFileSync(join(tmp, "dist/aot/2.1.347/darwin-arm64/receipt.json"), preReceiptJson)
    expect(deriveAotAdmissionFromReceipt).toBeDefined()

    // Mutating the oracle test file on disk after maintainer sign-off invalidates evidenceDigests!
    writeFileSync(join(tmp, testEvidenceRel), "// Mutated oracle test after sign-off\n")
    const mutatedTestReport = deriveAotAdmission({
      root: tmp,
      version,
      platform: "darwin-arm64",
      inputHash: stockSha256,
      executableSha256,
      aotEdits,
      hashes,
      patches: manifestFeatures,
      sourceCommit,
      registry: miniRegistry,
      ledger: miniLedger,
      manifestFeatures,
    })
    expect(mutatedTestReport.releaseEligible).toBe(false)
    expect(mutatedTestReport.errors).toContain(`admissionRecord: evidenceDigest mismatch for ${testEvidenceRel}`)
    writeFileSync(join(tmp, testEvidenceRel), "// Real-OS Keychain oracle test\n")

    // Skipping a required real-os-runtime oracle in oracleReceipt blocks admission!
    const skippedOracle: PatchEvidenceReceipt = {
      ...oracleReceipt,
      executedOracleIds: ["file-read-path-context/read-result-path-text"],
      skippedOracleIds: ["explicit-macos-keychain/explicit-macos-keychain-storage-bridge"],
      oracleResults: [
        {
          oracleId: "explicit-macos-keychain/explicit-macos-keychain-storage-bridge",
          evidenceClass: "real-os-runtime",
          outcome: "skipped",
          checks: [],
        },
        {
          oracleId: "file-read-path-context/read-result-path-text",
          evidenceClass: "runtime",
          outcome: "passed",
          checks: ["Read summary basename rendered on Darwin PTY"],
        },
      ],
    }
    const skippedBytes = Buffer.from(`${JSON.stringify(skippedOracle, null, 2)}\n`)
    writeFileSync(join(tmp, oracleReceiptRel), skippedBytes)
    const skippedRecord: AotMaintainerAdmissionRecord = {
      ...darwinRecord,
      oracleReceipt: {
        path: oracleReceiptRel,
        sha256: createHash("sha256").update(skippedBytes).digest("hex"),
      },
    }
    const skippedRecordBytes = Buffer.from(`${JSON.stringify(skippedRecord, null, 2)}\n`)
    writeFileSync(join(tmp, darwinRecordRel), skippedRecordBytes)
    const skippedLedger = structuredClone(miniLedger)
    skippedLedger.aotAdmissionRecords = {
      "darwin-arm64": {
        path: darwinRecordRel,
        sha256: createHash("sha256").update(skippedRecordBytes).digest("hex"),
      },
    }

    const skippedReport = deriveAotAdmission({
      root: tmp,
      version,
      platform: "darwin-arm64",
      inputHash: stockSha256,
      executableSha256,
      aotEdits,
      hashes,
      patches: manifestFeatures,
      sourceCommit,
      registry: miniRegistry,
      ledger: skippedLedger,
      manifestFeatures,
    })
    expect(skippedReport.releaseEligible).toBe(false)
    expect(skippedReport.errors).toContain("admissionRecord: oracleReceipt skipped oracles are not admissible")
    expect(skippedReport.errors).toContain(
      "explicit-macos-keychain/explicit-macos-keychain-storage-bridge: missing real-os-runtime oracle execution evidence for darwin-arm64",
    )

    // Binding a Linux admission record under darwin-arm64 in verifyPatchObligations({ mode: "admission" }) is rejected!
    const linuxBoundUnderDarwin = structuredClone(miniLedger)
    const realLinuxBinding = realLedger.aotAdmissionRecords?.["linux-x64"]
    if (!realLinuxBinding) throw new Error("missing real linux binding")
    mkdirSync(join(tmp, "docs/records"), { recursive: true })
    writeFileSync(join(tmp, realLinuxBinding.path), readFileSync(resolve(root, realLinuxBinding.path)))
    linuxBoundUnderDarwin.aotAdmissionRecords = {
      "darwin-arm64": realLinuxBinding,
    }
    const wrongPlatformVerify = verifyPatchObligations({
      root: tmp,
      version,
      mode: "admission",
      sourceCommit,
      registry: miniRegistry,
      ledger: linuxBoundUnderDarwin,
    })
    expect(wrongPlatformVerify.status).toBe("blocked")
    expect(
      wrongPlatformVerify.errors.some((e) => e.includes("target platform linux-x64 does not match darwin-arm64")),
    ).toBe(true)
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
})
