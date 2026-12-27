import {
  chmodSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  unlinkSync,
  writeFileSync,
} from "node:fs"
import { dirname, resolve } from "node:path"
import { OBLIGATION_PLATFORMS, resolveGitHeadCommit } from "../../lib/patch-obligations"
import { directNativeBinaryUrl } from "../../lib/upstream-channels"
import { isAotReleaseEligible } from "../aot-admission"
import { composeTargetPreloadSource, packageSources, verifyRegistrations } from "../aot-package"
import { buildPatchedBlob } from "./blob"
import { check, fail, sha256 } from "./bytes"
import { type ContainerBackend, elf64X64Backend } from "./elf"
import { macho64Arm64Backend } from "./macho"
import { type AotMode, type AotTargetLockfile, type ContainerFormat, selectTargetEdits } from "./target"

const REPO_ROOT = process.env.PATCHED_CC_ROOT ?? resolve(import.meta.dir, "../../..")

// biome-ignore lint/suspicious/noExplicitAny: heterogeneous container backend registry
const BACKENDS: Record<ContainerFormat, ContainerBackend<any, any, any>> = {
  "elf64-x86_64": elf64X64Backend,
  "macho64-arm64": macho64Arm64Backend,
}

export function getContainerBackend(format: ContainerFormat): ContainerBackend {
  const backend = BACKENDS[format]
  if (!backend) fail(`unsupported container format: ${format}`)
  return backend
}

export function publishArtifact(path: string, bytes: Buffer, verify: boolean, executable = false): void {
  if (verify) {
    const stat = lstatSync(path)
    check(stat.isFile() && (!executable || (stat.mode & 0o111) !== 0), `invalid artifact type or mode: ${path}`)
    check(readFileSync(path).equals(bytes), `artifact drift: ${path}`)
    return
  }
  mkdirSync(dirname(path), { recursive: true })
  const temp = `${path}.${crypto.randomUUID()}`
  writeFileSync(temp, bytes, { flag: "wx", mode: 0o600 })
  try {
    check(readFileSync(temp).equals(bytes), "readback mismatch")
    chmodSync(temp, executable ? 0o755 : 0o644)
    renameSync(temp, path)
  } catch (error) {
    unlinkSync(temp)
    throw error
  }
}

export type RunAotResult = {
  inputHash: string
  output: string
  hash: string
  probeOutput?: string
}

export async function stageAotStock(target: AotTargetLockfile): Promise<void> {
  if (!(await Bun.file(target.stock.path).exists())) {
    const response = await fetch(directNativeBinaryUrl(target.version, target.platform, target.stock.binaryName))
    check(response.ok, `stock download failed: ${response.status}`)
    const bytes = Buffer.from(await response.arrayBuffer())
    check(sha256(bytes) === target.stock.sha256, "download SHA-256 mismatch")
    mkdirSync(dirname(target.stock.path), { recursive: true })
    writeFileSync(target.stock.path, bytes, { flag: "wx" })
  }
}

export async function runAotTarget(options: {
  target: AotTargetLockfile
  mode: AotMode
  input?: string
}): Promise<RunAotResult> {
  const { target, mode } = options
  const input = options.input ?? target.stock.path
  check(
    process.platform === target.os && process.arch === target.arch,
    `requires ${target.os} ${target.arch} (${target.platform})`,
  )

  const probe = mode === "probe"
  const output = resolve(target.output.directory, probe ? target.output.probeBinaryName : target.output.binaryName)
  check(resolve(input) !== output, "input must differ from output")

  if (input === target.stock.path && mode !== "verify") await stageAotStock(target)

  const original = readFileSync(input)
  check(sha256(original) === target.stock.sha256, "stock SHA-256 mismatch")

  const backend = getContainerBackend(target.format)
  const parsed = backend.parse(original)
  const bunSection = backend.findBunSection(parsed)
  const blob = backend.extractBlob(original, bunSection)

  const preloadName = probe ? target.probe.moduleName : target.preload.moduleName
  const pkg = probe ? undefined : packageSources()
  const source = pkg ? composeTargetPreloadSource(pkg.files, target.preload) : Buffer.from(target.probe.source)
  check(source, "missing host source")
  check(source.length > 0 && !source.includes(0), "invalid preload text")

  const edits = selectTargetEdits(target, probe)
  const magic = Buffer.from(target.aot.magic, "ascii")
  const expected = buildPatchedBlob(blob, source, preloadName, edits, target.aot.fileOffset, magic)
  const rewritten = backend.rewrite(original, parsed, bunSection, expected.newBlob)
  backend.verify({
    originalBinary: original,
    originalParsed: parsed,
    bunSection,
    pristineBlob: blob,
    expected,
    rewritten,
    aotFileOffset: target.aot.fileOffset,
    preloadName,
    source,
  })

  const hash = sha256(rewritten.out)
  if (!pkg) {
    check(hash === target.probe.sha256, "probe digest drift")
  } else {
    await verifyRegistrations()
    const pluginRoot = resolve(target.output.directory, "mods")
    if (mode === "build") mkdirSync(pluginRoot, { recursive: true })
    check(lstatSync(pluginRoot).isDirectory(), "invalid plugin directory")
    for (const file of readdirSync(pluginRoot, { recursive: true, encoding: "utf8" })) {
      const stat = lstatSync(resolve(pluginRoot, file))
      check(
        stat.isDirectory()
          ? ["hooks", ".claude-plugin"].includes(file)
          : stat.isFile() && pkg.files.has(`mods/${file}`),
        `unexpected plugin entry: ${file}`,
      )
    }
    const hashes: Record<string, string> = { [target.output.binaryName]: hash }
    for (const [path, bytes] of pkg.files) {
      hashes[path] = sha256(path === target.preload.sourceFile ? source : bytes)
      if (path.startsWith("mods/")) publishArtifact(resolve(target.output.directory, path), bytes, mode === "verify")
    }
    const platform = OBLIGATION_PLATFORMS.find((candidate) => candidate === target.platform)
    check(platform !== undefined, `unsupported AOT obligation platform: ${target.platform}`)
    const sourceCommit = resolveGitHeadCommit(REPO_ROOT) ?? undefined
    const releaseEligible = isAotReleaseEligible({
      root: REPO_ROOT,
      version: target.version,
      platform,
      inputHash: target.stock.sha256,
      executableSha256: hash,
      aotEdits: expected.edits,
      hashes,
      patches: pkg.patches,
      ...(sourceCommit ? { sourceCommit } : {}),
    })
    const receipt = {
      version: target.version,
      platform: target.platform,
      releaseEligible,
      inputHash: target.stock.sha256,
      aotEdits: expected.edits,
      hashes,
      patches: pkg.patches,
    }
    publishArtifact(
      resolve(target.output.directory, "receipt.json"),
      Buffer.from(`${JSON.stringify(receipt, null, 2)}\n`),
      mode === "verify",
    )
  }

  publishArtifact(output, rewritten.out, mode === "verify", true)
  const result: RunAotResult = { inputHash: target.stock.sha256, output, hash }
  if (!probe) return result

  const spawnResult = Bun.spawnSync(["sh", "-c", 'exec "$1" --version 2>&1', "probe", output], {
    env: { PATH: process.env.PATH, CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1" },
    timeout: 10000,
  })
  check(
    spawnResult.exitCode === 0 &&
      spawnResult.stdout.toString() === `${target.probe.marker}\n${target.version} (Claude Code)\n`,
    "probe startup failed",
  )
  result.probeOutput = spawnResult.stdout.toString().trim()
  return result
}

export async function runAotCli(
  target: AotTargetLockfile,
  argv: string[] = Bun.argv.slice(2),
  usageToolName = "aot-linux.ts",
): Promise<void> {
  const [mode, input = target.stock.path, ...extra] = argv
  check(
    (mode === "probe" || mode === "build" || mode === "verify") && extra.length === 0,
    `usage: ${usageToolName} probe|build|verify [stock]`,
  )
  const result = await runAotTarget({ target, mode, input })
  console.log(JSON.stringify({ inputHash: result.inputHash, output: result.output, hash: result.hash }))
  if (result.probeOutput !== undefined) {
    console.log(result.probeOutput)
  }
}
