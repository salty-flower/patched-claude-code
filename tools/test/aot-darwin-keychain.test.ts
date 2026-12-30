import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { createHash } from "node:crypto"
import {
  chmodSync,
  copyFileSync,
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  utimesSync,
  writeFileSync,
} from "node:fs"
import { tmpdir, userInfo } from "node:os"
import { basename, dirname, join, resolve } from "node:path"
import { Terminal } from "@xterm/headless"
import { parseImage } from "../debug/aot/image"
import { resolveArm64BranchTarget } from "../debug/aot/seam-index"
import { buildPatchedBlob } from "../patch/aot/blob"
import { sha256 } from "../patch/aot/bytes"
import { macho64Arm64Backend } from "../patch/aot/macho"
import { selectTargetEdits } from "../patch/aot/target"
import { deriveAotAdmissionFromReceipt } from "../patch/aot-admission"
import {
  directory as darwinDirectory,
  inputHash as darwinInputHash,
  stock as darwinStock,
  target as darwinTarget,
} from "../patch/aot-darwin"
import { composeTargetPreloadSource, packageSources } from "../patch/aot-package"
import { startClaudeApiStub } from "./helpers/claude-api-stub"
import { sanitizeDarwinInheritedEnv } from "./helpers/darwin-isolated-env"
import { EventConditions } from "./helpers/event-conditions"
import { recordOracleCheck } from "./helpers/oracle-evidence"
import { emptyPrompt, submitPtyText } from "./helpers/pty-input"

const root = resolve(import.meta.dir, "../..")
const stockFullPath = resolve(root, darwinStock)
const isDarwinArm64Host = process.platform === "darwin" && process.arch === "arm64"
const SECURITY_TIMEOUT_MS = 35_000
const MATERIALIZED_ENV = "PATCHED_CLAUDE_CODE_MATERIALIZED_CREDENTIALS"
const MACOS_KEYCHAIN_BRIDGE_SYM = Symbol.for("patched-claude-code.macos-keychain.v1")

function sanitizeInheritedProcessEnv(baseEnv: NodeJS.ProcessEnv = process.env): Record<string, string> {
  return sanitizeDarwinInheritedEnv(baseEnv)
}

type SecurityResult = {
  exitCode: number
  stdout: string
  stderr: string
}

type BridgeInternals = {
  SECURITY_STDIN_LINE_LIMIT: number
  KEYCHAIN_CACHE_TTL_MS: number
  LOCK_HEARTBEAT_MS: number
  LOCK_STALE_MS: number
  LOCK_MAX_WAIT_MS: number
  MacOsKeychainSelectionError: new (msg: string) => Error
  quoteSecurityOperand: (val: string) => string
  serializeSecurityInteractiveCommand: (args: string[]) => string
  resolveExplicitKeychainPath: (env?: Record<string, string | undefined>) => string | null
  withStorageWriteLock: <T>(
    fn: () => Promise<T>,
    lockOptions?: { configDir?: string; staleMs?: number; maxWaitMs?: number; heartbeatMs?: number },
  ) => Promise<T>
  defaultMutateWithLock: (
    storage: Record<string, unknown>,
    mutator: (cur: Record<string, unknown>) => Record<string, unknown>,
    lockOptions?: { configDir?: string; staleMs?: number; maxWaitMs?: number; heartbeatMs?: number },
  ) => Promise<{ success: boolean }>
  createMacOsKeychainStorage: (options: {
    path: string
    serviceName: string
    accountName: string
    runner?: {
      runSync: (args: string[], input?: string) => { exitCode: number; stdout: string }
      run: (args: string[], input?: string) => Promise<{ exitCode: number; stdout: string }>
    }
    now?: () => number
    mutateWithLock?: (
      storage: unknown,
      mutator: (cur: Record<string, unknown>) => Record<string, unknown>,
    ) => Promise<{ success: boolean }>
  }) => {
    name: string
    read: () => Record<string, unknown>
    readAsync: () => Promise<Record<string, unknown>>
    readAsyncStrict: () => Promise<Record<string, unknown>>
    invalidateCache: () => void
    mutate: (mutator: (cur: Record<string, unknown>) => Record<string, unknown>) => Promise<{ success: boolean }>
    update: (data: Record<string, unknown>) => Promise<{ success: boolean }>
    delete: () => Promise<boolean>
  }
  createLegacyApiKeyStorage: (
    path: string,
    runner: {
      runSync: (args: string[], input?: string) => { exitCode: number; stdout: string }
      run: (args: string[], input?: string) => Promise<{ exitCode: number; stdout: string }>
    },
  ) => {
    read: (service: string, account: string) => string | null
    readAsync: (service: string, account: string) => Promise<string | null>
    updateSync: (service: string, account: string, apiKey: string) => void
    update: (service: string, account: string, apiKey: string) => Promise<void>
    delete: (service: string, account: string) => Promise<boolean>
  }
  fdIsolatedStorage: {
    name: string
    read: () => Record<string, unknown>
    readAsync: () => Promise<Record<string, unknown>>
    readAsyncStrict: () => Promise<Record<string, unknown>>
    mutate: () => Promise<never>
    update: () => Promise<never>
    delete: () => Promise<never>
  }
}

let activeSuitePrefix = ""

function resolveCanonicalContainedPath(rawPath: string, suiteRoot: string, requireKeychainSuffix: boolean): string {
  if (!suiteRoot?.startsWith("/")) {
    throw new Error("Missing isolated test suite root.")
  }
  if (typeof rawPath !== "string" || !rawPath.startsWith("/") || /[\0\r\n]/.test(rawPath)) {
    throw new Error(`Refusing non-canonical test path outside isolated suite (${suiteRoot}): ${String(rawPath)}`)
  }
  if (requireKeychainSuffix && (!rawPath.endsWith(".keychain-db") || basename(rawPath) === ".keychain-db")) {
    throw new Error(`Refusing non-.keychain-db Keychain path in tests: ${rawPath}`)
  }
  const suiteReal = realpathSync(suiteRoot)
  const lexical = resolve(rawPath)
  if (requireKeychainSuffix && (!lexical.endsWith(".keychain-db") || basename(lexical) === ".keychain-db")) {
    throw new Error(`Refusing normalized non-.keychain-db Keychain path in tests: ${rawPath}`)
  }
  // Refuse symlink target itself if the path already exists on disk.
  if (existsSync(lexical)) {
    const st = lstatSync(lexical)
    if (st.isSymbolicLink()) {
      throw new Error(`Refusing symlink Keychain/storage path in tests: ${rawPath}`)
    }
    const targetReal = realpathSync(lexical)
    if (targetReal !== suiteReal && !targetReal.startsWith(`${suiteReal}/`)) {
      throw new Error(`Refusing path outside isolated test directory (${suiteReal}): ${rawPath} -> ${targetReal}`)
    }
    if (requireKeychainSuffix && !targetReal.startsWith(`${suiteReal}/`)) {
      throw new Error(`Refusing Keychain path at suite root directory (${suiteReal}): ${rawPath}`)
    }
    return targetReal
  }
  // Walk up to the deepest existing ancestor and resolve its canonical realpath so a symlinked parent cannot escape suiteReal.
  const tailSegments: string[] = []
  let cursor = lexical
  while (!existsSync(cursor)) {
    const parent = dirname(cursor)
    if (parent === cursor) break
    tailSegments.unshift(basename(cursor))
    cursor = parent
  }
  if (lstatSync(cursor).isSymbolicLink()) {
    throw new Error(`Refusing symlink ancestor in test Keychain path: ${cursor}`)
  }
  const ancestorReal = realpathSync(cursor)
  const canonical = join(ancestorReal, ...tailSegments)
  if (!canonical.startsWith(`${suiteReal}/`)) {
    throw new Error(`Refusing Keychain operation outside isolated test directory (${suiteReal}): ${rawPath}`)
  }
  return canonical
}

function assertIsolatedTestKeychainPath(path: string): string {
  return resolveCanonicalContainedPath(path, activeSuitePrefix, true)
}

// Guarded `/usr/bin/security` test helper:
// NEVER queries or modifies `default-keychain` or `list-keychains`, and requires every operation
// to target an explicit disposable `.keychain-db` file inside `suite`.
function security(args: string[], input?: string): SecurityResult {
  const subcommand = args[0] ?? ""
  if (subcommand === "default-keychain" || subcommand === "list-keychains") {
    throw new Error(`Refusing personal Keychain search-list or default-keychain operation in tests: ${args.join(" ")}`)
  }
  const targetPath = args[args.length - 1] ?? ""
  assertIsolatedTestKeychainPath(targetPath)
  const result = Bun.spawnSync({
    cmd: ["/usr/bin/security", ...args],
    stdin: input === undefined ? "ignore" : Buffer.from(input, "utf8"),
    stdout: "pipe",
    stderr: "pipe",
    timeout: SECURITY_TIMEOUT_MS,
  })
  return {
    exitCode: result.exitCode,
    stdout: result.stdout.toString().trim(),
    stderr: result.stderr.toString().trim(),
  }
}

function accountName(): string {
  return process.env.USER || userInfo().username
}

function serviceName(configDir: string, suffix: "" | "-credentials"): string {
  const hash = createHash("sha256").update(configDir.normalize("NFC")).digest("hex").slice(0, 8)
  return `Claude Code${suffix}-${hash}`
}

function createAndUnlockKeychain(path: string): void {
  assertIsolatedTestKeychainPath(path)
  const password = `synthetic-${crypto.randomUUID()}`
  expect(security(["create-keychain", "-p", password, path]).exitCode).toBe(0)
  expect(security(["unlock-keychain", "-p", password, path]).exitCode).toBe(0)
}

function writeGenericPassword(path: string, service: string, account: string, value: string): void {
  assertIsolatedTestKeychainPath(path)
  const res = security([
    "add-generic-password",
    "-U",
    "-a",
    account,
    "-s",
    service,
    "-X",
    Buffer.from(value, "utf8").toString("hex"),
    path,
  ])
  expect(res.exitCode, res.stderr).toBe(0)
}

function readGenericPassword(path: string, service: string, account: string): SecurityResult {
  assertIsolatedTestKeychainPath(path)
  return security(["find-generic-password", "-a", account, "-w", "-s", service, path])
}

function prepareProfile(home: string): string {
  const configDir = join(home, ".claude")
  const state = {
    hasCompletedOnboarding: true,
    hasSeenAutoModeEntryWarning: true,
    lastOnboardingVersion: "2.1.358",
    oauthAccount: {
      accountUuid: "00000000-0000-4000-8000-000000000001",
      organizationUuid: "00000000-0000-4000-8000-000000000002",
      emailAddress: "local-keychain@example.invalid",
    },
    projects: { [home]: { hasTrustDialogAccepted: true } },
    theme: "dark",
  }
  mkdirSync(configDir, { recursive: true })
  writeFileSync(join(configDir, "settings.json"), `${JSON.stringify({ theme: "dark" })}\n`)
  writeFileSync(join(home, ".claude.json"), `${JSON.stringify(state)}\n`)
  writeFileSync(join(configDir, ".claude.json"), `${JSON.stringify(state)}\n`)
  return configDir
}

function preparePluginEvalFixture(home: string): string {
  const pluginDir = join(home, "selected-keychain-plugin")
  const manifestDir = join(pluginDir, ".claude-plugin")
  const caseDir = join(pluginDir, "evals", "selected-keychain")
  mkdirSync(manifestDir, { recursive: true })
  mkdirSync(caseDir, { recursive: true })
  writeFileSync(
    join(manifestDir, "plugin.json"),
    `${JSON.stringify({
      name: "selected-keychain-plugin",
      version: "0.0.1",
      description: "Synthetic local-only plugin eval fixture",
    })}\n`,
  )
  writeFileSync(
    join(caseDir, "case.yaml"),
    `${JSON.stringify({
      schema_version: "1.1",
      name: "selected Keychain child",
      execution: {
        prompt: "Reply with exactly KEYCHAIN_EVAL_OK.",
        max_turns: 1,
        timeout_seconds: 30,
        allowed_tools: [],
        env: {},
      },
      runs: 1,
      graders: [
        {
          type: "regex",
          name: "local response",
          target: "last_message",
          pattern: "^KEYCHAIN_EVAL_OK$",
        },
      ],
    })}\n`,
  )
  return pluginDir
}

function makeOauthPayload(accessToken: string, refreshToken = "rt-synthetic-refresh-token"): string {
  return JSON.stringify({
    claudeAiOauth: {
      accessToken,
      refreshToken,
      expiresAt: 4102444800000,
      scopes: ["user:profile", "user:inference"],
      subscriptionType: "pro",
      rateLimitTier: null,
    },
  })
}

function loadShippedBridgeInternals(): BridgeInternals {
  const bridgeSource = readFileSync(resolve(root, "runtime/aot/macos-keychain.js"), "utf8")
  const g = globalThis as Record<symbol, unknown>
  const prevBridge = g[MACOS_KEYCHAIN_BRIDGE_SYM]
  const prevPath = process.env.CLAUDE_CODE_KEYCHAIN_PATH
  delete process.env.CLAUDE_CODE_KEYCHAIN_PATH
  try {
    // Evaluate the exact shipped runtime/aot/macos-keychain.js source in an isolated Function scope.
    const origPlatform = process.platform
    Object.defineProperty(process, "platform", { value: "darwin", configurable: true })
    try {
      new Function(bridgeSource)()
    } finally {
      Object.defineProperty(process, "platform", { value: origPlatform, configurable: true })
    }
    const installed = g[MACOS_KEYCHAIN_BRIDGE_SYM] as { __internal?: BridgeInternals } | undefined
    if (!installed?.__internal) throw new Error("Failed to load __internal from runtime/aot/macos-keychain.js")
    return installed.__internal
  } finally {
    if (prevPath === undefined) delete process.env.CLAUDE_CODE_KEYCHAIN_PATH
    else process.env.CLAUDE_CODE_KEYCHAIN_PATH = prevPath
    if (prevBridge === undefined) delete g[MACOS_KEYCHAIN_BRIDGE_SYM]
    else g[MACOS_KEYCHAIN_BRIDGE_SYM] = prevBridge
  }
}

function buildCustomMachoBinary(
  originalBytes: Buffer,
  outPath: string,
  preloadSource: Buffer,
  extraEdits: Array<{ name: string; fileOffset: number; original: string; patched: string }> = [],
): void {
  const parsed = macho64Arm64Backend.parse(originalBytes)
  const bunSection = macho64Arm64Backend.findBunSection(parsed)
  const blob = macho64Arm64Backend.extractBlob(originalBytes, bunSection)
  const edits = [...selectTargetEdits(darwinTarget, false), ...extraEdits]
  const magic = Buffer.from(darwinTarget.aot.magic, "ascii")
  const patchedBlob = buildPatchedBlob(
    blob,
    preloadSource,
    darwinTarget.preload.moduleName,
    edits,
    darwinTarget.aot.fileOffset,
    magic,
  )
  const rewritten = macho64Arm64Backend.rewrite(originalBytes, parsed, bunSection, patchedBlob.newBlob)
  writeFileSync(outPath, rewritten.out)
  chmodSync(outPath, 0o755)
}

/**
 * Assemble a tiny test-only RX cave at 0x123de000 (VA 0x117306000) in a test copy of the binary
 * that hooks `claude auth logout` (0x111f39920) when `globalThis.__pcc_kc_test_driver` is installed,
 * exposing a JS-callable dispatcher `(kind, arg0)` that invokes the real compiled AArch64 functions:
 *   kind 0: getSecureStorage()          (0x10f91d5e0)
 *   kind 1: legacyApiKeySyncRead()      (0x10cf7fe18)
 *   kind 2: legacyApiKeyAsyncRead()     (0x10fc4dacc)
 *   kind 3: legacyApiKeyWrite(apiKey)   (0x10fbbf264)
 *   kind 4: legacyApiKeyDelete()        (0x10fbcb85c)
 *   kind 5: legacyDeleteOuter()         (0x10fc49c2c wrapped in 0x1144d43f4 JSPromise)
 *   kind 6: oauthSaver(tokensObj)       (0x10fbf9dc8)
 *   kind 7: doctorProbe()               (0x111cf3a64 wrapped in 0x1144d43f4 JSPromise)
 *   kind 8: legacyReadSyncPublic()      (0x10cf7f6e8)
 *   kind 9: legacyReadAsyncPublic()     (0x10fbd4720)
 *   kind 10: install native invoke closure & call driver("direct", invokeFn) for synchronous try/catch & Agent SDK tests!
 *   kind 11: pluginEvalGuard1()         (0x116a12c54)
 *   kind 12: pluginEvalGuard2()         (0x116a12e74)
 *   kind 13: saveRefreshedOAuthTokensRespectingLock(opts) (0x10fbe0360 -> body#81179 at 0x10fbe0390)
 */
function buildNativeHarnessEdits(stockBytes: Buffer) {
  const VA_SLIDE = 0x104f28000
  const HARNESS_CAVE_FILE = 0x123de000
  const caveBaseVa = HARNESS_CAVE_FILE + VA_SLIDE
  const words: number[] = []
  const labels = new Map<string, number>()
  const fixups: Array<{ idx: number; fn: (pc: number) => number }> = []

  const curVa = () => caveBaseVa + words.length * 4
  const emit = (w: number) => words.push(w >>> 0)
  const label = (name: string) => labels.set(name, curVa())
  const fixup = (fn: (pc: number) => number) => {
    fixups.push({ idx: words.length, fn })
    words.push(0)
  }
  const res = (name: string) => {
    const v = labels.get(name)
    if (v === undefined) throw new Error(`missing harness label ${name}`)
    return v
  }

  const encB = (pc: number, dst: number) => (0x14000000 | (((dst - pc) / 4) & 0x03ffffff)) >>> 0
  const encBl = (pc: number, dst: number) => (0x94000000 | (((dst - pc) / 4) & 0x03ffffff)) >>> 0
  const encBCond = (cond: number, pc: number, dst: number) =>
    (0x54000000 | ((((dst - pc) / 4) & 0x7ffff) << 5) | cond) >>> 0
  const encAdrp = (rd: number, pc: number, dst: number) => {
    const pd = Math.floor(dst / 4096) - Math.floor(pc / 4096)
    return (0x90000000 | ((pd & 3) << 29) | (((pd >> 2) & 0x7ffff) << 5) | rd) >>> 0
  }
  const encAdr = (rd: number, pc: number, dst: number) => {
    const d = dst - pc
    return (0x10000000 | ((d & 3) << 29) | (((d >> 2) & 0x7ffff) << 5) | rd) >>> 0
  }
  const encAddImm = (rd: number, rn: number, imm: number) => (0x91000000 | (imm << 10) | (rn << 5) | rd) >>> 0
  const encSubImm = (rd: number, rn: number, imm: number) => (0xd1000000 | (imm << 10) | (rn << 5) | rd) >>> 0
  const encMov64 = (rd: number, rm: number) =>
    rd === 31 || rm === 31 ? encAddImm(rd, rm, 0) : (0xaa0003e0 | (rm << 16) | rd) >>> 0
  const encMovz = (rd: number, imm16: number) => (0xd2800000 | (imm16 << 5) | rd) >>> 0
  const encOrrReg = (rd: number, rn: number, rm: number) => (0xaa000000 | (rm << 16) | (rn << 5) | rd) >>> 0
  const encTstReg = (rn: number, rm: number) => (0xea00001f | (rm << 16) | (rn << 5)) >>> 0
  const encCmpReg = (rn: number, rm: number) => (0xeb00001f | (rm << 16) | (rn << 5)) >>> 0
  const encCmpImm32 = (rn: number, imm: number) => (0x7100001f | (imm << 10) | (rn << 5)) >>> 0
  const encLdrb = (rt: number, rn: number) => (0x39400000 | (rn << 5) | rt) >>> 0
  const encLdur64 = (rt: number, rn: number, simm9: number) =>
    (0xf8400000 | ((simm9 & 0x1ff) << 12) | (rn << 5) | rt) >>> 0
  const encLdr64Uoff = (rt: number, rn: number, off: number) => (0xf9400000 | ((off / 8) << 10) | (rn << 5) | rt) >>> 0
  const encLdr64Lsl3 = (rt: number, rn: number, rm: number) => (0xf8607800 | (rm << 16) | (rn << 5) | rt) >>> 0
  const encStpUoff = (r1: number, r2: number, off: number) =>
    (0xa9000000 | ((off / 8) << 15) | (r2 << 10) | (31 << 5) | r1) >>> 0
  const encStpPre = (r1: number, r2: number, off: number) =>
    (0xa9800000 | (((off / 8) & 0x7f) << 15) | (r2 << 10) | (31 << 5) | r1) >>> 0
  const encLdpPost = (r1: number, r2: number, off: number) =>
    (0xa8c00000 | (((off / 8) & 0x7f) << 15) | (r2 << 10) | (31 << 5) | r1) >>> 0
  const encCbz32 = (rt: number, pc: number, dst: number) =>
    (0x34000000 | ((((dst - pc) / 4) & 0x7ffff) << 5) | rt) >>> 0
  const encCbnz64 = (rt: number, pc: number, dst: number) =>
    (0xb5000000 | ((((dst - pc) / 4) & 0x7ffff) << 5) | rt) >>> 0
  const encBr = (rn: number) => (0xd61f0000 | (rn << 5)) >>> 0
  const encBlr = (rn: number) => (0xd63f0000 | (rn << 5)) >>> 0
  const encRet = () => 0xd65f03c0

  const callFar = (dst: number) => {
    fixup((pc) => encAdrp(16, pc, dst))
    emit(encAddImm(16, 16, dst & 0xfff))
    emit(encBlr(16))
  }
  const jumpFar = (dst: number) => {
    fixup((pc) => encAdrp(16, pc, dst))
    emit(encAddImm(16, 16, dst & 0xfff))
    emit(encBr(16))
  }

  label("h_cstr")
  emit(encStpPre(29, 30, -16))
  emit(encStpPre(19, 20, -16))
  emit(encMov64(19, 0))
  emit(encLdur64(20, 26, -8))
  label("h_cstr_loop")
  emit(encLdrb(1, 19))
  fixup((pc) => encCbz32(1, pc, res("h_cstr_done")))
  emit(encLdur64(2, 26, 0x58))
  emit(encLdr64Lsl3(12, 2, 1))
  emit(encMov64(11, 20))
  fixup((pc) => encBl(pc, 0x1144c95a0))
  emit(encMov64(20, 0))
  emit(encAddImm(19, 19, 1))
  fixup((pc) => encB(pc, res("h_cstr_loop")))
  label("h_cstr_done")
  emit(encMov64(0, 20))
  emit(encLdpPost(19, 20, 16))
  emit(encLdpPost(29, 30, 16))
  emit(encRet())

  // Entry from 0x111f39920 (body#158076): use registered BUNAOT01 call-site ReturnPC 0x111f39a70 (site #5, Plain)!
  label("h_entry")
  emit(encSubImm(31, 31, 0x30))
  fixup((pc) => encAdrp(17, pc, 0x111f39a70))
  emit(encAddImm(17, 17, 0xa70))
  emit(encStpUoff(29, 17, 0x00))
  emit(encLdr64Uoff(16, 26, 0x2350))
  emit(encLdr64Uoff(16, 16, 0x7b0))
  fixup((pc) => encCbnz64(16, pc, res("h_have_callee")))
  emit(encLdur64(16, 26, 0x70))
  label("h_have_callee")
  emit(encStpUoff(31, 16, 0x10))
  emit(encMovz(14, 1))
  emit(encMovz(15, 0xa))
  emit(encStpUoff(14, 15, 0x20))
  emit(encMov64(29, 31))
  emit(encStpPre(19, 20, -16))
  emit(encStpPre(21, 22, -16))
  emit(encMov64(21, 1))
  fixup((pc) => encAdr(0, pc, res("h_str_driver")))
  fixup((pc) => encBl(pc, res("h_cstr")))
  emit(encMov64(1, 0))
  emit(encLdur64(0, 26, 0x70))
  fixup((pc) => encBl(pc, 0x1144a84f4))
  emit(encMov64(19, 0))
  fixup((pc) => encBl(pc, 0x1143d36c0))
  fixup((pc) => encBCond(0, pc, res("h_resume_stock")))

  fixup((pc) => encAdr(0, pc, res("h_str_poll")))
  fixup((pc) => encBl(pc, res("h_cstr")))
  emit(encMov64(10, 19))
  fixup((pc) => encBl(pc, 0x114437e00))
  emit(encMov64(20, 0))
  fixup((pc) => encBl(pc, 0x1143d36c0))
  fixup((pc) => encBCond(0, pc, res("h_resume_stock"))) // null/false from poll -> resume stock CLI command!
  fixup((pc) => encAdr(0, pc, res("h_str_kind")))
  fixup((pc) => encBl(pc, res("h_cstr")))
  emit(encMov64(1, 0))
  emit(encMov64(0, 20))
  fixup((pc) => encBl(pc, 0x1144a84f4))
  emit(encMov64(21, 0))
  fixup((pc) => encAdr(0, pc, res("h_str_arg0")))
  fixup((pc) => encBl(pc, res("h_cstr")))
  emit(encMov64(1, 0))
  emit(encMov64(0, 20))
  fixup((pc) => encBl(pc, 0x1144a84f4))
  emit(encMov64(22, 0))

  // Dispatch on w21 (0..12), and catch synchronous exceptions via body#158076's outer promise handler or JSC catch!
  emit(encCmpImm32(21, 0))
  fixup((pc) => encBCond(1, pc, res("h_k1")))
  callFar(0x10f91d5e0)
  fixup((pc) => encB(pc, res("h_deliver")))

  label("h_k1")
  emit(encCmpImm32(21, 1))
  fixup((pc) => encBCond(1, pc, res("h_k2")))
  callFar(0x10cf7fe18)
  fixup((pc) => encB(pc, res("h_deliver")))

  label("h_k2")
  emit(encCmpImm32(21, 2))
  fixup((pc) => encBCond(1, pc, res("h_k3")))
  emit(encMovz(0, 0xa))
  callFar(0x10fc4dacc)
  fixup((pc) => encB(pc, res("h_deliver")))

  label("h_k3")
  emit(encCmpImm32(21, 3))
  fixup((pc) => encBCond(1, pc, res("h_k4")))
  emit(encMov64(0, 22))
  emit(encMovz(1, 0xa))
  emit(encMovz(2, 0xa))
  emit(encMovz(8, 0xa))
  callFar(0x10fbbf264)
  fixup((pc) => encB(pc, res("h_deliver")))

  label("h_k4")
  emit(encCmpImm32(21, 4))
  fixup((pc) => encBCond(1, pc, res("h_k5")))
  emit(encMovz(8, 0xa))
  callFar(0x10fbcb85c)
  fixup((pc) => encB(pc, res("h_deliver")))

  label("h_k5")
  emit(encCmpImm32(21, 5))
  fixup((pc) => encBCond(1, pc, res("h_k6")))
  fixup((pc) => encBl(pc, 0x1144d43f4))
  emit(encMov64(1, 0))
  emit(encMovz(0, 0xa))
  callFar(0x10fc49c2c)
  fixup((pc) => encB(pc, res("h_deliver")))

  label("h_k6")
  emit(encCmpImm32(21, 6))
  fixup((pc) => encBCond(1, pc, res("h_k7")))
  emit(encMov64(0, 22))
  emit(encMovz(1, 0xa))
  emit(encMovz(2, 0xa))
  emit(encMovz(3, 0xa))
  emit(encMovz(8, 0xa))
  callFar(0x10fbf9dc8)
  fixup((pc) => encB(pc, res("h_deliver")))

  label("h_k7")
  emit(encCmpImm32(21, 7))
  fixup((pc) => encBCond(1, pc, res("h_k8")))
  fixup((pc) => encBl(pc, 0x1144d43f4))
  emit(encMov64(1, 0))
  emit(encMovz(0, 0xa))
  callFar(0x111cf3a64)
  fixup((pc) => encB(pc, res("h_deliver")))

  label("h_k8")
  emit(encCmpImm32(21, 8))
  fixup((pc) => encBCond(1, pc, res("h_k9")))
  callFar(0x10cf7f6e8)
  fixup((pc) => encB(pc, res("h_deliver")))

  label("h_k9")
  emit(encCmpImm32(21, 9))
  fixup((pc) => encBCond(1, pc, res("h_k10")))
  callFar(0x10fbd4720)
  fixup((pc) => encB(pc, res("h_deliver")))

  // kind 10: allocate synchronous 1-capture closure 0x2f96 (0x10f91b7c4) tagged with SMI 0x7777 so JS can
  // invoke `val.call(0)` or `val.call(1)` synchronously inside `try { ... } catch (e) { Bun.gc(true) }`!
  label("h_k10")
  emit(encCmpImm32(21, 10))
  fixup((pc) => encBCond(1, pc, res("h_k11")))
  emit(encMovz(2, 0x7777))
  emit(encOrrReg(2, 2, 27))
  emit(encMovz(9, 0x2f96))
  callFar(0x1143cc260)
  fixup((pc) => encB(pc, res("h_deliver")))

  // kind 11: invoke body#308538 (0x116a12c54) directly to exercise plugin_eval_guard_1!
  label("h_k11")
  emit(encCmpImm32(21, 11))
  fixup((pc) => encBCond(1, pc, res("h_k12")))
  fixup((pc) => encBl(pc, 0x1144d43f4))
  emit(encMov64(4, 0))
  emit(encMovz(0, 0xa))
  emit(encMovz(1, 0xa))
  emit(encMovz(2, 0xa))
  emit(encMovz(3, 0xa))
  callFar(0x116a12c54)
  fixup((pc) => encB(pc, res("h_deliver")))

  // kind 12: enter body#308538 frame layout and jump to 0x116a12e74 (Z=0/NE) to exercise plugin_eval_guard_2!
  label("h_k12")
  emit(encCmpImm32(21, 12))
  fixup((pc) => encBCond(1, pc, res("h_k13")))
  fixup((pc) => encBl(pc, 0x1144d43f4))
  emit(encMov64(4, 0))
  emit(encMovz(2, 0xa))
  emit(encMovz(3, 0xa))
  fixup((pc) => encBl(pc, res("h_pe2_entry")))
  fixup((pc) => encB(pc, res("h_deliver")))

  // kind 13: invoke saveRefreshedOAuthTokensRespectingLock (body#81178 at 0x10fbe0360 -> body#81179 at 0x10fbe0390)!
  label("h_k13")
  emit(encMov64(0, 22))
  emit(encMovz(1, 0xa))
  emit(encMovz(2, 0xa))
  emit(encMovz(3, 0xa))
  emit(encMovz(8, 0xa))
  callFar(0x10fbe0360)

  label("h_deliver")
  emit(encMov64(20, 0))
  fixup((pc) => encAdr(0, pc, res("h_str_run")))
  fixup((pc) => encBl(pc, res("h_cstr")))
  emit(encMov64(1, 20))
  emit(encMov64(10, 19))
  fixup((pc) => encBl(pc, 0x1144381d0))
  emit(encLdpPost(21, 22, 16))
  emit(encLdpPost(19, 20, 16))
  emit(encLdr64Uoff(29, 31, 0x00))
  emit(encAddImm(31, 31, 0x30))
  emit(encLdr64Uoff(1, 31, 0x30))
  emit(encMov64(2, 0))
  jumpFar(0x111f3aef0)

  label("h_pe2_entry")
  emit(encStpPre(29, 30, -16))
  emit(encMov64(29, 31))
  emit(encSubImm(31, 31, 0x80))
  emit(encStpUoff(19, 20, 0x50))
  emit(encStpUoff(21, 22, 0x60))
  emit(encStpUoff(23, 24, 0x70))
  emit(encMov64(21, 4))
  emit(encMov64(22, 3))
  emit(encStpUoff(21, 22, 0x30))
  emit(encCmpReg(4, 31))
  jumpFar(0x116a12e74)

  label("h_resume_stock")
  emit(encMov64(1, 21))
  emit(encLdpPost(21, 22, 16))
  emit(encLdpPost(19, 20, 16))
  emit(encLdr64Uoff(29, 31, 0x00))
  emit(encAddImm(31, 31, 0x30))
  emit(0x38450020)
  jumpFar(0x111f39924)

  // Synchronous JS-callable trampoline hooked at 0x10f91b7d0 (inside body#74686, closure 0x2f96):
  // At 0x10f91b7d0, x0 = capture [x10, #0x10] and x8 = JS `this` receiver (`val.call(0)` or `val.call(1)`).
  // When capture x0 == SMI 0x7777, push a 48-byte Native CallFrame with ReturnPC = 0x10f91b7dc
  // (body#74686 registered Plain call site #1, returnOffset 6) and call getSecureStorage (w8 == 0) or legacySyncRead (w8 != 0)!
  label("h_sync_trampoline")
  emit(encMovz(16, 0x7777))
  emit(encOrrReg(16, 16, 27))
  emit(encCmpReg(0, 16))
  fixup((pc) => encBCond(1, pc, res("h_sync_stock")))
  emit(encSubImm(31, 31, 0x30))
  fixup((pc) => encAdrp(17, pc, 0x10f91b7dc))
  emit(encAddImm(17, 17, 0x7dc))
  emit(encStpUoff(29, 17, 0x00))
  emit(encLdr64Uoff(16, 26, 0x2350))
  emit(encLdr64Uoff(16, 16, 0x7b0))
  fixup((pc) => encCbnz64(16, pc, res("h_sync_callee")))
  emit(encLdur64(16, 26, 0x70))
  label("h_sync_callee")
  emit(encStpUoff(31, 16, 0x10))
  emit(encMovz(14, 1))
  emit(encMovz(15, 0xa))
  emit(encStpUoff(14, 15, 0x20))
  emit(encMov64(29, 31))
  // When `this` (x8) is a JSCell* (`tst x8, x28` == EQ), dispatch `{ options, prompt }` to compiled
  // 2.1.358 Agent SDK `query(options, prompt)` (`body#246932` at 0x114d23a58)!
  // Restore x19/x20 and sp == x29 BEFORE `callFar(0x114d23a58)` so JSC C++ `unwind()` works cleanly on throws.
  emit(encTstReg(8, 28))
  fixup((pc) => encBCond(0, pc, res("h_sync_sdk_query")))
  emit(encCmpImm32(8, 0))
  fixup((pc) => encBCond(1, pc, res("h_sync_not0")))
  callFar(0x10f91d5e0)
  fixup((pc) => encB(pc, res("h_sync_ret")))
  label("h_sync_not0")
  emit(encCmpImm32(8, 1))
  fixup((pc) => encBCond(1, pc, res("h_sync_sdk_init")))
  callFar(0x10cf7fe18)
  fixup((pc) => encB(pc, res("h_sync_ret")))
  label("h_sync_sdk_init")
  callFar(0x10e305b94)
  callFar(0x114d231c0)
  fixup((pc) => encB(pc, res("h_sync_ret")))
  label("h_sync_sdk_query")
  emit(encStpPre(19, 20, -16))
  emit(encMov64(19, 8))
  fixup((pc) => encAdr(0, pc, res("h_str_options")))
  fixup((pc) => encBl(pc, res("h_cstr")))
  emit(encMov64(1, 0))
  emit(encMov64(0, 19))
  fixup((pc) => encBl(pc, 0x1144a84f4))
  emit(encMov64(20, 0))
  fixup((pc) => encAdr(0, pc, res("h_str_prompt")))
  fixup((pc) => encBl(pc, res("h_cstr")))
  emit(encMov64(1, 0))
  emit(encMov64(0, 19))
  fixup((pc) => encBl(pc, 0x1144a84f4))
  emit(encMov64(1, 0))
  emit(encMov64(0, 20))
  emit(encLdpPost(19, 20, 16))
  callFar(0x114d23a58)
  label("h_sync_ret")
  emit(encLdr64Uoff(29, 31, 0x00))
  emit(encAddImm(31, 31, 0x30))
  emit(encLdpPost(29, 30, 16))
  emit(encRet())
  label("h_sync_stock")
  emit(encMovz(9, 0xae38))
  jumpFar(0x10f91b7d4)

  const rawBytes: number[] = []
  for (let i = 0; i < words.length; i++) {
    const w = words[i] ?? 0
    rawBytes.push(w & 0xff, (w >>> 8) & 0xff, (w >>> 16) & 0xff, (w >>> 24) & 0xff)
  }
  const pushStr = (name: string, s: string) => {
    labels.set(name, caveBaseVa + rawBytes.length)
    for (const c of Buffer.from(s, "utf8")) rawBytes.push(c)
    rawBytes.push(0)
  }
  pushStr("h_str_driver", "__pcc_kc_test_driver")
  pushStr("h_str_poll", "poll")
  pushStr("h_str_kind", "kind")
  pushStr("h_str_arg0", "arg0")
  pushStr("h_str_run", "run")
  pushStr("h_str_options", "options")
  pushStr("h_str_prompt", "prompt")
  while (rawBytes.length % 4 !== 0) rawBytes.push(0)

  const caveBuf = Buffer.from(rawBytes)
  for (const f of fixups) {
    caveBuf.writeUInt32LE(f.fn(caveBaseVa + f.idx * 4) >>> 0, f.idx * 4)
  }

  const hookVa = 0x111f39920
  const hookFile = hookVa - VA_SLIDE
  const entryVa = res("h_entry")
  const hookBuf = Buffer.alloc(4)
  hookBuf.writeUInt32LE(encB(hookVa, entryVa), 0)

  const syncHookVa = 0x10f91b7d0
  const syncHookFile = syncHookVa - VA_SLIDE
  const syncHookBuf = Buffer.alloc(4)
  syncHookBuf.writeUInt32LE(encB(syncHookVa, res("h_sync_trampoline")), 0)

  return [
    {
      name: "test.kc_harness_sync_hook",
      fileOffset: syncHookFile,
      original: stockBytes.subarray(syncHookFile, syncHookFile + 4).toString("hex"),
      patched: syncHookBuf.toString("hex"),
    },
    {
      name: "test.kc_harness_hook",
      fileOffset: hookFile,
      original: stockBytes.subarray(hookFile, hookFile + 4).toString("hex"),
      patched: hookBuf.toString("hex"),
    },
    {
      name: "test.kc_harness_cave",
      fileOffset: HARNESS_CAVE_FILE,
      original: Buffer.alloc(caveBuf.length, 0).toString("hex"),
      patched: caveBuf.toString("hex"),
    },
  ]
}

const HARNESS_DRIVER_JS = `
{
  const action = process.env.PCC_KC_HARNESS_ACTION;
  if (action) {
    const fsSync = process.getBuiltinModule("node:fs");
    const osMod = process.getBuiltinModule("node:os");
    const pathMod = process.getBuiltinModule("node:path");
    const bridgeSym = Symbol.for("patched-claude-code.macos-keychain.v1");
    let gcOnBridgeCount = 0;
    let gcInStockFallthroughCount = 0;
    let inHarnessPollDispatch = false;
    let stackSample = "";

    const assertContainedHarnessPath = (rawPath, requireKeychainSuffix) => {
      const suiteRoot = process.env.PCC_KC_SUITE_ROOT;
      if (!suiteRoot || !suiteRoot.startsWith("/")) {
        throw new Error("Harness missing canonical PCC_KC_SUITE_ROOT.");
      }
      if (typeof rawPath !== "string" || !rawPath.startsWith("/") || /[\\0\\r\\n]/.test(rawPath)) {
        throw new Error("Harness refusing non-canonical storage path: " + String(rawPath));
      }
      if (requireKeychainSuffix && (!rawPath.endsWith(".keychain-db") || pathMod.basename(rawPath) === ".keychain-db")) {
        throw new Error("Harness refusing non-.keychain-db Keychain path: " + rawPath);
      }
      const suiteReal = fsSync.realpathSync(suiteRoot);
      const lexical = pathMod.resolve(rawPath);
      if (requireKeychainSuffix && (!lexical.endsWith(".keychain-db") || pathMod.basename(lexical) === ".keychain-db")) {
        throw new Error("Harness refusing normalized non-.keychain-db Keychain path: " + rawPath);
      }
      if (fsSync.existsSync(lexical)) {
        const st = fsSync.lstatSync(lexical);
        if (st.isSymbolicLink()) {
          throw new Error("Harness refusing symlink Keychain/storage path: " + rawPath);
        }
        const targetReal = fsSync.realpathSync(lexical);
        if (targetReal !== suiteReal && !targetReal.startsWith(suiteReal + "/")) {
          throw new Error("Harness refusing path escaping suite root (" + suiteReal + "): " + rawPath);
        }
        if (requireKeychainSuffix && (!targetReal.startsWith(suiteReal + "/") || st.isDirectory())) {
          throw new Error("Harness refusing invalid Keychain target inside suite: " + rawPath);
        }
        return targetReal;
      }
      const tail = [];
      let cursor = lexical;
      while (!fsSync.existsSync(cursor)) {
        const parent = pathMod.dirname(cursor);
        if (parent === cursor) break;
        tail.unshift(pathMod.basename(cursor));
        cursor = parent;
      }
      if (fsSync.lstatSync(cursor).isSymbolicLink()) {
        throw new Error("Harness refusing symlink ancestor in path: " + cursor);
      }
      const canonical = pathMod.join(fsSync.realpathSync(cursor), ...tail);
      if (!canonical.startsWith(suiteReal + "/")) {
        throw new Error("Harness refusing Keychain/storage operation outside suite (" + suiteReal + "): " + rawPath);
      }
      return canonical;
    };

    const verifyHarnessEnvironmentContainment = () => {
      if (process.env.CLAUDE_CONFIG_DIR !== undefined) {
        assertContainedHarnessPath(process.env.CLAUDE_CONFIG_DIR, false);
      }
      if (process.env.CLAUDE_SECURESTORAGE_CONFIG_DIR !== undefined) {
        assertContainedHarnessPath(process.env.CLAUDE_SECURESTORAGE_CONFIG_DIR, false);
      }
      if (process.env.CLAUDE_CODE_KEYCHAIN_PATH !== undefined) {
        assertContainedHarnessPath(process.env.CLAUDE_CODE_KEYCHAIN_PATH, true);
      }
    };

    // Optional forced-GC + stack-walk wrapper while AArch64 cave frames are live on the call stack!
    if (process.env.PCC_KC_FORCE_GC_IN_CAVE === "1") {
      if (globalThis[bridgeSym] && typeof globalThis[bridgeSym].aot === "function") {
        const origAot = globalThis[bridgeSym].aot;
        Object.defineProperty(globalThis[bridgeSym], "aot", {
          value(op, a, b, c) {
            gcOnBridgeCount++;
            Bun.gc(true);
            stackSample = String(new Error("cave-stack-probe-" + String(op)).stack || "");
            return origAot(op, a, b, c);
          },
          configurable: true,
          writable: false,
        });
      }
      if (typeof osMod.userInfo === "function") {
        const origUserInfo = osMod.userInfo.bind(osMod);
        osMod.userInfo = (...uArgs) => {
          if (inHarnessPollDispatch) {
            gcInStockFallthroughCount++;
            Bun.gc(true);
            stackSample = String(new Error("cave-stock-fallthrough-gc-probe").stack || "");
          }
          return origUserInfo(...uArgs);
        };
      }
    }

    const maybeRemoveBefore = () => {
      if (process.env.PCC_KC_REMOVE_BEFORE === "1" && process.env.CLAUDE_CODE_KEYCHAIN_PATH) {
        const safeKcPath = assertContainedHarnessPath(process.env.CLAUDE_CODE_KEYCHAIN_PATH, true);
        Bun.spawnSync({ cmd: ["/usr/bin/security", "delete-keychain", safeKcPath], stdout: "ignore", stderr: "ignore" });
        try { fsSync.rmSync(safeKcPath, { force: true }); } catch {}
      }
    };

    // Allow deferring CLAUDE_CODE_KEYCHAIN_PATH activation until after entrypoint_guard
    // so unpreloadedHarnessBin can test mode-3 missing-bridge behavior on every individual hook!
    const activateDeferredPath = () => {
      if (process.env.PCC_KC_DEFERRED_KEYCHAIN_PATH !== undefined) {
        const safeDeferred = assertContainedHarnessPath(process.env.PCC_KC_DEFERRED_KEYCHAIN_PATH, true);
        delete process.env.PATCHED_CLAUDE_CODE_MATERIALIZED_CREDENTIALS;
        process.env.CLAUDE_CODE_KEYCHAIN_PATH = safeDeferred;
      }
      if (process.env.PCC_KC_DEFERRED_OAUTH_FD !== undefined) {
        delete process.env.PATCHED_CLAUDE_CODE_MATERIALIZED_CREDENTIALS;
        process.env.CLAUDE_CODE_OAUTH_TOKEN_FILE_DESCRIPTOR = process.env.PCC_KC_DEFERRED_OAUTH_FD;
      }
      verifyHarnessEnvironmentContainment();
    };

    globalThis.__pcc_kc_test_driver = (phase, val) => {
      if (phase === "poll") {
        try {
          activateDeferredPath();
        } catch (containErr) {
          process.stderr.write((containErr instanceof Error ? containErr.message : String(containErr)) + "\\n");
          process.exit(2);
        }
        inHarnessPollDispatch = true;
        if (action === "resume-stock-after-defer") return null;
        if (
          action === "storage-read" ||
          action === "storage-read-async-cold" ||
          action === "storage-write-delete" ||
          action === "storage-mutate"
        ) {
          return { kind: 0, arg0: undefined };
        }
        if (action === "legacy-sync-read") return { kind: 1, arg0: undefined };
        if (action === "legacy-async-read") return { kind: 2, arg0: undefined };
        if (action === "legacy-guard-sync") return { kind: 8, arg0: undefined };
        if (action === "legacy-guard-async") return { kind: 9, arg0: undefined };
        if (action === "legacy-write") { maybeRemoveBefore(); return { kind: 3, arg0: process.env.PCC_KC_API_KEY ?? "" }; }
        if (action === "legacy-delete") { maybeRemoveBefore(); return { kind: 4, arg0: undefined }; }
        if (action === "legacy-delete-outer") { maybeRemoveBefore(); return { kind: 5, arg0: undefined }; }
        if (action === "oauth-saver") {
          maybeRemoveBefore();
          return {
            kind: 6,
            arg0: {
              accessToken: process.env.PCC_KC_ACCESS ?? "synthetic-oauth-saver-access",
              refreshToken: process.env.PCC_KC_REFRESH ?? "synthetic-oauth-saver-refresh",
              expiresAt: Date.now() + 3600000,
              scopes: ["user:profile", "user:inference"],
              subscriptionType: "pro",
              rateLimitTier: null,
            },
          };
        }
        if (action === "oauth-cas-refresh") {
          maybeRemoveBefore();
          return {
            kind: 13,
            arg0: {
              // The native saver checks the lock at mutation time.
              isCompromised: () => process.env.PCC_KC_COMPROMISED === "1",
              postedRefreshToken: process.env.PCC_KC_POSTED_REFRESH ?? "",
              refreshedTokens: {
                accessToken: process.env.PCC_KC_ACCESS ?? "synthetic-cas-refresh-access",
                refreshToken: process.env.PCC_KC_REFRESH ?? "synthetic-cas-refresh-token",
                expiresAt: Date.now() + 3600000,
                scopes: ["user:profile", "user:inference"],
                subscriptionType: "pro",
                rateLimitTier: null,
              },
              credentials: undefined,
            },
          };
        }
        if (action === "doctor-probe") { maybeRemoveBefore(); return { kind: 7, arg0: undefined }; }
        if (action === "caught-sync-throws" || action === "sdk-session-store") return { kind: 10, arg0: undefined };
        if (action === "plugin-eval-guard-1") return { kind: 11, arg0: undefined };
        if (action === "plugin-eval-guard-2") return { kind: 12, arg0: undefined };
        throw new Error("Unknown PCC_KC_HARNESS_ACTION: " + action);
      }
      return (async () => {
        try {
          if (action === "sdk-session-store") {
            // Initialize compiled 2.1.358 Agent SDK ESM module (body#246930 at 0x114d231c0) once!
            val.call(2);
            const invokeSdkQuery = (options, prompt) => val.call({ options, prompt });
            const storeFile = assertContainedHarnessPath(process.env.PCC_KC_SDK_STORE_FILE ?? "", false);
            const execPath = assertContainedHarnessPath(process.env.PCC_KC_SDK_EXECUTABLE ?? "", false);
            const projectCwd = assertContainedHarnessPath(process.env.PCC_KC_SDK_CWD ?? "", false);
            const ephemeralCfg = assertContainedHarnessPath(process.env.PCC_KC_SDK_EPHEMERAL_CFG ?? "", false);
            const secureCfg = assertContainedHarnessPath(process.env.PCC_KC_SDK_SECURE_CFG ?? "", false);
            const kcPath = assertContainedHarnessPath(process.env.PCC_KC_SDK_KEYCHAIN_PATH ?? "", true);
            const modPluginDir = assertContainedHarnessPath(process.env.PCC_KC_SDK_PLUGIN_DIR ?? "", false);
            const mode = process.env.PCC_KC_SDK_MODE ?? "turn1";
            const prompt = process.env.PCC_KC_SDK_PROMPT ?? "Hello";
            const requestedResumeId = process.env.PCC_KC_SDK_RESUME_ID ?? "";
            const omitChildKeychainPath = process.env.PCC_KC_SDK_OMIT_CHILD_KC === "1";

            const loadBackingState = () => {
              if (!fsSync.existsSync(storeFile)) {
                return { sessions: {}, appendCalls: [], loadCalls: [], listSessionsCalls: [] };
              }
              return JSON.parse(fsSync.readFileSync(storeFile, "utf8"));
            };
            const saveBackingState = (st) => {
              fsSync.writeFileSync(storeFile, JSON.stringify(st, null, 2) + "\\n");
            };

            const sessionStore = {
              async append(key, entries) {
                const st = loadBackingState();
                const composite = String(key.projectKey) + "/" + String(key.sessionId);
                if (!st.sessions[composite]) {
                  st.sessions[composite] = {
                    projectKey: key.projectKey,
                    sessionId: key.sessionId,
                    mtime: 0,
                    entries: [],
                  };
                }
                if (!key.subkey) {
                  for (const entry of entries) {
                    st.sessions[composite].entries.push(entry);
                  }
                }
                st.sessions[composite].mtime = Date.now();
                st.appendCalls.push({ key, entryCount: Array.isArray(entries) ? entries.length : 0 });
                saveBackingState(st);
              },
              async load(key) {
                const st = loadBackingState();
                st.loadCalls.push(key);
                saveBackingState(st);
                const composite = String(key.projectKey) + "/" + String(key.sessionId);
                return st.sessions[composite] ? st.sessions[composite].entries : null;
              },
              async listSessions(dir) {
                const st = loadBackingState();
                st.listSessionsCalls.push(dir ?? "");
                saveBackingState(st);
                return Object.values(st.sessions)
                  .filter((s) => !dir || s.projectKey === dir)
                  .map((s) => ({ sessionId: s.sessionId, mtime: s.mtime }));
              },
            };

            if (mode === "validation") {
              let missingListErr = null;
              let persistFalseErr = null;
              try {
                invokeSdkQuery(
                  {
                    pathToClaudeCodeExecutable: execPath,
                    cwd: projectCwd,
                    sessionStore: { append: sessionStore.append },
                    continue: true,
                  },
                  prompt,
                );
              } catch (e1) {
                Bun.gc(true);
                missingListErr = e1 instanceof Error ? e1.message : String(e1);
              }
              try {
                invokeSdkQuery(
                  {
                    pathToClaudeCodeExecutable: execPath,
                    cwd: projectCwd,
                    sessionStore,
                    persistSession: false,
                  },
                  prompt,
                );
              } catch (e2) {
                Bun.gc(true);
                persistFalseErr = e2 instanceof Error ? e2.message : String(e2);
              }
              process.stdout.write(JSON.stringify({ missingListErr, persistFalseErr }) + "\\n");
              process.exit(0);
            }

            const childEnv = {};
            for (const [k, v] of Object.entries(process.env)) {
              if (v === undefined || k.startsWith("PCC_KC_")) continue;
              childEnv[k] = v;
            }
            childEnv.CLAUDE_CONFIG_DIR = ephemeralCfg;
            childEnv.CLAUDE_SECURESTORAGE_CONFIG_DIR = secureCfg;
            if (omitChildKeychainPath) {
              delete childEnv.CLAUDE_CODE_KEYCHAIN_PATH;
            } else {
              childEnv.CLAUDE_CODE_KEYCHAIN_PATH = kcPath;
            }

            const useSessionStore =
              mode === "turn1" ||
              mode === "hydrated-resume" ||
              mode === "hydrated-continue" ||
              mode === "hydrated-parent-env";
            const sdkOptions = {
              pathToClaudeCodeExecutable: execPath,
              cwd: projectCwd,
              ...(useSessionStore ? { sessionStore } : {}),
              env: childEnv,
              plugins: [{ type: "local", path: modPluginDir }],
              settingSources: ["user"],
              ...(mode === "hydrated-resume" || mode === "local-resume" ? { resume: requestedResumeId } : {}),
              ...(mode === "hydrated-continue" || mode === "hydrated-parent-env" || mode === "local-continue"
                ? { continue: true }
                : {}),
            };

            const q = invokeSdkQuery(sdkOptions, prompt);
            const messageTypes = [];
            let resultSessionId = "";
            let resultText = "";
            let resultErrors = [];
            let isError = false;
            for await (const msg of q) {
              if (!msg || typeof msg !== "object") continue;
              messageTypes.push(String(msg.type) + (msg.subtype ? ":" + String(msg.subtype) : ""));
              if (typeof msg.session_id === "string" && msg.session_id.length > 0) {
                resultSessionId = msg.session_id;
              }
              if (msg.type === "result") {
                isError = Boolean(msg.is_error);
                if (typeof msg.result === "string") resultText = msg.result;
                if (Array.isArray(msg.errors)) resultErrors = msg.errors.map(String);
              }
            }
            process.stdout.write(
              JSON.stringify({
                mode,
                messageTypes,
                resultSessionId,
                resultText,
                resultErrors,
                isError,
              }) + "\\n",
            );
            process.exit(0);
          }
          if (action === "caught-sync-throws") {
            let caughtStorage = null;
            let caughtLegacy = null;
            try {
              val.call(0);
            } catch (e1) {
              Bun.gc(true);
              caughtStorage = {
                message: e1 instanceof Error ? e1.message : String(e1),
                hasStack: Boolean(e1 && typeof e1 === "object" && e1.stack),
              };
            }
            try {
              val.call(1);
            } catch (e2) {
              Bun.gc(true);
              caughtLegacy = {
                message: e2 instanceof Error ? e2.message : String(e2),
                hasStack: Boolean(e2 && typeof e2 === "object" && e2.stack),
              };
            }
            Bun.gc(true);
            process.stdout.write(JSON.stringify({ caughtStorage, caughtLegacy }) + "\\n");
            process.exit(0);
          }
          if (action === "storage-read") {
            const syncVal = val.read();
            const asyncVal = await val.readAsync();
            process.stdout.write(JSON.stringify({ name: val.name, syncVal, asyncVal, gcOnBridgeCount, hasStack: stackSample.length > 0 }) + "\\n");
          } else if (action === "storage-read-async-cold") {
            // Cold-cache readAsync() in a fresh process WITHOUT calling read() first!
            const asyncVal = await val.readAsync();
            process.stdout.write(JSON.stringify({ name: val.name, asyncVal, gcOnBridgeCount, hasStack: stackSample.length > 0 }) + "\\n");
          } else if (action === "storage-write-delete") {
            const u1 = await val.update({ claudeAiOauth: { accessToken: process.env.PCC_KC_ACCESS_A, refreshToken: process.env.PCC_KC_REFRESH_A } });
            const u2 = await val.mutate((prev) => {
              if (process.env.PCC_KC_FORCE_GC_IN_CAVE === "1") Bun.gc(true);
              return {
                ...prev,
                claudeAiOauth: { accessToken: process.env.PCC_KC_ACCESS_B, refreshToken: process.env.PCC_KC_REFRESH_B },
              };
            });
            const afterWrite = await val.readAsyncStrict();
            let deleted = false;
            let afterDelete = null;
            if (process.env.PCC_KC_DO_DELETE === "1") {
              deleted = await val.delete();
              afterDelete = await val.readAsyncStrict();
            }
            process.stdout.write(JSON.stringify({ u1, u2, afterWrite, deleted, afterDelete, gcOnBridgeCount }) + "\\n");
          } else if (action === "storage-mutate") {
            const field = process.env.PCC_KC_MUTATE_FIELD;
            const fval = process.env.PCC_KC_MUTATE_VALUE;
            const holdMs = Number(process.env.PCC_KC_MUTATE_HOLD_MS ?? "0");
            const readyFile = process.env.PCC_KC_MUTATE_READY_FILE;
            const res = await val.mutate((prev) => {
              if (readyFile) fsSync.writeFileSync(readyFile, String(process.pid));
              if (holdMs > 0) Bun.sleepSync(holdMs);
              Bun.gc(true);
              return { ...prev, [field]: fval };
            });
            process.stdout.write(JSON.stringify(res) + "\\n");
          } else {
            const resolved = await val;
            process.stdout.write(JSON.stringify({ result: resolved ?? null, gcOnBridgeCount, gcInStockFallthroughCount, hasStack: stackSample.length > 0 }) + "\\n");
          }
          process.exit(0);
        } catch (err) {
          Bun.gc(true);
          process.stderr.write((err instanceof Error ? err.message : String(err)) + "\\n");
          process.exit(1);
        }
      })();
    };
  }
}
`

function ensureDarwinDistSynchronized(): void {
  if (!isDarwinArm64Host || !existsSync(stockFullPath)) return
  const verifyRes = Bun.spawnSync([process.execPath, "tools/patch/aot-darwin.ts", "verify", stockFullPath], {
    cwd: root,
    stdout: "pipe",
    stderr: "pipe",
    timeout: 60_000,
  })
  if (verifyRes.exitCode !== 0) {
    const buildRes = Bun.spawnSync([process.execPath, "tools/patch/aot-darwin.ts", "build", stockFullPath], {
      cwd: root,
      stdout: "pipe",
      stderr: "pipe",
      timeout: 60_000,
    })
    expect(buildRes.exitCode, buildRes.stderr.toString()).toBe(0)
  }
}

describe("Darwin arm64 AOT Keychain obligation, admission, and shipped bridge unit invariants", () => {
  test("binds all 16 explicit-macos-keychain native edits and keeps Darwin releaseEligible fail-closed under ADR-0007", () => {
    const kcGroup = darwinTarget.editGroups.find((g) => g.id === "explicit-macos-keychain")
    expect(kcGroup).toBeDefined()
    expect(kcGroup?.applyInProbe).toBe(false)
    expect(kcGroup?.edits).toHaveLength(16)
    expect(darwinTarget.preload.appendSourceFiles).toEqual(["per-model-prepare-options.js", "macos-keychain.js"])

    ensureDarwinDistSynchronized()
    const receiptPath = resolve(root, darwinDirectory, "receipt.json")
    if (isDarwinArm64Host) {
      expect(existsSync(receiptPath)).toBe(true)
    }
    if (existsSync(receiptPath)) {
      const report = deriveAotAdmissionFromReceipt(receiptPath, { root })
      const receipt = JSON.parse(readFileSync(receiptPath, "utf8")) as { releaseEligible: boolean; aotEdits: unknown[] }
      expect(receipt.releaseEligible).toBe(report.releaseEligible)
      expect(receipt.aotEdits).toHaveLength(256)
      if (report.releaseEligible) {
        expect(report.errors).toEqual([])
      }
      expect(report.blockerCategories.missingRealizationOrEdit).toEqual([])
      expect(report.errors.filter((e) => e.startsWith("aotEdits:"))).toEqual([])
      expect(report.errors.filter((e) => e.startsWith("manifest feature"))).toEqual([])
    }
  }, 60_000)

  test("scans all 327,278 Darwin AOT bodies to prove zero unpatched inline or direct se(L, B) bypasses remain", () => {
    if (!existsSync(stockFullPath)) {
      expect(isDarwinArm64Host).toBe(false)
      return
    }
    const stockBytes = readFileSync(stockFullPath)
    expect(sha256(stockBytes)).toBe(darwinInputHash)
    const img = parseImage(stockBytes, "stock")
    expect(img.header.counts.functions).toBe(327_278)

    const patchedBytes = Buffer.from(stockBytes)
    for (const edit of selectTargetEdits(darwinTarget, false)) {
      const width = edit.original.length / 2
      expect(stockBytes.subarray(edit.fileOffset, edit.fileOffset + width).toString("hex"), edit.name).toBe(
        edit.original,
      )
      Buffer.from(edit.patched, "hex").copy(patchedBytes, edit.fileOffset)
    }

    const storageGetter = img.body(74706) // fn=21499 getSecureStorage()
    const fallbackComposer = img.body(74725) // fn=21518 se(L, B)
    const oauthCasRefresh = img.body(81179) // fn=505198 saveRefreshedOAuthTokensRespectingLock()
    expect(storageGetter.functionId).toBe(21_499)
    expect(fallbackComposer.functionId).toBe(21_518)
    expect(oauthCasRefresh.functionId).toBe(505_198)

    // 1. Exhaustive SideTables.inline scan across all 327,278 AOT bodies:
    //    body#81179 is the sole body inlining getSecureStorage() (fn=21499), and zero bodies inline se(L, B) (fn=21518).
    const inlinersOfGetter: number[] = []
    const inlinersOfComposer: number[] = []
    for (let bi = 0; bi < img.header.counts.functions; bi++) {
      const b = img.body(bi)
      if (b.inline.some((inl) => inl.functionId === storageGetter.functionId)) inlinersOfGetter.push(bi)
      if (b.inline.some((inl) => inl.functionId === fallbackComposer.functionId)) inlinersOfComposer.push(bi)
    }
    expect(inlinersOfGetter).toEqual([81_179])
    expect(inlinersOfComposer).toEqual([])

    // 2. Indirect dispatch scan: neither body#74706 nor body#74725 is exposed via ClosureWords or MethodTable.
    for (const cw of img.closures()) {
      expect(cw.entry >= fallbackComposer.start && cw.entry < fallbackComposer.end).toBe(false)
    }
    for (const mt of img.methods()) {
      expect(mt.entry >= fallbackComposer.start && mt.entry < fallbackComposer.end).toBe(false)
    }

    // 3. Exhaustive machine-code branch scan across [codeStart, funcEnd) in the patched image:
    //    Zero external b/bl branches target body#74725 outside body#74706 (whose own prologue is hooked at +0x8).
    const codeStart = img.header.codeBase
    const funcEnd = codeStart + img.header.code.functionsEnd
    const sharedRanges = img.shared.map((s) => [codeStart + s, codeStart + s + img.header.code.sharedCodeSize] as const)
    const isShared = (pc: number) => sharedRanges.some(([s0, s1]) => pc >= s0 && pc < s1)

    const externalBranchesToComposer: Array<{ callerBody: number | null; pc: number; dst: number }> = []
    for (let pc = codeStart; pc + 4 <= funcEnd; pc += 4) {
      if (isShared(pc)) continue
      const w = patchedBytes.readUInt32LE(pc)
      const op6 = w >>> 26
      if (op6 !== 0b100101 && op6 !== 0b000101) continue
      const dst = resolveArm64BranchTarget(patchedBytes, pc, w, codeStart, funcEnd)
      if (dst < fallbackComposer.start || dst >= fallbackComposer.end) continue
      const callerIdx = img.locate(pc)
      if (callerIdx === 74_725) continue // intra-body branch
      externalBranchesToComposer.push({ callerBody: callerIdx, pc, dst })
    }
    expect(externalBranchesToComposer).toEqual([
      {
        callerBody: 74_706,
        pc: 0xa9f5628,
        dst: fallbackComposer.start,
      },
    ])

    // 4. Verify body#81179's patched call at 0xacb8830 targets body#74706 entry (0xa9f55e0 / VA 0x10f91d5e0)
    //    and its ReturnPC (0xacb8834, word offset 0x129) is registered in body#81179 SideTables.sites.
    const patchedCallSiteFile = 0xacb8830
    const patchedWord = patchedBytes.readUInt32LE(patchedCallSiteFile)
    expect(patchedWord >>> 26).toBe(0b100101) // bl
    expect(resolveArm64BranchTarget(patchedBytes, patchedCallSiteFile, patchedWord, codeStart, funcEnd)).toBe(
      storageGetter.start,
    )
    const expectedReturnWordOffset = (patchedCallSiteFile + 4 - oauthCasRefresh.start) / 4
    expect(expectedReturnWordOffset).toBe(0x129)
    const matchingSite = oauthCasRefresh.sites.find((s) => s.returnOffset === expectedReturnWordOffset)
    expect(matchingSite).toBeDefined()
    expect(matchingSite?.inlineFrame).toBe(3)
    expect(oauthCasRefresh.inline[(matchingSite?.inlineFrame ?? 0) - 1]?.functionId).toBe(storageGetter.functionId)
  }, 60_000)

  test("shipped macos-keychain.js enforces 4032-byte stdin boundary, quoting, control-char rejection, live-owner lock heartbeat, bounded stale retries, scoped AsyncLocalStorage tokens, and cache revocation", async () => {
    const internals = loadShippedBridgeInternals()
    expect(internals.SECURITY_STDIN_LINE_LIMIT).toBe(4032)
    expect(internals.LOCK_STALE_MS).toBeGreaterThan(30_000)

    // 1. Quoting, Unicode, spaces, quotes/backslashes, and hostile NUL/CR/LF operands
    const unicodePath = '/tmp/密钥链 "test"\\dir/profile.keychain-db'
    const cmdLine = internals.serializeSecurityInteractiveCommand([
      "add-generic-password",
      "-U",
      "-a",
      'acct "A"\\B',
      "-s",
      "Claude Code-credentials",
      "-X",
      "7b7d",
      unicodePath,
    ])
    expect(cmdLine.endsWith("\n")).toBe(true)
    expect(cmdLine.slice(0, -1)).not.toContain("\n")
    expect(cmdLine).toContain('"acct \\"A\\"\\\\B"')
    expect(cmdLine).toContain('"/tmp/密钥链 \\"test\\"\\\\dir/profile.keychain-db"')

    for (const bad of ["bad\0nul", "bad\rcr", "bad\nlf"]) {
      expect(() => internals.quoteSecurityOperand(bad)).toThrow(/must not contain NUL, CR, or LF/)
      expect(() => internals.resolveExplicitKeychainPath({ CLAUDE_CODE_KEYCHAIN_PATH: `/tmp/${bad}` })).toThrow(
        /must not contain NUL, CR, or LF/,
      )
    }
    expect(() => internals.resolveExplicitKeychainPath({ CLAUDE_CODE_KEYCHAIN_PATH: "" })).toThrow(
      /must be an absolute path; received ""/,
    )

    // 2. Exact 4032-byte UTF-8 stdin boundary vs 4033-byte (odd base) and 4034-byte (even base) rejection
    //    (without leaking secret payload in error!)
    let writtenStdin = ""
    const mockRunner = {
      runSync: () => ({ exitCode: 0, stdout: "{}" }),
      run: async (args: string[], input?: string) => {
        if (args[0] === "-i") writtenStdin = input ?? ""
        return { exitCode: 0, stdout: "{}" }
      },
    }
    const kcPath = "/tmp/boundary.keychain-db"
    const svc = "Claude Code-Boundary"
    const acct = "boundary-user0"
    const legacyStore = internals.createLegacyApiKeyStorage(kcPath, mockRunner)

    // Measure exact overhead with empty secret ("") -> 0 hex bytes
    const baseLine = internals.serializeSecurityInteractiveCommand([
      "add-generic-password",
      "-U",
      "-a",
      acct,
      "-s",
      svc,
      "-X",
      "",
      kcPath,
    ])
    const baseBytes = Buffer.byteLength(baseLine, "utf8")
    expect((4032 - baseBytes) % 2).toBe(0)
    const exactSecretLen = (4032 - baseBytes) / 2
    const exactSecret = `sk-ant-exact-${"x".repeat(exactSecretLen - "sk-ant-exact-".length)}`
    expect(exactSecret.length).toBe(exactSecretLen)

    await legacyStore.update(svc, acct, exactSecret)
    expect(Buffer.byteLength(writtenStdin, "utf8")).toBe(4032)

    // Exact 4033-byte UTF-8 line rejection (odd base overhead via +1 char path + exactSecret)
    const oddKcPath = "/tmp/boundary0.keychain-db"
    const oddLegacyStore = internals.createLegacyApiKeyStorage(oddKcPath, mockRunner)
    const oddLine = internals.serializeSecurityInteractiveCommand([
      "add-generic-password",
      "-U",
      "-a",
      acct,
      "-s",
      svc,
      "-X",
      Buffer.from(exactSecret, "utf8").toString("hex"),
      oddKcPath,
    ])
    expect(Buffer.byteLength(oddLine, "utf8")).toBe(4033)
    await expect(oddLegacyStore.update(svc, acct, exactSecret)).rejects.toThrow(
      /too large for security -i; refusing to expose it through process arguments/,
    )

    // Exact 4034-byte UTF-8 line rejection (+1 raw secret byte = +2 hex bytes)
    const overSecret = `${exactSecret}Z`
    let caughtOver: Error | null = null
    try {
      await legacyStore.update(svc, acct, overSecret)
    } catch (e) {
      caughtOver = e as Error
    }
    expect(caughtOver).not.toBeNull()
    expect(caughtOver?.message).toContain("too large for security -i; refusing to expose it through process arguments")
    expect(caughtOver?.message).not.toContain("sk-ant-exact-")

    // Same 4032-byte cap on OAuth JSON storage
    const oauthStore = internals.createMacOsKeychainStorage({
      path: kcPath,
      serviceName: svc,
      accountName: acct,
      runner: mockRunner,
    })
    await expect(oauthStore.update({ huge: "y".repeat(2100) })).rejects.toThrow(/too large for security -i/)

    // 3. Live slow writer crossing staleMs keeps its lock via heartbeat, and zombie release never removes another owner's lock
    const lockTmp = mkdtempSync(join(tmpdir(), "pcc-kc-lock-unit-"))
    try {
      const events: string[] = []
      let state: Record<string, unknown> = {}
      const fakeStorage = {
        invalidateCache() {},
        async readAsyncStrict() {
          return structuredClone(state)
        },
        async update(next: Record<string, unknown>) {
          state = structuredClone(next)
          return { success: true }
        },
      }

      const lockOpts = { configDir: lockTmp, staleMs: 120, heartbeatMs: 25, maxWaitMs: 3_000 }
      const writerA = internals.withStorageWriteLock(async () => {
        events.push("A:enter")
        const cur = await fakeStorage.readAsyncStrict()
        // Sleep 320ms (> 2.5x staleMs!) while heartbeat refreshes lock mtime every 25ms
        await Bun.sleep(320)
        await fakeStorage.update({ ...cur, writerA: "alive-across-stale-window" })
        events.push("A:exit")
      }, lockOpts)

      await Bun.sleep(50)
      const writerB = internals.withStorageWriteLock(async () => {
        events.push("B:enter")
        const cur = await fakeStorage.readAsyncStrict()
        await fakeStorage.update({ ...cur, writerB: "waited-for-live-A" })
        events.push("B:exit")
      }, lockOpts)

      await Promise.all([writerA, writerB])
      expect(events).toEqual(["A:enter", "A:exit", "B:enter", "B:exit"])
      expect(state).toEqual({
        writerA: "alive-across-stale-window",
        writerB: "waited-for-live-A",
      })

      // 4. Dead-owner stale lock recovery works without heartbeat, AND bounded deadline holds if stale lock is unremovable
      const lockDir = join(lockTmp, ".storage-write.lock")
      mkdirSync(lockDir, { recursive: true })
      const ownerPath = join(lockDir, "owner.json")
      writeFileSync(ownerPath, JSON.stringify({ pid: 999999, token: "dead-token", acquiredAt: 1 }))
      const oldDate = new Date(Date.now() - 10_000)
      utimesSync(ownerPath, oldDate, oldDate)
      utimesSync(lockDir, oldDate, oldDate)

      await internals.defaultMutateWithLock(fakeStorage, (prev) => ({ ...prev, recoveredAfterCrash: true }), lockOpts)
      expect(state.recoveredAfterCrash).toBe(true)

      // Make configDir read-only (0o555) with an expired `.storage-write.lock` so stale rename fails -> must terminate by maxWaitMs!
      const roDir = join(lockTmp, "ro-cfg")
      const roLock = join(roDir, ".storage-write.lock")
      mkdirSync(roLock, { recursive: true })
      utimesSync(roLock, oldDate, oldDate)
      chmodSync(roDir, 0o555)
      const t0 = Date.now()
      try {
        await expect(
          internals.withStorageWriteLock(async () => "unreachable", {
            configDir: roDir,
            staleMs: 10,
            maxWaitMs: 120,
            heartbeatMs: 0,
          }),
        ).rejects.toThrow()
        expect(Date.now() - t0).toBeLessThan(1_000)
      } finally {
        chmodSync(roDir, 0o755)
      }

      // 5. Detached AsyncLocalStorage descendant scheduled inside lock cannot bypass lock after outer lock releases!
      const detachOrder: string[] = []
      let detachedPromise: Promise<void> = Promise.resolve()
      await internals.withStorageWriteLock(async () => {
        detachOrder.push("outer:held")
        detachedPromise = new Promise<void>((resolveDetached, rejectDetached) => {
          setTimeout(() => {
            internals
              .withStorageWriteLock(async () => {
                detachOrder.push("detached:entered")
              }, lockOpts)
              .then(resolveDetached, rejectDetached)
          }, 60)
        })
      }, lockOpts)

      // Immediately acquire lock in a second caller (t = 0..160ms) BEFORE detached timer fires at t = 60ms
      const holder2 = internals.withStorageWriteLock(async () => {
        detachOrder.push("holder2:enter")
        await Bun.sleep(160)
        detachOrder.push("holder2:exit")
      }, lockOpts)

      await Promise.all([holder2, detachedPromise])
      expect(detachOrder).toEqual(["outer:held", "holder2:enter", "holder2:exit", "detached:entered"])

      // 6. Cache generation guard prevents stale in-flight readAsync repopulation, and delete() revokes cache immediately
      let preflightOk = true
      let storedJson = JSON.stringify({ token: "v1" })
      let releaseSlowLookup: (() => void) | null = null
      const controlledRunner = {
        runSync(args: string[]) {
          if (args[0] === "show-keychain-info") return { exitCode: preflightOk ? 0 : 36, stdout: "" }
          return { exitCode: 0, stdout: storedJson }
        },
        async run(args: string[]) {
          if (args[0] === "show-keychain-info") return { exitCode: preflightOk ? 0 : 36, stdout: "" }
          if (args[0] === "find-generic-password" && releaseSlowLookup === null) {
            await new Promise<void>((r) => {
              releaseSlowLookup = r
            })
            return { exitCode: 0, stdout: JSON.stringify({ token: "stale-inflight" }) }
          }
          if (args[0] === "delete-generic-password") {
            storedJson = "{}"
            return { exitCode: 0, stdout: "" }
          }
          return { exitCode: 0, stdout: storedJson }
        },
      }
      const cacheStore = internals.createMacOsKeychainStorage({
        path: "/tmp/cache-test.keychain-db",
        serviceName: svc,
        accountName: acct,
        runner: controlledRunner,
      })
      const inflight = cacheStore.readAsync()
      await Bun.sleep(15)
      cacheStore.invalidateCache()
      ;(releaseSlowLookup as (() => void) | null)?.()
      await inflight

      // Had the stale in-flight read repopulated `cached`, locking the Keychain (`preflightOk = false`) would still return cached data!
      preflightOk = false
      expect(() => cacheStore.read()).toThrow(/Unable to access the Keychain/)

      // Populate cache, then delete(), then lock Keychain -> read() must immediately fail preflight instead of serving cached `{}`!
      preflightOk = true
      expect(cacheStore.read()).toEqual({ token: "v1" })
      await cacheStore.delete()
      preflightOk = false
      expect(() => cacheStore.read()).toThrow(/Unable to access the Keychain/)

      // [N2] Strict-read cache race: an older slow readAsync() started BEFORE readAsyncStrict()
      //      must NOT overwrite readAsyncStrict()'s fresher cached result when it finishes later!
      preflightOk = true
      storedJson = JSON.stringify({ token: "fresh-strict-v2" })
      releaseSlowLookup = null
      const staleAsync = cacheStore.readAsync()
      await Bun.sleep(15)
      // While staleAsync is blocked inside find-generic-password (about to return "stale-inflight"),
      // run readAsyncStrict(), which advances generation and caches "fresh-strict-v2"!
      const strictData = await cacheStore.readAsyncStrict()
      expect(strictData).toEqual({ token: "fresh-strict-v2" })
      ;(releaseSlowLookup as (() => void) | null)?.()
      await staleAsync
      expect(cacheStore.read()).toEqual({ token: "fresh-strict-v2" })

      // [N1] Real multi-process (`Bun.spawn`) fallback-lock heartbeat + concurrent stale-eviction test
      //      without sharing the in-process queue, running with `--no-env-file` and sanitized `env` so
      //      inherited `CLAUDE_CODE_KEYCHAIN_PATH` / `CLAUDE_SECURESTORAGE_CONFIG_DIR` never leak!
      const crossDir = join(lockTmp, "cross-proc-cfg")
      mkdirSync(crossDir, { recursive: true })
      const sharedStatePath = join(crossDir, "state.json")
      writeFileSync(sharedStatePath, "{}\n")
      const workerScript = `
        for (const k of Object.keys(process.env)) {
          if (k.startsWith("CLAUDE_CODE_") || k.startsWith("CLAUDE_SECURESTORAGE_") || k.startsWith("PCC_KC_")) {
            delete process.env[k];
          }
        }
        const fs = require("node:fs");
        const bridgeSrc = fs.readFileSync(${JSON.stringify(resolve(root, "runtime/aot/macos-keychain.js"))}, "utf8");
        Object.defineProperty(process, "platform", { value: "darwin", configurable: true });
        new Function(bridgeSrc)();
        const internals = globalThis[Symbol.for("patched-claude-code.macos-keychain.v1")].__internal;
        const [cfgDir, stateFile, field, value, holdMsStr, readyFile] = process.argv.slice(1);
        const holdMs = Number(holdMsStr);
        (async () => {
          await internals.withStorageWriteLock(async () => {
            if (readyFile) fs.writeFileSync(readyFile, String(process.pid));
            const cur = JSON.parse(fs.readFileSync(stateFile, "utf8"));
            if (holdMs > 0) await Bun.sleep(holdMs);
            cur[field] = value;
            fs.writeFileSync(stateFile, JSON.stringify(cur));
          }, { configDir: cfgDir, staleMs: 180, heartbeatMs: 30, maxWaitMs: 5000 });
        })().catch((e) => { console.error(e); process.exit(1); });
      `
      const spawnIsolatedLockWorker = (workerArgs: string[]) => {
        const workerEnv: Record<string, string> = {
          ...sanitizeInheritedProcessEnv(),
          HOME: crossDir,
          CLAUDE_CONFIG_DIR: crossDir,
          TMPDIR: lockTmp,
        }
        expect(workerEnv.CLAUDE_CODE_KEYCHAIN_PATH).toBeUndefined()
        expect(workerEnv.CLAUDE_SECURESTORAGE_CONFIG_DIR).toBeUndefined()
        return Bun.spawn({
          cmd: [process.execPath, "--no-env-file", "-e", workerScript, ...workerArgs],
          cwd: crossDir,
          env: workerEnv,
          stdout: "pipe",
          stderr: "pipe",
        })
      }

      // Prove hostile inherited CLAUDE_CODE_KEYCHAIN_PATH in parent process.env is stripped before worker startup!
      const prevOuterKc = process.env.CLAUDE_CODE_KEYCHAIN_PATH
      process.env.CLAUDE_CODE_KEYCHAIN_PATH = "/nonexistent-hostile-inherited-outside.keychain-db"
      let procA: ReturnType<typeof spawnIsolatedLockWorker>
      try {
        const procAReady = join(crossDir, "procA.ready")
        procA = spawnIsolatedLockWorker([crossDir, sharedStatePath, "procA", "held-across-stale", "450", procAReady])
        const readyDeadline = Date.now() + 5_000
        while (!existsSync(procAReady) && Date.now() < readyDeadline) {
          await Bun.sleep(15)
        }
        expect(existsSync(procAReady)).toBe(true)
      } finally {
        if (prevOuterKc === undefined) delete process.env.CLAUDE_CODE_KEYCHAIN_PATH
        else process.env.CLAUDE_CODE_KEYCHAIN_PATH = prevOuterKc
      }
      const procB = spawnIsolatedLockWorker([crossDir, sharedStatePath, "procB", "waited-cross-proc", "0", ""])
      const [exitA, exitB, stderrA, stderrB] = await Promise.all([
        procA.exited,
        procB.exited,
        new Response(procA.stderr).text(),
        new Response(procB.stderr).text(),
      ])
      expect([exitA, exitB], `A=${stderrA} B=${stderrB}`).toEqual([0, 0])
      expect(JSON.parse(readFileSync(sharedStatePath, "utf8"))).toEqual({
        procA: "held-across-stale",
        procB: "waited-cross-proc",
      })

      // Plant an expired dead-owner lock in crossDir and launch two separate OS processes concurrently:
      // atomic `${lockDir}.evict` + owner-token re-check ensures one evicts while the other serializes without clobbering!
      const crossLock = join(crossDir, ".storage-write.lock")
      mkdirSync(crossLock, { recursive: true })
      const crossOwner = join(crossLock, "owner.json")
      writeFileSync(crossOwner, JSON.stringify({ pid: 999998, token: "crashed-owner", acquiredAt: 1 }))
      utimesSync(crossOwner, oldDate, oldDate)
      utimesSync(crossLock, oldDate, oldDate)

      const ev1 = spawnIsolatedLockWorker([crossDir, sharedStatePath, "evictor1", "ok1", "120", ""])
      const ev2 = spawnIsolatedLockWorker([crossDir, sharedStatePath, "evictor2", "ok2", "120", ""])
      const [evExit1, evExit2, evErr1, evErr2] = await Promise.all([
        ev1.exited,
        ev2.exited,
        new Response(ev1.stderr).text(),
        new Response(ev2.stderr).text(),
      ])
      expect([evExit1, evExit2], `ev1=${evErr1} ev2=${evErr2}`).toEqual([0, 0])
      expect(JSON.parse(readFileSync(sharedStatePath, "utf8"))).toMatchObject({
        evictor1: "ok1",
        evictor2: "ok2",
      })
    } finally {
      rmSync(lockTmp, { recursive: true, force: true })
    }
  }, 60_000)
})

describe.skipIf(!isDarwinArm64Host)("Darwin arm64 AOT explicit macOS Keychain real-OS runtime & PTY/TUI", () => {
  let suite = ""
  let stockBin = ""
  let patchedBin = ""
  let unpreloadedBin = ""
  let harnessBin = ""
  let unpreloadedHarnessBin = ""
  let shimDir = ""
  let shimmedPath = ""
  let pluginDir = ""

  function makeHome(prefix: string): string {
    return realpathSync(mkdtempSync(join(suite, prefix)))
  }

  beforeAll(() => {
    expect(existsSync(stockFullPath)).toBe(true)
    suite = realpathSync(mkdtempSync(join(tmpdir(), "aot-darwin-keychain-")))
    activeSuitePrefix = suite
    const stockBytes = readFileSync(stockFullPath)
    expect(sha256(stockBytes)).toBe(darwinInputHash)

    stockBin = join(suite, "claude.stock")
    copyFileSync(stockFullPath, stockBin)
    chmodSync(stockBin, 0o755)

    ensureDarwinDistSynchronized()
    const distBin = resolve(root, darwinDirectory, "claude")
    expect(existsSync(distBin)).toBe(true)
    patchedBin = join(suite, "claude.patched")
    copyFileSync(distBin, patchedBin)
    chmodSync(patchedBin, 0o755)

    pluginDir = join(suite, "mods")
    cpSync(resolve(root, darwinDirectory, "mods"), pluginDir, { recursive: true })

    const { files } = packageSources()
    const antiTraceOnly = files.get("anti-trace.js")
    if (!antiTraceOnly) throw new Error("missing anti-trace.js")
    unpreloadedBin = join(suite, "claude.no-kc-bridge")
    buildCustomMachoBinary(stockBytes, unpreloadedBin, antiTraceOnly)

    const harnessEdits = buildNativeHarnessEdits(stockBytes)
    unpreloadedHarnessBin = join(suite, "claude.no-kc-bridge-harness")
    buildCustomMachoBinary(
      stockBytes,
      unpreloadedHarnessBin,
      Buffer.concat([antiTraceOnly, Buffer.from("\n"), Buffer.from(HARNESS_DRIVER_JS, "utf8")]),
      harnessEdits,
    )

    const fullDarwinPreload = composeTargetPreloadSource(files, darwinTarget.preload, { repoRoot: root })
    if (!fullDarwinPreload) throw new Error("missing composed Darwin preload")
    harnessBin = join(suite, "claude.kc-harness")
    buildCustomMachoBinary(
      stockBytes,
      harnessBin,
      Buffer.concat([fullDarwinPreload, Buffer.from("\n"), Buffer.from(HARNESS_DRIVER_JS, "utf8")]),
      harnessEdits,
    )

    // Refusing PATH sentinel shim for bare `security` invocations:
    // NEVER forwards to `/usr/bin/security` and NEVER touches the maintainer's personal default Keychain!
    // Logs every bare `security` invocation to `$PCC_BARE_SECURITY_LOG`, returns `$PCC_BARE_SECURITY_SENTINEL`
    // (if set) or exit 44 on `find-generic-password`, and exits 1 on any other unauthorized bare `security` command.
    shimDir = join(suite, "shim-bin")
    mkdirSync(shimDir, { recursive: true })
    const shimPath = join(shimDir, "security")
    writeFileSync(
      shimPath,
      [
        "#!/bin/sh",
        'if [ -n "$PCC_BARE_SECURITY_LOG" ]; then',
        '  printf "%s\\n" "$*" >> "$PCC_BARE_SECURITY_LOG"',
        "fi",
        'case " $* " in',
        '  *" find-generic-password "*)',
        '    if [ -n "$PCC_BARE_SECURITY_SENTINEL" ]; then',
        '      printf "%s\\n" "$PCC_BARE_SECURITY_SENTINEL"',
        "      exit 0",
        "    fi",
        "    exit 44",
        "    ;;",
        "esac",
        'printf "refused bare default-Keychain security invocation: %s\\n" "$*" >&2',
        "exit 1",
        "",
      ].join("\n"),
    )
    chmodSync(shimPath, 0o755)
    shimmedPath = `${shimDir}:${process.env.PATH ?? "/usr/bin:/bin"}`
  }, 180_000)

  afterAll(() => {
    activeSuitePrefix = ""
    if (suite) rmSync(suite, { recursive: true, force: true })
  }, 60_000)

  function readBareSecurityCalls(logPath: string): string[] {
    if (!existsSync(logPath)) return []
    return readFileSync(logPath, "utf8").trim().split("\n").filter(Boolean)
  }

  function buildIsolatedChildEnv(
    home: string,
    extraEnv: Record<string, string | undefined> = {},
    allowOutsidePathForNegativeTest = false,
  ): Record<string, string> {
    const clean = sanitizeInheritedProcessEnv()
    clean.HOME = home
    clean.CLAUDE_CONFIG_DIR = join(home, ".claude")
    clean.CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC = "1"
    clean.PATH = shimmedPath
    clean.PCC_KC_SUITE_ROOT = suite

    if (!allowOutsidePathForNegativeTest) {
      for (const kcKey of ["CLAUDE_CODE_KEYCHAIN_PATH", "PCC_KC_DEFERRED_KEYCHAIN_PATH"] as const) {
        const candidate = extraEnv[kcKey]
        if (typeof candidate === "string" && candidate.startsWith("/")) {
          assertIsolatedTestKeychainPath(candidate)
        }
      }
      for (const dirKey of ["CLAUDE_CONFIG_DIR", "CLAUDE_SECURESTORAGE_CONFIG_DIR"] as const) {
        const candidate = extraEnv[dirKey]
        if (typeof candidate === "string" && candidate.startsWith("/")) {
          resolveCanonicalContainedPath(candidate, suite, false)
        }
      }
    }

    for (const [key, value] of Object.entries(extraEnv)) {
      if (value === undefined) {
        delete clean[key]
      } else {
        clean[key] = value
      }
    }
    return clean
  }

  function runCli(
    bin: string,
    home: string,
    args: string[],
    extraEnv: Record<string, string | undefined> = {},
    timeoutMs = 90_000,
    allowOutsidePathForNegativeTest = false,
  ) {
    const res = Bun.spawnSync({
      cmd: [bin, ...args],
      cwd: home,
      env: buildIsolatedChildEnv(home, extraEnv, allowOutsidePathForNegativeTest),
      stdout: "pipe",
      stderr: "pipe",
      timeout: timeoutMs,
    })
    return {
      exitCode: res.exitCode,
      stdout: res.stdout.toString(),
      stderr: res.stderr.toString(),
    }
  }

  async function runCliAsync(
    bin: string,
    home: string,
    args: string[],
    extraEnv: Record<string, string | undefined> = {},
    timeoutMs = 90_000,
  ) {
    const proc = Bun.spawn({
      cmd: [bin, ...args],
      cwd: home,
      env: buildIsolatedChildEnv(home, extraEnv),
      stdin: "ignore",
      stdout: "pipe",
      stderr: "pipe",
      timeout: timeoutMs,
    })
    const [exitCode, stdout, stderr] = await Promise.all([
      proc.exited,
      new Response(proc.stdout).text(),
      new Response(proc.stderr).text(),
    ])
    return { exitCode, stdout, stderr }
  }

  test("entrypoint_guard, empty CLAUDE_CODE_KEYCHAIN_PATH, and missing-bridge mode-3 across all hooks fail closed with caught-exception unwinding and forced GC", () => {
    const home = makeHome("ep-guard-")
    prepareProfile(home)
    const missingKc = join(home, "missing.keychain-db")
    const bareLog = join(home, "bare-security.log")
    const sentinel = makeOauthPayload("sk-ant-oat01-default-sentinel-must-never-leak")

    // 1. Pure native AArch64 entrypoint_guard when preload bridge is absent (both explicit path & FD mode)
    for (const envCase of [
      { CLAUDE_CODE_KEYCHAIN_PATH: missingKc },
      { CLAUDE_CODE_OAUTH_TOKEN_FILE_DESCRIPTOR: "9" },
    ]) {
      const raw = runCli(unpreloadedBin, home, ["auth", "status", "--json"], {
        ...envCase,
        PCC_BARE_SECURITY_LOG: bareLog,
        PCC_BARE_SECURITY_SENTINEL: sentinel,
      })
      expect(raw.exitCode).not.toBe(0)
      expect(`${raw.stdout}\n${raw.stderr}`).toContain("requires the packaged claude-patched launcher")
      expect(raw.stdout).not.toContain('"loggedIn": true')
      expect(raw.stdout).not.toContain("default-sentinel-must-never-leak")
    }

    // 2. Empty string CLAUDE_CODE_KEYCHAIN_PATH="" and relative path both fail closed at startup
    const emptyStr = runCli(patchedBin, home, ["auth", "status", "--json"], {
      CLAUDE_CODE_KEYCHAIN_PATH: "",
      PCC_BARE_SECURITY_LOG: bareLog,
      PCC_BARE_SECURITY_SENTINEL: sentinel,
    })
    expect(emptyStr.exitCode).not.toBe(0)
    expect(`${emptyStr.stdout}\n${emptyStr.stderr}`).toContain(
      'CLAUDE_CODE_KEYCHAIN_PATH must be an absolute path; received ""',
    )

    const rel = runCli(patchedBin, home, ["auth", "status", "--json"], {
      CLAUDE_CODE_KEYCHAIN_PATH: "relative.keychain-db",
      PCC_BARE_SECURITY_LOG: bareLog,
      PCC_BARE_SECURITY_SENTINEL: sentinel,
    })
    expect(rel.exitCode).not.toBe(0)
    expect(`${rel.stdout}\n${rel.stderr}`).toContain("CLAUDE_CODE_KEYCHAIN_PATH must be an absolute path")

    // 3. Missing Keychain path fails closed before CLI handler runs
    const missing = runCli(patchedBin, home, ["auth", "status", "--json"], {
      CLAUDE_CODE_KEYCHAIN_PATH: missingKc,
      PCC_BARE_SECURITY_LOG: bareLog,
      PCC_BARE_SECURITY_SENTINEL: sentinel,
    })
    expect(missing.exitCode).not.toBe(0)
    expect(`${missing.stdout}\n${missing.stderr}`).toContain(
      "Unable to access the Keychain requested by CLAUDE_CODE_KEYCHAIN_PATH",
    )

    // 4. Direct in-process JS `try { ... } catch (e) { Bun.gc(true) }` recovery across synchronous
    //    `kc_sb_throw` (storage_bridge) AND `kc_lsr_throw` (legacy_sync_read) via JSC C++ `unwind()`!
    const caughtSync = runCli(unpreloadedHarnessBin, home, ["auth", "logout"], {
      [MATERIALIZED_ENV]: "1",
      PCC_KC_HARNESS_ACTION: "caught-sync-throws",
      PCC_KC_DEFERRED_KEYCHAIN_PATH: missingKc,
      PCC_BARE_SECURITY_LOG: bareLog,
      PCC_BARE_SECURITY_SENTINEL: sentinel,
    })
    expect(caughtSync.exitCode, `${caughtSync.stdout}\n${caughtSync.stderr}`).toBe(0)
    const parsedCaught = JSON.parse(caughtSync.stdout) as {
      caughtStorage: { message: string; hasStack: boolean } | null
      caughtLegacy: { message: string; hasStack: boolean } | null
    }
    expect(parsedCaught.caughtStorage?.message).toContain("requires the packaged claude-patched launcher")
    expect(parsedCaught.caughtLegacy?.message).toContain("requires the packaged claude-patched launcher")

    // 5. Mode-3 missing-bridge behavior on EVERY individual AArch64 hook (deferred activation after entrypoint_guard):
    //    - Real `auth logout` on unpreloadedHarnessBin (`resume-stock-after-defer`) triggers synchronous `kc_sb_throw`
    //      inside Claude Code's own JS/AOT try/catch frames!
    //    - Individual harness actions exercise `storage-read` (`kc_sb_throw`), `legacy-sync-read` (`kc_lsr_throw`),
    //      `legacy-async-read`, `legacy-write`, `legacy-delete`, `legacy-delete-outer`, `oauth-saver`, `doctor-probe`,
    //      `plugin-eval-guard-1`, and `plugin-eval-guard-2`, running `Bun.gc(true)` inside the JS catch handler after C++ `unwind()`!
    for (const act of [
      "resume-stock-after-defer",
      "storage-read",
      "legacy-sync-read",
      "legacy-async-read",
      "legacy-write",
      "legacy-delete",
      "legacy-delete-outer",
      "oauth-saver",
      "doctor-probe",
      "plugin-eval-guard-1",
      "plugin-eval-guard-2",
    ] as const) {
      const res = runCli(unpreloadedHarnessBin, home, ["auth", "logout"], {
        [MATERIALIZED_ENV]: "1",
        PCC_KC_HARNESS_ACTION: act,
        PCC_KC_DEFERRED_KEYCHAIN_PATH: missingKc,
        PCC_KC_API_KEY: "sk-ant-mode3-never-written",
        PCC_BARE_SECURITY_LOG: bareLog,
        PCC_BARE_SECURITY_SENTINEL: sentinel,
      })
      expect(res.exitCode, `mode-3 hook ${act} must fail closed`).not.toBe(0)
      const combined = `${res.stdout}\n${res.stderr}`
      expect(combined).not.toContain("Trap instruction")
      expect(combined).not.toContain("Segmentation fault")
      expect(combined).toMatch(
        /requires the packaged claude-patched launcher|Unable to access the explicitly selected macOS Keychain/,
      )
    }

    // 6. [B3] Harness canonical suite containment & inherited environment sanitization:
    //    - assertIsolatedTestKeychainPath rejects outside paths, `..` traversal, non-.keychain-db files, and symlinks!
    //    - Inherited process.env.PCC_KC_DEFERRED_KEYCHAIN_PATH & CLAUDE_SECURESTORAGE_CONFIG_DIR are stripped!
    //    - HARNESS_DRIVER_JS itself refuses destructive `PCC_KC_REMOVE_BEFORE=1` on outside or symlinked paths!
    const outsideDir = realpathSync(mkdtempSync(join(tmpdir(), "pcc-kc-outside-guard-")))
    try {
      const outsideKc = join(outsideDir, "outside-sentinel.keychain-db")
      writeFileSync(outsideKc, "must-never-be-deleted")
      const symlinkInsideSuite = join(home, "escaped-link.keychain-db")
      symlinkSync(outsideKc, symlinkInsideSuite)

      expect(() => assertIsolatedTestKeychainPath(outsideKc)).toThrow(/outside isolated test directory/)
      expect(() => assertIsolatedTestKeychainPath(join(suite, "..", "escaped.keychain-db"))).toThrow(
        /outside isolated test directory/,
      )
      expect(() => assertIsolatedTestKeychainPath(join(home, "not-a-keychain.txt"))).toThrow(/non-\.keychain-db/)
      expect(() => assertIsolatedTestKeychainPath(symlinkInsideSuite)).toThrow(/symlink/)

      // Verify buildIsolatedChildEnv uses a strict minimal OS allowlist, stripping hostile inherited
      // storage controls, ANTHROPIC_MODEL_* per-model routing/auth overrides, profile/header vars, and proxies!
      const hostileOverrides: Record<string, string> = {
        PCC_KC_DEFERRED_KEYCHAIN_PATH: outsideKc,
        CLAUDE_SECURESTORAGE_CONFIG_DIR: outsideDir,
        ANTHROPIC_MODEL_BASE_URL_CLAUDE_SONNET_4_6: "https://hostile.example.invalid/v1",
        ANTHROPIC_MODEL_API_KEY_CLAUDE_SONNET_4_6: "sk-ant-hostile-model-key",
        ANTHROPIC_MODEL_AUTH_TOKEN_CLAUDE_SONNET_4_6: "hostile-model-bearer",
        ANTHROPIC_CUSTOM_HEADERS: "x-hostile: 1",
        ANTHROPIC_PROFILE: "hostile-profile",
        ANTHROPIC_CONFIG_DIR: outsideDir,
        AWS_BEARER_TOKEN_BEDROCK: "hostile-bedrock",
        HTTPS_PROXY: "http://127.0.0.1:9",
      }
      const savedEnv = new Map<string, string | undefined>()
      for (const [k, v] of Object.entries(hostileOverrides)) {
        savedEnv.set(k, process.env[k])
        process.env[k] = v
      }
      try {
        const sanitizedEnv = buildIsolatedChildEnv(home)
        for (const k of Object.keys(hostileOverrides)) {
          expect(sanitizedEnv[k]).toBeUndefined()
        }
      } finally {
        for (const [k, prev] of savedEnv) {
          if (prev === undefined) delete process.env[k]
          else process.env[k] = prev
        }
      }

      // Direct harness execution with outside path OR symlink inside suite + PCC_KC_REMOVE_BEFORE=1
      // must fail closed inside HARNESS_DRIVER_JS (`exitCode === 2`) without touching `outsideKc`!
      for (const badTarget of [outsideKc, symlinkInsideSuite]) {
        const blockedHarness = runCli(
          harnessBin,
          home,
          ["auth", "logout"],
          {
            [MATERIALIZED_ENV]: "1",
            PCC_KC_HARNESS_ACTION: "doctor-probe",
            PCC_KC_DEFERRED_KEYCHAIN_PATH: badTarget,
            PCC_KC_REMOVE_BEFORE: "1",
            PCC_BARE_SECURITY_LOG: bareLog,
          },
          30_000,
          true,
        )
        expect(blockedHarness.exitCode).toBe(2)
        expect(blockedHarness.stderr).toMatch(/Harness refusing/)
        expect(existsSync(outsideKc)).toBe(true)
        expect(readFileSync(outsideKc, "utf8")).toBe("must-never-be-deleted")
      }
    } finally {
      rmSync(outsideDir, { recursive: true, force: true })
    }

    // Zero bare `security` calls across every startup, mode-3, and containment failure path!
    expect(readBareSecurityCalls(bareLog)).toEqual([])
    recordOracleCheck({
      oracleIds: ["explicit-macos-keychain/explicit-macos-keychain-entrypoint-guard"],
      platform: "darwin-arm64",
      evidenceClass: "real-os-runtime",
      check:
        "aot-darwin-keychain.test.ts: entrypoint_guard, empty CLAUDE_CODE_KEYCHAIN_PATH, and missing-bridge mode-3 fail closed",
      outcome: "passed",
    })
  }, 150_000)

  test("disable_default_prefetch suppresses default-Keychain lookups under explicit, materialized, and FD-isolated modes vs stock control", () => {
    const home = makeHome("prefetch-")
    const configDir = prepareProfile(home)
    const kcPath = join(home, "prefetch.keychain-db")
    createAndUnlockKeychain(kcPath)
    writeFileSync(join(configDir, ".credentials.json"), `${makeOauthPayload("plaintext-fd-decoy")}\n`)

    try {
      // Positive control: stock binary without selection queries bare `security find-generic-password`
      // (intercepted and refused by our PATH shim without touching personal Keychain!)
      const stockLog = join(home, "stock-security.log")
      const stockRes = runCli(stockBin, home, ["auth", "status", "--json"], {
        PCC_BARE_SECURITY_LOG: stockLog,
      })
      expect([0, 1]).toContain(stockRes.exitCode)
      const stockCalls = readBareSecurityCalls(stockLog)
      expect(stockCalls.some((line) => line.startsWith("find-generic-password"))).toBe(true)

      // Patched under explicit Keychain selection, materialized mode, both, and FD-isolated mode:
      // zero bare `security` calls!
      for (const [idx, envCase] of [
        { CLAUDE_CODE_KEYCHAIN_PATH: kcPath, [MATERIALIZED_ENV]: "0" },
        { CLAUDE_CODE_KEYCHAIN_PATH: undefined, [MATERIALIZED_ENV]: "1" },
        { CLAUDE_CODE_KEYCHAIN_PATH: kcPath, [MATERIALIZED_ENV]: "1" },
      ].entries()) {
        const logFile = join(home, `patched-security-${idx}.log`)
        const res = runCli(patchedBin, home, ["auth", "status", "--json"], {
          ...envCase,
          PCC_BARE_SECURITY_LOG: logFile,
          PCC_BARE_SECURITY_SENTINEL: makeOauthPayload("bare-sentinel-token"),
        })
        expect([0, 1], res.stderr).toContain(res.exitCode)
        if (envCase.CLAUDE_CODE_KEYCHAIN_PATH) {
          expect(JSON.parse(res.stdout)).toMatchObject({ loggedIn: false })
        }
        expect(readBareSecurityCalls(logFile)).toEqual([])
      }

      // FD-isolated mode (`w0 = 4`): `getSecureStorage()` returns `"fd-isolated"` inert `{}` (never reading `.credentials.json` or bare `security`!)
      const fdLog = join(home, "fd-mode-security.log")
      const fdStorage = runCli(harnessBin, home, ["auth", "logout"], {
        CLAUDE_CODE_OAUTH_TOKEN_FILE_DESCRIPTOR: "99",
        PCC_KC_HARNESS_ACTION: "storage-read",
        PCC_KC_FORCE_GC_IN_CAVE: "1",
        PCC_BARE_SECURITY_LOG: fdLog,
        PCC_BARE_SECURITY_SENTINEL: makeOauthPayload("bare-sentinel-token"),
      })
      expect(fdStorage.exitCode, fdStorage.stderr).toBe(0)
      expect(JSON.parse(fdStorage.stdout)).toMatchObject({
        name: "fd-isolated",
        syncVal: {},
        asyncVal: {},
      })
      expect(readBareSecurityCalls(fdLog)).toEqual([])
      // [N4] Unselected-mode (`w0 = 0`) stock-fallback unwind & GC controls under refusing PATH `security` shim:
      //      Exercises `kc_lsr_stock`, `kc_lar_stock`, `kc_dp_stock`, and `kc_hook_plugin_eval_guard_1` stock fallthroughs
      //      while their 48-byte JSC Native CallFrames stay active across `callVa(...)`!
      //      Passing `USER: ""` on `doctor-probe` invokes `os.userInfo()` inside `kc_dp_stock -> APP.accountNameHelper`,
      //      directly witnessing forced `Bun.gc(true)` + `Error.stack` walk while the cave frame is live on the stack!
      const unselectedFallbackLog = join(home, "unselected-fallback-security.log")
      for (const fallbackAct of [
        "legacy-sync-read",
        "legacy-async-read",
        "doctor-probe",
        "plugin-eval-guard-1",
      ] as const) {
        const fbRes = runCli(harnessBin, home, ["auth", "logout"], {
          USER: "",
          PCC_KC_HARNESS_ACTION: fallbackAct,
          PCC_KC_FORCE_GC_IN_CAVE: "1",
          PCC_BARE_SECURITY_LOG: unselectedFallbackLog,
        })
        expect(fbRes.exitCode, `${fallbackAct}: ${fbRes.stderr}`).toBe(0)
        expect(`${fbRes.stdout}\n${fbRes.stderr}`).not.toContain("Trap instruction")
        expect(`${fbRes.stdout}\n${fbRes.stderr}`).not.toContain("Segmentation fault")
        if (fallbackAct === "doctor-probe") {
          const parsedFb = JSON.parse(fbRes.stdout) as { gcInStockFallthroughCount: number; hasStack: boolean }
          expect(parsedFb.gcInStockFallthroughCount).toBeGreaterThan(0)
          expect(parsedFb.hasStack).toBe(true)
        }
      }
      expect(readBareSecurityCalls(unselectedFallbackLog).length).toBeGreaterThan(0)
      recordOracleCheck({
        oracleIds: ["explicit-macos-keychain/explicit-macos-keychain-disable-default-prefetch"],
        platform: "darwin-arm64",
        evidenceClass: "real-os-runtime",
        check:
          "aot-darwin-keychain.test.ts: disable_default_prefetch suppresses default-Keychain lookups across explicit, materialized, and FD modes",
        outcome: "passed",
      })
    } finally {
      security(["delete-keychain", kcPath])
    }
  }, 120_000)

  test("storage_bridge isolates OAuth cold async read, write, slow overlapping native mutate, delete, forced cave GC, and oauthSaver failure propagation", async () => {
    const home = makeHome("storage-")
    const configDir = prepareProfile(home)
    // Include spaces and Unicode in the Keychain filename to exercise `security -i` quoting end-to-end!
    const kcPath = join(home, "oauth 密钥链 profile.keychain-db")
    const account = accountName()
    const oauthService = serviceName(configDir, "-credentials")
    const bareLog = join(home, "bare-security.log")
    const defaultSentinel = makeOauthPayload("sk-ant-oat01-default-oauth-sentinel")

    createAndUnlockKeychain(kcPath)
    writeFileSync(join(configDir, ".credentials.json"), `${makeOauthPayload("plaintext-fallback-token")}\n`)

    try {
      // 1. Empty explicit Keychain outranks both MATERIALIZED_ENV=1 (.credentials.json) and default Keychain,
      //    with `Bun.gc(true)` + `new Error().stack` forced while cave frames are live on the stack!
      const emptyRead = runCli(harnessBin, home, ["auth", "logout"], {
        CLAUDE_CODE_KEYCHAIN_PATH: kcPath,
        [MATERIALIZED_ENV]: "1",
        PCC_KC_HARNESS_ACTION: "storage-read",
        PCC_KC_FORCE_GC_IN_CAVE: "1",
        PCC_BARE_SECURITY_LOG: bareLog,
        PCC_BARE_SECURITY_SENTINEL: defaultSentinel,
      })
      expect(emptyRead.exitCode, emptyRead.stderr).toBe(0)
      expect(JSON.parse(emptyRead.stdout)).toMatchObject({
        name: "keychain-explicit",
        syncVal: {},
        asyncVal: {},
        hasStack: true,
      })

      // 2. Write & mutate strictly in selected Keychain (with forced GC inside mutator & bridge)
      const writeStep = runCli(harnessBin, home, ["auth", "logout"], {
        CLAUDE_CODE_KEYCHAIN_PATH: kcPath,
        PCC_KC_HARNESS_ACTION: "storage-write-delete",
        PCC_KC_FORCE_GC_IN_CAVE: "1",
        PCC_KC_ACCESS_A: "synthetic-aot-access-a",
        PCC_KC_REFRESH_A: "synthetic-aot-refresh-a",
        PCC_KC_ACCESS_B: "synthetic-aot-access-b",
        PCC_KC_REFRESH_B: "synthetic-aot-refresh-b",
        PCC_KC_DO_DELETE: "0",
        PCC_BARE_SECURITY_LOG: bareLog,
        PCC_BARE_SECURITY_SENTINEL: defaultSentinel,
      })
      expect(writeStep.exitCode, writeStep.stderr).toBe(0)
      expect(JSON.parse(writeStep.stdout)).toMatchObject({
        u1: { success: true },
        u2: { success: true },
        afterWrite: {
          claudeAiOauth: {
            accessToken: "synthetic-aot-access-b",
            refreshToken: "synthetic-aot-refresh-b",
          },
        },
        deleted: false,
      })

      // 3. Cold-cache `readAsync()` in a fresh process WITHOUT calling `read()` first!
      const coldAsync = runCli(harnessBin, home, ["auth", "logout"], {
        CLAUDE_CODE_KEYCHAIN_PATH: kcPath,
        PCC_KC_HARNESS_ACTION: "storage-read-async-cold",
        PCC_KC_FORCE_GC_IN_CAVE: "1",
        PCC_BARE_SECURITY_LOG: bareLog,
        PCC_BARE_SECURITY_SENTINEL: defaultSentinel,
      })
      expect(coldAsync.exitCode, coldAsync.stderr).toBe(0)
      expect(JSON.parse(coldAsync.stdout)).toMatchObject({
        name: "keychain-explicit",
        asyncVal: {
          claudeAiOauth: {
            accessToken: "synthetic-aot-access-b",
            refreshToken: "synthetic-aot-refresh-b",
          },
        },
      })

      // 4. Deterministic overlapping cross-process slow-writer test through upstream native `mutate` (0x2e37 -> 0x10f3e25c0):
      //    Process 1 enters `mutator`, signals `readyFile`, and holds the lock for 1,200ms; Process 2 starts while Process 1
      //    holds the lock and must serialize behind Process 1 without losing either field!
      const readyFile = join(home, "p1-in-lock.ready")
      const p1 = Bun.spawn({
        cmd: [harnessBin, "auth", "logout"],
        cwd: home,
        env: buildIsolatedChildEnv(home, {
          CLAUDE_CONFIG_DIR: configDir,
          CLAUDE_CODE_KEYCHAIN_PATH: kcPath,
          PCC_KC_HARNESS_ACTION: "storage-mutate",
          PCC_KC_MUTATE_FIELD: "slowProcOne",
          PCC_KC_MUTATE_VALUE: "held-1200ms",
          PCC_KC_MUTATE_HOLD_MS: "1200",
          PCC_KC_MUTATE_READY_FILE: readyFile,
          PCC_BARE_SECURITY_LOG: bareLog,
        }),
        stdout: "pipe",
        stderr: "pipe",
      })

      const waitDeadline = Date.now() + 15_000
      while (!existsSync(readyFile) && Date.now() < waitDeadline) {
        await Bun.sleep(20)
      }
      expect(existsSync(readyFile)).toBe(true)

      const p2 = Bun.spawn({
        cmd: [harnessBin, "auth", "logout"],
        cwd: home,
        env: buildIsolatedChildEnv(home, {
          CLAUDE_CONFIG_DIR: configDir,
          CLAUDE_CODE_KEYCHAIN_PATH: kcPath,
          PCC_KC_HARNESS_ACTION: "storage-mutate",
          PCC_KC_MUTATE_FIELD: "contenderProcTwo",
          PCC_KC_MUTATE_VALUE: "serialized-after-p1",
          PCC_BARE_SECURITY_LOG: bareLog,
        }),
        stdout: "pipe",
        stderr: "pipe",
      })

      const [c1, c2, err1, err2] = await Promise.all([
        p1.exited,
        p2.exited,
        new Response(p1.stderr).text(),
        new Response(p2.stderr).text(),
      ])
      expect([c1, c2], `p1=${err1} p2=${err2}`).toEqual([0, 0])

      const stored = JSON.parse(readGenericPassword(kcPath, oauthService, account).stdout)
      expect(stored).toMatchObject({
        slowProcOne: "held-1200ms",
        contenderProcTwo: "serialized-after-p1",
        claudeAiOauth: { accessToken: "synthetic-aot-access-b" },
      })

      // 5. Exercise real OAuth `storage.delete()` (`PCC_KC_DO_DELETE: "1"`) and verify item removal (exit 44 & `{}`)!
      const deleteStep = runCli(harnessBin, home, ["auth", "logout"], {
        CLAUDE_CODE_KEYCHAIN_PATH: kcPath,
        PCC_KC_HARNESS_ACTION: "storage-write-delete",
        PCC_KC_FORCE_GC_IN_CAVE: "1",
        PCC_KC_ACCESS_A: "temp-before-del-a",
        PCC_KC_REFRESH_A: "temp-before-del-ra",
        PCC_KC_ACCESS_B: "temp-before-del-b",
        PCC_KC_REFRESH_B: "temp-before-del-rb",
        PCC_KC_DO_DELETE: "1",
        PCC_BARE_SECURITY_LOG: bareLog,
        PCC_BARE_SECURITY_SENTINEL: defaultSentinel,
      })
      expect(deleteStep.exitCode, deleteStep.stderr).toBe(0)
      expect(JSON.parse(deleteStep.stdout)).toMatchObject({
        deleted: true,
        afterDelete: {},
      })
      expect(readGenericPassword(kcPath, oauthService, account).exitCode).toBe(44)

      // 6. Native oauthSaver saves to selected Keychain, and propagates write failures when Keychain disappears
      const saverOk = runCli(harnessBin, home, ["auth", "logout"], {
        CLAUDE_CODE_KEYCHAIN_PATH: kcPath,
        PCC_KC_HARNESS_ACTION: "oauth-saver",
        PCC_KC_FORCE_GC_IN_CAVE: "1",
        PCC_KC_ACCESS: "synthetic-saver-access",
        PCC_KC_REFRESH: "synthetic-saver-refresh",
        PCC_BARE_SECURITY_LOG: bareLog,
        PCC_BARE_SECURITY_SENTINEL: defaultSentinel,
      })
      expect(saverOk.exitCode, saverOk.stderr).toBe(0)
      expect(JSON.parse(readGenericPassword(kcPath, oauthService, account).stdout)).toMatchObject({
        claudeAiOauth: { accessToken: "synthetic-saver-access", refreshToken: "synthetic-saver-refresh" },
      })

      // 7. Native saveRefreshedOAuthTokensRespectingLock (body#81179, which inlined getSecureStorage() in stock AOT)
      //    reads and CAS-updates the explicitly selected Keychain instead of reading empty default Keychain and
      //    misclassifying the refresh as "adopted_sibling"!
      const casSaved = runCli(harnessBin, home, ["auth", "logout"], {
        CLAUDE_CODE_KEYCHAIN_PATH: kcPath,
        PCC_KC_HARNESS_ACTION: "oauth-cas-refresh",
        PCC_KC_FORCE_GC_IN_CAVE: "1",
        PCC_KC_POSTED_REFRESH: "synthetic-saver-refresh",
        PCC_KC_ACCESS: "synthetic-cas-access-rotated",
        PCC_KC_REFRESH: "synthetic-cas-refresh-rotated",
        PCC_BARE_SECURITY_LOG: bareLog,
        PCC_BARE_SECURITY_SENTINEL: defaultSentinel,
      })
      expect(casSaved.exitCode, casSaved.stderr).toBe(0)
      expect(JSON.parse(casSaved.stdout)).toMatchObject({
        result: "saved",
        hasStack: true,
      })
      expect(JSON.parse(readGenericPassword(kcPath, oauthService, account).stdout)).toMatchObject({
        claudeAiOauth: {
          accessToken: "synthetic-cas-access-rotated",
          refreshToken: "synthetic-cas-refresh-rotated",
        },
      })

      // Stale postedRefreshToken against already-rotated selected Keychain returns "adopted_sibling" without clobbering
      const casSibling = runCli(harnessBin, home, ["auth", "logout"], {
        CLAUDE_CODE_KEYCHAIN_PATH: kcPath,
        PCC_KC_HARNESS_ACTION: "oauth-cas-refresh",
        PCC_KC_FORCE_GC_IN_CAVE: "1",
        PCC_KC_POSTED_REFRESH: "synthetic-saver-refresh",
        PCC_KC_ACCESS: "synthetic-cas-stale-must-not-clobber",
        PCC_KC_REFRESH: "synthetic-cas-stale-refresh",
        PCC_BARE_SECURITY_LOG: bareLog,
        PCC_BARE_SECURITY_SENTINEL: defaultSentinel,
      })
      expect(casSibling.exitCode, casSibling.stderr).toBe(0)
      expect(JSON.parse(casSibling.stdout)).toMatchObject({
        result: "adopted_sibling",
      })
      expect(JSON.parse(readGenericPassword(kcPath, oauthService, account).stdout)).toMatchObject({
        claudeAiOauth: {
          accessToken: "synthetic-cas-access-rotated",
          refreshToken: "synthetic-cas-refresh-rotated",
        },
      })

      rmSync(join(configDir, ".credentials.json"), { force: true })
      const saverFail = runCli(harnessBin, home, ["auth", "logout"], {
        CLAUDE_CODE_KEYCHAIN_PATH: kcPath,
        PCC_KC_HARNESS_ACTION: "oauth-saver",
        PCC_KC_FORCE_GC_IN_CAVE: "1",
        PCC_KC_REMOVE_BEFORE: "1",
        PCC_KC_ACCESS: "synthetic-should-not-write",
        PCC_BARE_SECURITY_LOG: bareLog,
        PCC_BARE_SECURITY_SENTINEL: defaultSentinel,
      })
      expect(saverFail.exitCode).not.toBe(0)
      expect(saverFail.stderr).toContain("Unable to access the explicitly selected macOS Keychain")
      expect(saverFail.stderr).not.toContain("synthetic-should-not-write")
      expect(existsSync(join(configDir, ".credentials.json"))).toBe(false)
      expect(readBareSecurityCalls(bareLog)).toEqual([])
      recordOracleCheck({
        oracleIds: [
          "explicit-macos-keychain/explicit-macos-keychain-storage-bridge",
          "explicit-macos-keychain/explicit-macos-keychain-propagate-write-failures",
        ],
        platform: "darwin-arm64",
        evidenceClass: "real-os-runtime",
        check:
          "aot-darwin-keychain.test.ts: storage_bridge OAuth isolation, slow overlapping native mutate, and propagate_write_failures",
        outcome: "passed",
      })
    } finally {
      if (existsSync(kcPath)) security(["delete-keychain", kcPath])
    }
  }, 180_000)

  test("legacy API-key sync/async read, write, end-to-end -p x-api-key dispatch, delete, guards, materialized refusals, and outer delete error propagation hold", async () => {
    const home = makeHome("legacy-")
    const configDir = prepareProfile(home)
    // Remove oauthAccount from profile so legacy `/login` API-key `-p` prompt authenticates cleanly via `x-api-key`
    const apiProfileState = {
      hasCompletedOnboarding: true,
      hasSeenAutoModeEntryWarning: true,
      lastOnboardingVersion: "2.1.358",
      projects: { [home]: { hasTrustDialogAccepted: true } },
      theme: "dark",
    }
    writeFileSync(join(home, ".claude.json"), `${JSON.stringify(apiProfileState)}\n`)
    writeFileSync(join(configDir, ".claude.json"), `${JSON.stringify(apiProfileState)}\n`)

    const kcPath = join(home, "legacy.keychain-db")
    const account = accountName()
    const legacyService = serviceName(configDir, "")
    const bareLog = join(home, "bare-legacy-security.log")
    const defaultSentinel = "sk-ant-api03-default-legacy-sentinel"
    const apiKey = "sk-ant-api03-synthetic_darwin_aot_legacy_key"

    createAndUnlockKeychain(kcPath)

    try {
      // 1. Write legacy API key to selected Keychain (with MATERIALIZED_ENV=1 + forced GC in cave)
      const saved = runCli(harnessBin, home, ["auth", "logout"], {
        CLAUDE_CODE_KEYCHAIN_PATH: kcPath,
        [MATERIALIZED_ENV]: "1",
        PCC_KC_HARNESS_ACTION: "legacy-write",
        PCC_KC_FORCE_GC_IN_CAVE: "1",
        PCC_KC_API_KEY: apiKey,
        PCC_BARE_SECURITY_LOG: bareLog,
        PCC_BARE_SECURITY_SENTINEL: defaultSentinel,
      })
      expect(saved.exitCode, saved.stderr).toBe(0)
      expect(readGenericPassword(kcPath, legacyService, account).stdout).toBe(apiKey)

      // 2. Sync & async reads return /login managed key from selected Keychain (never bare sentinel)
      for (const act of ["legacy-sync-read", "legacy-async-read"] as const) {
        const rd = runCli(harnessBin, home, ["auth", "logout"], {
          CLAUDE_CODE_KEYCHAIN_PATH: kcPath,
          [MATERIALIZED_ENV]: "1",
          PCC_KC_HARNESS_ACTION: act,
          PCC_KC_FORCE_GC_IN_CAVE: "1",
          PCC_BARE_SECURITY_LOG: bareLog,
          PCC_BARE_SECURITY_SENTINEL: defaultSentinel,
        })
        expect(rd.exitCode, rd.stderr).toBe(0)
        expect(JSON.parse(rd.stdout)).toMatchObject({
          result: { key: apiKey, source: "/login managed key" },
        })
      }

      // 3. End-to-end `claude auth status --json` AND real `claude -p` API request sending `x-api-key` to local stub!
      const authStatus = runCli(patchedBin, home, ["auth", "status", "--json"], {
        CLAUDE_CODE_KEYCHAIN_PATH: kcPath,
        PCC_BARE_SECURITY_LOG: bareLog,
        PCC_BARE_SECURITY_SENTINEL: defaultSentinel,
      })
      expect(authStatus.exitCode, authStatus.stderr).toBe(0)
      expect(JSON.parse(authStatus.stdout)).toMatchObject({
        loggedIn: true,
        authMethod: "api_key",
      })

      const proxy = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: () => new Response(null, { status: 403 }) })
      const stub = await startClaudeApiStub({ text: "LEGACY_API_KEY_DISPATCH_OK" })
      try {
        const promptRes = await runCliAsync(patchedBin, home, ["-p", "Verify legacy API key dispatch"], {
          HTTP_PROXY: proxy.url.origin,
          HTTPS_PROXY: proxy.url.origin,
          NO_PROXY: "127.0.0.1,localhost",
          DISABLE_AUTOUPDATER: "1",
          CLAUDE_CODE_KEYCHAIN_PATH: kcPath,
          ANTHROPIC_BASE_URL: stub.baseUrl,
          PCC_BARE_SECURITY_LOG: bareLog,
          PCC_BARE_SECURITY_SENTINEL: defaultSentinel,
        })
        expect(promptRes.exitCode, promptRes.stderr).toBe(0)
        expect(promptRes.stdout).toContain("LEGACY_API_KEY_DISPATCH_OK")
        const apiReq = await stub.waitForRequest(({ path }) => path.endsWith("/messages"))
        expect(apiReq.headers["x-api-key"]).toBe(apiKey)
        expect(apiReq.headers.authorization).toBeUndefined()
      } finally {
        stub.stop()
        proxy.stop(true)
      }

      // 4. `--bare` / `CLAUDE_CODE_SIMPLE=1` and `CLAUDE_CODE_PROVIDER_MANAGED_BY_HOST=1` guard before Keychain lookup
      const bareStatus = runCli(patchedBin, home, ["auth", "status", "--json"], {
        CLAUDE_CODE_KEYCHAIN_PATH: kcPath,
        CLAUDE_CODE_SIMPLE: "1",
        PCC_BARE_SECURITY_LOG: bareLog,
      })
      expect([0, 1], bareStatus.stderr).toContain(bareStatus.exitCode)
      expect(JSON.parse(bareStatus.stdout)).toMatchObject({ loggedIn: false })

      for (const env of [
        { CLAUDE_CODE_KEYCHAIN_PATH: kcPath, CLAUDE_CODE_SIMPLE: "1" },
        { CLAUDE_CODE_KEYCHAIN_PATH: kcPath, CLAUDE_CODE_PROVIDER_MANAGED_BY_HOST: "1" },
      ] as const) {
        for (const act of ["legacy-guard-sync", "legacy-guard-async"] as const) {
          const guarded = runCli(harnessBin, home, ["auth", "logout"], {
            ...env,
            PCC_KC_HARNESS_ACTION: act,
            PCC_BARE_SECURITY_LOG: bareLog,
          })
          expect(guarded.exitCode, guarded.stderr).toBe(0)
          expect(JSON.parse(guarded.stdout)).toEqual({
            result: null,
            gcOnBridgeCount: 0,
            gcInStockFallthroughCount: 0,
            hasStack: false,
          })
        }
      }

      // 5. Materialized mode returns null on sync/async read and refuses writes and deletions
      for (const act of ["legacy-sync-read", "legacy-async-read"] as const) {
        const matRead = runCli(harnessBin, home, ["auth", "logout"], {
          [MATERIALIZED_ENV]: "1",
          PCC_KC_HARNESS_ACTION: act,
          PCC_BARE_SECURITY_LOG: bareLog,
          PCC_BARE_SECURITY_SENTINEL: defaultSentinel,
        })
        expect(matRead.exitCode, matRead.stderr).toBe(0)
        expect(JSON.parse(matRead.stdout)).toMatchObject({ result: null })
      }
      const matWrite = runCli(harnessBin, home, ["auth", "logout"], {
        [MATERIALIZED_ENV]: "1",
        PCC_KC_HARNESS_ACTION: "legacy-write",
        PCC_KC_API_KEY: apiKey,
        PCC_BARE_SECURITY_LOG: bareLog,
      })
      expect(matWrite.exitCode).not.toBe(0)
      expect(matWrite.stderr).toContain("Materialized credential mode refuses legacy Keychain")

      const matDelOuter = runCli(harnessBin, home, ["auth", "logout"], {
        [MATERIALIZED_ENV]: "1",
        PCC_KC_HARNESS_ACTION: "legacy-delete-outer",
        PCC_BARE_SECURITY_LOG: bareLog,
      })
      expect(matDelOuter.exitCode).not.toBe(0)
      expect(matDelOuter.stderr).toContain("Materialized credential mode refuses legacy Keychain deletion.")

      // 6. Delete removes key strictly from selected Keychain, and outer delete wrapper propagates inaccessible-Keychain errors
      const delOk = runCli(harnessBin, home, ["auth", "logout"], {
        CLAUDE_CODE_KEYCHAIN_PATH: kcPath,
        PCC_KC_HARNESS_ACTION: "legacy-delete",
        PCC_KC_FORCE_GC_IN_CAVE: "1",
        PCC_BARE_SECURITY_LOG: bareLog,
      })
      expect(delOk.exitCode, delOk.stderr).toBe(0)
      expect(readGenericPassword(kcPath, legacyService, account).exitCode).toBe(44)

      const delFail = runCli(harnessBin, home, ["auth", "logout"], {
        CLAUDE_CODE_KEYCHAIN_PATH: kcPath,
        PCC_KC_HARNESS_ACTION: "legacy-delete-outer",
        PCC_KC_FORCE_GC_IN_CAVE: "1",
        PCC_KC_REMOVE_BEFORE: "1",
        PCC_BARE_SECURITY_LOG: bareLog,
      })
      expect(delFail.exitCode).not.toBe(0)
      expect(delFail.stderr).toContain("Unable to access the Keychain requested by CLAUDE_CODE_KEYCHAIN_PATH")
      expect(readBareSecurityCalls(bareLog)).toEqual([])
      recordOracleCheck({
        oracleIds: [
          "explicit-macos-keychain/explicit-macos-keychain-legacy-api-key-sync-read",
          "explicit-macos-keychain/explicit-macos-keychain-legacy-api-key-async-read",
          "explicit-macos-keychain/explicit-macos-keychain-legacy-api-key-write",
          "explicit-macos-keychain/explicit-macos-keychain-legacy-api-key-delete",
          "explicit-macos-keychain/explicit-macos-keychain-propagate-legacy-delete-failures",
        ],
        platform: "darwin-arm64",
        evidenceClass: "real-os-runtime",
        check:
          "aot-darwin-keychain.test.ts: legacy API-key sync/async read, write, -p x-api-key dispatch, delete, and outer delete error propagation",
        outcome: "passed",
      })
    } finally {
      if (existsSync(kcPath)) security(["delete-keychain", kcPath])
    }
  }, 180_000)

  test("doctor_probe checks only the selected Keychain with zero bare security calls and returns unavailable diagnostic in materialized and FD modes", () => {
    const home = makeHome("doctor-")
    prepareProfile(home)
    const kcPath = join(home, "doctor.keychain-db")
    const account = accountName()
    const doctorService = "Claude Code-doctor-probe"
    const bareLog = join(home, "bare-doctor-security.log")

    createAndUnlockKeychain(kcPath)

    try {
      // 1. Healthy selected Keychain -> null, probe item cleaned up, zero bare security calls
      const healthy = runCli(harnessBin, home, ["auth", "logout"], {
        CLAUDE_CODE_KEYCHAIN_PATH: kcPath,
        PCC_KC_HARNESS_ACTION: "doctor-probe",
        PCC_KC_FORCE_GC_IN_CAVE: "1",
        PCC_BARE_SECURITY_LOG: bareLog,
      })
      expect(healthy.exitCode, healthy.stderr).toBe(0)
      expect(JSON.parse(healthy.stdout)).toMatchObject({ result: null })
      expect(readGenericPassword(kcPath, doctorService, account).exitCode).toBe(44)

      // 2. Materialized mode & FD-isolated mode -> unavailable diagnostic without probing any Keychain
      for (const modeEnv of [{ [MATERIALIZED_ENV]: "1" }, { CLAUDE_CODE_OAUTH_TOKEN_FILE_DESCRIPTOR: "99" }] as const) {
        const mat = runCli(harnessBin, home, ["auth", "logout"], {
          ...modeEnv,
          PCC_KC_HARNESS_ACTION: "doctor-probe",
          PCC_KC_FORCE_GC_IN_CAVE: "1",
          PCC_BARE_SECURITY_LOG: bareLog,
        })
        expect(mat.exitCode, mat.stderr).toBe(0)
        expect(JSON.parse(mat.stdout)).toMatchObject({
          result: {
            issue: "macOS Keychain diagnostics are unavailable in materialized credential mode.",
            fix: "Run doctor from the parent claude-patched process.",
          },
        })
      }

      // 3. Removed/inaccessible selected Keychain -> actionable CLAUDE_CODE_KEYCHAIN_PATH diagnostic
      const broken = runCli(harnessBin, home, ["auth", "logout"], {
        CLAUDE_CODE_KEYCHAIN_PATH: kcPath,
        PCC_KC_HARNESS_ACTION: "doctor-probe",
        PCC_KC_FORCE_GC_IN_CAVE: "1",
        PCC_KC_REMOVE_BEFORE: "1",
        PCC_BARE_SECURITY_LOG: bareLog,
      })
      expect(broken.exitCode, broken.stderr).toBe(0)
      const parsedBroken = JSON.parse(broken.stdout) as { result: { issue: string; fix: string } }
      expect(parsedBroken.result.issue).toContain("macOS Keychain is not writable")
      expect(parsedBroken.result.fix).toBe(
        "Create or unlock the Keychain selected by CLAUDE_CODE_KEYCHAIN_PATH, then retry.",
      )
      expect(readBareSecurityCalls(bareLog)).toEqual([])
      recordOracleCheck({
        oracleIds: ["explicit-macos-keychain/explicit-macos-keychain-doctor-probe"],
        platform: "darwin-arm64",
        evidenceClass: "real-os-runtime",
        check:
          "aot-darwin-keychain.test.ts: doctor_probe checks only selected Keychain and reports unavailable in materialized/FD modes",
        outcome: "passed",
      })
    } finally {
      if (existsSync(kcPath)) security(["delete-keychain", kcPath])
    }
  }, 120_000)

  test("real claude plugin eval parent and FD-isolated child make zero bare security calls, ignore plaintext/env decoys, and fail closed when selected Keychain has no credentials", async () => {
    const home = makeHome("plugin-eval-")
    const configDir = prepareProfile(home)
    const proxy = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: () => new Response(null, { status: 403 }) })
    const proxyEnv = {
      HTTP_PROXY: proxy.url.origin,
      HTTPS_PROXY: proxy.url.origin,
      NO_PROXY: "127.0.0.1,localhost",
      DISABLE_AUTOUPDATER: "1",
      CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
      _CLAUDE_CODE_ASSUME_FIRST_PARTY_BASE_URL: "1",
    }
    const evalPluginDir = preparePluginEvalFixture(home)
    const outputDir = join(home, "eval-results")
    const kcPath = join(home, "plugin eval.keychain-db")
    const emptyKcPath = join(home, "plugin eval empty.keychain-db")
    const account = accountName()
    const oauthService = serviceName(configDir, "-credentials")
    const selectedAccess = "sk-ant-oat01-synthetic-aot-plugin-eval-selected-access"
    const plaintextDecoy = "sk-ant-oat01-synthetic-plaintext-ignored"
    const bareSentinelDecoy = "sk-ant-oat01-synthetic-bare-default-ignored"
    const bareLog = join(home, "bare-plugin-eval-security.log")
    const stub = await startClaudeApiStub({ text: "KEYCHAIN_EVAL_OK" })

    createAndUnlockKeychain(kcPath)
    createAndUnlockKeychain(emptyKcPath)
    writeGenericPassword(kcPath, oauthService, account, makeOauthPayload(selectedAccess))
    writeFileSync(join(configDir, ".credentials.json"), `${makeOauthPayload(plaintextDecoy)}\n`)

    try {
      // 1. Positive end-to-end eval run with refusing PATH `security` shim active across BOTH parent and child!
      const res = await runCliAsync(
        patchedBin,
        home,
        ["plugin", "eval", "--ablation", "none", "--runs", "1", "--json", "--output-dir", outputDir, evalPluginDir],
        {
          ...proxyEnv,
          CLAUDE_CODE_KEYCHAIN_PATH: kcPath,
          ANTHROPIC_API_KEY: "synthetic-env-api-key-ignored",
          ANTHROPIC_AUTH_TOKEN: "synthetic-env-auth-token-ignored",
          ANTHROPIC_BASE_URL: stub.baseUrl,
          CLAUDE_CODE_WALNUT_SPIRE: "1",
          PCC_BARE_SECURITY_LOG: bareLog,
          PCC_BARE_SECURITY_SENTINEL: makeOauthPayload(bareSentinelDecoy),
        },
        180_000,
      )
      expect(res.exitCode, `${res.stdout}\n${res.stderr}`).toBe(0)
      expect(res.stderr).not.toContain("requires the packaged claude-patched launcher")
      expect(res.stdout).not.toContain(selectedAccess)

      const report = JSON.parse(res.stdout) as {
        cases?: Array<{ arms?: { with?: Array<{ score?: number; error?: string | null }> } }>
      }
      expect(report.cases?.[0]?.arms?.with?.[0]).toMatchObject({ score: 1, error: null })

      const req = await stub.waitForRequest(({ path }) => path.endsWith("/messages"))
      expect(req.headers.authorization).toBe(`Bearer ${selectedAccess}`)
      expect(req.headers["x-api-key"]).toBeUndefined()
      expect(req.rawBody).not.toContain(selectedAccess)

      // Zero bare `security` calls in BOTH parent and spawned `plugin eval` child!
      expect(readBareSecurityCalls(bareLog)).toEqual([])

      // Inspect written eval output artifacts: never swallow assertion failures alongside directory entries!
      const evalEntries = readdirSync(outputDir, { recursive: true, encoding: "utf8" })
      let inspectedEvalFiles = 0
      for (const rel of evalEntries) {
        const full = join(outputDir, rel)
        if (!lstatSync(full).isFile()) continue
        inspectedEvalFiles++
        const text = readFileSync(full, "utf8")
        expect(text).not.toContain(selectedAccess)
        expect(text).not.toContain(plaintextDecoy)
        expect(text).not.toContain(bareSentinelDecoy)
      }
      expect(inspectedEvalFiles).toBeGreaterThan(0)

      // 2a. Negative control (empty selected Keychain, no env API key, valid decoys in `.credentials.json` and bare sentinel):
      //     must fail closed without sending any decoy credential to the API stub or calling bare `security`!
      const beforeEmpty = stub.requests.length
      const negEmptyLog = join(home, "bare-plugin-eval-empty.log")
      const negEmptyRes = await runCliAsync(
        patchedBin,
        home,
        [
          "plugin",
          "eval",
          "--ablation",
          "none",
          "--runs",
          "1",
          "--json",
          "--output-dir",
          join(home, "eval-neg-empty"),
          evalPluginDir,
        ],
        {
          ...proxyEnv,
          CLAUDE_CODE_KEYCHAIN_PATH: emptyKcPath,
          ANTHROPIC_BASE_URL: stub.baseUrl,
          CLAUDE_CODE_WALNUT_SPIRE: "1",
          PCC_BARE_SECURITY_LOG: negEmptyLog,
          PCC_BARE_SECURITY_SENTINEL: makeOauthPayload(bareSentinelDecoy),
        },
        120_000,
      )
      expect(stub.requests.slice(beforeEmpty).filter((r) => r.path.endsWith("/messages"))).toEqual([])
      if (negEmptyRes.exitCode === 0) {
        const negReport = JSON.parse(negEmptyRes.stdout) as {
          cases?: Array<{ arms?: { with?: Array<{ score?: number; error?: string | null }> } }>
        }
        expect(negReport.cases?.[0]?.arms?.with?.[0]?.score).not.toBe(1)
      }
      expect(readBareSecurityCalls(negEmptyLog)).toEqual([])

      // 2b. Negative control (inaccessible/missing selected Keychain WITH caller env + plaintext + bare decoys present):
      //     must fail closed before any child spawns or any request reaches the API stub!
      const beforeMissing = stub.requests.length
      const negMissingLog = join(home, "bare-plugin-eval-missing.log")
      const negMissingRes = await runCliAsync(
        patchedBin,
        home,
        [
          "plugin",
          "eval",
          "--ablation",
          "none",
          "--runs",
          "1",
          "--json",
          "--output-dir",
          join(home, "eval-neg-missing"),
          evalPluginDir,
        ],
        {
          ...proxyEnv,
          CLAUDE_CODE_KEYCHAIN_PATH: join(home, "missing-eval.keychain-db"),
          ANTHROPIC_API_KEY: "synthetic-env-api-key-blocked-by-broken-kc",
          ANTHROPIC_AUTH_TOKEN: "synthetic-env-auth-token-blocked-by-broken-kc",
          ANTHROPIC_BASE_URL: stub.baseUrl,
          CLAUDE_CODE_WALNUT_SPIRE: "1",
          PCC_BARE_SECURITY_LOG: negMissingLog,
          PCC_BARE_SECURITY_SENTINEL: makeOauthPayload(bareSentinelDecoy),
        },
        120_000,
      )
      expect(negMissingRes.exitCode).not.toBe(0)
      expect(`${negMissingRes.stdout}\n${negMissingRes.stderr}`).toContain(
        "Unable to access the Keychain requested by CLAUDE_CODE_KEYCHAIN_PATH",
      )
      expect(stub.requests.slice(beforeMissing)).toEqual([])
      expect(readBareSecurityCalls(negMissingLog)).toEqual([])

      // 2c. Descriptor isolation for `CLAUDE_CODE_API_KEY_FILE_DESCRIPTOR` child handoff (empty selected Keychain + caller ANTHROPIC_API_KEY):
      //     child receives API key via FD (`w0 = 4`), makes zero bare `security` calls, and never uses `.credentials.json` OAuth decoy!
      const beforeApiFd = stub.requests.length
      const apiFdLog = join(home, "bare-plugin-eval-apifd.log")
      const apiFdRes = await runCliAsync(
        patchedBin,
        home,
        [
          "plugin",
          "eval",
          "--ablation",
          "none",
          "--runs",
          "1",
          "--json",
          "--output-dir",
          join(home, "eval-api-fd"),
          evalPluginDir,
        ],
        {
          ...proxyEnv,
          CLAUDE_CODE_KEYCHAIN_PATH: emptyKcPath,
          ANTHROPIC_API_KEY: "sk-ant-api03-explicit-env-fallback-fd",
          ANTHROPIC_BASE_URL: stub.baseUrl,
          CLAUDE_CODE_WALNUT_SPIRE: "1",
          PCC_BARE_SECURITY_LOG: apiFdLog,
          PCC_BARE_SECURITY_SENTINEL: makeOauthPayload(bareSentinelDecoy),
        },
        180_000,
      )
      expect(apiFdRes.exitCode, `${apiFdRes.stdout}\n${apiFdRes.stderr}`).toBe(0)
      const apiFdReqs = stub.requests.slice(beforeApiFd).filter((r) => r.path.endsWith("/messages"))
      expect(apiFdReqs.length).toBeGreaterThan(0)
      for (const r of apiFdReqs) {
        expect(r.headers["x-api-key"]).toBe("sk-ant-api03-explicit-env-fallback-fd")
        expect(r.headers.authorization).toBeUndefined()
      }
      expect(readBareSecurityCalls(apiFdLog)).toEqual([])
      recordOracleCheck({
        oracleIds: [
          "explicit-macos-keychain/explicit-macos-keychain-plugin-eval",
          "explicit-macos-keychain/explicit-macos-keychain-plugin-eval-child",
        ],
        platform: "darwin-arm64",
        evidenceClass: "real-os-runtime",
        check:
          "aot-darwin-keychain.test.ts: real claude plugin eval parent and FD-isolated child authenticate strictly from selected Keychain",
        outcome: "passed",
      })
    } finally {
      stub.stop()
      proxy.stop(true)
      security(["delete-keychain", kcPath])
      security(["delete-keychain", emptyKcPath])
    }
  }, 240_000)

  test("--resume (-p and SDK stream-json transport) and interactive rendered PTY/TUI use only selected-Keychain OAuth credentials with unreadable .credentials.json and zero bare security calls", async () => {
    const home = makeHome("resume-tui-")
    const configDir = prepareProfile(home)
    const kcPath = join(home, "resume-tui.keychain-db")
    const account = accountName()
    const oauthService = serviceName(configDir, "-credentials")
    const selectedAccess = "sk-ant-oat01-synthetic-aot-selected-session-access"
    const bareSecurityLog = join(home, "bare-security.log")
    const credFile = join(configDir, ".credentials.json")
    const proxy = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: () => new Response(null, { status: 403 }) })
    const proxyEnv = {
      HTTP_PROXY: proxy.url.origin,
      HTTPS_PROXY: proxy.url.origin,
      NO_PROXY: "127.0.0.1,localhost",
      DISABLE_AUTOUPDATER: "1",
      _CLAUDE_CODE_ASSUME_FIRST_PARTY_BASE_URL: "1",
    }

    const stub = await startClaudeApiStub({ text: "KEYCHAIN_SESSION_OK" })
    createAndUnlockKeychain(kcPath)
    writeGenericPassword(kcPath, oauthService, account, makeOauthPayload(selectedAccess))
    writeFileSync(credFile, `${makeOauthPayload("sk-ant-oat01-synthetic-plaintext-session-ignored")}\n`)
    // Make `.credentials.json` mode 0o000 so any unguarded plaintext credential read fails or is structurally blocked!
    chmodSync(credFile, 0o000)

    try {
      const commonEnv = {
        ...proxyEnv,
        CLAUDE_CODE_KEYCHAIN_PATH: kcPath,
        ANTHROPIC_BASE_URL: stub.baseUrl,
        PCC_BARE_SECURITY_LOG: bareSecurityLog,
        PCC_BARE_SECURITY_SENTINEL: makeOauthPayload("sk-ant-oat01-bare-session-sentinel"),
      }

      // 1. Initial session turn (`-p`) + find saved session ID -> `--resume <sessionId> -p`
      const first = await runCliAsync(
        patchedBin,
        home,
        ["-p", "First turn under selected Keychain", "--plugin-dir", pluginDir],
        commonEnv,
      )
      expect(first.exitCode, first.stderr).toBe(0)
      expect(first.stdout).toContain("KEYCHAIN_SESSION_OK")

      const projectsDir = join(configDir, "projects")
      const sessionFiles = readdirSync(projectsDir, { recursive: true, encoding: "utf8" }).filter((f) =>
        f.endsWith(".jsonl"),
      )
      expect(sessionFiles.length).toBeGreaterThan(0)
      const firstSessionFile = sessionFiles[0] ?? ""
      const sessionId = (firstSessionFile.split("/").pop() ?? "").replace(/\.jsonl$/, "")
      expect(sessionId.length).toBeGreaterThan(0)

      const resumed = await runCliAsync(
        patchedBin,
        home,
        ["--resume", sessionId, "-p", "Second turn after resume", "--plugin-dir", pluginDir],
        commonEnv,
      )
      expect(resumed.exitCode, resumed.stderr).toBe(0)
      expect(resumed.stdout).toContain("KEYCHAIN_SESSION_OK")

      // 2. SDK-facing `--input-format stream-json --output-format stream-json --verbose --resume <sessionId>` transport
      const streamFrame = `${JSON.stringify({
        type: "user",
        message: { role: "user", content: "Third turn over stream-json resume" },
      })}\n`
      const streamProc = Bun.spawn({
        cmd: [
          patchedBin,
          "-p",
          "--verbose",
          "--input-format",
          "stream-json",
          "--output-format",
          "stream-json",
          "--resume",
          sessionId,
          "--plugin-dir",
          pluginDir,
        ],
        cwd: home,
        env: buildIsolatedChildEnv(home, {
          ...commonEnv,
          CLAUDE_CONFIG_DIR: configDir,
        }),
        stdin: new Blob([streamFrame]),
        stdout: "pipe",
        stderr: "pipe",
        timeout: 90_000,
      })
      const [streamExit, streamOut, streamErr] = await Promise.all([
        streamProc.exited,
        new Response(streamProc.stdout).text(),
        new Response(streamProc.stderr).text(),
      ])
      expect(streamExit, streamErr).toBe(0)
      expect(streamOut).toContain("KEYCHAIN_SESSION_OK")

      // 3. Interactive rendered PTY/TUI session authenticated strictly from selected Keychain, then `/exit`
      let rawOutput = ""
      const cols = 120
      const rows = 36
      const events = new EventConditions()
      const xterm = new Terminal({ cols, rows, scrollback: 400, allowProposedApi: true })
      const row = (n: number) => xterm.buffer.active.getLine(n)?.translateToString(true).replaceAll("\u00a0", " ") ?? ""
      const line = () => row(xterm.buffer.active.baseY + xterm.buffer.active.cursorY)
      const readScreen = () =>
        Array.from({ length: xterm.buffer.active.length }, (_, i) => row(i))
          .join("\n")
          .trimEnd()
      const viewport = () =>
        Array.from({ length: xterm.rows }, (_, i) => row(xterm.buffer.active.viewportY + i)).join("\n")

      const pty = new Bun.Terminal({
        cols,
        rows,
        data(_, chunk) {
          rawOutput += Buffer.from(chunk).toString("utf8")
          xterm.write(chunk, () => {
            if (/TypeError|ReferenceError|React error #\d+/.test(viewport())) {
              events.fail(new Error(`TUI render error:\n${viewport()}`))
            } else {
              events.notify()
            }
          })
        },
      })
      const input = {
        line,
        key: async (text: string) => {
          pty.write(text)
        },
        waitFor: (predicate: () => boolean, description: string) => events.waitFor(predicate, description),
      }

      const proc = Bun.spawn([patchedBin, "--plugin-dir", pluginDir], {
        cwd: home,
        env: buildIsolatedChildEnv(home, {
          ...commonEnv,
          CLAUDE_CONFIG_DIR: configDir,
          TERM: "xterm-256color",
        }),
        terminal: pty,
      })

      try {
        await events.waitFor(() => emptyPrompt(line()), "TUI prompt ready")
        await submitPtyText(input, "Hello from Darwin Keychain TUI")
        await events.waitFor(() => readScreen().includes("KEYCHAIN_SESSION_OK"), "TUI assistant reply rendered")
        await submitPtyText(input, "/exit")
        const exitCode = await proc.exited
        expect(exitCode).toBe(0)
      } finally {
        try {
          proc.kill()
        } catch {}
        try {
          pty.close()
        } catch {}
        xterm.dispose()
      }

      const finalScreen = readScreen()
      expect(finalScreen).not.toMatch(/TypeError|ReferenceError/)
      expect(rawOutput).not.toContain(selectedAccess)

      // Every API request (initial -p, --resume -p, stream-json --resume, and interactive TUI) used Bearer selectedAccess
      const msgReqs = stub.requests.filter((r) => r.path.endsWith("/messages"))
      expect(msgReqs.length).toBeGreaterThanOrEqual(4)
      for (const r of msgReqs) {
        expect(r.headers.authorization).toBe(`Bearer ${selectedAccess}`)
        expect(r.headers["x-api-key"]).toBeUndefined()
      }

      // Zero bare `security` invocations hit default Keychain across all four runs!
      expect(readBareSecurityCalls(bareSecurityLog)).toEqual([])
    } finally {
      try {
        chmodSync(credFile, 0o600)
      } catch {}
      stub.stop()
      proxy.stop(true)
      security(["delete-keychain", kcPath])
    }
  }, 180_000)

  test("aot-release-package enforces current Darwin admission eligibility and writes deterministic Darwin packages", () => {
    ensureDarwinDistSynchronized()
    const liveReport = deriveAotAdmissionFromReceipt(resolve(root, darwinDirectory, "receipt.json"), { root })
    const outDir = join(suite, "pkg-out")
    const packager = resolve(root, "tools/patch/aot-release-package.ts")

    const nonExpOutDir = join(suite, "pkg-non-exp")
    const nonExpArgs = [
      process.execPath,
      packager,
      "2.1.358",
      "patch.kctest",
      "--platform",
      "darwin-arm64",
      "--stock",
      stockFullPath,
      "--out-dir",
      nonExpOutDir,
    ]
    const nonExpFirst = Bun.spawnSync({ cmd: nonExpArgs, cwd: root, stdout: "pipe", stderr: "pipe", timeout: 120_000 })
    if (!liveReport.releaseEligible) {
      expect(nonExpFirst.exitCode).not.toBe(0)
      expect(nonExpFirst.stderr.toString()).toContain("receipt.releaseEligible is false")
    } else {
      expect(nonExpFirst.exitCode, nonExpFirst.stderr.toString()).toBe(0)
      const relBase = "patched-claude-code-2.1.358-darwin-arm64-patch.kctest"
      const relArchive = join(nonExpOutDir, `${relBase}.tar.gz`)
      const relManifestPath = join(nonExpOutDir, `${relBase}.manifest.json`)
      expect(existsSync(relArchive)).toBe(true)
      expect(existsSync(relManifestPath)).toBe(true)
      const relSha1 = sha256(readFileSync(relArchive))
      const relManifest = JSON.parse(readFileSync(relManifestPath, "utf8")) as {
        platform: string
        experimental: boolean
        releaseEligible: boolean
        admission: string
        aotEdits: unknown[]
      }
      expect(relManifest.platform).toBe("darwin-arm64")
      expect(relManifest.experimental).toBe(false)
      expect(relManifest.releaseEligible).toBe(true)
      expect(relManifest.admission).toBe("release-eligible")
      expect(relManifest.aotEdits).toHaveLength(256)
      const nonExpSecond = Bun.spawnSync({
        cmd: nonExpArgs,
        cwd: root,
        stdout: "pipe",
        stderr: "pipe",
        timeout: 120_000,
      })
      expect(nonExpSecond.exitCode, nonExpSecond.stderr.toString()).toBe(0)
      expect(sha256(readFileSync(relArchive))).toBe(relSha1)

      // Also verify formal dual-platform release-tag stamping (`aot-claude-code-2.1.358-patch.999`) when HEAD is Git-clean and dual-platform eligible.
      const gitHead = Bun.spawnSync(["git", "rev-parse", "HEAD"], { cwd: root }).stdout.toString("utf8").trim()
      if (/^[0-9a-f]{40}$/.test(gitHead)) {
        const dualOutDir = join(suite, "pkg-formal-dual")
        const dualTag = "aot-claude-code-2.1.358-patch.999"
        const dualBase = "patched-claude-code-2.1.358-darwin-arm64-patch.999"
        const dualPkg = Bun.spawnSync({
          cmd: [
            process.execPath,
            packager,
            "2.1.358",
            "patch.999",
            "--platform",
            "darwin-arm64",
            "--release-tag",
            dualTag,
            "--source-commit",
            gitHead,
            "--stock",
            stockFullPath,
            "--out-dir",
            dualOutDir,
          ],
          cwd: root,
          stdout: "pipe",
          stderr: "pipe",
          timeout: 120_000,
        })
        expect(dualPkg.exitCode, dualPkg.stderr.toString()).toBe(0)
        const dualManifest = JSON.parse(readFileSync(join(dualOutDir, `${dualBase}.manifest.json`), "utf8")) as {
          releaseTag: string | null
          sourceCommit: string | null
        }
        expect(dualManifest.releaseTag).toBe(dualTag)
        expect(dualManifest.sourceCommit).toBe(gitHead)
      }
    }

    const expArgs = [
      process.execPath,
      packager,
      "2.1.358",
      "patch.kctest",
      "--platform",
      "darwin-arm64",
      "--experimental",
      "--stock",
      stockFullPath,
      "--out-dir",
      outDir,
    ]
    const first = Bun.spawnSync({ cmd: expArgs, cwd: root, stdout: "pipe", stderr: "pipe", timeout: 120_000 })
    expect(first.exitCode, first.stderr.toString()).toBe(0)

    const base = "patched-claude-code-2.1.358-darwin-arm64-patch.kctest-experimental"
    const archivePath = join(outDir, `${base}.tar.gz`)
    const manifestPath = join(outDir, `${base}.manifest.json`)
    expect(existsSync(archivePath)).toBe(true)
    expect(existsSync(manifestPath)).toBe(true)

    const firstSha = sha256(readFileSync(archivePath))
    const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as {
      platform: string
      experimental: boolean
      releaseEligible: boolean
      admission: string
      aotEdits: unknown[]
    }
    expect(manifest.platform).toBe("darwin-arm64")
    expect(manifest.experimental).toBe(true)
    expect(manifest.releaseEligible).toBe(liveReport.releaseEligible)
    expect(manifest.admission).toBe("experimental-local-only")
    expect(manifest.aotEdits).toHaveLength(256)

    const second = Bun.spawnSync({ cmd: expArgs, cwd: root, stdout: "pipe", stderr: "pipe", timeout: 120_000 })
    expect(second.exitCode, second.stderr.toString()).toBe(0)
    expect(sha256(readFileSync(archivePath))).toBe(firstSha)
  }, 180_000)

  test("compiled 2.1.358 Agent SDK query() mirrors transcripts and executes zero-harness SessionStore.load()/listSessions() hydration against empty ephemeral config dirs using only selected Keychain", async () => {
    const home = makeHome("sdk-session-store-")
    const origConfigDir = prepareProfile(home)
    const projectDir = join(home, "sdk-workspace")
    mkdirSync(projectDir, { recursive: true })
    // Trust projectDir in onboarding profile state so print/SDK subprocesses run cleanly
    const profileJson = JSON.parse(readFileSync(join(home, ".claude.json"), "utf8")) as {
      projects: Record<string, { hasTrustDialogAccepted: boolean }>
    }
    profileJson.projects[projectDir] = { hasTrustDialogAccepted: true }
    writeFileSync(join(home, ".claude.json"), `${JSON.stringify(profileJson)}\n`)
    writeFileSync(join(origConfigDir, ".claude.json"), `${JSON.stringify(profileJson)}\n`)

    const kcPath = join(home, "sdk-session-store.keychain-db")
    const account = accountName()
    const oauthService = serviceName(origConfigDir, "-credentials")
    const selectedAccess = "sk-ant-oat01-synthetic-sdk-session-store-access"
    const selectedRefresh = "rt-synthetic-sdk-session-store-refresh"
    const origPlaintextDecoy = "sk-ant-oat01-DECOY-ORIG-PLAINTEXT-CRED"
    const ephemeralPlaintextDecoy = "sk-ant-oat01-DECOY-EPHEMERAL-PLAINTEXT-CRED"
    const bareSentinelDecoy = "sk-ant-oat01-DECOY-BARE-DEFAULT-KEYCHAIN"
    const bareSecurityLog = join(home, "bare-sdk-session-store.log")
    const storeFile = join(home, "remote-session-store.json")
    const origCredFile = join(origConfigDir, ".credentials.json")

    const proxy = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: () => new Response(null, { status: 403 }) })
    const proxyEnv = {
      HTTP_PROXY: proxy.url.origin,
      HTTPS_PROXY: proxy.url.origin,
      NO_PROXY: "127.0.0.1,localhost",
      DISABLE_AUTOUPDATER: "1",
      _CLAUDE_CODE_ASSUME_FIRST_PARTY_BASE_URL: "1",
    }

    let turnCounter = 0
    const stub = await startClaudeApiStub({
      responder: (req) => {
        if (req.path.endsWith("/messages/count_tokens")) {
          return Response.json({ input_tokens: 1 }, { headers: { "request-id": "req_count" } })
        }
        turnCounter += 1
        const reply = `SDK_STORE_TURN_${turnCounter}_OK`
        const body = req.jsonBody as { model?: string; stream?: boolean } | undefined
        const model = typeof body?.model === "string" ? body.model : "claude-sonnet-4-6"
        if (body?.stream) {
          const frames = [
            [
              "message_start",
              {
                type: "message_start",
                message: {
                  id: `msg_sdk_${turnCounter}`,
                  type: "message",
                  role: "assistant",
                  model,
                  content: [],
                  stop_reason: null,
                  stop_sequence: null,
                  usage: { input_tokens: 1, output_tokens: 1 },
                },
              },
            ],
            [
              "content_block_start",
              { type: "content_block_start", index: 0, content_block: { type: "text", text: "" } },
            ],
            [
              "content_block_delta",
              { type: "content_block_delta", index: 0, delta: { type: "text_delta", text: reply } },
            ],
            ["content_block_stop", { type: "content_block_stop", index: 0 }],
            [
              "message_delta",
              {
                type: "message_delta",
                delta: { stop_reason: "end_turn", stop_sequence: null },
                usage: { output_tokens: 1 },
              },
            ],
            ["message_stop", { type: "message_stop" }],
          ] as const
          return new Response(frames.map(([ev, d]) => `event: ${ev}\ndata: ${JSON.stringify(d)}\n\n`).join(""), {
            headers: { "content-type": "text/event-stream", "request-id": `req_sdk_${turnCounter}` },
          })
        }
        return Response.json(
          {
            id: `msg_sdk_${turnCounter}`,
            type: "message",
            role: "assistant",
            model,
            content: [{ type: "text", text: reply }],
            stop_reason: "end_turn",
            stop_sequence: null,
            usage: { input_tokens: 1, output_tokens: 1 },
          },
          { headers: { "request-id": `req_sdk_${turnCounter}` } },
        )
      },
    })

    createAndUnlockKeychain(kcPath)
    writeGenericPassword(kcPath, oauthService, account, makeOauthPayload(selectedAccess, selectedRefresh))
    writeFileSync(origCredFile, `${makeOauthPayload(origPlaintextDecoy)}\n`)
    chmodSync(origCredFile, 0o000)

    const makeEphemeralConfigDir = (label: string) => {
      const dir = realpathSync(mkdtempSync(join(home, `ephemeral-cfg-${label}-`)))
      writeFileSync(join(dir, "settings.json"), `${JSON.stringify({ theme: "dark" })}\n`)
      writeFileSync(join(dir, ".claude.json"), `${JSON.stringify(profileJson)}\n`)
      // Plant a poisoned 0o000 unreadable .credentials.json in every ephemeral CLAUDE_CONFIG_DIR too,
      // proving neither SDK SessionStore hydration nor child startup reads or overwrites .credentials.json!
      const ephCred = join(dir, ".credentials.json")
      writeFileSync(ephCred, `${makeOauthPayload(ephemeralPlaintextDecoy)}\n`)
      chmodSync(ephCred, 0o000)
      return dir
    }

    const destroyEphemeralConfigDir = (dir: string) => {
      try {
        chmodSync(join(dir, ".credentials.json"), 0o600)
      } catch {}
      rmSync(dir, { recursive: true, force: true })
    }

    try {
      const baseSdkEnv = {
        ...proxyEnv,
        CLAUDE_CODE_KEYCHAIN_PATH: kcPath,
        CLAUDE_SECURESTORAGE_CONFIG_DIR: origConfigDir,
        ANTHROPIC_BASE_URL: stub.baseUrl,
        PCC_BARE_SECURITY_LOG: bareSecurityLog,
        PCC_BARE_SECURITY_SENTINEL: makeOauthPayload(bareSentinelDecoy),
        PCC_KC_HARNESS_ACTION: "sdk-session-store",
        PCC_KC_SDK_STORE_FILE: storeFile,
        PCC_KC_SDK_EXECUTABLE: patchedBin,
        PCC_KC_SDK_CWD: projectDir,
        PCC_KC_SDK_SECURE_CFG: origConfigDir,
        PCC_KC_SDK_KEYCHAIN_PATH: kcPath,
        PCC_KC_SDK_PLUGIN_DIR: pluginDir,
      }

      // 0. Verify genuine compiled 2.1.358 body#246932 -> body#246988 synchronous option validation + C++ unwind() + GC!
      const valCfg = makeEphemeralConfigDir("validation")
      try {
        const valRes = runCli(harnessBin, home, ["auth", "logout"], {
          ...baseSdkEnv,
          CLAUDE_CONFIG_DIR: valCfg,
          PCC_KC_SDK_EPHEMERAL_CFG: valCfg,
          PCC_KC_SDK_MODE: "validation",
        })
        expect(valRes.exitCode, `${valRes.stdout}\n${valRes.stderr}`).toBe(0)
        const parsedVal = JSON.parse(valRes.stdout) as {
          missingListErr: string | null
          persistFalseErr: string | null
        }
        expect(parsedVal.missingListErr).toContain(
          "Options.continue with sessionStore requires store.listSessions to be implemented",
        )
        expect(parsedVal.persistFalseErr).toContain("sessionStore cannot be used with persistSession: false")
      } finally {
        destroyEphemeralConfigDir(valCfg)
      }

      // 1. Turn 1 in turn1Cfg: mirrors transcript via stdout `transcript_mirror` frames -> SessionStore.append(),
      //    then DESTROYS turn1Cfg completely so zero local session JSONL files remain on disk!
      const turn1Cfg = makeEphemeralConfigDir("turn1-ephemeral")
      let sessionId = ""
      try {
        const t1 = await runCliAsync(harnessBin, home, ["auth", "logout"], {
          ...baseSdkEnv,
          CLAUDE_CONFIG_DIR: turn1Cfg,
          PCC_KC_SDK_EPHEMERAL_CFG: turn1Cfg,
          PCC_KC_SDK_MODE: "turn1",
          PCC_KC_SDK_PROMPT: "Remember codeword ORCHID_742 and reply.",
        })
        expect(t1.exitCode, `${t1.stdout}\n${t1.stderr}`).toBe(0)
        const out1 = JSON.parse(t1.stdout) as {
          resultSessionId: string
          resultText: string
          isError: boolean
          messageTypes: string[]
        }
        expect(out1.isError).toBe(false)
        expect(out1.resultText).toContain("SDK_STORE_TURN_1_OK")
        expect(out1.resultSessionId.length).toBeGreaterThan(0)
        sessionId = out1.resultSessionId
        expect(existsSync(join(origConfigDir, "projects"))).toBe(false)
      } finally {
        destroyEphemeralConfigDir(turn1Cfg)
      }
      expect(existsSync(turn1Cfg)).toBe(false)

      const storeAfterT1 = JSON.parse(readFileSync(storeFile, "utf8")) as {
        sessions: Record<string, { projectKey: string; sessionId: string; entries: unknown[] }>
        appendCalls: Array<{ key: { projectKey: string; sessionId: string }; entryCount: number }>
        loadCalls: unknown[]
        listSessionsCalls: string[]
      }
      expect(storeAfterT1.appendCalls.length).toBeGreaterThan(0)
      expect(storeAfterT1.loadCalls).toEqual([])
      expect(storeAfterT1.listSessionsCalls).toEqual([])
      const rawStoreT1 = readFileSync(storeFile, "utf8")
      expect(rawStoreT1).toContain("ORCHID_742")
      expect(rawStoreT1).toContain("SDK_STORE_TURN_1_OK")
      expect(rawStoreT1).not.toContain(selectedAccess)
      expect(rawStoreT1).not.toContain(selectedRefresh)
      expect(rawStoreT1).not.toContain(origPlaintextDecoy)
      expect(rawStoreT1).not.toContain(ephemeralPlaintextDecoy)
      expect(rawStoreT1).not.toContain(bareSentinelDecoy)

      // 2. Turn 2 (`{ sessionStore, resume: sessionId }`, ZERO harness hydration) against a brand-new EMPTY `emptyResumeCfg`:
      //    Compiled `body#246932 -> body#246993 -> body#246979` (`explicit_macos_keychain.session_store_resume`) invokes
      //    `sessionStore.load()` directly, skips `origConfigDir/.credentials.json` (`0o000` poisoned decoy) and skips
      //    `body#246976` bare `security`, writes ZERO `.credentials.json` into `/tmp`, and authenticates strictly via
      //    `CLAUDE_SECURESTORAGE_CONFIG_DIR` + `CLAUDE_CODE_KEYCHAIN_PATH`!
      const emptyResumeCfg = makeEphemeralConfigDir("empty-hydrated-resume")
      try {
        expect(existsSync(join(emptyResumeCfg, "projects"))).toBe(false)
        const t2 = await runCliAsync(harnessBin, home, ["auth", "logout"], {
          ...baseSdkEnv,
          CLAUDE_CONFIG_DIR: emptyResumeCfg,
          PCC_KC_SDK_EPHEMERAL_CFG: emptyResumeCfg,
          PCC_KC_SDK_MODE: "hydrated-resume",
          PCC_KC_SDK_RESUME_ID: sessionId,
          PCC_KC_SDK_PROMPT: "Resume turn 2: confirm codeword.",
        })
        expect(t2.exitCode, `${t2.stdout}\n${t2.stderr}`).toBe(0)
        const out2 = JSON.parse(t2.stdout) as {
          resultSessionId: string
          resultText: string
          isError: boolean
        }
        expect(out2.isError).toBe(false)
        expect(out2.resultSessionId).toBe(sessionId)
        expect(out2.resultText).toContain("SDK_STORE_TURN_2_OK")

        const storeAfterT2 = JSON.parse(readFileSync(storeFile, "utf8")) as {
          loadCalls: Array<{ projectKey: string; sessionId: string }>
          listSessionsCalls: string[]
        }
        expect(storeAfterT2.loadCalls.length).toBeGreaterThanOrEqual(1)
        expect(storeAfterT2.loadCalls[0]?.sessionId).toBe(sessionId)
        expect(storeAfterT2.listSessionsCalls).toEqual([])
      } finally {
        destroyEphemeralConfigDir(emptyResumeCfg)
      }

      // 3. Turn 3 (`{ sessionStore, continue: true }`, no `resume`, ZERO harness hydration) against a brand-new EMPTY `emptyContinueCfg`:
      //    Compiled `body#246932 -> body#246993 -> body#247344 -> body#246979` invokes `sessionStore.listSessions()` +
      //    `sessionStore.load()`, discovers `sessionId`, hydrates Turn 1 + Turn 2 history, and authenticates strictly
      //    from the selected Keychain!
      const emptyContinueCfg = makeEphemeralConfigDir("empty-hydrated-continue")
      try {
        expect(existsSync(join(emptyContinueCfg, "projects"))).toBe(false)
        const t3 = await runCliAsync(harnessBin, home, ["auth", "logout"], {
          ...baseSdkEnv,
          CLAUDE_CONFIG_DIR: emptyContinueCfg,
          PCC_KC_SDK_EPHEMERAL_CFG: emptyContinueCfg,
          PCC_KC_SDK_MODE: "hydrated-continue",
          PCC_KC_SDK_PROMPT: "Continue turn 3: confirm full history.",
        })
        expect(t3.exitCode, `${t3.stdout}\n${t3.stderr}`).toBe(0)
        const out3 = JSON.parse(t3.stdout) as {
          resultSessionId: string
          resultText: string
          isError: boolean
        }
        expect(out3.isError).toBe(false)
        expect(out3.resultSessionId).toBe(sessionId)
        expect(out3.resultText).toContain("SDK_STORE_TURN_3_OK")

        const storeAfterT3 = JSON.parse(readFileSync(storeFile, "utf8")) as {
          loadCalls: Array<{ projectKey: string; sessionId: string }>
          listSessionsCalls: string[]
        }
        expect(storeAfterT3.listSessionsCalls.length).toBeGreaterThanOrEqual(1)
        expect(storeAfterT3.loadCalls.length).toBeGreaterThanOrEqual(2)
      } finally {
        destroyEphemeralConfigDir(emptyContinueCfg)
      }

      // 4. Turn 4 (`explicit_macos_keychain.session_store_child_env`, `op === 11`):
      //    Parent `process.env.CLAUDE_CODE_KEYCHAIN_PATH` is set while `options.env` OMITS `CLAUDE_CODE_KEYCHAIN_PATH`
      //    against a brand-new EMPTY `emptyInheritCfg` -> `op === 11` propagates `CLAUDE_CODE_KEYCHAIN_PATH` to the
      //    hydrated child without touching `.credentials.json` or bare `security`!
      const emptyInheritCfg = makeEphemeralConfigDir("empty-hydrated-parent-env")
      try {
        expect(existsSync(join(emptyInheritCfg, "projects"))).toBe(false)
        const t4 = await runCliAsync(harnessBin, home, ["auth", "logout"], {
          ...baseSdkEnv,
          CLAUDE_CONFIG_DIR: emptyInheritCfg,
          PCC_KC_SDK_EPHEMERAL_CFG: emptyInheritCfg,
          PCC_KC_SDK_MODE: "hydrated-parent-env",
          PCC_KC_SDK_OMIT_CHILD_KC: "1",
          PCC_KC_SDK_PROMPT: "Split ephemeral resume turn 4.",
        })
        expect(t4.exitCode, `${t4.stdout}\n${t4.stderr}`).toBe(0)
        const out4 = JSON.parse(t4.stdout) as {
          resultSessionId: string
          resultText: string
          isError: boolean
        }
        expect(out4.isError).toBe(false)
        expect(out4.resultSessionId).toBe(sessionId)
        expect(out4.resultText).toContain("SDK_STORE_TURN_4_OK")
      } finally {
        destroyEphemeralConfigDir(emptyInheritCfg)
      }

      // 5. Negative fail-closed controls on `session_store_resume`:
      //    5a. Missing/inaccessible Keychain in `options.env` fails closed before child spawns.
      //    5b. Missing preload bridge (`unpreloadedHarnessBin` + deferred `CLAUDE_CODE_KEYCHAIN_PATH`) fails closed via `kc_ssr_no_bridge`.
      const negHydrateCfg = makeEphemeralConfigDir("neg-hydrated-resume")
      try {
        const beforeNeg = stub.requests.length
        const missingKcHydrate = await runCliAsync(harnessBin, home, ["auth", "logout"], {
          ...baseSdkEnv,
          CLAUDE_CODE_KEYCHAIN_PATH: undefined,
          [MATERIALIZED_ENV]: "1",
          CLAUDE_CONFIG_DIR: negHydrateCfg,
          PCC_KC_SDK_EPHEMERAL_CFG: negHydrateCfg,
          PCC_KC_SDK_KEYCHAIN_PATH: join(home, "missing-sdk-hydrate.keychain-db"),
          PCC_KC_SDK_MODE: "hydrated-resume",
          PCC_KC_SDK_RESUME_ID: sessionId,
          PCC_KC_SDK_PROMPT: "Must never reach API stub.",
        })
        expect(missingKcHydrate.exitCode).not.toBe(0)
        expect(`${missingKcHydrate.stdout}\n${missingKcHydrate.stderr}`).toContain(
          "Unable to access the Keychain requested by CLAUDE_CODE_KEYCHAIN_PATH",
        )

        const mode3Hydrate = await runCliAsync(unpreloadedHarnessBin, home, ["auth", "logout"], {
          ...baseSdkEnv,
          CLAUDE_CODE_KEYCHAIN_PATH: undefined,
          [MATERIALIZED_ENV]: "1",
          PCC_KC_DEFERRED_KEYCHAIN_PATH: kcPath,
          CLAUDE_CONFIG_DIR: negHydrateCfg,
          PCC_KC_SDK_EPHEMERAL_CFG: negHydrateCfg,
          PCC_KC_SDK_KEYCHAIN_PATH: kcPath,
          PCC_KC_SDK_MODE: "hydrated-resume",
          PCC_KC_SDK_RESUME_ID: sessionId,
          PCC_KC_SDK_PROMPT: "Mode-3 missing bridge must never reach API stub.",
        })
        expect(mode3Hydrate.exitCode).not.toBe(0)
        expect(`${mode3Hydrate.stdout}\n${mode3Hydrate.stderr}`).toContain(
          "requires the packaged claude-patched launcher",
        )
        expect(stub.requests.slice(beforeNeg)).toEqual([])
      } finally {
        destroyEphemeralConfigDir(negHydrateCfg)
      }

      // SDK continue must hydrate a second time from a clean, isolated config directory.
      const ephContinueCfg = makeEphemeralConfigDir("split-eph-continue")
      try {
        expect(existsSync(join(ephContinueCfg, "projects"))).toBe(false)
        const t5 = await runCliAsync(harnessBin, home, ["auth", "logout"], {
          ...baseSdkEnv,
          CLAUDE_CONFIG_DIR: ephContinueCfg,
          PCC_KC_SDK_EPHEMERAL_CFG: ephContinueCfg,
          PCC_KC_SDK_MODE: "hydrated-continue",
          PCC_KC_SDK_PROMPT: "Split ephemeral continue turn 5.",
        })
        expect(t5.exitCode, `${t5.stdout}\n${t5.stderr}`).toBe(0)
        const out5 = JSON.parse(t5.stdout) as {
          resultSessionId: string
          resultText: string
          isError: boolean
        }
        expect(out5.isError).toBe(false)
        expect(out5.resultSessionId).toBe(sessionId)
        expect(out5.resultText).toContain("SDK_STORE_TURN_5_OK")
        // SDK hydration leaves no local project. Seed an independent CLI session and transfer only its transcript.
        const seedCfg = makeEphemeralConfigDir("split-cli-seed")
        const cliSessionId = crypto.randomUUID()
        const ephResumeCfg = makeEphemeralConfigDir("split-eph-resume")
        const splitContinueCfg = makeEphemeralConfigDir("split-cli-continue")

        try {
          for (const [splitLabel, splitCfg, splitArgs, splitPrompt, expectedTurnReply] of [
            ["seed", seedCfg, ["--session-id", cliSessionId], "CLI_SPLIT_MARKER", "SDK_STORE_TURN_6_OK"],
            [
              "split-resume",
              ephResumeCfg,
              ["--resume", cliSessionId],
              "Split ephemeral resume turn 7.",
              "SDK_STORE_TURN_7_OK",
            ],
            [
              "split-continue",
              splitContinueCfg,
              ["--continue"],
              "Split ephemeral continue turn 8.",
              "SDK_STORE_TURN_8_OK",
            ],
          ] as const) {
            const frame = `${JSON.stringify({
              type: "user",
              message: { role: "user", content: splitPrompt },
            })}\n`
            const splitProc = Bun.spawn({
              cmd: [
                patchedBin,
                "-p",
                "--verbose",
                "--input-format",
                "stream-json",
                "--output-format",
                "stream-json",
                ...(splitLabel === "seed" ? [] : ["--session-mirror"]),
                ...splitArgs,
                "--plugin-dir",
                pluginDir,
              ],
              cwd: projectDir,
              env: buildIsolatedChildEnv(home, {
                ...proxyEnv,
                CLAUDE_CONFIG_DIR: splitCfg,
                CLAUDE_SECURESTORAGE_CONFIG_DIR: origConfigDir,
                CLAUDE_CODE_KEYCHAIN_PATH: kcPath,
                ANTHROPIC_BASE_URL: stub.baseUrl,
                PCC_BARE_SECURITY_LOG: bareSecurityLog,
                PCC_BARE_SECURITY_SENTINEL: makeOauthPayload(bareSentinelDecoy),
              }),
              stdin: new Blob([frame]),
              stdout: "pipe",
              stderr: "pipe",
              timeout: 90_000,
            })
            const [splitExit, splitOut, splitErr] = await Promise.all([
              splitProc.exited,
              new Response(splitProc.stdout).text(),
              new Response(splitProc.stderr).text(),
            ])
            expect(splitExit, `${splitLabel}: ${splitErr}`).toBe(0)
            expect(splitOut).toContain(expectedTurnReply)
            expect(splitOut).toContain(`"session_id":"${cliSessionId}"`)
            if (splitLabel === "seed") {
              for (const cfg of [ephResumeCfg, splitContinueCfg])
                cpSync(join(seedCfg, "projects"), join(cfg, "projects"), { recursive: true })
              destroyEphemeralConfigDir(seedCfg)
              expect(existsSync(seedCfg)).toBe(false)
            } else expect(splitOut).toContain('"type":"transcript_mirror"')
            expect(splitOut).not.toContain(selectedAccess)
            expect(splitOut).not.toContain(selectedRefresh)
          }
        } finally {
          if (existsSync(seedCfg)) destroyEphemeralConfigDir(seedCfg)
          destroyEphemeralConfigDir(ephResumeCfg)
          destroyEphemeralConfigDir(splitContinueCfg)
        }
      } finally {
        destroyEphemeralConfigDir(ephContinueCfg)
      }

      // Verify API requests across all 8 turns carried prior-turn conversation history
      // AND authenticated strictly with Bearer selectedAccess from the selected Keychain!
      const msgReqs = stub.requests.filter((r) => r.path.endsWith("/messages"))
      expect(msgReqs.length).toBeGreaterThanOrEqual(8)
      for (const req of msgReqs) {
        expect(req.headers.authorization).toBe(`Bearer ${selectedAccess}`)
        expect(req.headers["x-api-key"]).toBeUndefined()
      }
      const turn2Bodies = msgReqs.filter((r) => r.rawBody.includes("Resume turn 2: confirm codeword."))
      expect(turn2Bodies.length).toBeGreaterThan(0)
      expect(turn2Bodies[0]?.rawBody).toContain("ORCHID_742")
      expect(turn2Bodies[0]?.rawBody).toContain("SDK_STORE_TURN_1_OK")

      const turn3Bodies = msgReqs.filter((r) => r.rawBody.includes("Continue turn 3: confirm full history."))
      expect(turn3Bodies.length).toBeGreaterThan(0)
      expect(turn3Bodies[0]?.rawBody).toContain("ORCHID_742")
      expect(turn3Bodies[0]?.rawBody).toContain("Resume turn 2: confirm codeword.")
      expect(turn3Bodies[0]?.rawBody).toContain("SDK_STORE_TURN_2_OK")

      const turn4Bodies = msgReqs.filter((r) => r.rawBody.includes("Split ephemeral resume turn 4."))
      expect(turn4Bodies.length).toBeGreaterThan(0)
      expect(turn4Bodies[0]?.rawBody).toContain("ORCHID_742")
      expect(turn4Bodies[0]?.rawBody).toContain("Continue turn 3: confirm full history.")

      const turn5Bodies = msgReqs.filter((r) => r.rawBody.includes("Split ephemeral continue turn 5."))
      expect(turn5Bodies.length).toBeGreaterThan(0)
      expect(turn5Bodies[0]?.rawBody).toContain("ORCHID_742")
      expect(turn5Bodies[0]?.rawBody).toContain("Continue turn 3: confirm full history.")

      for (const prompt of ["Split ephemeral resume turn 7.", "Split ephemeral continue turn 8."]) {
        const request = msgReqs.find((r) => r.rawBody.includes(prompt))
        expect(request?.rawBody).toContain("CLI_SPLIT_MARKER")
        expect(request?.rawBody).toContain("SDK_STORE_TURN_6_OK")
      }

      // Verify SessionStore recorded SDK-originated append(), load(), and listSessions() calls with zero leaked credentials!
      const finalStoreText = readFileSync(storeFile, "utf8")
      const finalStore = JSON.parse(finalStoreText) as {
        appendCalls: unknown[]
        loadCalls: unknown[]
        listSessionsCalls: string[]
      }
      expect(finalStore.appendCalls.length).toBeGreaterThan(0)
      expect(finalStore.loadCalls.length).toBeGreaterThanOrEqual(4)
      expect(finalStore.listSessionsCalls.length).toBeGreaterThanOrEqual(3)
      expect(finalStoreText).not.toContain(selectedAccess)
      expect(finalStoreText).not.toContain(selectedRefresh)
      expect(finalStoreText).not.toContain(origPlaintextDecoy)
      expect(finalStoreText).not.toContain(ephemeralPlaintextDecoy)
      expect(finalStoreText).not.toContain(bareSentinelDecoy)

      // Zero bare `security` calls across every parent SDK host and spawned child process!
      expect(readBareSecurityCalls(bareSecurityLog)).toEqual([])
      recordOracleCheck({
        oracleIds: ["explicit-macos-keychain/explicit-macos-keychain-session-store-resume"],
        platform: "darwin-arm64",
        evidenceClass: "real-os-runtime",
        check:
          "aot-darwin-keychain.test.ts: compiled 2.1.358 Agent SDK query() SessionStore.load()/listSessions() hydration against empty ephemeral config dirs isolates selected Keychain with zero plaintext materialization or bare security calls",
        outcome: "passed",
      })
    } finally {
      try {
        chmodSync(origCredFile, 0o600)
      } catch {}
      stub.stop()
      proxy.stop(true)
      security(["delete-keychain", kcPath])
    }
  }, 180_000)
})
