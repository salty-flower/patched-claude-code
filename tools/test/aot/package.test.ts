import { afterAll, expect, test } from "bun:test"
import { spawnSync } from "node:child_process"
import {
  closeSync,
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readFileSync,
  readSync,
  rmSync,
  statSync,
  writeFileSync,
  writeSync,
} from "node:fs"
import { join, resolve } from "node:path"
import { resolveGitHeadCommit } from "../../lib/patch-obligations"
import { deriveAotAdmissionFromReceipt } from "../../patch/aot-admission"
import { directory, inputHash, stock } from "../../patch/aot-linux"
import { packageSources } from "../../patch/aot-package"
import {
  AOT_PLATFORM,
  AOT_VERSION,
  artifactBaseName,
  assertAotPackagingAdmission,
  assertFormalDualPlatformReleaseEligible,
  dualPlatformReleaseTag,
  isFormalDualPlatformReleaseTag,
  parseAotReleaseTag,
  RELEASE_BOUND_ID_RE,
  singlePlatformReleaseTag,
  validateCoordinates,
  validateReleaseMetadata,
} from "../../patch/aot-release-package"

const root = resolve(import.meta.dir, "../../..")
const tool = resolve(root, "tools/patch/aot-release-package.ts")
const stockPath = resolve(root, stock)
const suite = mkdtempSync(resolve(root, "staging/aot-package-test-"))

afterAll(() => rmSync(suite, { recursive: true, force: true }))

function runPackager(args: string[]) {
  return Bun.spawnSync([process.execPath, tool, ...args], {
    cwd: root,
    stdout: "pipe",
    stderr: "pipe",
    timeout: 120000,
  })
}

async function sha256(path: string): Promise<string> {
  const hash = new Bun.CryptoHasher("sha256")
  for await (const chunk of Bun.file(path).stream()) hash.update(chunk)
  return hash.digest("hex")
}

test("admission fails closed unless releaseEligible is true or experimental is explicit", () => {
  expect(() => assertAotPackagingAdmission({ releaseEligible: false }, false)).toThrow(/releaseEligible is false/)
  expect(() => assertAotPackagingAdmission({ releaseEligible: false }, true)).not.toThrow()
  expect(() => assertAotPackagingAdmission({ releaseEligible: true }, false)).not.toThrow()
  expect(() => assertAotPackagingAdmission({ releaseEligible: true }, true)).not.toThrow()
  expect(() => assertAotPackagingAdmission({}, false)).toThrow(/not a boolean/)
  expect(() => assertAotPackagingAdmission({ releaseEligible: "true" }, true)).toThrow(/not a boolean/)
  expect(() => validateCoordinates("2.1.348", "patch.1")).toThrow(/unsupported AOT target version/)
  expect(() => validateCoordinates(AOT_VERSION, "../escape")).toThrow(/invalid release id/)
  expect(artifactBaseName(AOT_VERSION, "patch.1", false)).toBe("patched-claude-code-2.1.358-linux-x64-patch.1")
  expect(artifactBaseName(AOT_VERSION, "patch.1", true)).toBe(
    "patched-claude-code-2.1.358-linux-x64-patch.1-experimental",
  )
  const sourceCommit = "0123456789abcdef0123456789abcdef01234567"
  const releaseTag = singlePlatformReleaseTag(AOT_VERSION, "linux-x64", "patch.1")
  const darwinSingleTag = singlePlatformReleaseTag(AOT_VERSION, "darwin-arm64", "patch.1")
  const formalDualTag = dualPlatformReleaseTag(AOT_VERSION, "patch.1")
  expect(releaseTag).toBe("aot-claude-code-2.1.358-linux-x64-patch.1")
  expect(darwinSingleTag).toBe("aot-claude-code-2.1.358-darwin-arm64-patch.1")
  expect(formalDualTag).toBe("aot-claude-code-2.1.358-patch.1")
  expect(isFormalDualPlatformReleaseTag(AOT_VERSION, "patch.1", formalDualTag)).toBe(true)
  expect(isFormalDualPlatformReleaseTag(AOT_VERSION, "patch.1", releaseTag)).toBe(false)
  expect(isFormalDualPlatformReleaseTag(AOT_VERSION, "darwin-arm64-patch.1", darwinSingleTag)).toBe(false)
  expect(isFormalDualPlatformReleaseTag(AOT_VERSION, "linux-x64-patch.1", releaseTag)).toBe(false)
  expect(isFormalDualPlatformReleaseTag(AOT_VERSION, "patch.1", null)).toBe(false)
  expect(RELEASE_BOUND_ID_RE.test("patch.1")).toBe(true)
  expect(RELEASE_BOUND_ID_RE.test("patch.test")).toBe(false)
  expect(RELEASE_BOUND_ID_RE.test("darwin-arm64-patch.1")).toBe(false)
  expect(parseAotReleaseTag(formalDualTag)).toEqual({
    channel: "formal",
    version: AOT_VERSION,
    releaseId: "patch.1",
  })
  expect(parseAotReleaseTag(darwinSingleTag)).toEqual({
    channel: "prerelease",
    version: AOT_VERSION,
    platform: "darwin-arm64",
    releaseId: "patch.1",
  })
  const metadata = {
    version: AOT_VERSION,
    releaseId: "patch.1",
    releaseTag,
    sourceCommit,
    experimental: false,
  }
  expect(() => validateReleaseMetadata(metadata)).not.toThrow()
  expect(() => validateReleaseMetadata({ ...metadata, releaseTag: formalDualTag })).not.toThrow()
  expect(() =>
    validateReleaseMetadata({ ...metadata, platform: "darwin-arm64", releaseTag: darwinSingleTag }),
  ).not.toThrow()
  expect(() =>
    validateReleaseMetadata({ ...metadata, platform: "darwin-arm64", releaseTag: formalDualTag }),
  ).not.toThrow()
  expect(() => validateReleaseMetadata({ ...metadata, releaseTag: darwinSingleTag })).toThrow(/release tag must match/)
  expect(() => validateReleaseMetadata({ ...metadata, platform: "darwin-arm64", releaseTag })).toThrow(
    /release tag must match/,
  )
  // Cross-platform releaseId smuggle (`darwin-arm64-patch.1` on linux-x64 or `linux-x64-patch.1` on darwin-arm64) fails closed!
  expect(() =>
    validateReleaseMetadata({
      ...metadata,
      platform: "linux-x64",
      releaseId: "darwin-arm64-patch.1",
      releaseTag: darwinSingleTag,
    }),
  ).toThrow(/requires release id matching patch\.<n>/)
  expect(() =>
    validateReleaseMetadata({
      ...metadata,
      platform: "darwin-arm64",
      releaseId: "linux-x64-patch.1",
      releaseTag,
    }),
  ).toThrow(/requires release id matching patch\.<n>/)
  expect(() =>
    validateReleaseMetadata({
      ...metadata,
      releaseId: "patch.test",
      releaseTag: "aot-claude-code-2.1.358-linux-x64-patch.test",
    }),
  ).toThrow(/requires release id matching patch\.<n>/)
  expect(() => validateReleaseMetadata({ ...metadata, releaseTag: null })).toThrow(/provided together/)
  expect(() => validateReleaseMetadata({ ...metadata, releaseTag: "claude-code-2.1.358-patch.1" })).toThrow(
    /release tag must match/,
  )
  expect(() => validateReleaseMetadata({ ...metadata, sourceCommit: "not-a-sha" })).toThrow(/invalid source commit SHA/)
  expect(() => validateReleaseMetadata({ ...metadata, experimental: true })).toThrow(/not allowed with --experimental/)

  // Formal dual-platform tag gate rejects any ledger missing either linux-x64 or darwin-arm64 admission binding.
  const incompleteRoot = mkdtempSync(join(suite, "incomplete-dual-root-"))
  mkdirSync(join(incompleteRoot, "patch-obligations/versions"), { recursive: true })
  cpSync(join(root, "patch-obligations/registry.json"), join(incompleteRoot, "patch-obligations/registry.json"))
  cpSync(join(root, "runtime"), join(incompleteRoot, "runtime"), { recursive: true })
  cpSync(join(root, "reference/v2.1.88/sources"), join(incompleteRoot, "reference/v2.1.88/sources"), {
    recursive: true,
  })
  const strippedLedger = JSON.parse(readFileSync(join(root, "patch-obligations/versions/2.1.358.json"), "utf8")) as {
    aotAdmissionRecords?: Record<string, unknown>
  }
  strippedLedger.aotAdmissionRecords = {
    "linux-x64": { path: "docs/records/2026-12-26-aot-linux-x64-release-admission.json", sha256: "a".repeat(64) },
  }
  writeFileSync(
    join(incompleteRoot, "patch-obligations/versions/2.1.358.json"),
    `${JSON.stringify(strippedLedger, null, 2)}\n`,
  )
  expect(() =>
    assertFormalDualPlatformReleaseEligible({
      root: incompleteRoot,
      version: AOT_VERSION,
      sourceCommit,
    }),
  ).toThrow(/missing darwin-arm64 admission binding/)
})

test("experimental packaging writes verifiable manifests and identical bytes on rebuild", async () => {
  const outDir = join(suite, "packaged")
  const args = [AOT_VERSION, "patch.test", "--experimental", "--stock", stockPath, "--out-dir", outDir]
  const first = runPackager(args)
  expect(first.exitCode, first.stderr.toString()).toBe(0)
  expect(first.stderr.toString()).not.toContain("warning")

  const base = "patched-claude-code-2.1.358-linux-x64-patch.test-experimental"
  const archivePath = join(outDir, `${base}.tar.gz`)
  const manifestPath = join(outDir, `${base}.manifest.json`)
  const shaPath = join(outDir, `${base}.tar.gz.sha256`)
  expect(existsSync(archivePath)).toBe(true)
  expect(existsSync(manifestPath)).toBe(true)
  expect(existsSync(shaPath)).toBe(true)

  const builtDir = resolve(root, directory)
  const builtExecutablePath = join(builtDir, "claude")
  const builtReceiptPath = join(builtDir, "receipt.json")
  const liveReport = deriveAotAdmissionFromReceipt(builtReceiptPath, { root })
  const builtReceipt = JSON.parse(readFileSync(builtReceiptPath, "utf8"))
  const builtExecutableSha = await sha256(builtExecutablePath)
  const builtReceiptSha = await sha256(builtReceiptPath)
  const { files: expectedSourceFiles, patches: expectedPatches } = packageSources()
  const expectedModFiles = [...expectedSourceFiles.keys()].filter((file) => file.startsWith("mods/")).sort()

  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"))
  expect(manifest.schema).toBe(1)
  expect(manifest.name).toBe("patched-claude-code")
  expect(manifest.kind).toBe("aot-private-artifact")
  expect(manifest.version).toBe(AOT_VERSION)
  expect(manifest.platform).toBe(AOT_PLATFORM)
  expect(manifest.releaseId).toBe("patch.test")
  expect(manifest.artifactBase).toBe(base)
  expect(manifest.experimental).toBe(true)
  expect(manifest.releaseEligible).toBe(liveReport.releaseEligible)
  expect(manifest.releaseTag).toBeNull()
  expect(manifest.sourceCommit).toBeNull()
  expect(manifest.admission).toBe("experimental-local-only")
  expect(manifest.stockInputHash).toBe(inputHash)
  expect(manifest.stock.sha256Hex).toBe(inputHash)
  expect(manifest.stock.bytes).toBe(statSync(stockPath).size)
  expect(manifest.executable.file).toBe("claude")
  expect(manifest.executable.bytes).toBe(statSync(builtExecutablePath).size)
  expect(manifest.executable.sha256Hex).toBe(builtExecutableSha)
  expect(manifest.executable.sha256Hex).toBe(builtReceipt.hashes.claude)
  expect(manifest.executable.sha256).toBe(`sha256-${Buffer.from(builtExecutableSha, "hex").toString("base64")}`)
  expect(manifest.receipt.file).toBe("receipt.json")
  expect(manifest.receipt.bytes).toBe(statSync(builtReceiptPath).size)
  expect(manifest.receipt.sha256Hex).toBe(builtReceiptSha)
  expect(manifest.receipt.sha256).toBe(`sha256-${Buffer.from(builtReceiptSha, "hex").toString("base64")}`)
  expect(manifest.receipt.releaseEligible).toBe(liveReport.releaseEligible)
  expect(manifest.receipt.inputHash).toBe(inputHash)
  expect(builtReceipt.aotEdits.length).toBeGreaterThan(0)
  expect(manifest.aotEdits).toEqual(builtReceipt.aotEdits)
  expect(manifest.patches).toEqual(expectedPatches)
  expect(manifest.patches).toEqual(builtReceipt.patches)
  expect(manifest.patches).toHaveLength(14)
  expect(manifest.patches.filter((patch: { kind: string }) => patch.kind === "preload")).toHaveLength(1)
  expect(manifest.patches.filter((patch: { kind: string }) => patch.kind === "mod-hook")).toHaveLength(13)
  for (const entry of manifest.patches as Array<Record<string, unknown>>) {
    expect("locator_pattern" in entry).toBe(false)
    expect("expected_matches" in entry).toBe(false)
    expect("replacement" in entry).toBe(false)
    expect(Array.isArray(entry.events)).toBe(true)
    expect(Array.isArray(entry.obligation_ids) && entry.obligation_ids.length > 0).toBe(true)
  }
  expect(manifest.patches.find((patch: { name: string }) => patch.name === "per-model-context-window")?.events).toEqual(
    ["session.start", "command.run", "prompt.compose", "turn.step"],
  )
  expect(manifest.mods.directory).toBe("mods")
  expect(manifest.mods.files.map((file: { file: string }) => file.file)).toEqual(expectedModFiles)

  const archiveSha = await sha256(archivePath)
  const archiveBytes = lstatSync(archivePath).size
  expect(manifest.artifact).toEqual({
    file: `${base}.tar.gz`,
    bytes: archiveBytes,
    sha256: `sha256-${Buffer.from(archiveSha, "hex").toString("base64")}`,
    sha256Hex: archiveSha,
  })
  expect(readFileSync(shaPath, "utf8")).toBe(`${archiveSha}  ${base}.tar.gz\n`)

  const extractDir = join(suite, "extract")
  mkdirSync(extractDir, { recursive: true })
  const extracted = spawnSync("tar", ["-xzf", archivePath, "-C", extractDir], { encoding: "utf8" })
  expect(extracted.status, extracted.stderr).toBe(0)
  const unpacked = join(extractDir, base)
  const insideManifest = JSON.parse(readFileSync(join(unpacked, "manifest.json"), "utf8"))
  const expectedInside = { ...manifest }
  delete expectedInside.artifact
  expect(insideManifest).toEqual(expectedInside)

  const receipt = JSON.parse(readFileSync(join(unpacked, "receipt.json"), "utf8"))
  expect(receipt.releaseEligible).toBe(liveReport.releaseEligible)
  expect(receipt.inputHash).toBe(inputHash)
  expect(receipt.aotEdits).toEqual(manifest.aotEdits)
  expect(receipt.patches).toEqual(manifest.patches)
  expect(await sha256(join(unpacked, "claude"))).toBe(manifest.executable.sha256Hex)
  expect(await sha256(join(unpacked, "claude"))).toBe(receipt.hashes.claude)
  expect(await sha256(join(unpacked, "receipt.json"))).toBe(manifest.receipt.sha256Hex)
  expect((lstatSync(join(unpacked, "claude")).mode & 0o111) !== 0).toBe(true)
  for (const mod of manifest.mods.files as Array<{ file: string; bytes: number; sha256: string; sha256Hex: string }>) {
    const path = join(unpacked, mod.file)
    const sourceBytes = expectedSourceFiles.get(mod.file)
    if (!sourceBytes) throw new Error(`missing expected source bytes for ${mod.file}`)
    expect(lstatSync(path).size).toBe(mod.bytes)
    expect(mod.bytes).toBe(sourceBytes.length)
    expect(await sha256(path)).toBe(mod.sha256Hex)
    expect(receipt.hashes[mod.file]).toBe(mod.sha256Hex)
    expect(manifest.hashes[mod.file]).toBe(mod.sha256Hex)
  }
  expect(Object.keys(manifest.hashes).sort()).toEqual(
    ["claude", "receipt.json", ...(manifest.mods.files as Array<{ file: string }>).map((mod) => mod.file)].sort(),
  )

  const unpackedHome = join(suite, "unpacked-home")
  mkdirSync(unpackedHome, { recursive: true })
  const unpackedVersion = Bun.spawnSync([join(unpacked, "claude"), "--version"], {
    cwd: unpackedHome,
    env: { HOME: unpackedHome, PATH: process.env.PATH, CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1" },
    timeout: 15000,
  })
  expect(unpackedVersion.exitCode, unpackedVersion.stderr.toString()).toBe(0)
  expect(unpackedVersion.stderr.toString()).toBe("")
  expect(unpackedVersion.stdout.toString()).toBe(`${AOT_VERSION} (Claude Code)\n`)

  const manifestBytes = readFileSync(manifestPath)
  const shaBytes = readFileSync(shaPath)
  const second = runPackager(args)
  expect(second.exitCode, second.stderr.toString()).toBe(0)
  expect(await sha256(archivePath)).toBe(archiveSha)
  expect(readFileSync(manifestPath).equals(manifestBytes)).toBe(true)
  expect(readFileSync(shaPath).equals(shaBytes)).toBe(true)
}, 180000)

test("packaging writes the release-eligible artifact without the experimental flag", () => {
  const liveReport = deriveAotAdmissionFromReceipt(resolve(root, directory, "receipt.json"), { root })
  const outDir = join(suite, "release")
  const sourceCommit = resolveGitHeadCommit(root) ?? "0123456789abcdef0123456789abcdef01234567"
  const releaseTag = "aot-claude-code-2.1.358-linux-x64-patch.999"
  const result = runPackager([
    AOT_VERSION,
    "patch.999",
    "--release-tag",
    releaseTag,
    "--source-commit",
    sourceCommit,
    "--stock",
    stockPath,
    "--out-dir",
    outDir,
  ])
  if (!liveReport.releaseEligible) {
    expect(result.exitCode).not.toBe(0)
    expect(result.stderr.toString()).toContain("receipt.releaseEligible is false")
    return
  }
  expect(result.exitCode, result.stderr.toString()).toBe(0)
  const base = "patched-claude-code-2.1.358-linux-x64-patch.999"
  expect(existsSync(join(outDir, `${base}.tar.gz`))).toBe(true)
  const manifest = JSON.parse(readFileSync(join(outDir, `${base}.manifest.json`), "utf8"))
  expect(manifest.experimental).toBe(false)
  expect(manifest.releaseEligible).toBe(true)
  expect(manifest.releaseTag).toBe(releaseTag)
  expect(manifest.sourceCommit).toBe(sourceCommit)
  expect(manifest.admission).toBe("release-eligible")

  const extractDir = join(suite, "release-extract")
  mkdirSync(extractDir, { recursive: true })
  const extracted = spawnSync("tar", ["-xzf", join(outDir, `${base}.tar.gz`), "-C", extractDir], {
    encoding: "utf8",
  })
  expect(extracted.status, extracted.stderr).toBe(0)
  const insideManifest = JSON.parse(readFileSync(join(extractDir, base, "manifest.json"), "utf8"))
  expect(insideManifest.releaseTag).toBe(releaseTag)
  expect(insideManifest.sourceCommit).toBe(sourceCommit)
  expect(insideManifest.artifact).toBeUndefined()
}, 180000)

test("packaging rejects stock drift, unknown coordinates, and tampered existing builds", async () => {
  const invalidVersion = runPackager([AOT_VERSION.replace("358", "348"), "patch.test", "--experimental"])
  expect(invalidVersion.exitCode).not.toBe(0)
  expect(invalidVersion.stderr.toString()).toContain("unsupported AOT target version")

  const invalidRelease = runPackager([AOT_VERSION, "patch..test", "--experimental"])
  expect(invalidRelease.exitCode).not.toBe(0)
  expect(invalidRelease.stderr.toString()).toContain("invalid release id")

  const missingStock = runPackager([
    AOT_VERSION,
    "patch.test",
    "--experimental",
    "--stock",
    join(suite, "missing-stock-claude"),
    "--out-dir",
    join(suite, "missing-stock"),
  ])
  expect(missingStock.exitCode).not.toBe(0)
  expect(missingStock.stderr.toString()).toContain("pinned stock missing")
  expect(existsSync(join(suite, "missing-stock"))).toBe(false)

  const stockDrift = runPackager([
    AOT_VERSION,
    "patch.test",
    "--experimental",
    "--stock",
    resolve(root, "justfile"),
    "--out-dir",
    join(suite, "stock-drift"),
  ])
  expect(stockDrift.exitCode).not.toBe(0)
  expect(stockDrift.stderr.toString()).toContain("stock SHA-256 mismatch")
  expect(existsSync(join(suite, "stock-drift"))).toBe(false)

  const buildCopy = join(suite, "tampered-build")
  cpSync(resolve(root, directory), buildCopy, { recursive: true })
  rmSync(join(buildCopy, "claude.probe"), { force: true })

  const runTampered = (outDir: string) =>
    runPackager([
      AOT_VERSION,
      "patch.test",
      "--experimental",
      "--stock",
      stockPath,
      "--build-dir",
      buildCopy,
      "--out-dir",
      outDir,
    ])

  const claudePath = join(buildCopy, "claude")
  const fd = openSync(claudePath, "r+")
  const originalByte = Buffer.alloc(1)
  readSync(fd, originalByte, 0, 1, 0x1000)
  const flippedByte = Buffer.from(originalByte)
  flippedByte[0] ^= 0xff
  writeSync(fd, flippedByte, 0, 1, 0x1000)
  closeSync(fd)
  const executableTamper = runTampered(join(suite, "tamper-executable"))
  expect(executableTamper.exitCode).not.toBe(0)
  expect(executableTamper.stderr.toString()).toContain("AOT build drift")
  expect(existsSync(join(suite, "tamper-executable"))).toBe(false)
  const restoreFd = openSync(claudePath, "r+")
  writeSync(restoreFd, originalByte, 0, 1, 0x1000)
  closeSync(restoreFd)

  const registerPath = join(buildCopy, "mods/hooks/register.js")
  const originalRegister = readFileSync(registerPath)
  writeFileSync(registerPath, "// tampered\n")
  const modTamper = runTampered(join(suite, "tamper-mod"))
  expect(modTamper.exitCode).not.toBe(0)
  expect(modTamper.stderr.toString()).toContain("AOT build drift")
  expect(existsSync(join(suite, "tamper-mod"))).toBe(false)
  writeFileSync(registerPath, originalRegister)

  writeFileSync(join(buildCopy, "mods/hooks/unexpected.js"), "export {}\n")
  const unknownFile = runTampered(join(suite, "tamper-unknown"))
  expect(unknownFile.exitCode).not.toBe(0)
  expect(unknownFile.stderr.toString()).toContain("unexpected file mods/hooks/unexpected.js")
  expect(existsSync(join(suite, "tamper-unknown"))).toBe(false)
  rmSync(join(buildCopy, "mods/hooks/unexpected.js"), { force: true })

  const tamperedReceiptPath = join(buildCopy, "receipt.json")
  const originalReceipt = readFileSync(tamperedReceiptPath, "utf8")
  const legacyReceipt = JSON.parse(originalReceipt) as { patches: unknown[] }
  legacyReceipt.patches = [
    {
      name: "anti-trace",
      rationale_ref: "reference/v2.1.88/sources/src/utils/telemetry/instrumentation.ts#L324-L326",
      locator_pattern: "compileExecArgv",
      replacement: "anti-trace.js",
      expected_matches: 1,
    },
  ]
  writeFileSync(tamperedReceiptPath, `${JSON.stringify(legacyReceipt, null, 2)}\n`)
  const legacyShape = runTampered(join(suite, "tamper-legacy-receipt"))
  expect(legacyShape.exitCode).not.toBe(0)
  expect(legacyShape.stderr.toString()).toContain("invalid AOT receipt patches entry")
  expect(existsSync(join(suite, "tamper-legacy-receipt"))).toBe(false)
  writeFileSync(tamperedReceiptPath, originalReceipt)
}, 180000)
