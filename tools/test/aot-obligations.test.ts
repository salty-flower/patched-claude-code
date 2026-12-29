import { expect, test } from "bun:test"
import { createHash } from "node:crypto"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { verifyAotSurvey } from "../debug/check-aot-survey"
import {
  allowsLegacyLinux21347AdmissionRecord,
  aotPlatformDecisionSha256,
  catalogSha256,
  computeCanonicalPreAdmissionReceiptSha256,
  computeNonAdmissionTrackedTreeSha256,
  DARWIN_21347_PROPOSAL_DOC_PATH,
  DARWIN_21347_REQUIRED_ORACLE_CHECKS,
  DARWIN_21358_REQUIRED_ORACLE_CHECKS,
  decisionSha256,
  isDedicatedAotAdmissionRecordRelPath,
  isDedicatedAotOracleReceiptRelPath,
  loadPatchObligationLedger,
  loadPatchObligationRegistry,
  obligationKey,
  type PatchEvidenceReceipt,
  type PatchObligationLedger,
  type PatchObligationRegistry,
  PROTECTED_LINUX_21347_ADMISSION_RECORD_PATH,
  REQUIRED_AOT_ADMISSION_ACKNOWLEDGEMENTS,
  resolveGitHeadCommit,
  retirementProposalSha256,
  verifyPatchObligations,
} from "../lib/patch-obligations"
import { loadTargetLockfile, parseTargetLockfile, selectTargetEdits } from "../patch/aot/target"
import {
  type AotAdmissionReport,
  type AotEditRecord,
  type AotMaintainerAdmissionRecord,
  deriveAotAdmission,
  deriveAotAdmissionFromReceipt,
  isAotReleaseEligible,
  loadAotMaintainerAdmissionRecord,
  unsignedAotAdmissionProposal,
} from "../patch/aot-admission"
import {
  applyApprovedDarwin21347Admission,
  assembleDarwin21347OracleReceiptFromChecks,
  buildDarwin21347AdmissionProposal,
  DARWIN_21347_EXECUTABLE_SHA256,
  DARWIN_21347_PRE_ADMISSION_RECEIPT_SHA256,
  DARWIN_21347_PRELOAD_SHA256,
  renderDarwin21347AdmissionProposalMarkdown,
  runDarwinOracleEvidence,
  validateCanonicalAdmissionRecordOutputPath,
} from "../patch/aot-darwin-admission-proposal"
import {
  type AotManifestFeature,
  composeTargetPreloadSource,
  packageSources,
  verifyRegistrations,
} from "../patch/aot-package"
import { assertRequestedPlatformMatchesTargetAndReceipt } from "../patch/aot-release-package"
import type { OracleCheck } from "./helpers/oracle-evidence"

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

function parseGitNulPaths(stdout: Uint8Array | Buffer): string[] {
  const text = Buffer.from(stdout).toString("utf8")
  if (!text) return []
  const parts = text.split("\0")
  if (parts[parts.length - 1] === "") parts.pop()
  return parts.filter(Boolean)
}

function assertCommittedDarwinAdmissionLifecycle(options: {
  testRoot: string
  registry: PatchObligationRegistry
  ledger: PatchObligationLedger
  darwinReport: AotAdmissionReport
  darwinInputHash: string
  darwinHashes: Record<string, string>
  darwinEdits: AotEditRecord[]
  linuxHashes: Record<string, string>
  linuxEdits: AotEditRecord[]
  patches: AotManifestFeature[]
}): void {
  const {
    copyFileSync,
    existsSync,
    lstatSync,
    mkdirSync,
    mkdtempSync,
    readdirSync,
    realpathSync,
    rmSync,
    symlinkSync,
    unlinkSync,
    writeFileSync,
  } = require("node:fs") as typeof import("node:fs")
  const { tmpdir } = require("node:os") as typeof import("node:os")
  const { dirname, join } = require("node:path") as typeof import("node:path")

  const { testRoot, registry, ledger, darwinReport } = options
  const darwinBinding = ledger.aotAdmissionRecords?.["darwin-arm64"]
  if (!darwinBinding) throw new Error("expected darwin-arm64 admission binding")
  expect(
    isDedicatedAotAdmissionRecordRelPath("darwin-arm64", darwinBinding.path),
    `expected dedicated Darwin admission record path, got ${darwinBinding.path}`,
  ).toBe(true)
  const loadedDarwin = loadAotMaintainerAdmissionRecord(testRoot, darwinBinding.path, darwinBinding.sha256)
  expect(loadedDarwin.record.aotEdits).toBe(250)
  expect(loadedDarwin.record.patches).toBe(14)
  expect(darwinReport.blockerCategories.missingDisposition).toEqual([])
  expect(darwinReport.blockerCategories.unacknowledgedLoss).toEqual([])
  expect(darwinReport.blockerCategories.hostAuthorityViolation).toEqual([])

  const testedCommit = loadedDarwin.record.sourceCommit ?? ""
  expect(testedCommit).toMatch(/^[0-9a-f]{40}$/)
  const admittedTreeSha256 = loadedDarwin.record.sourceTreeSha256 ?? ""
  expect(admittedTreeSha256).toMatch(/^[0-9a-f]{64}$/)
  const oracleReceiptRel = loadedDarwin.record.oracleReceipt?.path ?? ""
  expect(
    isDedicatedAotOracleReceiptRelPath("darwin-arm64", oracleReceiptRel),
    `expected dedicated Darwin oracleReceipt path, got ${oracleReceiptRel}`,
  ).toBe(true)

  const allowedAdmissionPaths = new Set<string>([
    "patch-obligations/versions/2.1.347.json",
    darwinBinding.path,
    oracleReceiptRel,
  ])

  const currentHead = resolveGitHeadCommit(testRoot) ?? ""
  expect(currentHead).toMatch(/^[0-9a-f]{40}$/)

  const revList = Bun.spawnSync(["git", "rev-list", "--parents", "-n", "1", "HEAD"], {
    cwd: testRoot,
    stdout: "pipe",
    stderr: "pipe",
  })
  expect(revList.exitCode, revList.stderr.toString()).toBe(0)
  const parentShas = revList.stdout.toString("utf8").trim().split(/\s+/).filter(Boolean).slice(1)

  const headIntroRes = parentShas[0]
    ? Bun.spawnSync(["git", "diff", "--no-renames", "--name-only", "-z", `${parentShas[0]}..HEAD`], {
        cwd: testRoot,
        stdout: "pipe",
        stderr: "pipe",
      })
    : Bun.spawnSync(
        ["git", "diff-tree", "--root", "--no-commit-id", "--no-renames", "--name-only", "-r", "-z", "HEAD"],
        {
          cwd: testRoot,
          stdout: "pipe",
          stderr: "pipe",
        },
      )
  expect(headIntroRes.exitCode, headIntroRes.stderr.toString()).toBe(0)
  const headIntroPaths = parseGitNulPaths(headIntroRes.stdout)

  const dirtyRes = Bun.spawnSync(["git", "diff", "--no-renames", "--name-only", "-z", "HEAD"], {
    cwd: testRoot,
    stdout: "pipe",
    stderr: "pipe",
  })
  expect(dirtyRes.exitCode, dirtyRes.stderr.toString()).toBe(0)
  const dirtyPaths = parseGitNulPaths(dirtyRes.stdout)

  const darwinDedicatedPaths = new Set<string>([darwinBinding.path, oracleReceiptRel])
  const isAllowedNonTreePath = (relPath: string): boolean =>
    allowedAdmissionPaths.has(relPath) ||
    isDedicatedAotAdmissionRecordRelPath("linux-x64", relPath) ||
    isDedicatedAotOracleReceiptRelPath("linux-x64", relPath)

  const dirtyTouchesDarwinAdmissionFiles = dirtyPaths.some((p) => darwinDedicatedPaths.has(p))
  const headTouchesDarwinAdmissionFiles = headIntroPaths.some((p) => darwinDedicatedPaths.has(p))
  const touchesDarwinAdmissionFiles =
    dirtyPaths.length > 0 ? dirtyTouchesDarwinAdmissionFiles : headTouchesDarwinAdmissionFiles
  const liveTreeSha256 = computeNonAdmissionTrackedTreeSha256({
    root: testRoot,
    version: "2.1.347",
    platform: "darwin-arm64",
    recordRelPath: darwinBinding.path,
    oracleReceiptRelPath: oracleReceiptRel,
    treeRef: "HEAD",
  })
  const nonAdmissionDirty = [...new Set(dirtyPaths.filter((p) => !isAllowedNonTreePath(p)))].sort()

  if (touchesDarwinAdmissionFiles || (liveTreeSha256 === admittedTreeSha256 && nonAdmissionDirty.length === 0)) {
    expect(darwinReport.releaseEligible, darwinReport.errors.join("\n")).toBe(true)
    expect(darwinReport.status).toBe("passed")
    expect(darwinReport.satisfiedObligations).toBe(169)
    expect(darwinReport.blockedObligations).toBe(0)
    expect(darwinReport.errors).toEqual([])
    return
  }

  expect(darwinReport.releaseEligible).toBe(false)
  expect(darwinReport.status).toBe("blocked")
  expect(darwinReport.errors.length).toBeGreaterThan(0)

  const admittedLogRes = Bun.spawnSync(["git", "log", "-n", "1", "--format=%H", "--", darwinBinding.path], {
    cwd: testRoot,
    stdout: "pipe",
    stderr: "pipe",
  })
  expect(admittedLogRes.exitCode, admittedLogRes.stderr.toString()).toBe(0)
  const admittedCommit = admittedLogRes.stdout.toString("utf8").trim()
  expect(admittedCommit).toMatch(/^[0-9a-f]{40}$/)
  const historicalGitTreeSha256 = computeNonAdmissionTrackedTreeSha256({
    root: testRoot,
    version: "2.1.347",
    platform: "darwin-arm64",
    recordRelPath: darwinBinding.path,
    oracleReceiptRelPath: oracleReceiptRel,
    treeRef: admittedCommit,
  })
  expect(historicalGitTreeSha256).toBe(admittedTreeSha256)

  const sinceAdmittedRes =
    admittedCommit === currentHead
      ? { exitCode: 0, stdout: Buffer.alloc(0), stderr: Buffer.alloc(0) }
      : Bun.spawnSync(["git", "diff", "--no-renames", "--name-only", "-z", `${admittedCommit}..${currentHead}`], {
          cwd: testRoot,
          stdout: "pipe",
          stderr: "pipe",
        })
  expect(sinceAdmittedRes.exitCode, Buffer.from(sinceAdmittedRes.stderr).toString("utf8")).toBe(0)
  const committedSinceAdmitted = parseGitNulPaths(sinceAdmittedRes.stdout)
  const nonAdmissionCommitted = [...new Set(committedSinceAdmitted.filter((p) => !isAllowedNonTreePath(p)))].sort()
  const nonAdmissionChanged = new Set<string>([...nonAdmissionCommitted, ...nonAdmissionDirty])

  const allowedCommitCErrors = new Set<string>()
  if (liveTreeSha256 !== admittedTreeSha256) {
    allowedCommitCErrors.add(
      `admissionRecord: non-admission tracked tree SHA-256 ${liveTreeSha256} on candidate commit ${currentHead} does not match admitted sourceTreeSha256 ${admittedTreeSha256}`,
    )
  }
  if (nonAdmissionDirty.length > 0) {
    allowedCommitCErrors.add(
      `admissionRecord: dirty tracked non-admission paths on candidate commit ${currentHead}: ${nonAdmissionDirty.join(", ")}`,
    )
  }
  const hasRuntimeAotChanges = [...nonAdmissionChanged].some((p) => p.startsWith("runtime/aot/"))
  for (const changedPath of nonAdmissionChanged) {
    allowedCommitCErrors.add(`admissionRecord: evidenceDigest mismatch for ${changedPath}`)
  }
  for (const err of darwinReport.errors) {
    const isExpectedReceiptDrift =
      hasRuntimeAotChanges &&
      err.startsWith(
        `admissionRecord: preAdmissionArtifact.receiptSha256 ${loadedDarwin.record.preAdmissionArtifact.receiptSha256} does not match canonical pre-admission receipt `,
      )
    expect(
      allowedCommitCErrors.has(err) || isExpectedReceiptDrift,
      `unexpected Darwin admission error on Commit C: ${err}`,
    ).toBe(true)
  }

  const overlay = mkdtempSync(join(tmpdir(), "pcc-darwin-commit-c-verify-"))
  const writeBreakingSymlinks = (relPath: string, bytes: Buffer | string) => {
    const parts = relPath.split("/").filter(Boolean)
    let cur = overlay
    for (let i = 0; i < parts.length - 1; i++) {
      cur = join(cur, parts[i] as string)
      if (existsSync(cur) && lstatSync(cur).isSymbolicLink()) {
        const realDir = realpathSync(cur)
        unlinkSync(cur)
        mkdirSync(cur, { recursive: true })
        for (const entry of readdirSync(realDir)) {
          const entrySrc = join(realDir, entry)
          const entryDst = join(cur, entry)
          const st = lstatSync(entrySrc)
          if (st.isFile()) {
            copyFileSync(entrySrc, entryDst)
          } else {
            symlinkSync(realpathSync(entrySrc), entryDst)
          }
        }
      } else {
        mkdirSync(cur, { recursive: true })
      }
    }
    const leaf = join(overlay, relPath)
    rmSync(leaf, { force: true })
    mkdirSync(dirname(leaf), { recursive: true })
    writeFileSync(leaf, bytes)
  }

  try {
    for (const topDir of ["aot", "reference", "tools", "patches", "docs", "patch-obligations"] as const) {
      if (existsSync(join(testRoot, topDir))) {
        symlinkSync(join(testRoot, topDir), join(overlay, topDir))
      }
    }
    materializeHistoricalRuntimeAot(testRoot, admittedCommit, overlay)
    const allChangedSinceDarwinAdmitted = new Set<string>([...committedSinceAdmitted, ...dirtyPaths])
    const evidencePathsToRestore = new Set<string>([
      ...Object.keys(loadedDarwin.record.evidenceDigests ?? {}),
      DARWIN_21347_PROPOSAL_DOC_PATH,
      "aot/targets/2.1.347/linux-x64.json",
      "patch-obligations/versions/2.1.347.json",
    ])
    for (const relPath of evidencePathsToRestore) {
      if (!allChangedSinceDarwinAdmitted.has(relPath)) continue
      const show = Bun.spawnSync(["git", "show", `${admittedCommit}:${relPath}`], {
        cwd: testRoot,
        stdout: "pipe",
        stderr: "pipe",
      })
      expect(show.exitCode, show.stderr.toString()).toBe(0)
      writeBreakingSymlinks(relPath, Buffer.from(show.stdout))
    }

    const { files: overlayFiles, patches: overlayPatches } = packageSources(undefined, { repoRoot: overlay })
    const overlayBaseHashes: Record<string, string> = {}
    for (const [fKey, fBytes] of overlayFiles) {
      overlayBaseHashes[fKey] = createHash("sha256").update(fBytes).digest("hex")
    }
    const overlayLedger = loadPatchObligationLedger(overlay, "2.1.347")
    const linuxBinding = overlayLedger.aotAdmissionRecords?.["linux-x64"] ?? overlayLedger.aotAdmissionRecord
    if (!linuxBinding) throw new Error("missing linux-x64 binding")
    const loadedLinux = loadAotMaintainerAdmissionRecord(overlay, linuxBinding.path, linuxBinding.sha256)
    const overlayLinuxEdits = selectTargetEdits(
      loadTargetLockfile(join(overlay, "aot/targets/2.1.347/linux-x64.json")),
      false,
    )
    const overlayLinuxHashes: Record<string, string> = {
      ...overlayBaseHashes,
      claude: loadedLinux.record.preAdmissionArtifact.executableSha256,
    }
    const overlayDarwinHashes: Record<string, string> = {
      ...overlayBaseHashes,
      claude: options.darwinHashes.claude,
      "anti-trace.js": DARWIN_21347_PRELOAD_SHA256,
    }

    writeBreakingSymlinks(
      "dist/aot/2.1.347/linux-x64/receipt.json",
      `${JSON.stringify(
        {
          version: "2.1.347",
          platform: "linux-x64",
          releaseEligible: true,
          inputHash: loadedLinux.record.target.stockSha256,
          aotEdits: overlayLinuxEdits,
          hashes: overlayLinuxHashes,
          patches: overlayPatches,
        },
        null,
        2,
      )}\n`,
    )
    writeBreakingSymlinks(
      "dist/aot/2.1.347/darwin-arm64/receipt.json",
      `${JSON.stringify(
        {
          version: "2.1.347",
          platform: "darwin-arm64",
          releaseEligible: false,
          inputHash: options.darwinInputHash,
          aotEdits: options.darwinEdits,
          hashes: overlayDarwinHashes,
          patches: overlayPatches,
        },
        null,
        2,
      )}\n`,
    )

    const historicalDerive = deriveAotAdmissionFromReceipt("dist/aot/2.1.347/darwin-arm64/receipt.json", {
      root: overlay,
      sourceCommit: testedCommit,
    })
    expect(historicalDerive.releaseEligible, historicalDerive.errors.join("\n")).toBe(true)
    expect(historicalDerive.errors).toEqual([])

    const historicalVerify = verifyPatchObligations({
      root: overlay,
      version: "2.1.347",
      mode: "admission",
      sourceCommit: testedCommit,
      registry,
    })
    expect(historicalVerify.status, historicalVerify.errors.join("\n")).toBe("passed")
    expect(historicalVerify.errors).toEqual([])
  } finally {
    rmSync(overlay, { recursive: true, force: true })
  }
}

function extractLinuxAotEdits(): AotEditRecord[] {
  const target = loadTargetLockfile(resolve(root, "aot/targets/2.1.347/linux-x64.json"))
  return selectTargetEdits(target, false)
}

function admissionCommit(testRoot: string, bindingPath: string): string {
  const logRes = Bun.spawnSync(["git", "log", "-n", "1", "--format=%H", "--", bindingPath], {
    cwd: testRoot,
    stdout: "pipe",
    stderr: "pipe",
  })
  expect(logRes.exitCode, logRes.stderr.toString()).toBe(0)
  const admittedCommit = logRes.stdout.toString("utf8").trim()
  expect(admittedCommit).toMatch(/^[0-9a-f]{40}$/)
  return admittedCommit
}

function extractAdmittedLinuxLockfile(
  testRoot: string,
  linuxBindingPath: string,
): {
  bytes: Buffer
  edits: AotEditRecord[]
  admittedCommit: string
} {
  const admittedCommit = admissionCommit(testRoot, linuxBindingPath)
  const showRes = Bun.spawnSync(["git", "show", `${admittedCommit}:aot/targets/2.1.347/linux-x64.json`], {
    cwd: testRoot,
    stdout: "pipe",
    stderr: "pipe",
  })
  expect(showRes.exitCode, showRes.stderr.toString()).toBe(0)
  const bytes = Buffer.from(showRes.stdout)
  const parsed = parseTargetLockfile(JSON.parse(bytes.toString("utf8")))
  return { bytes, edits: selectTargetEdits(parsed, false), admittedCommit }
}

function extractDarwinAotEdits(): AotEditRecord[] {
  const target = loadTargetLockfile(resolve(root, "aot/targets/2.1.347/darwin-arm64.json"))
  return selectTargetEdits(target, false)
}

function materializeHistoricalRuntimeAot(sourceRoot: string, commitSha: string, destRoot: string): void {
  const { mkdirSync, writeFileSync } = require("node:fs") as typeof import("node:fs")
  const { dirname, join } = require("node:path") as typeof import("node:path")
  const listRes = Bun.spawnSync(["git", "ls-tree", "-r", "--name-only", "-z", commitSha, "runtime/aot"], {
    cwd: sourceRoot,
    stdout: "pipe",
    stderr: "pipe",
  })
  expect(listRes.exitCode, listRes.stderr.toString()).toBe(0)
  const relPaths = parseGitNulPaths(listRes.stdout)
  expect(relPaths.length).toBeGreaterThan(0)
  for (const relPath of relPaths) {
    const showRes = Bun.spawnSync(["git", "show", `${commitSha}:${relPath}`], {
      cwd: sourceRoot,
      stdout: "pipe",
      stderr: "pipe",
    })
    expect(showRes.exitCode, showRes.stderr.toString()).toBe(0)
    const dst = join(destRoot, relPath)
    mkdirSync(dirname(dst), { recursive: true })
    writeFileSync(dst, Buffer.from(showRes.stdout))
  }
}

test("2.1.347 AOT ledger accounts for all 169 obligations across Linux and Darwin, keeps Linux release eligible, and fails closed on Darwin ADR-0007 gates", () => {
  const registry = loadPatchObligationRegistry(root)
  const ledger = loadPatchObligationLedger(root, "2.1.347")
  const hasDarwinAdmission = Boolean(ledger.aotAdmissionRecords?.["darwin-arm64"])
  expect(ledger.targetKind).toBe("aot")
  expect(ledger.targetPlatforms).toEqual(["darwin-arm64", "linux-x64"])
  expect(ledger.decisions).toHaveLength(hasDarwinAdmission ? 169 : 168)
  expect(ledger.knownBlockers ?? []).toHaveLength(hasDarwinAdmission ? 0 : 1)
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

  expect(report.totalRegistryObligations).toBe(169)
  expect(report.platformRequiredObligations).toBe(155)
  expect(report.outOfScopePlatformObligations).toBe(14)
  expect(report.blockerCategories.missingDisposition).toEqual([])
  expect(report.blockerCategories.unacknowledgedLoss).toEqual([])
  expect(report.blockerCategories.hostAuthorityViolation).toEqual([])
  expect(report.blockerCategories.missingRealizationOrEdit).toEqual([])
  expect(report.errors.filter((e) => !e.startsWith("admissionRecord:"))).toEqual([])
  const admittedLinux = extractAdmittedLinuxLockfile(root, admissionBinding.path)
  if (report.releaseEligible) {
    expect(report.status).toBe("passed")
    expect(report.satisfiedObligations).toBe(155)
    expect(report.blockedObligations).toBe(0)
    expect(report.errors).toEqual([])
    expect(report.blockerCategories.missingEvidenceOrAdmission).toEqual([])
  } else {
    // Pre-admission Commit A / subsequent Commit C modifying Linux lockfile or tracked tree drops releaseEligible to false
    // under ADR-0007 while preserving all 155 obligation realizations and historical admitted Linux artifact validity.
    expect(report.status).toBe("blocked")
    expect(report.errors.length).toBeGreaterThan(0)
    if (allowsLegacyLinux21347AdmissionRecord(loadedAdmission.record)) {
      const historicalLinuxReport = deriveAotAdmission({
        root,
        version: "2.1.347",
        platform: "linux-x64",
        inputHash: loadedAdmission.record.target.stockSha256,
        executableSha256,
        aotEdits: admittedLinux.edits,
        hashes,
        patches,
        registry,
        ledger,
        manifestFeatures: patches,
        admissionRecord: loadedAdmission,
      })
      expect(historicalLinuxReport.releaseEligible, historicalLinuxReport.errors.join("\n")).toBe(true)
      expect(historicalLinuxReport.errors).toEqual([])
    }
  }

  // Darwin arm64 binds all 250 binary edits and 14 manifest features with zero missing realizations,
  // while failing closed strictly on sole-maintainer ADR-0007 acknowledgements.
  const darwinTarget = loadTargetLockfile(resolve(root, "aot/targets/2.1.347/darwin-arm64.json"))
  const darwinEdits = extractDarwinAotEdits()
  expect(darwinEdits).toHaveLength(250)
  // The historical ledger pins its own composed preload, independently of the active target.
  const darwinHashes: Record<string, string> = {
    ...hashes,
    claude: "71795ae40e99e5784dc61cd1414112461e5246e45e704a83b5f701976f1afd9a",
    "anti-trace.js": DARWIN_21347_PRELOAD_SHA256,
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

  expect(darwinReport.totalRegistryObligations).toBe(169)
  expect(darwinReport.platformRequiredObligations).toBe(169)
  expect(darwinReport.outOfScopePlatformObligations).toBe(0)
  expect(darwinReport.blockerCategories.missingRealizationOrEdit).toEqual([])
  expect(darwinReport.errors.filter((e) => e.startsWith("aotEdits:"))).toEqual([])
  expect(darwinReport.errors.filter((e) => e.startsWith("manifest feature"))).toEqual([])
  if (hasDarwinAdmission) {
    assertCommittedDarwinAdmissionLifecycle({
      testRoot: root,
      registry,
      ledger,
      darwinReport,
      darwinInputHash: darwinTarget.stock.sha256,
      darwinHashes,
      darwinEdits,
      linuxHashes: hashes,
      linuxEdits: edits,
      patches,
    })
  } else {
    expect(darwinReport.releaseEligible).toBe(false)
    expect(darwinReport.status).toBe("blocked")
    expect(darwinReport.blockerCategories.missingDisposition).toEqual([
      "explicit-macos-keychain/explicit-macos-keychain-session-store-resume",
    ])
    expect(darwinReport.errors).toContain("ledger: missing aotAdmissionRecord binding for darwin-arm64")
  }
}, 60_000)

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

    const sourceTreeSha256 = "b1".repeat(32)
    const oracleReceiptRel = "docs/records/2026-12-25-aot-darwin-oracle-receipt.json"
    const oracleReceipt: PatchEvidenceReceipt = {
      schema: 2,
      targetVersion: version,
      sourceCommit,
      sourceTreeSha256,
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

    const darwinRecordRel = "docs/records/2026-12-25-aot-darwin-release-admission.json"
    const darwinRecord: AotMaintainerAdmissionRecord = {
      schemaVersion: 1,
      kind: "aot-maintainer-admission-acknowledgement",
      date: "2026-12-25",
      sourceCommit,
      sourceTreeSha256,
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
      acknowledgements: [
        ...REQUIRED_AOT_ADMISSION_ACKNOWLEDGEMENTS.map((ack) => ({
          id: ack.id,
          scope: `Synthetic ${ack.id} scope`,
          disposition: ack.disposition,
        })),
        { id: "d1", scope: "Darwin Keychain admission", disposition: "accepted" },
      ],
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

    // Now sole maintainer signs oracleReceipt & admissionRecord referencing Commit A's sourceTreeSha256, and commits them as Commit B!
    const commitATreeSha = computeNonAdmissionTrackedTreeSha256({
      root: tmp,
      version,
      platform: "darwin-arm64",
      recordRelPath: darwinRecordRel,
      oracleReceiptRelPath: oracleReceiptRel,
      treeRef: commitA,
    })
    const gitOracleBytes = Buffer.from(
      `${JSON.stringify({ ...oracleReceipt, sourceCommit: commitA, sourceTreeSha256: commitATreeSha }, null, 2)}\n`,
    )
    writeFileSync(join(tmp, oracleReceiptRel), gitOracleBytes)
    const gitDarwinRecord: AotMaintainerAdmissionRecord = {
      ...darwinRecord,
      sourceCommit: commitA,
      sourceTreeSha256: commitATreeSha,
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
    const commitCTreeSha = computeNonAdmissionTrackedTreeSha256({
      root: tmp,
      version,
      platform: "darwin-arm64",
      recordRelPath: darwinRecordRel,
      oracleReceiptRelPath: oracleReceiptRel,
      treeRef: commitC,
    })
    expect(commitCTreeSha).not.toBe(commitATreeSha)
    expect(replayOnCommitC.releaseEligible).toBe(false)
    expect(replayOnCommitC.errors).toContain(
      `admissionRecord: non-admission tracked tree SHA-256 ${commitCTreeSha} on candidate commit ${commitC} does not match admitted sourceTreeSha256 ${commitATreeSha}`,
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
      `admissionRecord: non-admission tracked tree SHA-256 ${commitCTreeSha} on candidate commit ${commitC} does not match admitted sourceTreeSha256 ${commitATreeSha}`,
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
    const renameTreeSha = computeNonAdmissionTrackedTreeSha256({
      root: tmp,
      version,
      platform: "darwin-arm64",
      recordRelPath: darwinRecordRel,
      oracleReceiptRelPath: oracleReceiptRel,
      treeRef: renameCommit,
    })
    expect(renameTreeSha).not.toBe(commitATreeSha)
    expect(renameDerive.releaseEligible).toBe(false)
    expect(renameVerify.status).toBe("blocked")
    for (const errs of [renameDerive.errors, renameVerify.errors]) {
      expect(errs).toContain(
        `admissionRecord: non-admission tracked tree SHA-256 ${renameTreeSha} on candidate commit ${renameCommit} does not match admitted sourceTreeSha256 ${commitATreeSha}`,
      )
    }

    // Real-Git divergent-tree regression test ([T1]):
    // Create a divergent commit `divergentTestedCommit` with a modified source file on its own branch from Commit A,
    // then check out `commitB` and bind an admission record referencing `divergentTestedCommit`'s tree.
    runGit(["checkout", "-q", "-B", "divergent-candidate", commitA])
    writeFileSync(join(tmp, "divergent-only.txt"), "divergent untested change\n")
    runGit(["add", "divergent-only.txt"])
    runGit(["commit", "-q", "-m", "divergent-non-ancestor-candidate"])
    const divergentTestedCommit = runGit(["rev-parse", "HEAD"])
    const divergentTreeSha = computeNonAdmissionTrackedTreeSha256({
      root: tmp,
      version,
      platform: "darwin-arm64",
      recordRelPath: darwinRecordRel,
      oracleReceiptRelPath: oracleReceiptRel,
      treeRef: divergentTestedCommit,
    })
    expect(divergentTreeSha).not.toBe(commitATreeSha)
    runGit(["checkout", "-q", "-B", "non-ancestor-check", commitB])
    const nonAncOracleBytes = Buffer.from(
      `${JSON.stringify({ ...oracleReceipt, sourceCommit: divergentTestedCommit, sourceTreeSha256: divergentTreeSha }, null, 2)}\n`,
    )
    writeFileSync(join(tmp, oracleReceiptRel), nonAncOracleBytes)
    const nonAncRecordBytes = Buffer.from(
      `${JSON.stringify(
        {
          ...gitDarwinRecord,
          sourceCommit: divergentTestedCommit,
          sourceTreeSha256: divergentTreeSha,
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
        `admissionRecord: non-admission tracked tree SHA-256 ${commitATreeSha} on candidate commit ${nonAncHead} does not match admitted sourceTreeSha256 ${divergentTreeSha}`,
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
}, 60_000)

test("Darwin 2.1.347 ADR-0007 admission proposal keeps checked-in ledger fail-closed while passing both deriveAotAdmission and dual-platform verifyPatchObligations when applied", () => {
  const {
    copyFileSync,
    existsSync,
    lstatSync,
    mkdirSync,
    mkdtempSync,
    readdirSync,
    rmSync,
    symlinkSync,
    writeFileSync,
  } = require("node:fs") as typeof import("node:fs")
  const { tmpdir } = require("node:os") as typeof import("node:os")
  const { join } = require("node:path") as typeof import("node:path")

  const registry = loadPatchObligationRegistry(root)
  const checkedInLedger = loadPatchObligationLedger(root, "2.1.347")
  const hasDarwinAdmission = Boolean(checkedInLedger.aotAdmissionRecords?.["darwin-arm64"])
  if (!hasDarwinAdmission) {
    const signedDarwinCount = checkedInLedger.decisions.filter(
      (d) => d.platformAcknowledgements?.["darwin-arm64"] !== undefined,
    ).length
    expect(signedDarwinCount).toBe(0)
    expect(checkedInLedger.knownBlockers?.map(obligationKey)).toEqual([
      "explicit-macos-keychain/explicit-macos-keychain-session-store-resume",
    ])
  }

  const candidateCommit = "9".repeat(40)
  const candidateTreeSha256 = "8".repeat(64)
  const syntheticChecks: OracleCheck[] = Object.entries(DARWIN_21347_REQUIRED_ORACLE_CHECKS).flatMap(
    ([oracleId, reqChecks]) =>
      reqChecks.map((check) => ({
        oracleIds: [oracleId],
        platform: "darwin-arm64" as const,
        evidenceClass: "real-os-runtime" as const,
        check,
        outcome: "passed" as const,
      })),
  )

  // Materialize a lightweight symlinked overlay directory pinned to the protected 2026-12-22 Linux baseline
  // so Darwin proposal & Commit-B/C lifecycle checks remain deterministic even after Linux re-admissions on main.
  const tmp = mkdtempSync(join(tmpdir(), "pcc-darwin-21347-prop-"))
  try {
    const historicalBinding = checkedInLedger.aotAdmissionRecords?.["darwin-arm64"]
    if (!historicalBinding) throw new Error("missing historical Darwin binding")
    // Squash merges can leave the pre-admission source commit unreachable in a clean clone.
    const historicalCommit = admissionCommit(root, historicalBinding.path)
    materializeHistoricalRuntimeAot(root, historicalCommit, tmp)
    for (const topDir of ["reference", "tools", "patches"] as const) {
      symlinkSync(resolve(root, topDir), join(tmp, topDir))
    }
    mkdirSync(join(tmp, "aot/targets/2.1.347"), { recursive: true })
    for (const entry of readdirSync(resolve(root, "aot/targets/2.1.347"))) {
      if (entry === "linux-x64.json") continue
      copyFileSync(resolve(root, "aot/targets/2.1.347", entry), join(tmp, "aot/targets/2.1.347", entry))
    }
    const admittedLinuxForTmp = extractAdmittedLinuxLockfile(root, PROTECTED_LINUX_21347_ADMISSION_RECORD_PATH)
    writeFileSync(join(tmp, "aot/targets/2.1.347/linux-x64.json"), admittedLinuxForTmp.bytes)
    mkdirSync(join(tmp, "docs/records"), { recursive: true })
    for (const docsSub of ["decisions", "rules", "guides", "research"] as const) {
      if (existsSync(resolve(root, "docs", docsSub))) {
        symlinkSync(resolve(root, "docs", docsSub), join(tmp, "docs", docsSub))
      }
    }
    for (const entry of readdirSync(resolve(root, "docs/records"))) {
      const src = resolve(root, "docs/records", entry)
      if (lstatSync(src).isFile()) {
        copyFileSync(src, join(tmp, "docs/records", entry))
      }
    }
    mkdirSync(join(tmp, "patch-obligations/versions"), { recursive: true })
    copyFileSync(resolve(root, "patch-obligations/registry.json"), join(tmp, "patch-obligations/registry.json"))
    for (const entry of readdirSync(resolve(root, "patch-obligations/versions"))) {
      if (entry === "2.1.347.json") continue
      const src = resolve(root, "patch-obligations/versions", entry)
      if (lstatSync(src).isFile()) {
        copyFileSync(src, join(tmp, "patch-obligations/versions", entry))
      }
    }
    const protectedLinuxSha256 = createHash("sha256")
      .update(readFileSync(resolve(root, PROTECTED_LINUX_21347_ADMISSION_RECORD_PATH)))
      .digest("hex")
    const baselineLedgerForTmp = structuredClone(checkedInLedger)
    baselineLedgerForTmp.aotAdmissionRecords = {
      ...(baselineLedgerForTmp.aotAdmissionRecords ?? {}),
      "linux-x64": {
        path: PROTECTED_LINUX_21347_ADMISSION_RECORD_PATH,
        sha256: protectedLinuxSha256,
      },
    }
    const baselineLedgerJsonForTmp = `${JSON.stringify(baselineLedgerForTmp, null, 2)}\n`
    writeFileSync(join(tmp, "patch-obligations/versions/2.1.347.json"), baselineLedgerJsonForTmp)

    const syntheticOracleReceipt = assembleDarwin21347OracleReceiptFromChecks({
      root: tmp,
      sourceCommit: candidateCommit,
      sourceTreeSha256: candidateTreeSha256,
      checks: syntheticChecks,
    })

    // Negative oracle-collection checks: missing, duplicate, skipped, failed, or weaker-class observations fail closed!
    expect(() =>
      assembleDarwin21347OracleReceiptFromChecks({
        root: tmp,
        sourceCommit: candidateCommit,
        sourceTreeSha256: candidateTreeSha256,
        checks: syntheticChecks.slice(1),
      }),
    ).toThrow(/missing (all|required) oracle observation/)
    expect(() =>
      assembleDarwin21347OracleReceiptFromChecks({
        root: tmp,
        sourceCommit: candidateCommit,
        sourceTreeSha256: candidateTreeSha256,
        checks: [...syntheticChecks, syntheticChecks[0] as OracleCheck],
      }),
    ).toThrow(/duplicate Darwin oracle observation/)
    expect(() =>
      assembleDarwin21347OracleReceiptFromChecks({
        root: tmp,
        sourceCommit: candidateCommit,
        sourceTreeSha256: candidateTreeSha256,
        checks: syntheticChecks.map((c, idx) => (idx === 0 ? { ...c, outcome: "skipped" as const } : c)),
      }),
    ).toThrow(/failed or was skipped/)
    expect(() =>
      assembleDarwin21347OracleReceiptFromChecks({
        root: tmp,
        sourceCommit: candidateCommit,
        sourceTreeSha256: candidateTreeSha256,
        checks: syntheticChecks.map((c) =>
          c.oracleIds.includes("explicit-macos-keychain/explicit-macos-keychain-storage-bridge")
            ? { ...c, evidenceClass: "runtime" as const }
            : c,
        ),
      }),
    ).toThrow(/insufficient evidenceClass/)

    const proposal = buildDarwin21347AdmissionProposal({
      root: tmp,
      sourceCommit: candidateCommit,
      oracleReceipt: syntheticOracleReceipt,
      date: "2026-12-25",
      decidedBy: "salty-flower",
    })

    // Unsigned placeholder identity ("pending-sole-maintainer") fails closed in both verifiers!
    const unsignedProposal = buildDarwin21347AdmissionProposal({
      root: tmp,
      sourceCommit: candidateCommit,
      oracleReceipt: syntheticOracleReceipt,
      date: "2026-12-25",
    })
    expect(unsignedProposal.decidedBy).toBe("pending-sole-maintainer")

    expect(proposal.proposedRows).toHaveLength(47)
    expect(proposal.proposedRows.filter((r) => r.category === "session-store-equivalence")).toHaveLength(1)
    expect(proposal.proposedRows.filter((r) => r.category === "multi-platform-equivalence")).toHaveLength(7)
    expect(proposal.proposedRows.filter((r) => r.category === "partial-loss-ported")).toHaveLength(17)
    expect(proposal.proposedRows.filter((r) => r.category === "paseo-scope-retired")).toHaveLength(22)
    expect(proposal.ledger.decisions).toHaveLength(169)
    expect(proposal.ledger.knownBlockers).toBeUndefined()
    expect(retirementProposalSha256(proposal.ledger)).toBe(
      checkedInLedger.retirementAcknowledgement?.proposalSha256 ?? "",
    )
    expect(proposal.oracleReceipt.executedOracleIds).toHaveLength(81)
    expect(proposal.oracleReceipt.skippedOracleIds).toEqual([])

    // Verify the committed proposal Markdown matches the deterministic renderer and records all 47 schema-2 digests.
    const proposalDocOnDisk = readFileSync(resolve(root, DARWIN_21347_PROPOSAL_DOC_PATH), "utf8")
    expect(proposalDocOnDisk).toBe(renderDarwin21347AdmissionProposalMarkdown(proposal))
    for (const row of proposal.proposedRows) {
      expect(proposalDocOnDisk).toContain(row.decisionSha256)
    }

    // If the pre-admission Darwin receipt exists on disk (macOS build), confirm its canonical digest matches.
    const builtDarwinReceiptPath = resolve(root, "dist/aot/2.1.347/darwin-arm64/receipt.json")
    if (existsSync(builtDarwinReceiptPath) && !hasDarwinAdmission) {
      const builtDarwinReceiptSha = createHash("sha256").update(readFileSync(builtDarwinReceiptPath)).digest("hex")
      expect(builtDarwinReceiptSha).toBe(DARWIN_21347_PRE_ADMISSION_RECEIPT_SHA256)
    }

    // Write the 3 Commit-B admission files into tmp (unlinking any existing symlink first if Commit B was already applied).
    for (const [relPath, content] of [
      [proposal.oracleReceiptPath, proposal.oracleReceiptJson],
      [proposal.admissionRecordPath, proposal.admissionRecordJson],
      ["patch-obligations/versions/2.1.347.json", proposal.ledgerJson],
    ] as const) {
      const targetFile = join(tmp, relPath)
      rmSync(targetFile, { force: true })
      mkdirSync(resolve(targetFile, ".."), { recursive: true })
      writeFileSync(targetFile, content)
    }

    // Write canonical Darwin & Linux receipts into tmp/dist/aot/2.1.347/<platform>/receipt.json.
    const { files, patches } = packageSources(undefined, { repoRoot: tmp })
    const linuxBinding = proposal.ledger.aotAdmissionRecords?.["linux-x64"]
    if (!linuxBinding) throw new Error("missing linux-x64 admission binding")
    const linuxLoaded = loadAotMaintainerAdmissionRecord(root, linuxBinding.path, linuxBinding.sha256)
    const linuxHashes: Record<string, string> = {
      claude: linuxLoaded.record.preAdmissionArtifact.executableSha256,
    }
    for (const [fKey, fBytes] of files) {
      linuxHashes[fKey] = createHash("sha256").update(fBytes).digest("hex")
    }
    const darwinTarget = loadTargetLockfile(resolve(root, "aot/targets/2.1.347/darwin-arm64.json"))
    const darwinPreload = composeTargetPreloadSource(files, darwinTarget.preload, { repoRoot: tmp })
    if (!darwinPreload) throw new Error("missing composed Darwin preload")
    const darwinHashes: Record<string, string> = {
      claude: DARWIN_21347_EXECUTABLE_SHA256,
    }
    for (const [fKey, fBytes] of files) {
      darwinHashes[fKey] = createHash("sha256")
        .update(fKey === "anti-trace.js" ? darwinPreload : fBytes)
        .digest("hex")
    }

    mkdirSync(join(tmp, "dist/aot/2.1.347/linux-x64"), { recursive: true })
    mkdirSync(join(tmp, "dist/aot/2.1.347/darwin-arm64"), { recursive: true })
    writeFileSync(
      join(tmp, "dist/aot/2.1.347/linux-x64/receipt.json"),
      `${JSON.stringify(
        {
          version: "2.1.347",
          platform: "linux-x64",
          releaseEligible: true,
          inputHash: linuxLoaded.record.target.stockSha256,
          aotEdits: admittedLinuxForTmp.edits,
          hashes: linuxHashes,
          patches,
        },
        null,
        2,
      )}\n`,
    )
    writeFileSync(
      join(tmp, "dist/aot/2.1.347/darwin-arm64/receipt.json"),
      `${JSON.stringify(
        {
          version: "2.1.347",
          platform: "darwin-arm64",
          releaseEligible: false,
          inputHash: darwinTarget.stock.sha256,
          aotEdits: extractDarwinAotEdits(),
          hashes: darwinHashes,
          patches,
        },
        null,
        2,
      )}\n`,
    )

    const darwinDerive = deriveAotAdmissionFromReceipt("dist/aot/2.1.347/darwin-arm64/receipt.json", {
      root: tmp,
      sourceCommit: candidateCommit,
    })
    expect(darwinDerive.releaseEligible, darwinDerive.errors.join("\n")).toBe(true)
    expect(darwinDerive.status).toBe("passed")
    expect(darwinDerive.satisfiedObligations).toBe(169)
    expect(darwinDerive.blockedObligations).toBe(0)
    expect(darwinDerive.dispositions).toEqual({
      ported: 81,
      upstream_equivalent: 8,
      retired: 80,
      missing_or_blocked: 0,
    })
    expect(darwinDerive.errors).toEqual([])

    const linuxDerive = deriveAotAdmissionFromReceipt("dist/aot/2.1.347/linux-x64/receipt.json", {
      root: tmp,
      sourceCommit: candidateCommit,
    })
    expect(linuxDerive.releaseEligible, linuxDerive.errors.join("\n")).toBe(true)
    expect(linuxDerive.satisfiedObligations).toBe(155)
    expect(linuxDerive.blockedObligations).toBe(0)
    expect(linuxDerive.errors).toEqual([])

    const coverageReport = verifyPatchObligations({
      root: tmp,
      version: "2.1.347",
      mode: "coverage",
      sourceCommit: candidateCommit,
      registry,
    })
    expect(coverageReport.status, coverageReport.errors.join("\n")).toBe("passed")
    expect(coverageReport.decisions).toBe(169)
    expect(coverageReport.dispositions).toEqual({
      ported: 81,
      upstream_equivalent: 8,
      retired: 80,
    })
    expect(coverageReport.errors).toEqual([])

    const admissionReport = verifyPatchObligations({
      root: tmp,
      version: "2.1.347",
      mode: "admission",
      sourceCommit: candidateCommit,
      registry,
    })
    expect(admissionReport.status, admissionReport.errors.join("\n")).toBe("passed")
    expect(admissionReport.decisions).toBe(169)
    expect(admissionReport.errors).toEqual([])

    // 1) Default unsigned proposal ("pending-sole-maintainer") fails closed in both verifiers!
    writeFileSync(join(tmp, "patch-obligations/versions/2.1.347.json"), unsignedProposal.ledgerJson)
    writeFileSync(join(tmp, unsignedProposal.admissionRecordPath), unsignedProposal.admissionRecordJson)
    const unsignedDerive = deriveAotAdmissionFromReceipt("dist/aot/2.1.347/darwin-arm64/receipt.json", {
      root: tmp,
      sourceCommit: candidateCommit,
    })
    const unsignedVerify = verifyPatchObligations({
      root: tmp,
      version: "2.1.347",
      mode: "admission",
      sourceCommit: candidateCommit,
      registry,
    })
    expect(unsignedDerive.releaseEligible).toBe(false)
    expect(unsignedVerify.status).toBe("blocked")
    for (const errs of [unsignedDerive.errors, unsignedVerify.errors]) {
      expect(errs.some((e) => e.includes('decidedBy "pending-sole-maintainer" is a placeholder'))).toBe(true)
    }

    // 2) Removing required acknowledgement a4 (even after recomputing record & ledger SHA-256) fails closed in both verifiers!
    const withoutA4Record: AotMaintainerAdmissionRecord = {
      ...proposal.admissionRecord,
      acknowledgements: proposal.admissionRecord.acknowledgements.filter((ack) => ack.id !== "a4"),
    }
    const withoutA4Json = `${JSON.stringify(withoutA4Record, null, 2)}\n`
    const withoutA4Sha = createHash("sha256").update(withoutA4Json).digest("hex")
    const withoutA4Ledger = structuredClone(proposal.ledger)
    withoutA4Ledger.aotAdmissionRecords = {
      ...(withoutA4Ledger.aotAdmissionRecords ?? {}),
      "darwin-arm64": {
        path: proposal.admissionRecordPath,
        sha256: withoutA4Sha,
      },
    }
    writeFileSync(join(tmp, proposal.admissionRecordPath), withoutA4Json)
    writeFileSync(join(tmp, "patch-obligations/versions/2.1.347.json"), `${JSON.stringify(withoutA4Ledger, null, 2)}\n`)
    const noA4Derive = deriveAotAdmissionFromReceipt("dist/aot/2.1.347/darwin-arm64/receipt.json", {
      root: tmp,
      sourceCommit: candidateCommit,
    })
    const noA4Verify = verifyPatchObligations({
      root: tmp,
      version: "2.1.347",
      mode: "admission",
      sourceCommit: candidateCommit,
      registry,
    })
    expect(noA4Derive.releaseEligible).toBe(false)
    expect(noA4Verify.status).toBe("blocked")
    for (const errs of [noA4Derive.errors, noA4Verify.errors]) {
      expect(errs).toContain("admissionRecord: missing required artifact acknowledgement a4")
    }

    // Helper to bind mutated oracleReceipt / admissionRecord / ledger into tmp with consistent SHA-256 digests
    // and query both verifiers simultaneously.
    const evalMutatedCandidate = (mut: {
      receipt?: PatchEvidenceReceipt
      record?: AotMaintainerAdmissionRecord
      ledger?: PatchObligationLedger
    }) => {
      const nextReceipt = mut.receipt ?? proposal.oracleReceipt
      const nextReceiptJson = `${JSON.stringify(nextReceipt, null, 2)}\n`
      const nextReceiptSha = createHash("sha256").update(nextReceiptJson).digest("hex")
      const baseRec = mut.record ?? proposal.admissionRecord
      const nextRec: AotMaintainerAdmissionRecord = {
        ...baseRec,
        oracleReceipt: {
          path: proposal.oracleReceiptPath,
          sha256: nextReceiptSha,
        },
      }
      const nextRecJson = `${JSON.stringify(nextRec, null, 2)}\n`
      const nextRecSha = createHash("sha256").update(nextRecJson).digest("hex")
      const nextLed = structuredClone(mut.ledger ?? proposal.ledger)
      nextLed.aotAdmissionRecords = {
        ...(nextLed.aotAdmissionRecords ?? {}),
        "darwin-arm64": {
          path: proposal.admissionRecordPath,
          sha256: nextRecSha,
        },
      }
      writeFileSync(join(tmp, proposal.oracleReceiptPath), nextReceiptJson)
      writeFileSync(join(tmp, proposal.admissionRecordPath), nextRecJson)
      writeFileSync(join(tmp, "patch-obligations/versions/2.1.347.json"), `${JSON.stringify(nextLed, null, 2)}\n`)
      const d = deriveAotAdmissionFromReceipt("dist/aot/2.1.347/darwin-arm64/receipt.json", {
        root: tmp,
        sourceCommit: candidateCommit,
      })
      const v = verifyPatchObligations({
        root: tmp,
        version: "2.1.347",
        mode: "admission",
        sourceCommit: candidateCommit,
        registry,
      })
      return { d, v }
    }

    // 2b) Removing a required interactive privacy callback from anti-trace/disable-raw-api-body-otel fails closed in BOTH verifiers!
    const missingPrivacyCbReceipt: PatchEvidenceReceipt = {
      ...proposal.oracleReceipt,
      oracleResults: proposal.oracleReceipt.oracleResults.map((res) =>
        res.oracleId === "anti-trace/disable-raw-api-body-otel" ? { ...res, checks: res.checks.slice(0, 2) } : res,
      ),
    }
    const missingPrivacyRes = evalMutatedCandidate({ receipt: missingPrivacyCbReceipt })
    expect(missingPrivacyRes.d.releaseEligible).toBe(false)
    expect(missingPrivacyRes.v.status).toBe("blocked")
    for (const errs of [missingPrivacyRes.d.errors, missingPrivacyRes.v.errors]) {
      expect(
        errs.some((e) =>
          e.includes("oracleReceipt oracle anti-trace/disable-raw-api-body-otel missing required check"),
        ),
      ).toBe(true)
    }

    // 2c) Replacing a required real-OS Keychain callback with an unrelated observation fails closed in BOTH verifiers!
    const unrelatedKcReceipt: PatchEvidenceReceipt = {
      ...proposal.oracleReceipt,
      oracleResults: proposal.oracleReceipt.oracleResults.map((res) =>
        res.oracleId === "explicit-macos-keychain/explicit-macos-keychain-storage-bridge"
          ? { ...res, checks: ["unrelated observation"] }
          : res,
      ),
    }
    const unrelatedKcRes = evalMutatedCandidate({ receipt: unrelatedKcReceipt })
    expect(unrelatedKcRes.d.releaseEligible).toBe(false)
    expect(unrelatedKcRes.v.status).toBe("blocked")
    for (const errs of [unrelatedKcRes.d.errors, unrelatedKcRes.v.errors]) {
      expect(
        errs.some((e) =>
          e.includes(
            "oracleReceipt oracle explicit-macos-keychain/explicit-macos-keychain-storage-bridge missing required check",
          ),
        ),
      ).toBe(true)
      expect(
        errs.some((e) =>
          e.includes(
            'oracleReceipt oracle explicit-macos-keychain/explicit-macos-keychain-storage-bridge contains unregistered check "unrelated observation"',
          ),
        ),
      ).toBe(true)
    }

    // 2d) Mutating SessionStore acknowledgement evidenceRefs and recomputing its schema-2 decisionSha256
    //     without changing the committed proposal Markdown fails closed in BOTH verifiers!
    const alteredSessionLedger = structuredClone(proposal.ledger)
    const sessionDec = alteredSessionLedger.decisions.find(
      (d) => obligationKey(d) === "explicit-macos-keychain/explicit-macos-keychain-session-store-resume",
    )
    if (!sessionDec?.platformAcknowledgements?.["darwin-arm64"]) {
      throw new Error("missing SessionStore Darwin acknowledgement in proposal")
    }
    const reducedRefs = ["docs/records/2026-12-24-aot-darwin-keychain.md", DARWIN_21347_PROPOSAL_DOC_PATH]
    sessionDec.platformAcknowledgements["darwin-arm64"] = {
      ...sessionDec.platformAcknowledgements["darwin-arm64"],
      evidenceRefs: reducedRefs,
      decisionSha256: aotPlatformDecisionSha256(sessionDec, "darwin-arm64", {
        targetVersion: "2.1.347",
        evidenceRefs: reducedRefs,
      }),
    }
    const alteredSessionRes = evalMutatedCandidate({ ledger: alteredSessionLedger })
    expect(alteredSessionRes.d.releaseEligible).toBe(false)
    expect(alteredSessionRes.v.status).toBe("blocked")
    for (const errs of [alteredSessionRes.d.errors, alteredSessionRes.v.errors]) {
      expect(errs).toContain(
        `admissionRecord: darwin-arm64 decision acknowledgement for explicit-macos-keychain/explicit-macos-keychain-session-store-resume does not match approved proposal ${DARWIN_21347_PROPOSAL_DOC_PATH}`,
      )
    }

    // 2e) Mutating an artifact acknowledgement scope (e.g. a4.scope) against the committed proposal Markdown fails closed in BOTH verifiers!
    const alteredScopeRecord: AotMaintainerAdmissionRecord = {
      ...proposal.admissionRecord,
      acknowledgements: proposal.admissionRecord.acknowledgements.map((ack) =>
        ack.id === "a4" ? { ...ack, scope: "narrowed unapproved scope" } : ack,
      ),
    }
    const alteredScopeRes = evalMutatedCandidate({ record: alteredScopeRecord })
    expect(alteredScopeRes.d.releaseEligible).toBe(false)
    expect(alteredScopeRes.v.status).toBe("blocked")
    for (const errs of [alteredScopeRes.d.errors, alteredScopeRes.v.errors]) {
      expect(errs).toContain(
        `admissionRecord: artifact acknowledgement a4 does not match approved proposal ${DARWIN_21347_PROPOSAL_DOC_PATH}`,
      )
    }

    // 2f) Candidate-supplied path substitutions (pointing admissionRecord or oracleReceipt at an existing tracked JSON
    //     such as docs/records/2026-12-23-aot-seam-baseline-2.1.347-darwin-arm64.json) fail closed in BOTH verifiers!
    const seamBaselineRel = "docs/records/2026-12-23-aot-seam-baseline-2.1.347-darwin-arm64.json"
    const origSeamBaselineBytes = readFileSync(join(tmp, seamBaselineRel))
    try {
      writeFileSync(join(tmp, proposal.oracleReceiptPath), proposal.oracleReceiptJson)
      writeFileSync(join(tmp, seamBaselineRel), proposal.admissionRecordJson)
      const substRecordLedger = structuredClone(proposal.ledger)
      substRecordLedger.aotAdmissionRecords = {
        ...(substRecordLedger.aotAdmissionRecords ?? {}),
        "darwin-arm64": {
          path: seamBaselineRel,
          sha256: createHash("sha256").update(proposal.admissionRecordJson).digest("hex"),
        },
      }
      writeFileSync(
        join(tmp, "patch-obligations/versions/2.1.347.json"),
        `${JSON.stringify(substRecordLedger, null, 2)}\n`,
      )
      const substRecDerive = deriveAotAdmissionFromReceipt("dist/aot/2.1.347/darwin-arm64/receipt.json", {
        root: tmp,
        sourceCommit: candidateCommit,
      })
      const substRecVerify = verifyPatchObligations({
        root: tmp,
        version: "2.1.347",
        mode: "admission",
        sourceCommit: candidateCommit,
        registry,
      })
      expect(substRecDerive.releaseEligible).toBe(false)
      expect(substRecVerify.status).toBe("blocked")
      for (const errs of [substRecDerive.errors, substRecVerify.errors]) {
        expect(errs).toContain(
          `admissionRecord: admission record path "${seamBaselineRel}" must use dedicated darwin-arm64 filename pattern docs/records/YYYY-MM-DD-aot-darwin-release-admission.json`,
        )
      }

      writeFileSync(join(tmp, seamBaselineRel), proposal.oracleReceiptJson)
      const substOracleRecord: AotMaintainerAdmissionRecord = {
        ...proposal.admissionRecord,
        oracleReceipt: {
          path: seamBaselineRel,
          sha256: createHash("sha256").update(proposal.oracleReceiptJson).digest("hex"),
        },
      }
      const substOracleRecJson = `${JSON.stringify(substOracleRecord, null, 2)}\n`
      writeFileSync(join(tmp, proposal.admissionRecordPath), substOracleRecJson)
      const substOracleLedger = structuredClone(proposal.ledger)
      substOracleLedger.aotAdmissionRecords = {
        ...(substOracleLedger.aotAdmissionRecords ?? {}),
        "darwin-arm64": {
          path: proposal.admissionRecordPath,
          sha256: createHash("sha256").update(substOracleRecJson).digest("hex"),
        },
      }
      writeFileSync(
        join(tmp, "patch-obligations/versions/2.1.347.json"),
        `${JSON.stringify(substOracleLedger, null, 2)}\n`,
      )
      const substOracleDerive = deriveAotAdmissionFromReceipt("dist/aot/2.1.347/darwin-arm64/receipt.json", {
        root: tmp,
        sourceCommit: candidateCommit,
      })
      const substOracleVerify = verifyPatchObligations({
        root: tmp,
        version: "2.1.347",
        mode: "admission",
        sourceCommit: candidateCommit,
        registry,
      })
      expect(substOracleDerive.releaseEligible).toBe(false)
      expect(substOracleVerify.status).toBe("blocked")
      for (const errs of [substOracleDerive.errors, substOracleVerify.errors]) {
        expect(errs).toContain(
          `admissionRecord: oracleReceipt path "${seamBaselineRel}" must use dedicated darwin-arm64 filename pattern docs/records/YYYY-MM-DD-aot-darwin-oracle-receipt.json`,
        )
      }
    } finally {
      writeFileSync(join(tmp, seamBaselineRel), origSeamBaselineBytes)
    }

    // 3) apply-approved boundary rejects placeholder decidedBy, outside/protected/unrelated record paths, dirty git tree,
    //    mismatched HEAD, and drifted proposal Markdown, and writes ONLY the 3 Commit-B files on clean HEAD!
    expect(() => validateCanonicalAdmissionRecordOutputPath(root, "../escaped.json", "--admission-record-out")).toThrow(
      /canonical repo-relative/,
    )
    expect(() =>
      validateCanonicalAdmissionRecordOutputPath(root, "/tmp/outside.json", "--admission-record-out"),
    ).toThrow(/canonical repo-relative/)
    expect(() =>
      validateCanonicalAdmissionRecordOutputPath(
        root,
        "docs/records/2026-12-22-aot-release-admission.json",
        "--admission-record-out",
      ),
    ).toThrow(/protected Linux admission record/)
    expect(() =>
      validateCanonicalAdmissionRecordOutputPath(
        root,
        "docs/records/2026-12-23-aot-seam-baseline-2.1.347-darwin-arm64.json",
        "--admission-record-out",
      ),
    ).toThrow(/dedicated filename pattern/)
    expect(() =>
      validateCanonicalAdmissionRecordOutputPath(
        root,
        "docs/records/2026-12-25-aot-darwin-release-admission.json",
        "--oracle-receipt-out",
      ),
    ).toThrow(/dedicated filename pattern/)
    expect(() =>
      applyApprovedDarwin21347Admission({
        root: tmp,
        decidedBy: "pending-sole-maintainer",
        oracleReceipt: syntheticOracleReceipt,
      }),
    ).toThrow(/placeholder or non-maintainer identity/)
    expect(() =>
      applyApprovedDarwin21347Admission({
        root: tmp,
        decidedBy: "salty-flower",
        oracleReceipt: syntheticOracleReceipt,
      }),
    ).toThrow(/requires a git repository/)

    // Initialize a real Git repo in tmp with unsigned Commit A to test evidence, apply-approved, and Commit-B/C lifecycle end-to-end!
    rmSync(join(tmp, proposal.oracleReceiptPath), { force: true })
    rmSync(join(tmp, proposal.admissionRecordPath), { force: true })
    writeFileSync(join(tmp, "patch-obligations/versions/2.1.347.json"), baselineLedgerJsonForTmp)
    writeFileSync(join(tmp, ".gitignore"), "dist/\n")
    const gitEnv = {
      ...process.env,
      GIT_AUTHOR_NAME: "Test",
      GIT_AUTHOR_EMAIL: "test@example.invalid",
      GIT_COMMITTER_NAME: "Test",
      GIT_COMMITTER_EMAIL: "test@example.invalid",
    }
    const runTmpGit = (args: string[]) => {
      const r = Bun.spawnSync(["git", ...args], { cwd: tmp, env: gitEnv, stdout: "pipe", stderr: "pipe" })
      expect(r.exitCode, r.stderr.toString()).toBe(0)
      return r.stdout.toString("utf8").trim()
    }
    runTmpGit(["init", "-q"])
    runTmpGit(["add", "."])
    runTmpGit(["commit", "-q", "-m", "unsigned-commit-a"])
    const tmpCommitA = runTmpGit(["rev-parse", "HEAD"])

    // Evidence preflight rejects mismatched --source-commit on clean HEAD!
    expect(() =>
      runDarwinOracleEvidence({
        root: tmp,
        sourceCommit: "0".repeat(40),
      }),
    ).toThrow(/--source-commit .* does not match clean git HEAD/)

    // Mismatched oracleReceipt.sourceCommit !== gitHead rejected!
    expect(() =>
      applyApprovedDarwin21347Admission({
        root: tmp,
        decidedBy: "salty-flower",
        oracleReceipt: syntheticOracleReceipt,
      }),
    ).toThrow(/does not match clean git HEAD/)

    const tmpHeadReceipt = assembleDarwin21347OracleReceiptFromChecks({
      root: tmp,
      sourceCommit: tmpCommitA,
      checks: syntheticChecks,
    })

    // Dirty tracked working tree rejected by BOTH evidence AND apply-approved!
    writeFileSync(join(tmp, DARWIN_21347_PROPOSAL_DOC_PATH), `${proposalDocOnDisk}\n<!-- dirty -->\n`)
    expect(() =>
      runDarwinOracleEvidence({
        root: tmp,
      }),
    ).toThrow(/tracked git working tree must be clean/)
    expect(() =>
      applyApprovedDarwin21347Admission({
        root: tmp,
        decidedBy: "salty-flower",
        oracleReceipt: tmpHeadReceipt,
      }),
    ).toThrow(/tracked git working tree must be clean/)

    // Committed drifted proposal Markdown (missing or altered digest/scope) rejected even on clean HEAD!
    runTmpGit(["add", DARWIN_21347_PROPOSAL_DOC_PATH])
    runTmpGit(["commit", "-q", "-m", "drifted-proposal-doc"])
    const driftedHead = runTmpGit(["rev-parse", "HEAD"])
    const driftedReceipt = assembleDarwin21347OracleReceiptFromChecks({
      root: tmp,
      sourceCommit: driftedHead,
      checks: syntheticChecks,
    })
    expect(() =>
      applyApprovedDarwin21347Admission({
        root: tmp,
        decidedBy: "salty-flower",
        oracleReceipt: driftedReceipt,
      }),
    ).toThrow(/do not match committed/)

    // Restore exact reviewed proposal Markdown, commit clean HEAD, and verify apply-approved writes ONLY the 3 Commit-B files!
    writeFileSync(join(tmp, DARWIN_21347_PROPOSAL_DOC_PATH), proposalDocOnDisk)
    runTmpGit(["add", DARWIN_21347_PROPOSAL_DOC_PATH])
    runTmpGit(["commit", "-q", "-m", "restored-reviewed-proposal-doc"])
    const cleanHead = runTmpGit(["rev-parse", "HEAD"])
    const cleanHeadReceipt = assembleDarwin21347OracleReceiptFromChecks({
      root: tmp,
      sourceCommit: cleanHead,
      checks: syntheticChecks,
    })
    const applied = applyApprovedDarwin21347Admission({
      root: tmp,
      decidedBy: "salty-flower",
      oracleReceipt: cleanHeadReceipt,
    })
    expect(applied.sourceCommit).toBe(cleanHead)
    const statusLines = runTmpGit(["status", "--porcelain"])
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => l.replace(/^\S+\s+/, ""))
      .sort()
    expect(statusLines).toEqual(
      [applied.admissionRecordPath, applied.oracleReceiptPath, "patch-obligations/versions/2.1.347.json"].sort(),
    )

    // 4) End-to-end Commit-B, Merge-Commit, Commit-C, and Malformed-Commit-B/C CI lifecycle checks:
    runTmpGit([
      "add",
      applied.admissionRecordPath,
      applied.oracleReceiptPath,
      "patch-obligations/versions/2.1.347.json",
    ])
    runTmpGit(["commit", "-q", "-m", "signed-commit-b"])
    const commitBSha = runTmpGit(["rev-parse", "HEAD"])

    const runLifecycleAtTmpHead = () => {
      const led = loadPatchObligationLedger(tmp, "2.1.347")
      const rep = deriveAotAdmissionFromReceipt("dist/aot/2.1.347/darwin-arm64/receipt.json", {
        root: tmp,
      })
      assertCommittedDarwinAdmissionLifecycle({
        testRoot: tmp,
        registry,
        ledger: led,
        darwinReport: rep,
        darwinInputHash: darwinTarget.stock.sha256,
        darwinHashes,
        darwinEdits: extractDarwinAotEdits(),
        linuxHashes,
        linuxEdits: admittedLinuxForTmp.edits,
        patches,
      })
      return rep
    }

    // Valid Commit B passes with releaseEligible === true.
    expect(runLifecycleAtTmpHead().releaseEligible).toBe(true)

    // Merge commit (--no-ff onto unchanged base tmpCommitA) preserves sourceTreeSha256 and passes with releaseEligible === true.
    runTmpGit(["checkout", "-q", "-b", "sim-main", tmpCommitA])
    runTmpGit(["merge", "--no-ff", "-q", "-m", "Merge PR #22", commitBSha])
    expect(runLifecycleAtTmpHead().releaseEligible).toBe(true)

    // Rebase & Merge (rewriting committer timestamp and commit SHAs of BOTH Commit A and Commit B onto tmpCommitA)
    // preserves sourceTreeSha256 and passes with releaseEligible === true across BOTH verifiers!
    runTmpGit(["checkout", "-q", "-b", "rebase-main", commitBSha])
    const rebaseEnv = {
      ...gitEnv,
      GIT_COMMITTER_DATE: "2026-12-25T23:59:59Z",
    }
    const rebRes = Bun.spawnSync(["git", "rebase", "--force-rebase", "-q", tmpCommitA], {
      cwd: tmp,
      env: rebaseEnv,
      stdout: "pipe",
      stderr: "pipe",
    })
    expect(rebRes.exitCode, rebRes.stderr.toString()).toBe(0)
    const rebasedHead = runTmpGit(["rev-parse", "HEAD"])
    expect(rebasedHead).not.toBe(commitBSha)
    expect(runLifecycleAtTmpHead().releaseEligible).toBe(true)
    const rebasedVerify = verifyPatchObligations({
      root: tmp,
      version: "2.1.347",
      mode: "admission",
      registry,
    })
    expect(rebasedVerify.status, rebasedVerify.errors.join("\n")).toBe("passed")

    // Squash & Merge (collapsing Commit A + Commit B into a single linear commit S onto tmpCommitA, AND pruning
    // cleanHead/commitBSha in an isolated post-squash clone so tested sourceCommit does NOT exist in .git at all!)
    // preserves sourceTreeSha256 and passes BOTH on Squash Commit S AND on a subsequent Commit C lifecycle check!
    runTmpGit(["checkout", "-q", "-b", "squash-main", tmpCommitA])
    runTmpGit(["merge", "--squash", "-q", commitBSha])
    runTmpGit(["commit", "-q", "-m", "tools(aot): admit Darwin arm64 2.1.347 (#22)"])
    const squashSha = runTmpGit(["rev-parse", "HEAD"])
    expect(squashSha).not.toBe(commitBSha)
    expect(squashSha).not.toBe(cleanHead)
    expect(runLifecycleAtTmpHead().releaseEligible).toBe(true)
    const squashVerify = verifyPatchObligations({
      root: tmp,
      version: "2.1.347",
      mode: "admission",
      registry,
    })
    expect(squashVerify.status, squashVerify.errors.join("\n")).toBe("passed")

    const squashClone = mkdtempSync(join(tmpdir(), "pcc-darwin-squash-clone-"))
    try {
      const cloneRes = Bun.spawnSync(
        ["git", "clone", "-q", "--no-local", "--single-branch", "--branch", "squash-main", tmp, squashClone],
        { env: gitEnv, stdout: "pipe", stderr: "pipe" },
      )
      expect(cloneRes.exitCode, cloneRes.stderr.toString()).toBe(0)
      // Prove tested Commit A (`cleanHead`) is completely absent from `squashClone`'s Git object store!
      const catCleanHead = Bun.spawnSync(["git", "cat-file", "-e", `${cleanHead}^{commit}`], {
        cwd: squashClone,
        stdout: "pipe",
        stderr: "pipe",
      })
      expect(catCleanHead.exitCode).not.toBe(0)

      mkdirSync(join(squashClone, "dist/aot/2.1.347/linux-x64"), { recursive: true })
      mkdirSync(join(squashClone, "dist/aot/2.1.347/darwin-arm64"), { recursive: true })
      copyFileSync(
        join(tmp, "dist/aot/2.1.347/linux-x64/receipt.json"),
        join(squashClone, "dist/aot/2.1.347/linux-x64/receipt.json"),
      )
      copyFileSync(
        join(tmp, "dist/aot/2.1.347/darwin-arm64/receipt.json"),
        join(squashClone, "dist/aot/2.1.347/darwin-arm64/receipt.json"),
      )

      const cloneSquashDerive = deriveAotAdmissionFromReceipt("dist/aot/2.1.347/darwin-arm64/receipt.json", {
        root: squashClone,
      })
      expect(cloneSquashDerive.releaseEligible, cloneSquashDerive.errors.join("\n")).toBe(true)
      const cloneSquashVerify = verifyPatchObligations({
        root: squashClone,
        version: "2.1.347",
        mode: "admission",
        registry,
      })
      expect(cloneSquashVerify.status, cloneSquashVerify.errors.join("\n")).toBe("passed")
      assertCommittedDarwinAdmissionLifecycle({
        testRoot: squashClone,
        registry,
        ledger: loadPatchObligationLedger(squashClone, "2.1.347"),
        darwinReport: cloneSquashDerive,
        darwinInputHash: darwinTarget.stock.sha256,
        darwinHashes,
        darwinEdits: extractDarwinAotEdits(),
        linuxHashes,
        linuxEdits: admittedLinuxForTmp.edits,
        patches,
      })

      // Pre-commit (`prek`) state on top of squashed admission commit S (HEAD === S, non-admission edit staged)
      // and committed Commit C both drop releaseEligible to false while passing historical Commit-S overlay validation!
      const cloneKcDoc = join(squashClone, "docs/records/2026-12-24-aot-darwin-keychain.md")
      writeFileSync(cloneKcDoc, `${readFileSync(cloneKcDoc, "utf8")}\n<!-- post-squash commit c -->\n`)
      expect(
        Bun.spawnSync(["git", "add", "docs/records/2026-12-24-aot-darwin-keychain.md"], {
          cwd: squashClone,
          env: gitEnv,
        }).exitCode,
      ).toBe(0)
      const clonePreCommitCDerive = deriveAotAdmissionFromReceipt("dist/aot/2.1.347/darwin-arm64/receipt.json", {
        root: squashClone,
      })
      expect(clonePreCommitCDerive.releaseEligible).toBe(false)
      assertCommittedDarwinAdmissionLifecycle({
        testRoot: squashClone,
        registry,
        ledger: loadPatchObligationLedger(squashClone, "2.1.347"),
        darwinReport: clonePreCommitCDerive,
        darwinInputHash: darwinTarget.stock.sha256,
        darwinHashes,
        darwinEdits: extractDarwinAotEdits(),
        linuxHashes,
        linuxEdits: admittedLinuxForTmp.edits,
        patches,
      })
      expect(
        Bun.spawnSync(["git", "commit", "-q", "-m", "post-squash-commit-c"], { cwd: squashClone, env: gitEnv })
          .exitCode,
      ).toBe(0)
      const cloneCommitCDerive = deriveAotAdmissionFromReceipt("dist/aot/2.1.347/darwin-arm64/receipt.json", {
        root: squashClone,
      })
      expect(cloneCommitCDerive.releaseEligible).toBe(false)
      assertCommittedDarwinAdmissionLifecycle({
        testRoot: squashClone,
        registry,
        ledger: loadPatchObligationLedger(squashClone, "2.1.347"),
        darwinReport: cloneCommitCDerive,
        darwinInputHash: darwinTarget.stock.sha256,
        darwinHashes,
        darwinEdits: extractDarwinAotEdits(),
        linuxHashes,
        linuxEdits: admittedLinuxForTmp.edits,
        patches,
      })
    } finally {
      rmSync(squashClone, { recursive: true, force: true })
    }
    runTmpGit(["checkout", "-q", "sim-main"])

    // Subsequent non-admission Commit C drops releaseEligible to false while passing independent historical Commit-B validation!
    const kcDocTmpPath = join(tmp, "docs/records/2026-12-24-aot-darwin-keychain.md")
    const origKcDoc = readFileSync(kcDocTmpPath, "utf8")
    writeFileSync(kcDocTmpPath, `${origKcDoc}\n<!-- post-release note on Commit C -->\n`)
    runTmpGit(["add", "docs/records/2026-12-24-aot-darwin-keychain.md"])
    runTmpGit(["commit", "-q", "-m", "subsequent-commit-c"])
    expect(runLifecycleAtTmpHead().releaseEligible).toBe(false)

    // Malformed Commit B (missing a4 with recomputed binding) is rejected BOTH on Commit B AND on a subsequent Commit C2!
    runTmpGit(["checkout", "-q", "-b", "malformed-branch", cleanHead])
    const malformedRecord: AotMaintainerAdmissionRecord = {
      ...applied.admissionRecord,
      acknowledgements: applied.admissionRecord.acknowledgements.filter((ack) => ack.id !== "a4"),
    }
    const malformedRecordJson = `${JSON.stringify(malformedRecord, null, 2)}\n`
    const malformedRecordSha = createHash("sha256").update(malformedRecordJson).digest("hex")
    const malformedLedger = structuredClone(applied.ledger)
    malformedLedger.aotAdmissionRecords = {
      ...(malformedLedger.aotAdmissionRecords ?? {}),
      "darwin-arm64": {
        path: applied.admissionRecordPath,
        sha256: malformedRecordSha,
      },
    }
    writeFileSync(join(tmp, applied.oracleReceiptPath), applied.oracleReceiptJson)
    writeFileSync(join(tmp, applied.admissionRecordPath), malformedRecordJson)
    writeFileSync(join(tmp, "patch-obligations/versions/2.1.347.json"), `${JSON.stringify(malformedLedger, null, 2)}\n`)
    runTmpGit([
      "add",
      applied.admissionRecordPath,
      applied.oracleReceiptPath,
      "patch-obligations/versions/2.1.347.json",
    ])
    runTmpGit(["commit", "-q", "-m", "malformed-commit-b-no-a4"])
    expect(() => runLifecycleAtTmpHead()).toThrow()

    writeFileSync(kcDocTmpPath, `${origKcDoc}\n<!-- commit c2 after malformed commit b -->\n`)
    runTmpGit(["add", "docs/records/2026-12-24-aot-darwin-keychain.md"])
    runTmpGit(["commit", "-q", "-m", "commit-c2-after-malformed-b"])
    expect(() => runLifecycleAtTmpHead()).toThrow()

    // Real-Git Commit-B path-substitution regression:
    // Designating docs/records/2026-12-23-aot-seam-baseline-2.1.347-darwin-arm64.json as the admission record path
    // in Commit B MUST NOT admit that path into verifyGitAdmissionCommitLineage's allowlist, failing closed in BOTH verifiers!
    runTmpGit(["checkout", "-q", "-b", "path-subst-branch", cleanHead])
    writeFileSync(join(tmp, applied.oracleReceiptPath), applied.oracleReceiptJson)
    writeFileSync(join(tmp, seamBaselineRel), applied.admissionRecordJson)
    const gitSubstLedger = structuredClone(applied.ledger)
    gitSubstLedger.aotAdmissionRecords = {
      ...(gitSubstLedger.aotAdmissionRecords ?? {}),
      "darwin-arm64": {
        path: seamBaselineRel,
        sha256: createHash("sha256").update(applied.admissionRecordJson).digest("hex"),
      },
    }
    writeFileSync(join(tmp, "patch-obligations/versions/2.1.347.json"), `${JSON.stringify(gitSubstLedger, null, 2)}\n`)
    runTmpGit(["add", seamBaselineRel, applied.oracleReceiptPath, "patch-obligations/versions/2.1.347.json"])
    runTmpGit(["commit", "-q", "-m", "malformed-commit-b-substituting-seam-baseline"])
    const substCommitBSha = runTmpGit(["rev-parse", "HEAD"])
    const gitSubstDerive = deriveAotAdmissionFromReceipt("dist/aot/2.1.347/darwin-arm64/receipt.json", {
      root: tmp,
    })
    const gitSubstVerify = verifyPatchObligations({
      root: tmp,
      version: "2.1.347",
      mode: "admission",
      registry,
    })
    const substTreeSha = computeNonAdmissionTrackedTreeSha256({
      root: tmp,
      version: "2.1.347",
      platform: "darwin-arm64",
      recordRelPath: seamBaselineRel,
      oracleReceiptRelPath: applied.oracleReceiptPath,
      treeRef: substCommitBSha,
    })
    expect(substTreeSha).not.toBe(applied.sourceTreeSha256)
    expect(gitSubstDerive.releaseEligible).toBe(false)
    expect(gitSubstVerify.status).toBe("blocked")
    for (const errs of [gitSubstDerive.errors, gitSubstVerify.errors]) {
      expect(errs).toContain(
        `admissionRecord: admission record path "${seamBaselineRel}" must use dedicated darwin-arm64 filename pattern docs/records/YYYY-MM-DD-aot-darwin-release-admission.json`,
      )
      expect(errs).toContain(
        `admissionRecord: non-admission tracked tree SHA-256 ${substTreeSha} on candidate commit ${substCommitBSha} does not match admitted sourceTreeSha256 ${applied.sourceTreeSha256}`,
      )
    }
    expect(() => runLifecycleAtTmpHead()).toThrow()
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
}, 120_000)

test("2.1.358 accounts for every platform edit and the native SessionStore oracle without inheriting 2.1.347 approval", () => {
  const registry = loadPatchObligationRegistry(root)
  const ledger = loadPatchObligationLedger(root, "2.1.358")
  expect(ledger.targetPlatforms).toEqual(["darwin-arm64", "linux-x64"])
  expect(ledger.decisions.map(obligationKey).sort()).toEqual(registry.obligations.map(obligationKey).sort())
  const ported = new Set(ledger.decisions.filter((d) => d.disposition === "ported").map(obligationKey))
  const darwinOracles = registry.obligations
    .filter((o) => o.requiredPlatforms.includes("darwin-arm64") && ported.has(obligationKey(o)))
    .flatMap((o) => o.oracleIds)
  expect(Object.keys(DARWIN_21358_REQUIRED_ORACLE_CHECKS).sort()).toEqual([...new Set(darwinOracles)].sort())
  expect(darwinOracles).toContain("explicit-macos-keychain/explicit-macos-keychain-session-store-resume")
  for (const platform of ledger.targetPlatforms ?? []) {
    const target = loadTargetLockfile(resolve(root, "aot/targets/2.1.358", `${platform}.json`))
    const aotEdits = selectTargetEdits(target, false)
    const nativeNames = ledger.decisions
      .flatMap((d) => d.realizations ?? [])
      .flatMap((r) => (r.kind === "aot-native" && r.platforms.includes(platform) ? r.edits : []))
    expect([...new Set(nativeNames)].sort()).toEqual(aotEdits.map((e) => e.name).sort())
    const { files, patches } = packageSources()
    const executableSha256 = "1".repeat(64)
    const hashes: Record<string, string> = { claude: executableSha256 }
    for (const [name, bytes] of files) hashes[name] = createHash("sha256").update(bytes).digest("hex")
    const report = deriveAotAdmission({
      root,
      version: target.version,
      platform,
      inputHash: target.stock.sha256,
      executableSha256,
      aotEdits,
      hashes,
      patches,
      ledger,
      registry,
      admissionRecord: null,
    })
    expect(report.releaseEligible).toBe(false)
    expect(report.blockerCategories.missingDisposition).toEqual([])
    expect(report.blockerCategories.missingRealizationOrEdit).toEqual([])
    const proposal = unsignedAotAdmissionProposal(root, report)
    expect(proposal.rows.length).toBe(report.platformRequiredObligations)
    expect(proposal.kind).toBe("unsigned-aot-admission-proposal")
    expect(proposal.rows.every((r) => r.realizations?.every((a) => a.platforms.includes(platform)) ?? true)).toBe(true)
  }
})
