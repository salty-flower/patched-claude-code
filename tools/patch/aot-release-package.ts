#!/usr/bin/env bun
// Build, verify, and package the pinned AOT target artifact.

import { createHash, randomUUID } from "node:crypto"
import {
  chmodSync,
  closeSync,
  createWriteStream,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readdirSync,
  readFileSync,
  readSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join, resolve } from "node:path"
import { Readable } from "node:stream"
import { pipeline } from "node:stream/promises"
import { createGzip } from "node:zlib"
import { createCommand, runCli } from "../lib/cli"
import {
  loadAotMaintainerAdmissionRecord,
  loadPatchObligationLedger,
  loadPatchObligationRegistry,
  OBLIGATION_PLATFORMS,
  type ObligationPlatform,
  obligationKey,
  resolveGitHeadCommit,
  resolveLedgerAotAdmissionBinding,
} from "../lib/patch-obligations"
import { directNativeBinaryUrl } from "../lib/upstream-channels"
import { type AotTargetLockfile, selectTargetEdits } from "./aot/target"
import { deriveAotAdmission, deriveAotAdmissionFromReceipt } from "./aot-admission"
import { target as darwinTarget } from "./aot-darwin"
import { target as defaultTarget } from "./aot-linux"
import {
  type AotManifestFeature,
  composeTargetPreloadSource,
  packageSources,
  validateAotReceiptFeatures,
} from "./aot-package"

const ROOT = process.env.PATCHED_CC_ROOT ?? join(import.meta.dir, "..", "..")
const TARGETS_BY_PLATFORM: Record<ObligationPlatform, { target: AotTargetLockfile; toolPath: string }> = {
  "linux-x64": { target: defaultTarget, toolPath: join(import.meta.dir, "aot-linux.ts") },
  "darwin-arm64": { target: darwinTarget, toolPath: join(import.meta.dir, "aot-darwin.ts") },
}
const TARGET = defaultTarget
export const AOT_VERSION = TARGET.version
export const AOT_PLATFORM: ObligationPlatform = "linux-x64"
export const RELEASE_NAME = "patched-claude-code"
const ALLOWED_EXISTING_ROOT_FILES = ["claude.probe"]
const CHUNK_SIZE = 1024 * 1024
const TAR_BLOCK = 512

function resolvePlatformConfig(platform: ObligationPlatform = AOT_PLATFORM) {
  const entry = TARGETS_BY_PLATFORM[platform]
  if (!entry) throw new Error(`unsupported AOT target platform: ${String(platform)}`)
  if (entry.target.platform !== platform) {
    throw new Error(
      `AOT target lockfile platform mismatch: requested ${platform}, loaded ${String(entry.target.platform)}`,
    )
  }
  return {
    target: entry.target,
    toolPath: entry.toolPath,
    defaultStock: resolve(ROOT, entry.target.stock.path),
    defaultOutDir: join(ROOT, "dist", "aot", "package", entry.target.version, entry.target.platform),
  }
}

export function assertRequestedPlatformMatchesTargetAndReceipt(
  requestedPlatform: ObligationPlatform,
  target: Pick<AotTargetLockfile, "platform">,
  receipt?: Pick<Receipt, "platform">,
): void {
  if (target.platform !== requestedPlatform) {
    throw new Error(
      `AOT packaging platform mismatch: requested ${requestedPlatform}, target lockfile declares ${String(target.platform)}`,
    )
  }
  if (receipt !== undefined && receipt.platform !== requestedPlatform) {
    throw new Error(
      `AOT packaging platform mismatch: requested ${requestedPlatform}, receipt declares ${String(receipt.platform)}`,
    )
  }
}

type AotEdit = {
  name: string
  fileOffset: number
  original: string
  patched: string
}

type AotPatch = AotManifestFeature

type Receipt = {
  version: string
  platform: string
  releaseEligible: boolean
  inputHash: string
  aotEdits: AotEdit[]
  hashes: Record<string, string>
  patches: AotPatch[]
}

type HashDescriptor = {
  file: string
  bytes: number
  sha256: string
  sha256Hex: string
}

type PayloadFacts = {
  receipt: Receipt
  receiptFile: HashDescriptor
  executable: HashDescriptor
  mods: HashDescriptor[]
  files: string[]
  directories: string[]
}

type Args = {
  version: string
  platform: ObligationPlatform
  releaseId: string
  stock: string
  buildDir?: string
  outDir: string
  experimental: boolean
  releaseTag: string | null
  sourceCommit: string | null
}

type Options = {
  version?: string
  platform?: string
  releaseId?: string
  stock?: string
  buildDir?: string
  outDir?: string
  experimental?: boolean
  releaseTag?: string
  sourceCommit?: string
}

type TarEntry = {
  path: string
  type: "file" | "directory"
  mode: number
  size: number
  source?: string
  data?: Buffer
}

export type ArtifactHash = {
  hex: string
  sri: string
}

export function parseArgs(argv: string[]): Args {
  const program = createCommand("aot-release-package")
    .argument("[version]", "target version (only 2.1.347 is supported)")
    .argument("[release-id]", "patch release id")
    .option("--version <ver>", "target version")
    .option("--platform <platform>", "target platform (linux-x64 or darwin-arm64)", AOT_PLATFORM)
    .option("--release-id <id>", "patch release id")
    .option("--stock <path>", "pinned stock native binary path")
    .option("--build-dir <dir>", "existing AOT build directory to verify against a fresh pinned rebuild")
    .option("--out-dir <dir>", "packaged artifact output directory")
    .option("--experimental", "allow releaseEligible=false and mark the output experimental", false)
    .option("--release-tag <tag>", "release tag bound into the manifest")
    .option("--source-commit <sha>", "git commit SHA bound into the manifest")
    .parse(argv, { from: "user" })

  const options = program.opts<Options>()
  const [positionalVersion, positionalReleaseId, ...extra] = program.args
  if (extra.length > 0) throw new Error(`unexpected arguments: ${extra.join(" ")}`)
  if (options.version && positionalVersion && options.version !== positionalVersion) {
    throw new Error(`conflicting version arguments: ${options.version} and ${positionalVersion}`)
  }
  if (options.releaseId && positionalReleaseId && options.releaseId !== positionalReleaseId) {
    throw new Error(`conflicting release id arguments: ${options.releaseId} and ${positionalReleaseId}`)
  }
  const platformCandidate = options.platform ?? AOT_PLATFORM
  if (!OBLIGATION_PLATFORMS.includes(platformCandidate as ObligationPlatform)) {
    throw new Error(`unsupported AOT target platform: ${platformCandidate}`)
  }
  const platform = platformCandidate as ObligationPlatform
  const version = options.version ?? positionalVersion ?? AOT_VERSION
  const releaseId = options.releaseId ?? positionalReleaseId ?? "patch.local"
  validateCoordinates(version, releaseId, platform)
  const releaseTag = options.releaseTag ?? null
  const sourceCommit = options.sourceCommit ?? null
  validateReleaseMetadata({
    version,
    platform,
    releaseId,
    releaseTag,
    sourceCommit,
    experimental: options.experimental === true,
  })
  const platformCfg = resolvePlatformConfig(platform)
  const stock = resolve(options.stock ?? platformCfg.defaultStock)
  const outDir = resolve(options.outDir ?? platformCfg.defaultOutDir)
  const buildDir = options.buildDir === undefined ? undefined : resolve(options.buildDir)
  return {
    version,
    platform,
    releaseId,
    stock,
    ...(buildDir === undefined ? {} : { buildDir }),
    outDir,
    experimental: options.experimental === true,
    releaseTag,
    sourceCommit,
  }
}

export function validateCoordinates(
  version: string,
  releaseId: string,
  platform: ObligationPlatform = AOT_PLATFORM,
): void {
  const { target } = resolvePlatformConfig(platform)
  if (version !== target.version) {
    throw new Error(
      `unsupported AOT target version: ${version}; only ${target.version} ${target.platform} is supported`,
    )
  }
  if (
    releaseId.length === 0 ||
    releaseId.length > 64 ||
    releaseId.includes("..") ||
    !/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(releaseId)
  ) {
    throw new Error(`invalid release id: ${releaseId}`)
  }
}

export const RELEASE_BOUND_ID_RE = /^patch\.[0-9]+$/

const FORMAL_DUAL_TAG_RE = /^aot-claude-code-([0-9]+\.[0-9]+\.[0-9]+)-(patch\.[0-9]+)$/
const SINGLE_PLATFORM_TAG_RE = /^aot-claude-code-([0-9]+\.[0-9]+\.[0-9]+)-(linux-x64|darwin-arm64)-(patch\.[0-9]+)$/

export type ParsedAotReleaseTag =
  | { channel: "formal"; version: string; releaseId: string }
  | { channel: "prerelease"; version: string; platform: ObligationPlatform; releaseId: string }

export function parseAotReleaseTag(tag: string): ParsedAotReleaseTag | null {
  const dual = FORMAL_DUAL_TAG_RE.exec(tag)
  if (dual) {
    return { channel: "formal", version: dual[1] as string, releaseId: dual[2] as string }
  }
  const single = SINGLE_PLATFORM_TAG_RE.exec(tag)
  if (single) {
    return {
      channel: "prerelease",
      version: single[1] as string,
      platform: single[2] as ObligationPlatform,
      releaseId: single[3] as string,
    }
  }
  return null
}

export function dualPlatformReleaseTag(version: string, releaseId: string): string {
  return `aot-claude-code-${version}-${releaseId}`
}

export function singlePlatformReleaseTag(version: string, platform: ObligationPlatform, releaseId: string): string {
  return `aot-claude-code-${version}-${platform}-${releaseId}`
}

export function isFormalDualPlatformReleaseTag(version: string, releaseId: string, releaseTag: string | null): boolean {
  if (releaseTag === null || !RELEASE_BOUND_ID_RE.test(releaseId)) return false
  const parsed = parseAotReleaseTag(releaseTag)
  return parsed !== null && parsed.channel === "formal" && parsed.version === version && parsed.releaseId === releaseId
}

export function validateReleaseMetadata(input: {
  version: string
  platform?: ObligationPlatform
  releaseId: string
  releaseTag: string | null
  sourceCommit: string | null
  experimental: boolean
}): void {
  const { version, releaseId, releaseTag, sourceCommit, experimental } = input
  const platform = input.platform ?? AOT_PLATFORM
  if ((releaseTag === null) !== (sourceCommit === null)) {
    throw new Error("--release-tag and --source-commit must be provided together")
  }
  if (releaseTag === null || sourceCommit === null) return
  if (experimental) {
    throw new Error("--release-tag and --source-commit are not allowed with --experimental")
  }
  if (!RELEASE_BOUND_ID_RE.test(releaseId)) {
    throw new Error(`release-bound packaging requires release id matching patch.<n>, got: ${releaseId}`)
  }
  const expectedDualTag = dualPlatformReleaseTag(version, releaseId)
  const expectedSingleTag = singlePlatformReleaseTag(version, platform, releaseId)
  const parsed = parseAotReleaseTag(releaseTag)
  if (
    parsed === null ||
    parsed.version !== version ||
    parsed.releaseId !== releaseId ||
    (parsed.channel === "prerelease" && parsed.platform !== platform)
  ) {
    throw new Error(`release tag must match ${expectedDualTag} or ${expectedSingleTag}: ${releaseTag}`)
  }
  if (!/^[0-9a-f]{40}$/.test(sourceCommit)) {
    throw new Error(`invalid source commit SHA: ${sourceCommit}`)
  }
}

export function assertFormalDualPlatformReleaseEligible(options: {
  root?: string
  version: string
  sourceCommit?: string
}): void {
  const root = options.root ?? ROOT
  const registry = loadPatchObligationRegistry(root)
  const ledger = loadPatchObligationLedger(root, options.version)
  const knownObligationIds = new Set(registry.obligations.map(obligationKey))
  const { files, patches } = packageSources(undefined, { repoRoot: root, knownObligationIds })

  for (const platform of OBLIGATION_PLATFORMS) {
    const binding = resolveLedgerAotAdmissionBinding(ledger, platform)
    if (!binding) {
      throw new Error(
        `AOT formal dual-platform packaging blocked: missing ${platform} admission binding in patch-obligations/versions/${options.version}.json`,
      )
    }
    const loaded = loadAotMaintainerAdmissionRecord(root, binding.path, binding.sha256)
    const platformTarget = resolvePlatformConfig(platform).target
    const composedPreload = composeTargetPreloadSource(files, platformTarget.preload, { repoRoot: root })
    if (!composedPreload) {
      throw new Error(`AOT formal dual-platform packaging blocked: missing composed preload for ${platform}`)
    }
    const hashes: Record<string, string> = {
      [platformTarget.output.binaryName]: loaded.record.preAdmissionArtifact.executableSha256,
    }
    for (const [fKey, fBytes] of files) {
      hashes[fKey] = sha256Buffer(fKey === platformTarget.preload.sourceFile ? composedPreload : fBytes).hex
    }
    const report = deriveAotAdmission({
      root,
      version: options.version,
      platform,
      inputHash: platformTarget.stock.sha256,
      executableSha256: loaded.record.preAdmissionArtifact.executableSha256,
      aotEdits: selectTargetEdits(platformTarget, false),
      hashes,
      patches,
      ...(options.sourceCommit ? { sourceCommit: options.sourceCommit } : {}),
      registry,
      ledger,
      manifestFeatures: patches,
    })
    if (!report.releaseEligible || report.errors.length > 0) {
      throw new Error(
        `AOT formal dual-platform packaging blocked: ${platform} ${options.version} is not release-eligible:\n${report.errors.map((error) => `- ${error}`).join("\n")}`,
      )
    }
  }
}

export function artifactBaseName(
  version: string,
  releaseId: string,
  experimental: boolean,
  platform: ObligationPlatform = AOT_PLATFORM,
): string {
  const base = `${RELEASE_NAME}-${version}-${platform}-${releaseId}`
  return experimental ? `${base}-experimental` : base
}

export function assertAotPackagingAdmission(
  receipt: Pick<Receipt, "releaseEligible"> | { releaseEligible?: unknown },
  experimental: boolean,
): void {
  const eligible = receipt.releaseEligible
  if (typeof eligible !== "boolean") {
    throw new Error("AOT packaging blocked: receipt.releaseEligible is not a boolean")
  }
  if (eligible) return
  if (!experimental) {
    throw new Error(
      "AOT packaging blocked: receipt.releaseEligible is false (ADR-0014 host privacy admission is not satisfied). Release packaging is fail-closed; pass --experimental to write an explicitly experimental local artifact.",
    )
  }
}

function sha256Buffer(data: Buffer | string): ArtifactHash {
  const digest = createHash("sha256").update(data).digest()
  return { hex: digest.toString("hex"), sri: `sha256-${digest.toString("base64")}` }
}

function sriForHex(hex: string): string {
  return `sha256-${Buffer.from(hex, "hex").toString("base64")}`
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

async function* readFileChunks(path: string): AsyncGenerator<Buffer> {
  const fd = openSync(path, "r")
  try {
    const buffer = Buffer.allocUnsafe(CHUNK_SIZE)
    while (true) {
      const bytesRead = readSync(fd, buffer, 0, CHUNK_SIZE, null)
      if (bytesRead === 0) break
      yield Buffer.from(buffer.subarray(0, bytesRead))
    }
  } finally {
    closeSync(fd)
  }
}

async function hashFile(path: string): Promise<{ bytes: number; hex: string; sri: string }> {
  const hash = createHash("sha256")
  let bytes = 0
  for await (const chunk of readFileChunks(path)) {
    hash.update(chunk)
    bytes += chunk.length
  }
  const digest = hash.digest()
  return { bytes, hex: digest.toString("hex"), sri: `sha256-${digest.toString("base64")}` }
}

async function ensurePinnedStock(
  stockPath: string,
  target: AotTargetLockfile,
  defaultStock: string,
): Promise<{ bytes: number; sha256Hex: string }> {
  if (!existsSync(stockPath)) {
    if (resolve(stockPath) !== defaultStock) {
      throw new Error(`pinned stock missing: ${stockPath}`)
    }
    const url = directNativeBinaryUrl(target.version, target.platform, target.stock.binaryName)
    const response = await fetch(url)
    if (!response.ok) throw new Error(`stock download failed: ${response.status} ${url}`)
    const bytes = Buffer.from(await response.arrayBuffer())
    const digest = sha256Buffer(bytes)
    if (digest.hex !== target.stock.sha256) {
      throw new Error(`stock SHA-256 mismatch: expected ${target.stock.sha256}, got ${digest.hex}`)
    }
    mkdirSync(dirname(stockPath), { recursive: true })
    try {
      writeFileSync(stockPath, bytes, { flag: "wx", mode: 0o644 })
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error
    }
  }
  const hash = await hashFile(stockPath)
  if (hash.hex !== target.stock.sha256) {
    throw new Error(`stock SHA-256 mismatch: ${stockPath} has ${hash.hex}, expected ${target.stock.sha256}`)
  }
  return { bytes: hash.bytes, sha256Hex: hash.hex }
}

function runAotTool(toolPath: string, mode: "build" | "verify", stockPath: string, cwd: string): void {
  const result = Bun.spawnSync([process.execPath, toolPath, mode, stockPath], {
    cwd,
    stdout: "pipe",
    stderr: "pipe",
  })
  if (result.exitCode !== 0) {
    const output = [result.stderr.toString().trim(), result.stdout.toString().trim()].filter(Boolean).join("\n")
    throw new Error(`aot ${mode} failed (exit ${result.exitCode}): ${output}`)
  }
}

function inspectDirectory(rootDir: string): { directories: string[]; files: string[] } {
  const directories: string[] = []
  const files: string[] = []
  const visit = (relativePath: string): void => {
    const absolutePath = relativePath ? join(rootDir, relativePath) : rootDir
    for (const name of readdirSync(absolutePath).sort()) {
      const child = relativePath ? `${relativePath}/${name}` : name
      const stat = lstatSync(join(rootDir, child))
      if (stat.isDirectory()) {
        directories.push(child)
        visit(child)
      } else if (stat.isFile()) {
        files.push(child)
      } else {
        throw new Error(`AOT build drift: unexpected non-file entry ${child} in ${rootDir}`)
      }
    }
  }
  visit("")
  return { directories: directories.sort(), files: files.sort() }
}

function validateReceipt(value: unknown, target: AotTargetLockfile): Receipt {
  if (!isRecord(value)) throw new Error("invalid AOT receipt: expected an object")
  if (value.version !== target.version) throw new Error(`invalid AOT receipt version: ${String(value.version)}`)
  if (value.platform !== target.platform) throw new Error(`invalid AOT receipt platform: ${String(value.platform)}`)
  if (typeof value.releaseEligible !== "boolean") {
    throw new Error("invalid AOT receipt releaseEligible: expected boolean")
  }
  if (value.inputHash !== target.stock.sha256) throw new Error("invalid AOT receipt inputHash")
  if (!isRecord(value.hashes)) throw new Error("invalid AOT receipt hashes")
  for (const [path, hash] of Object.entries(value.hashes)) {
    if (typeof hash !== "string" || !/^[0-9a-f]{64}$/.test(hash)) {
      throw new Error(`invalid AOT receipt hash for ${path}`)
    }
  }
  if (typeof value.hashes.claude !== "string") throw new Error("invalid AOT receipt: missing claude hash")
  if (typeof value.hashes["anti-trace.js"] !== "string") {
    throw new Error("invalid AOT receipt: missing anti-trace.js hash")
  }
  if (!Array.isArray(value.aotEdits) || value.aotEdits.length === 0) {
    throw new Error("invalid AOT receipt aotEdits")
  }
  for (const edit of value.aotEdits) {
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
      throw new Error("invalid AOT receipt aotEdits entry")
    }
  }
  if (!Array.isArray(value.patches) || value.patches.length === 0) {
    throw new Error("invalid AOT receipt patches")
  }
  const validatedPatches = validateAotReceiptFeatures(value.patches, value.hashes as Record<string, string>)
  return { ...(value as unknown as Receipt), patches: validatedPatches }
}

async function inspectPayload(
  buildDir: string,
  allowRootExtras: string[],
  target: AotTargetLockfile,
): Promise<PayloadFacts> {
  if (!existsSync(buildDir) || !lstatSync(buildDir).isDirectory()) {
    throw new Error(`AOT build directory missing: ${buildDir}`)
  }
  const inventory = inspectDirectory(buildDir)
  const receiptPath = join(buildDir, "receipt.json")
  if (!existsSync(receiptPath) || !lstatSync(receiptPath).isFile()) {
    throw new Error(`AOT build drift: missing receipt.json in ${buildDir}`)
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(readFileSync(receiptPath, "utf8"))
  } catch (error) {
    throw new Error(`invalid AOT receipt JSON: ${receiptPath}`, { cause: error })
  }
  const receipt = validateReceipt(parsed, target)
  for (const key of Object.keys(receipt.hashes).sort()) {
    if (key !== "claude" && key !== "anti-trace.js" && !key.startsWith("mods/")) {
      throw new Error(`AOT build drift: unexpected receipt hash entry ${key}`)
    }
  }
  const modKeys = Object.keys(receipt.hashes)
    .filter((key) => key.startsWith("mods/"))
    .sort()
  const expectedFiles = ["claude", "receipt.json", ...modKeys].sort()
  const expectedSet = new Set(expectedFiles)
  const allowedExtras = new Set(allowRootExtras)
  const unexpectedFiles = inventory.files.filter((file) => !expectedSet.has(file) && !allowedExtras.has(file))
  if (unexpectedFiles.length > 0) {
    throw new Error(`AOT build drift: unexpected file ${unexpectedFiles[0]} in ${buildDir}`)
  }
  const missingFiles = expectedFiles.filter((file) => !inventory.files.includes(file))
  if (missingFiles.length > 0) {
    throw new Error(`AOT build drift: missing file ${missingFiles[0]} in ${buildDir}`)
  }
  const expectedDirectories = new Set<string>()
  for (const file of expectedFiles) {
    let index = file.lastIndexOf("/")
    while (index > 0) {
      expectedDirectories.add(file.slice(0, index))
      index = file.lastIndexOf("/", index - 1)
    }
  }
  const unexpectedDirectories = inventory.directories.filter((dir) => !expectedDirectories.has(dir))
  if (unexpectedDirectories.length > 0) {
    throw new Error(`AOT build drift: unexpected directory ${unexpectedDirectories[0]} in ${buildDir}`)
  }

  const executablePath = join(buildDir, "claude")
  const executableStat = lstatSync(executablePath)
  if ((executableStat.mode & 0o111) === 0) {
    throw new Error(`AOT build drift: executable lacks execute mode in ${buildDir}`)
  }
  const executableHash = await hashFile(executablePath)
  if (executableHash.hex !== receipt.hashes.claude) {
    throw new Error(`AOT build drift: executable hash does not match receipt in ${buildDir}`)
  }

  const mods: HashDescriptor[] = []
  for (const file of modKeys) {
    const path = join(buildDir, file)
    const hash = await hashFile(path)
    if (hash.hex !== receipt.hashes[file]) {
      throw new Error(`AOT build drift: ${file} hash does not match receipt in ${buildDir}`)
    }
    mods.push({ file, bytes: hash.bytes, sha256: hash.sri, sha256Hex: hash.hex })
  }
  const receiptHash = await hashFile(receiptPath)
  return {
    receipt,
    receiptFile: {
      file: "receipt.json",
      bytes: receiptHash.bytes,
      sha256: receiptHash.sri,
      sha256Hex: receiptHash.hex,
    },
    executable: {
      file: "claude",
      bytes: executableHash.bytes,
      sha256: executableHash.sri,
      sha256Hex: executableHash.hex,
    },
    mods,
    files: expectedFiles,
    directories: [...expectedDirectories].sort(),
  }
}

function assertNoBuildDrift(existing: PayloadFacts, fresh: PayloadFacts, buildDir: string): void {
  if (
    existing.receiptFile.bytes !== fresh.receiptFile.bytes ||
    existing.receiptFile.sha256Hex !== fresh.receiptFile.sha256Hex
  ) {
    throw new Error(`AOT build drift: receipt.json differs from pinned-stock rebuild in ${buildDir}`)
  }
  if (
    existing.executable.bytes !== fresh.executable.bytes ||
    existing.executable.sha256Hex !== fresh.executable.sha256Hex
  ) {
    throw new Error(`AOT build drift: claude differs from pinned-stock rebuild in ${buildDir}`)
  }
  if (existing.mods.length !== fresh.mods.length) {
    throw new Error(`AOT build drift: mods inventory differs from pinned-stock rebuild in ${buildDir}`)
  }
  for (let index = 0; index < existing.mods.length; index++) {
    const left = existing.mods[index]
    const right = fresh.mods[index]
    if (
      !left ||
      !right ||
      left.file !== right.file ||
      left.bytes !== right.bytes ||
      left.sha256Hex !== right.sha256Hex
    ) {
      throw new Error(
        `AOT build drift: ${left?.file ?? right?.file ?? "mods"} differs from pinned-stock rebuild in ${buildDir}`,
      )
    }
  }
}

function createPayloadManifest(
  facts: PayloadFacts,
  args: Args,
  target: AotTargetLockfile,
  stockBytes: number,
): Record<string, unknown> {
  const hashes: Record<string, string> = {
    claude: facts.executable.sha256Hex,
    "receipt.json": facts.receiptFile.sha256Hex,
  }
  for (const mod of facts.mods) hashes[mod.file] = mod.sha256Hex
  const sortedHashes = Object.fromEntries(
    Object.keys(hashes)
      .sort()
      .map((key) => [key, hashes[key]]),
  )
  return {
    schema: 1,
    name: RELEASE_NAME,
    kind: "aot-private-artifact",
    version: args.version,
    platform: args.platform,
    releaseId: args.releaseId,
    artifactBase: artifactBaseName(args.version, args.releaseId, args.experimental, args.platform),
    experimental: args.experimental,
    releaseEligible: facts.receipt.releaseEligible,
    releaseTag: args.releaseTag,
    sourceCommit: args.sourceCommit,
    admission: args.experimental ? "experimental-local-only" : "release-eligible",
    stockInputHash: target.stock.sha256,
    stock: {
      version: args.version,
      platform: args.platform,
      bytes: stockBytes,
      sha256: sriForHex(target.stock.sha256),
      sha256Hex: target.stock.sha256,
    },
    receipt: {
      file: "receipt.json",
      bytes: facts.receiptFile.bytes,
      sha256: facts.receiptFile.sha256,
      sha256Hex: facts.receiptFile.sha256Hex,
      releaseEligible: facts.receipt.releaseEligible,
      inputHash: facts.receipt.inputHash,
    },
    executable: {
      file: "claude",
      bytes: facts.executable.bytes,
      sha256: facts.executable.sha256,
      sha256Hex: facts.executable.sha256Hex,
    },
    mods: {
      directory: "mods",
      files: facts.mods.map(({ file, bytes, sha256, sha256Hex }) => ({ file, bytes, sha256, sha256Hex })),
    },
    hashes: sortedHashes,
    aotEdits: facts.receipt.aotEdits,
    patches: facts.receipt.patches,
  }
}

function splitUstarPath(path: string): { name: string; prefix: string } {
  const bytes = Buffer.from(path, "utf8")
  if (bytes.length <= 100) return { name: path, prefix: "" }
  for (let index = bytes.length - 1; index >= 0; index--) {
    if (bytes[index] !== 0x2f) continue
    const prefix = bytes.subarray(0, index).toString("utf8")
    const name = bytes.subarray(index + 1).toString("utf8")
    if (name.length > 0 && Buffer.byteLength(prefix) <= 155 && Buffer.byteLength(name) <= 100) {
      return { name, prefix }
    }
  }
  throw new Error(`tar path cannot be represented in ustar format: ${path}`)
}

function writeTarField(buffer: Buffer, offset: number, length: number, value: string): void {
  const bytes = Buffer.from(value, "utf8")
  if (bytes.length > length) throw new Error(`tar header field overflow: ${value}`)
  bytes.copy(buffer, offset)
}

function writeTarOctal(buffer: Buffer, offset: number, length: number, value: number): void {
  if (!Number.isSafeInteger(value) || value < 0) throw new Error(`invalid tar octal value: ${value}`)
  const text = value.toString(8).padStart(length - 1, "0")
  if (text.length > length - 1) throw new Error(`tar octal field overflow: ${value}`)
  writeTarField(buffer, offset, length - 1, text)
  buffer[offset + length - 1] = 0
}

function tarHeader(path: string, mode: number, size: number, typeflag: "0" | "5"): Buffer {
  const header = Buffer.alloc(TAR_BLOCK)
  const { name, prefix } = splitUstarPath(path)
  writeTarField(header, 0, 100, name)
  writeTarOctal(header, 100, 8, mode)
  writeTarOctal(header, 108, 8, 0)
  writeTarOctal(header, 116, 8, 0)
  writeTarOctal(header, 124, 12, size)
  writeTarOctal(header, 136, 12, 0)
  header.fill(0x20, 148, 156)
  writeTarField(header, 156, 1, typeflag)
  writeTarField(header, 257, 6, "ustar\0")
  writeTarField(header, 263, 2, "00")
  writeTarOctal(header, 329, 8, 0)
  writeTarOctal(header, 337, 8, 0)
  writeTarField(header, 345, 155, prefix)
  let checksum = 0
  for (const byte of header) checksum += byte
  writeTarField(header, 148, 6, checksum.toString(8).padStart(6, "0"))
  header[154] = 0
  header[155] = 0x20
  return header
}

async function* tarChunks(entries: TarEntry[]): AsyncGenerator<Buffer> {
  for (const entry of entries) {
    yield tarHeader(entry.path, entry.mode, entry.size, entry.type === "directory" ? "5" : "0")
    if (entry.type === "directory") continue
    if (entry.data) {
      yield entry.data
    } else if (entry.source) {
      let remaining = entry.size
      for await (const chunk of readFileChunks(entry.source)) {
        if (chunk.length > remaining) throw new Error(`tar source grew while packaging: ${entry.source}`)
        remaining -= chunk.length
        yield chunk
      }
      if (remaining !== 0) throw new Error(`tar source changed size while packaging: ${entry.source}`)
    } else {
      throw new Error(`tar file entry has no content: ${entry.path}`)
    }
    const padding = (TAR_BLOCK - (entry.size % TAR_BLOCK)) % TAR_BLOCK
    if (padding > 0) yield Buffer.alloc(padding)
  }
  yield Buffer.alloc(TAR_BLOCK * 2)
}

async function publishArchive(path: string, entries: TarEntry[]): Promise<{ bytes: number; hex: string; sri: string }> {
  mkdirSync(dirname(path), { recursive: true })
  const temporary = `${path}.${randomUUID()}.tmp`
  try {
    await pipeline(
      Readable.from(tarChunks(entries)),
      createGzip({ level: 6 }),
      createWriteStream(temporary, { flags: "wx", mode: 0o600 }),
    )
    const archiveHash = await hashFile(temporary)
    if (existsSync(path) && lstatSync(path).isFile()) {
      const existing = lstatSync(path)
      if (existing.size === archiveHash.bytes) {
        const existingHash = await hashFile(path)
        if (existingHash.hex === archiveHash.hex) {
          chmodSync(path, 0o644)
          rmSync(temporary, { force: true })
          return archiveHash
        }
      }
    }
    chmodSync(temporary, 0o644)
    renameSync(temporary, path)
    return archiveHash
  } catch (error) {
    rmSync(temporary, { force: true })
    throw error
  }
}

function publishText(path: string, bytes: Buffer): void {
  if (existsSync(path) && lstatSync(path).isFile() && readFileSync(path).equals(bytes)) {
    chmodSync(path, 0o644)
    return
  }
  mkdirSync(dirname(path), { recursive: true })
  const temporary = `${path}.${randomUUID()}.tmp`
  try {
    writeFileSync(temporary, bytes, { flag: "wx", mode: 0o600 })
    chmodSync(temporary, 0o644)
    renameSync(temporary, path)
  } catch (error) {
    rmSync(temporary, { force: true })
    throw error
  }
}

async function packageArtifact(args: Args): Promise<{
  artifact: string
  manifest: string
  sha256File: string
  archive: ArtifactHash
  experimental: boolean
}> {
  const { target, toolPath, defaultStock } = resolvePlatformConfig(args.platform)
  assertRequestedPlatformMatchesTargetAndReceipt(args.platform, target)
  if (process.platform !== target.os || process.arch !== target.arch) {
    throw new Error(
      `unsupported AOT host platform: ${process.platform}-${process.arch}; only ${target.os}-${target.arch} (${target.platform}) is supported`,
    )
  }
  const stock = await ensurePinnedStock(args.stock, target, defaultStock)
  const temporaryBuild = mkdtempSync(join(tmpdir(), "patched-claude-code-aot-package-"))
  try {
    runAotTool(toolPath, "build", args.stock, temporaryBuild)
    runAotTool(toolPath, "verify", args.stock, temporaryBuild)
    const freshBuildDir = join(temporaryBuild, target.output.directory)
    const freshFacts = await inspectPayload(freshBuildDir, [], target)
    assertRequestedPlatformMatchesTargetAndReceipt(args.platform, target, freshFacts.receipt)

    const existingBuildDir = args.buildDir ?? resolve(ROOT, target.output.directory)
    if (args.buildDir !== undefined || existsSync(existingBuildDir)) {
      const existingFacts = await inspectPayload(existingBuildDir, ALLOWED_EXISTING_ROOT_FILES, target)
      assertRequestedPlatformMatchesTargetAndReceipt(args.platform, target, existingFacts.receipt)
      assertNoBuildDrift(existingFacts, freshFacts, existingBuildDir)
    }

    assertAotPackagingAdmission(freshFacts.receipt, args.experimental)
    if (!args.experimental) {
      const candidateCommit = args.sourceCommit ?? resolveGitHeadCommit(ROOT) ?? undefined
      const admissionReport = deriveAotAdmissionFromReceipt(join(freshBuildDir, "receipt.json"), {
        root: ROOT,
        ...(candidateCommit ? { sourceCommit: candidateCommit } : {}),
      })
      if (!admissionReport.releaseEligible) {
        throw new Error(
          `AOT packaging blocked: admission verification failed for ${args.platform} ${args.version}:\n${admissionReport.errors.map((error) => `- ${error}`).join("\n")}`,
        )
      }
      if (isFormalDualPlatformReleaseTag(args.version, args.releaseId, args.releaseTag)) {
        assertFormalDualPlatformReleaseEligible({
          root: ROOT,
          version: args.version,
          ...(candidateCommit ? { sourceCommit: candidateCommit } : {}),
        })
      }
    }

    const baseName = artifactBaseName(args.version, args.releaseId, args.experimental, args.platform)
    const insideManifest = createPayloadManifest(freshFacts, args, target, stock.bytes)
    const insideManifestBytes = Buffer.from(`${JSON.stringify(insideManifest, null, 2)}\n`)

    const sizeByFile = new Map<string, number>([
      ["claude", freshFacts.executable.bytes],
      ["receipt.json", freshFacts.receiptFile.bytes],
      ...freshFacts.mods.map((mod): [string, number] => [mod.file, mod.bytes]),
    ])
    const entries: TarEntry[] = [
      { path: `${baseName}/`, type: "directory", mode: 0o755, size: 0 },
      ...freshFacts.directories.map(
        (directory): TarEntry => ({
          path: `${baseName}/${directory}/`,
          type: "directory",
          mode: 0o755,
          size: 0,
        }),
      ),
      ...freshFacts.files.map((file): TarEntry => {
        const size = sizeByFile.get(file)
        if (size === undefined) throw new Error(`missing payload size for ${file}`)
        return {
          path: `${baseName}/${file}`,
          type: "file",
          mode: file === "claude" ? 0o755 : 0o644,
          size,
          source: join(freshBuildDir, file),
        }
      }),
      {
        path: `${baseName}/manifest.json`,
        type: "file",
        mode: 0o644,
        size: insideManifestBytes.length,
        data: insideManifestBytes,
      },
    ]
    entries.sort((left, right) => (left.path < right.path ? -1 : left.path > right.path ? 1 : 0))

    const archiveName = `${baseName}.tar.gz`
    const archivePath = join(args.outDir, archiveName)
    const archive = await publishArchive(archivePath, entries)
    const manifestBytes = Buffer.from(
      `${JSON.stringify(
        {
          ...insideManifest,
          artifact: {
            file: archiveName,
            bytes: archive.bytes,
            sha256: archive.sri,
            sha256Hex: archive.hex,
          },
        },
        null,
        2,
      )}\n`,
    )
    const manifestPath = join(args.outDir, `${baseName}.manifest.json`)
    const shaPath = join(args.outDir, `${archiveName}.sha256`)
    publishText(manifestPath, manifestBytes)
    publishText(shaPath, Buffer.from(`${archive.hex}  ${archiveName}\n`))
    return {
      artifact: archivePath,
      manifest: manifestPath,
      sha256File: shaPath,
      archive: { hex: archive.hex, sri: archive.sri },
      experimental: args.experimental,
    }
  } finally {
    rmSync(temporaryBuild, { recursive: true, force: true })
  }
}

async function main(): Promise<number> {
  const args = parseArgs(process.argv.slice(2))
  const result = await packageArtifact(args)
  console.error(`wrote ${result.artifact}`)
  console.error(`wrote ${result.manifest}`)
  console.error(`wrote ${result.sha256File}`)
  console.log(
    JSON.stringify({
      artifact: result.artifact,
      manifest: result.manifest,
      sha256: result.archive.hex,
      experimental: result.experimental,
    }),
  )
  return 0
}

if (import.meta.main) await runCli(main)
