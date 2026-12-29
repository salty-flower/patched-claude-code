#!/usr/bin/env bun
// Execute Linux x64 2.1.358 AOT oracle suites into a callback-backed schema-2 PatchEvidenceReceipt,
// and (only when explicitly invoked after sole-maintainer sign-off under ADR-0007) materialize
// the 3 Commit-B Linux admission files (patch-obligations/versions/2.1.358.json,
// docs/records/<date>-aot-linux-x64-release-admission.json, and docs/records/<date>-aot-linux-x64-oracle-receipt.json).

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
  type AotMaintainerAdmissionRecord,
  collectRequiredAotPlatformEvidenceFiles,
  computeCanonicalPreAdmissionReceiptSha256,
  computeNonAdmissionTrackedTreeSha256,
  type DecisionDigestContext,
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
  type OracleEvidenceResult,
  obligationKey,
  type PatchEvidenceReceipt,
  PROTECTED_LINUX_21347_ADMISSION_RECORD_PATH,
  parsePatchEvidenceReceipt,
  resolveGitHeadCommit,
} from "../lib/patch-obligations"
import { type OracleCheck, readOracleChecks } from "../test/helpers/oracle-evidence"
import { selectTargetEdits } from "./aot/target"
import { deriveAotAdmissionFromReceipt } from "./aot-admission"
import {
  directory as linuxDirectory,
  inputHash as linuxInputHash,
  stock as linuxStock,
  target as linuxTarget,
} from "./aot-linux"
import { packageSources } from "./aot-package"

const DEFAULT_ROOT = process.env.PATCHED_CC_ROOT ?? resolve(import.meta.dir, "../..")

export const LINUX_VERSION = "2.1.358"
export const LINUX_PLATFORM = "linux-x64" as const

export const LINUX_ORACLE_SUITES = [
  "tools/test/aot-target-lockfile.test.ts",
  "tools/test/aot/privacy.test.ts",
  "tools/test/aot/routing-context.test.ts",
  "tools/test/aot/native-tools.test.ts",
  "tools/test/aot/native-picker-effort.test.ts",
  "tools/test/aot/native-thinking.test.ts",
] as const

function sha256Hex(data: Buffer | string): string {
  return createHash("sha256").update(data).digest("hex")
}

function parseGitZPaths(stdout: Uint8Array | Buffer): string[] {
  const text = Buffer.from(stdout).toString("utf8")
  if (!text) return []
  const parts = text.split("\0")
  if (parts[parts.length - 1] === "") parts.pop()
  return parts.filter(Boolean)
}

function requireCleanTrackedGitHead(root: string, expectedCommit?: string): string {
  assert(existsSync(join(root, ".git")), `requires a git repository at ${root}`)
  const head = resolveGitHeadCommit(root)
  assert(head && /^[0-9a-f]{40}$/.test(head), `unable to resolve clean 40-char git HEAD in ${root}`)
  if (expectedCommit !== undefined) {
    assert(expectedCommit === head, `--source-commit ${expectedCommit} does not match clean git HEAD ${head}`)
  }
  const diffUnstaged = Bun.spawnSync(["git", "diff", "--no-renames", "--name-only", "-z"], {
    cwd: root,
    stdout: "pipe",
    stderr: "pipe",
  })
  const diffStaged = Bun.spawnSync(["git", "diff", "--cached", "--no-renames", "--name-only", "-z"], {
    cwd: root,
    stdout: "pipe",
    stderr: "pipe",
  })
  assert(diffUnstaged.exitCode === 0 && diffStaged.exitCode === 0, "failed to inspect git working tree")
  const dirty = [...new Set([...parseGitZPaths(diffUnstaged.stdout), ...parseGitZPaths(diffStaged.stdout)])].sort()
  assert(dirty.length === 0, `tracked git working tree must be clean before admission step; dirty: ${dirty.join(", ")}`)
  return head
}

function validateLinuxDedicatedOutputPath(
  root: string,
  relPath: string,
  kind: "admission-record" | "oracle-receipt",
  flag: string,
): void {
  assert(hasSafeCanonicalRepoRelPath(relPath), `${flag}: "${relPath}" must be a canonical repo-relative path`)
  assert(
    relPath !== PROTECTED_LINUX_21347_ADMISSION_RECORD_PATH,
    `${flag}: refusing to overwrite protected historical Linux admission record ${PROTECTED_LINUX_21347_ADMISSION_RECORD_PATH}`,
  )
  if (kind === "admission-record") {
    assert(
      isDedicatedAotAdmissionRecordRelPath(LINUX_PLATFORM, relPath),
      `${flag}: "${relPath}" must match ${expectedDedicatedAotAdmissionRecordPattern(LINUX_PLATFORM)}`,
    )
  } else {
    assert(
      isDedicatedAotOracleReceiptRelPath(LINUX_PLATFORM, relPath),
      `${flag}: "${relPath}" must match ${expectedDedicatedAotOracleReceiptPattern(LINUX_PLATFORM)}`,
    )
  }
  const canonicalRoot = realpathSync(root)
  const parentFull = dirname(join(root, relPath))
  if (existsSync(parentFull)) {
    assert(
      realpathSync(parentFull).startsWith(canonicalRoot),
      `${flag}: "${relPath}" must not traverse symlinks outside ${canonicalRoot}`,
    )
  }
}

export function assembleLinuxOracleReceiptFromChecks(options: {
  root?: string
  sourceCommit: string
  sourceTreeSha256?: string
  executableSha256: string
  checks: readonly OracleCheck[]
}): PatchEvidenceReceipt {
  const root = options.root ?? DEFAULT_ROOT
  assert(/^[0-9a-f]{40}$/.test(options.sourceCommit), `invalid sourceCommit: ${options.sourceCommit}`)
  assert(/^[0-9a-f]{64}$/.test(options.executableSha256), `invalid executableSha256: ${options.executableSha256}`)
  const registry = loadPatchObligationRegistry(root)
  const ledger = loadPatchObligationLedger(root, LINUX_VERSION)
  const boundLinuxRecordRel = ledger.aotAdmissionRecords?.[LINUX_PLATFORM]?.path
  let boundLinuxOracleRel: string | undefined
  if (boundLinuxRecordRel && existsSync(join(root, boundLinuxRecordRel))) {
    try {
      const rawRec = JSON.parse(readFileSync(join(root, boundLinuxRecordRel), "utf8")) as {
        oracleReceipt?: { path?: string }
      }
      boundLinuxOracleRel = rawRec.oracleReceipt?.path
    } catch {
      // Ignore unparseable prior record during evidence assembly
    }
  }
  const sourceTreeSha256 =
    options.sourceTreeSha256 ??
    computeNonAdmissionTrackedTreeSha256({
      root,
      version: LINUX_VERSION,
      platform: LINUX_PLATFORM,
      ...(boundLinuxRecordRel ? { recordRelPath: boundLinuxRecordRel } : {}),
      ...(boundLinuxOracleRel ? { oracleReceiptRelPath: boundLinuxOracleRel } : {}),
      treeRef: "HEAD",
    })
  const decisionByKey = new Map(ledger.decisions.map((d) => [obligationKey(d), d]))

  const requiredByOracle = new Map<string, "static" | "runtime" | "real-os-runtime">()
  for (const obligation of registry.obligations) {
    if (!obligation.requiredPlatforms.includes(LINUX_PLATFORM)) continue
    const decision = decisionByKey.get(obligationKey(obligation))
    if (decision?.disposition !== "ported") continue
    for (const oracleId of obligation.oracleIds) {
      requiredByOracle.set(oracleId, obligation.evidenceClass)
    }
  }

  const byOracle = new Map<string, { checks: string[]; maxClass: "static" | "runtime" | "real-os-runtime" }>()
  for (const obs of options.checks) {
    assert(obs.platform === LINUX_PLATFORM, `unexpected platform ${obs.platform} in Linux oracle checks`)
    assert(obs.outcome === "passed", `oracle check "${obs.check}" failed or was skipped (${obs.outcome})`)
    for (const oracleId of obs.oracleIds) {
      if (!requiredByOracle.has(oracleId)) continue
      const cur = byOracle.get(oracleId) ?? { checks: [], maxClass: obs.evidenceClass }
      if (!cur.checks.includes(obs.check)) cur.checks.push(obs.check)
      if (evidenceRank(obs.evidenceClass) > evidenceRank(cur.maxClass)) cur.maxClass = obs.evidenceClass
      byOracle.set(oracleId, cur)
    }
  }

  const oracleResults: OracleEvidenceResult[] = []
  for (const [oracleId, reqClass] of [...requiredByOracle.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    const observed = byOracle.get(oracleId)
    assert(observed && observed.checks.length > 0, `missing oracle observation for ${oracleId}`)
    assert(
      evidenceRank(observed.maxClass) >= evidenceRank(reqClass),
      `oracle ${oracleId} observed ${observed.maxClass}, required ${reqClass}`,
    )
    oracleResults.push({
      oracleId,
      evidenceClass: observed.maxClass,
      outcome: "passed",
      checks: observed.checks,
    })
  }

  const { patches } = packageSources()
  return {
    schema: 2,
    targetVersion: LINUX_VERSION,
    platform: LINUX_PLATFORM,
    sourceCommit: options.sourceCommit,
    sourceTreeSha256,
    upstreamEntrypointSha256: linuxInputHash,
    patchedEntrypointSha256: options.executableSha256,
    selectedPatchEntries: patches.map((p) => p.name),
    evidenceClass: "runtime",
    outcome: "passed",
    executedOracleIds: oracleResults.map((r) => r.oracleId),
    skippedOracleIds: [],
    oracleResults,
  }
}

export function runLinuxOracleEvidence(options: {
  root?: string
  outputPath?: string
  sourceCommit?: string
}): PatchEvidenceReceipt {
  const root = options.root ?? DEFAULT_ROOT
  const sourceCommit = requireCleanTrackedGitHead(root, options.sourceCommit)
  assert.equal(linuxTarget.version, LINUX_VERSION, "Linux target version drift")
  assert(process.platform === "linux" && process.arch === "x64", "Linux AOT evidence requires Linux x64")
  const stockFull = join(root, linuxStock)
  assert(existsSync(stockFull), `missing staged Linux stock binary: ${stockFull}`)

  const verifyBuild = Bun.spawnSync([process.execPath, join(root, "tools/patch/aot-linux.ts"), "verify", stockFull], {
    cwd: root,
    stdout: "pipe",
    stderr: "pipe",
    timeout: 60_000,
  })
  assert(verifyBuild.exitCode === 0, `aot-linux verify failed:\n${verifyBuild.stderr.toString("utf8")}`)

  const builtBinary = join(root, linuxDirectory, "claude")
  const executableSha256 = sha256Hex(readFileSync(builtBinary))

  const runDir = mkdtempSync(join(tmpdir(), "pcc-linux-oracle-evidence-"))
  const checksFile = join(runDir, "oracle-checks.jsonl")
  writeFileSync(checksFile, "")
  try {
    for (const suiteRel of LINUX_ORACLE_SUITES) {
      const res = Bun.spawnSync([process.execPath, "test", join(root, suiteRel)], {
        cwd: root,
        stdout: "inherit",
        stderr: "inherit",
        env: {
          ...process.env,
          AOT_REQUIRE_PRODUCER_SILENCE: "1",
          PCC_ORACLE_RESULTS_FILE: checksFile,
          PCC_VERIFY_PLATFORM: LINUX_PLATFORM,
        },
      })
      assert(res.exitCode === 0, `Linux AOT oracle suite failed: ${suiteRel} (exit ${res.exitCode})`)
    }
    requireCleanTrackedGitHead(root, sourceCommit)
    assert.equal(
      sha256Hex(readFileSync(builtBinary)),
      executableSha256,
      "Linux executable changed during evidence capture",
    )
    const checks = readOracleChecks(checksFile)
    const receipt = assembleLinuxOracleReceiptFromChecks({
      root,
      sourceCommit,
      executableSha256,
      checks,
    })
    if (options.outputPath) {
      const fullOut = resolve(root, options.outputPath)
      mkdirSync(dirname(fullOut), { recursive: true })
      writeFileSync(fullOut, `${JSON.stringify(receipt, null, 2)}\n`)
    }
    return receipt
  } finally {
    rmSync(runDir, { recursive: true, force: true })
  }
}

export function applyApprovedLinuxAdmission(options: {
  root?: string
  decidedBy: string
  date?: string
  oracleReceipt: PatchEvidenceReceipt
  admissionRecordRelPath?: string
  oracleReceiptRelPath?: string
}) {
  const root = options.root ?? DEFAULT_ROOT
  const decidedBy = options.decidedBy.trim()
  assert(
    !isPlaceholderMaintainerIdentity(decidedBy),
    `--decided-by "${options.decidedBy}" is a placeholder or non-maintainer identity (ADR-0007)`,
  )
  const date = options.date ?? new Date().toISOString().slice(0, 10)
  assert(
    /^\d{4}-\d{2}-\d{2}$/.test(date) && date > "2026-12-22",
    `expected post-2026-12-22 YYYY-MM-DD date, got ${date}`,
  )

  const admissionRecordRelPath =
    options.admissionRecordRelPath ?? `docs/records/${date}-aot-linux-x64-release-admission.json`
  const oracleReceiptRelPath = options.oracleReceiptRelPath ?? `docs/records/${date}-aot-linux-x64-oracle-receipt.json`
  validateLinuxDedicatedOutputPath(root, admissionRecordRelPath, "admission-record", "--admission-record-out")
  validateLinuxDedicatedOutputPath(root, oracleReceiptRelPath, "oracle-receipt", "--oracle-receipt-out")

  const gitHead = requireCleanTrackedGitHead(root, options.oracleReceipt.sourceCommit)
  const sourceTreeSha256 = computeNonAdmissionTrackedTreeSha256({
    root,
    version: LINUX_VERSION,
    platform: LINUX_PLATFORM,
    recordRelPath: admissionRecordRelPath,
    oracleReceiptRelPath,
    treeRef: "HEAD",
  })
  assert(
    options.oracleReceipt.sourceTreeSha256 === sourceTreeSha256,
    `oracleReceipt sourceTreeSha256 ${options.oracleReceipt.sourceTreeSha256} does not match HEAD tree ${sourceTreeSha256}`,
  )

  const builtBinary = join(root, linuxDirectory, "claude")
  assert(existsSync(builtBinary), `missing built Linux AOT binary: ${builtBinary}`)
  const executableSha256 = sha256Hex(readFileSync(builtBinary))
  assert(
    options.oracleReceipt.patchedEntrypointSha256 === executableSha256,
    `oracleReceipt patchedEntrypointSha256 ${options.oracleReceipt.patchedEntrypointSha256} does not match built ${executableSha256}`,
  )

  const registry = loadPatchObligationRegistry(root)
  const ledger = loadPatchObligationLedger(root, LINUX_VERSION)
  const priorLinuxBinding = ledger.aotAdmissionRecords?.["linux-x64"] ?? ledger.aotAdmissionRecord
  assert(priorLinuxBinding, "missing prior linux-x64 admission record in 2.1.358 ledger")
  const priorLinux = loadAotMaintainerAdmissionRecord(root, priorLinuxBinding.path, priorLinuxBinding.sha256)

  const { files, patches } = packageSources()
  const hashes: Record<string, string> = { claude: executableSha256 }
  for (const [fKey, fBytes] of files) {
    hashes[fKey] = sha256Hex(fBytes)
  }
  const aotEdits = selectTargetEdits(linuxTarget, false)
  const preReceiptSha256 = computeCanonicalPreAdmissionReceiptSha256({
    version: LINUX_VERSION,
    platform: LINUX_PLATFORM,
    inputHash: linuxInputHash,
    aotEdits,
    hashes,
    patches,
    orderedFileKeys: [...files.keys()],
  })

  const oracleReceiptJson = `${JSON.stringify(options.oracleReceipt, null, 2)}\n`
  const oracleReceiptSha256 = sha256Hex(oracleReceiptJson)

  const platformObligations = registry.obligations.filter((o) => o.requiredPlatforms.includes(LINUX_PLATFORM))
  const decisionByKey = new Map(ledger.decisions.map((d) => [obligationKey(d), d]))
  const ackContext: DecisionDigestContext = { targetKind: "aot", targetVersion: LINUX_VERSION }
  const stubRecord: AotMaintainerAdmissionRecord = {
    schemaVersion: 1,
    kind: "aot-maintainer-admission-acknowledgement",
    date,
    sourceCommit: gitHead,
    sourceTreeSha256,
    target: {
      version: LINUX_VERSION,
      platform: LINUX_PLATFORM,
      stockSha256: linuxInputHash,
    },
    preAdmissionArtifact: {
      executableSha256,
      receiptSha256: preReceiptSha256,
    },
    oracleReceipt: {
      path: oracleReceiptRelPath,
      sha256: oracleReceiptSha256,
    },
    aotEdits: aotEdits.length,
    patches: patches.length,
    acknowledgements: priorLinux.record.acknowledgements,
    evidenceRecords: priorLinux.record.evidenceRecords,
  }
  const requiredEvidence = collectRequiredAotPlatformEvidenceFiles({
    platform: LINUX_PLATFORM,
    ledger,
    record: stubRecord,
    platformObligations,
    decisionByKey,
    ackContext,
  })
  const evidenceDigests: Record<string, string> = {}
  for (const refPath of [...requiredEvidence].sort()) {
    evidenceDigests[refPath] = sha256Hex(readFileSync(join(root, refPath)))
  }

  const admissionRecord: AotMaintainerAdmissionRecord = {
    ...stubRecord,
    evidenceDigests,
  }
  const admissionRecordJson = `${JSON.stringify(admissionRecord, null, 2)}\n`
  const admissionRecordSha256 = sha256Hex(admissionRecordJson)

  const nextLedger = structuredClone(ledger)
  nextLedger.aotAdmissionRecords = {
    ...(nextLedger.aotAdmissionRecords ?? {}),
    "linux-x64": {
      path: admissionRecordRelPath,
      sha256: admissionRecordSha256,
    },
  }
  const ledgerJson = `${JSON.stringify(nextLedger, null, 2)}\n`

  // Self-verify in an isolated overlay before touching the working tree.
  const overlay = mkdtempSync(join(tmpdir(), "pcc-linux-apply-verify-"))
  try {
    for (const topDir of ["aot", "runtime", "reference", "tools", "patches"] as const) {
      symlinkSync(join(root, topDir), join(overlay, topDir))
    }
    mkdirSync(join(overlay, "docs/records"), { recursive: true })
    for (const docsSub of ["decisions", "rules", "guides", "research"] as const) {
      if (existsSync(join(root, "docs", docsSub)))
        symlinkSync(join(root, "docs", docsSub), join(overlay, "docs", docsSub))
    }
    for (const entry of readdirSync(join(root, "docs/records"))) {
      const src = join(root, "docs/records", entry)
      if (lstatSync(src).isFile()) copyFileSync(src, join(overlay, "docs/records", entry))
    }
    mkdirSync(join(overlay, "patch-obligations/versions"), { recursive: true })
    copyFileSync(join(root, "patch-obligations/registry.json"), join(overlay, "patch-obligations/registry.json"))
    for (const entry of readdirSync(join(root, "patch-obligations/versions"))) {
      const src = join(root, "patch-obligations/versions", entry)
      if (lstatSync(src).isFile()) copyFileSync(src, join(overlay, "patch-obligations/versions", entry))
    }
    writeFileSync(join(overlay, oracleReceiptRelPath), oracleReceiptJson)
    writeFileSync(join(overlay, admissionRecordRelPath), admissionRecordJson)
    writeFileSync(join(overlay, "patch-obligations/versions/2.1.358.json"), ledgerJson)
    mkdirSync(join(overlay, linuxDirectory), { recursive: true })
    writeFileSync(
      join(overlay, linuxDirectory, "receipt.json"),
      `${JSON.stringify(
        {
          version: LINUX_VERSION,
          platform: LINUX_PLATFORM,
          releaseEligible: false,
          inputHash: linuxInputHash,
          aotEdits,
          hashes,
          patches,
        },
        null,
        2,
      )}\n`,
    )
    const derived = deriveAotAdmissionFromReceipt(join(linuxDirectory, "receipt.json"), {
      root: overlay,
      sourceCommit: gitHead,
    })
    assert(
      derived.releaseEligible && derived.errors.length === 0,
      `self-verification failed:\n${derived.errors.join("\n")}`,
    )
  } finally {
    rmSync(overlay, { recursive: true, force: true })
  }

  writeFileSync(join(root, oracleReceiptRelPath), oracleReceiptJson)
  writeFileSync(join(root, admissionRecordRelPath), admissionRecordJson)
  writeFileSync(join(root, "patch-obligations/versions/2.1.358.json"), ledgerJson)
  return {
    decidedBy,
    sourceCommit: gitHead,
    sourceTreeSha256,
    admissionRecordPath: admissionRecordRelPath,
    oracleReceiptPath: oracleReceiptRelPath,
  }
}

async function main(): Promise<number> {
  const program = createCommand("Linux x64 2.1.358 ADR-0007 oracle evidence and Commit-B maintainer admission tool")
  program
    .command("evidence")
    .description("Run the 6 Linux AOT oracle suites and write a callback-backed schema-2 PatchEvidenceReceipt")
    .option("--output <path>", "output JSON path", "dist/patch-obligation-evidence/2.1.358/linux-x64-aot.json")
    .option("--source-commit <sha>", "assert clean git HEAD matches expected 40-char commit SHA")
    .action((opts: { output: string; sourceCommit?: string }) => {
      const receipt = runLinuxOracleEvidence({
        outputPath: opts.output,
        ...(opts.sourceCommit ? { sourceCommit: opts.sourceCommit } : {}),
      })
      console.log(
        `wrote ${opts.output} (${receipt.executedOracleIds.length} executed Linux oracles, commit ${receipt.sourceCommit})`,
      )
    })

  program
    .command("apply-approved")
    .description(
      "Maintainer-only Commit-B step: bind a verified Linux PatchEvidenceReceipt into dedicated schema-2 admission files",
    )
    .requiredOption("--decided-by <maintainer>", "sole maintainer identity (ADR-0007)")
    .option(
      "--oracle-receipt-in <path>",
      "verified Linux PatchEvidenceReceipt JSON",
      "dist/patch-obligation-evidence/2.1.358/linux-x64-aot.json",
    )
    .option("--date <yyyy-mm-dd>", "admission record date (YYYY-MM-DD)")
    .option("--admission-record-out <path>", "dedicated repo-relative admission record path")
    .option("--oracle-receipt-out <path>", "dedicated repo-relative oracle receipt path")
    .action(
      (opts: {
        decidedBy: string
        oracleReceiptIn: string
        date?: string
        admissionRecordOut?: string
        oracleReceiptOut?: string
      }) => {
        const raw = JSON.parse(readFileSync(resolve(DEFAULT_ROOT, opts.oracleReceiptIn), "utf8")) as unknown
        const parsedReceipt = parsePatchEvidenceReceipt(raw, opts.oracleReceiptIn)
        const applied = applyApprovedLinuxAdmission({
          decidedBy: opts.decidedBy,
          oracleReceipt: parsedReceipt,
          ...(opts.date ? { date: opts.date } : {}),
          ...(opts.admissionRecordOut ? { admissionRecordRelPath: opts.admissionRecordOut } : {}),
          ...(opts.oracleReceiptOut ? { oracleReceiptRelPath: opts.oracleReceiptOut } : {}),
        })
        console.log(JSON.stringify(applied, null, 2))
      },
    )

  await program.parseAsync(process.argv.slice(2), { from: "user" })
  return 0
}

if (import.meta.main) runCli(main)
