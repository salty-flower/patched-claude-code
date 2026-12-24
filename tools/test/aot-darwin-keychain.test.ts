import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { createHash } from "node:crypto"
import {
  chmodSync,
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir, userInfo } from "node:os"
import { join, resolve } from "node:path"
import { Terminal } from "@xterm/headless"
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
import { EventConditions } from "./helpers/event-conditions"
import { emptyPrompt, submitPtyText } from "./helpers/pty-input"

const root = resolve(import.meta.dir, "../..")
const stockFullPath = resolve(root, darwinStock)
const canRunDarwinRuntime = process.platform === "darwin" && process.arch === "arm64" && existsSync(stockFullPath)
const SECURITY_TIMEOUT_MS = 35_000
const MATERIALIZED_ENV = "PATCHED_CLAUDE_CODE_MATERIALIZED_CREDENTIALS"

const CLEARED_AUTH_ENV = {
  ANTHROPIC_API_KEY: undefined,
  ANTHROPIC_AUTH_TOKEN: undefined,
  CLAUDE_CODE_OAUTH_TOKEN: undefined,
  CLAUDE_CODE_KEYCHAIN_PATH: undefined,
  [MATERIALIZED_ENV]: undefined,
} as const

type SecurityResult = {
  exitCode: number
  stdout: string
  stderr: string
}

function security(args: string[], input?: string): SecurityResult {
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
  const password = `synthetic-${crypto.randomUUID()}`
  expect(security(["create-keychain", "-p", password, path]).exitCode).toBe(0)
  expect(security(["unlock-keychain", "-p", password, path]).exitCode).toBe(0)
}

function writeGenericPassword(path: string, service: string, account: string, value: string): void {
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
  return security(["find-generic-password", "-a", account, "-w", "-s", service, path])
}

function deleteGenericPassword(path: string, service: string, account: string): void {
  const res = security(["delete-generic-password", "-a", account, "-s", service, path])
  expect([0, 44]).toContain(res.exitCode)
}

function prepareProfile(home: string): string {
  const configDir = join(home, ".claude")
  const state = {
    hasCompletedOnboarding: true,
    hasSeenAutoModeEntryWarning: true,
    lastOnboardingVersion: "2.1.347",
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
 * Assemble a tiny test-only RX cave at 0x11742000 (VA 0x11662e000) in a test copy of the binary
 * that hooks cli_entry (right after kc_hook_entrypoint_guard returns to 0x10c2c9250) when
 * globalThis.__pcc_kc_test_driver is installed, passing a JS-callable native dispatcher
 * `(kind, arg0)` that invokes the real compiled AArch64 functions inside __BUN_CODE:
 *   kind 0: getSecureStorage()          (0x10f3e2b20)
 *   kind 1: legacyApiKeySyncRead()      (0x10cbf86cc)
 *   kind 2: legacyApiKeyAsyncRead()     (0x10f6f8cc0)
 *   kind 3: legacyApiKeyWrite(apiKey)   (0x10f6a1a70)
 *   kind 4: legacyApiKeyDelete()        (0x10f6a61e4)
 *   kind 5: legacyDeleteOuter()         (0x10f6f53a4 wrapped in 0x114172a28 JSPromise)
 *   kind 6: oauthSaver(tokensObj)       (0x10f6762a0)
 *   kind 7: doctorProbe()               (0x11130aa58 wrapped in 0x114172a28 JSPromise)
 */
function buildNativeHarnessEdits(stockBytes: Buffer) {
  const VA_SLIDE = 0x104eec000
  const HARNESS_CAVE_FILE = 0x11742000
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

  // Helper h_cstr(x0 = char*) -> x0 = JSString* (keep x29 untouched!)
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
  fixup((pc) => encBl(pc, 0x114167d4c)) // concat2
  emit(encMov64(20, 0))
  emit(encAddImm(19, 19, 1))
  fixup((pc) => encB(pc, res("h_cstr_loop")))
  label("h_cstr_done")
  emit(encMov64(0, 20))
  emit(encLdpPost(19, 20, 16))
  emit(encLdpPost(29, 30, 16))
  emit(encRet())

  // Entry from 0x11161855c (4B B at the very start of outer `claude auth logout`, right after `stur x2, [sp, #0x40]`):
  // Push a valid 48-byte JSC Native CallFrame with ReturnPC = 0x111618638 (first registered BL return VA in body#148124)
  // so JSC GC and Error.stack safely traverse `h_entry`.
  // Displaced: ldurb w0, [x1, #0x48] (0x38448020)
  label("h_entry")
  emit(encSubImm(31, 31, 0x30))
  fixup((pc) => encAdrp(17, pc, 0x111618638))
  emit(encAddImm(17, 17, 0x638))
  emit(encStpUoff(29, 17, 0x00))
  emit(encLdr64Uoff(16, 26, 0x2350))
  emit(encLdr64Uoff(16, 16, 0x798))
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
  emit(encMov64(21, 1)) // preserve x1 for h_resume_stock
  fixup((pc) => encAdr(0, pc, res("h_str_driver")))
  fixup((pc) => encBl(pc, res("h_cstr")))
  emit(encMov64(1, 0))
  emit(encLdur64(0, 26, 0x70)) // globalThis
  fixup((pc) => encBl(pc, 0x114146dc8)) // getByVal -> driver fn
  emit(encMov64(19, 0))
  fixup((pc) => encBl(pc, 0x1140727e0)) // toBoolean_x0
  fixup((pc) => encBCond(0, pc, res("h_resume_stock"))) // eq -> not harness run

  // Ask driver for next request: driver("poll") -> { kind: int32, arg0: any } | null
  fixup((pc) => encAdr(0, pc, res("h_str_poll")))
  fixup((pc) => encBl(pc, res("h_cstr")))
  emit(encMov64(10, 19))
  fixup((pc) => encBl(pc, 0x1140d6cdc)) // callJsFn1(driver, "poll")
  emit(encMov64(20, 0)) // req
  // Extract kind = req.kind (boxed int32 -> w21) and arg0 = req.arg0 (x22)
  fixup((pc) => encAdr(0, pc, res("h_str_kind")))
  fixup((pc) => encBl(pc, res("h_cstr")))
  emit(encMov64(1, 0))
  emit(encMov64(0, 20))
  fixup((pc) => encBl(pc, 0x114146dc8))
  emit(encMov64(21, 0)) // w21 = low 32 bits of boxed int32
  fixup((pc) => encAdr(0, pc, res("h_str_arg0")))
  fixup((pc) => encBl(pc, res("h_cstr")))
  emit(encMov64(1, 0))
  emit(encMov64(0, 20))
  fixup((pc) => encBl(pc, 0x114146dc8))
  emit(encMov64(22, 0)) // x22 = arg0

  // Dispatch on w21 (0..9)
  emit(encCmpImm32(21, 0))
  fixup((pc) => encBCond(1, pc, res("h_k1")))
  callFar(0x10f3e2b20) // getSecureStorage()
  fixup((pc) => encB(pc, res("h_deliver")))

  label("h_k1")
  emit(encCmpImm32(21, 1))
  fixup((pc) => encBCond(1, pc, res("h_k2")))
  callFar(0x10cbf86cc) // legacyApiKeySyncRead()
  fixup((pc) => encB(pc, res("h_deliver")))

  label("h_k2")
  emit(encCmpImm32(21, 2))
  fixup((pc) => encBCond(1, pc, res("h_k3")))
  emit(encMovz(0, 0xa))
  callFar(0x10f6f8cc0) // legacyApiKeyAsyncRead() -> Promise
  fixup((pc) => encB(pc, res("h_deliver")))

  label("h_k3")
  emit(encCmpImm32(21, 3))
  fixup((pc) => encBCond(1, pc, res("h_k4")))
  emit(encMov64(0, 22))
  emit(encMovz(1, 0xa))
  emit(encMovz(2, 0xa))
  emit(encMovz(8, 0xa))
  callFar(0x10f6a1a70) // legacyApiKeyWrite(apiKey) -> Promise
  fixup((pc) => encB(pc, res("h_deliver")))

  label("h_k4")
  emit(encCmpImm32(21, 4))
  fixup((pc) => encBCond(1, pc, res("h_k5")))
  emit(encMovz(8, 0xa))
  callFar(0x10f6a61e4) // legacyApiKeyDelete() -> Promise
  fixup((pc) => encB(pc, res("h_deliver")))

  label("h_k5")
  emit(encCmpImm32(21, 5))
  fixup((pc) => encBCond(1, pc, res("h_k6")))
  fixup((pc) => encBl(pc, 0x114172a28)) // create JSPromise -> x0
  emit(encMov64(1, 0))
  emit(encMovz(0, 0xa))
  callFar(0x10f6f53a4) // legacyDeleteOuter -> Promise
  fixup((pc) => encB(pc, res("h_deliver")))

  label("h_k6")
  emit(encCmpImm32(21, 6))
  fixup((pc) => encBCond(1, pc, res("h_k7")))
  emit(encMov64(0, 22))
  emit(encMovz(1, 0xa))
  emit(encMovz(2, 0xa))
  emit(encMovz(3, 0xa))
  emit(encMovz(8, 0xa))
  callFar(0x10f6762a0) // oauthSaver(tokens) -> Promise
  fixup((pc) => encB(pc, res("h_deliver")))

  label("h_k7")
  emit(encCmpImm32(21, 7))
  fixup((pc) => encBCond(1, pc, res("h_k8")))
  fixup((pc) => encBl(pc, 0x114172a28)) // create JSPromise -> x0
  emit(encMov64(1, 0))
  emit(encMovz(0, 0xa))
  callFar(0x11130aa58) // doctorProbe -> Promise
  fixup((pc) => encB(pc, res("h_deliver")))

  label("h_k8")
  emit(encCmpImm32(21, 8))
  fixup((pc) => encBCond(1, pc, res("h_k9")))
  callFar(0x10cbf8464) // legacyReadSyncPublic()
  fixup((pc) => encB(pc, res("h_deliver")))

  label("h_k9")
  callFar(0x10f6a8cfc) // legacyReadAsyncPublic() -> Promise

  label("h_deliver")
  // Call driver("run", nativeResult) -> Promise, then chain onto outer `auth logout`'s asyncCtx [sp, #0x40]
  emit(encMov64(20, 0))
  fixup((pc) => encAdr(0, pc, res("h_str_run")))
  fixup((pc) => encBl(pc, res("h_cstr")))
  emit(encMov64(1, 20))
  emit(encMov64(10, 19))
  fixup((pc) => encBl(pc, 0x1140d70ac)) // callJsFn2(driver, "run", nativeResult) -> Promise
  emit(encLdpPost(21, 22, 16))
  emit(encLdpPost(19, 20, 16))
  emit(encLdr64Uoff(29, 31, 0x00))
  emit(encAddImm(31, 31, 0x30))
  emit(encLdr64Uoff(1, 31, 0x40))
  fixup((pc) => encBl(pc, 0x114173980)) // resolveAsyncPromise(x0, outer auth logout asyncCtx)
  fixup((pc) => encCbnz64(0, pc, res("h_deliver_done")))
  emit(encLdr64Uoff(0, 31, 0x40))
  label("h_deliver_done")
  jumpFar(0x111619730) // outer auth logout epilogue

  label("h_resume_stock")
  emit(encMov64(1, 21))
  emit(encLdpPost(21, 22, 16))
  emit(encLdpPost(19, 20, 16))
  emit(encLdr64Uoff(29, 31, 0x00))
  emit(encAddImm(31, 31, 0x30))
  // Replay 0x11161855c: ldurb w0, [x1, #0x48]
  emit(0x38448020)
  jumpFar(0x111618560)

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
  while (rawBytes.length % 4 !== 0) rawBytes.push(0)

  // Re-run fixups now that string labels are placed
  const caveBuf = Buffer.from(rawBytes)
  for (const f of fixups) {
    caveBuf.writeUInt32LE(f.fn(caveBaseVa + f.idx * 4) >>> 0, f.idx * 4)
  }

  const hookVa = 0x11161855c
  const hookFile = hookVa - VA_SLIDE
  const entryVa = res("h_entry")
  const hookBuf = Buffer.alloc(4)
  hookBuf.writeUInt32LE(encB(hookVa, entryVa), 0)

  return [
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
    const maybeRemoveBefore = () => {
      if (process.env.PCC_KC_REMOVE_BEFORE === "1" && process.env.CLAUDE_CODE_KEYCHAIN_PATH) {
        Bun.spawnSync({ cmd: ["/usr/bin/security", "delete-keychain", process.env.CLAUDE_CODE_KEYCHAIN_PATH], stdout: "ignore", stderr: "ignore" });
        try { fsSync.rmSync(process.env.CLAUDE_CODE_KEYCHAIN_PATH, { force: true }); } catch {}
      }
    };
    globalThis.__pcc_kc_test_driver = (phase, val) => {
      if (phase === "poll") {
        if (action === "storage-read" || action === "storage-write-delete" || action === "storage-mutate") return { kind: 0, arg0: undefined };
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
        if (action === "doctor-probe") { maybeRemoveBefore(); return { kind: 7, arg0: undefined }; }
        throw new Error("Unknown PCC_KC_HARNESS_ACTION: " + action);
      }
      return (async () => {
        try {
          if (action === "storage-read") {
            const syncVal = val.read();
            const asyncVal = await val.readAsync();
            process.stdout.write(JSON.stringify({ name: val.name, syncVal, asyncVal }) + "\\n");
          } else if (action === "storage-write-delete") {
            const u1 = await val.update({ claudeAiOauth: { accessToken: process.env.PCC_KC_ACCESS_A, refreshToken: process.env.PCC_KC_REFRESH_A } });
            const u2 = await val.mutate((prev) => ({
              ...prev,
              claudeAiOauth: { accessToken: process.env.PCC_KC_ACCESS_B, refreshToken: process.env.PCC_KC_REFRESH_B },
            }));
            const afterWrite = await val.readAsyncStrict();
            let deleted = false;
            let afterDelete = null;
            if (process.env.PCC_KC_DO_DELETE === "1") {
              deleted = await val.delete();
              afterDelete = await val.readAsyncStrict();
            }
            process.stdout.write(JSON.stringify({ u1, u2, afterWrite, deleted, afterDelete }) + "\\n");
          } else if (action === "storage-mutate") {
            const field = process.env.PCC_KC_MUTATE_FIELD;
            const fval = process.env.PCC_KC_MUTATE_VALUE;
            const res = await val.mutate((prev) => ({ ...prev, [field]: fval }));
            process.stdout.write(JSON.stringify(res) + "\\n");
          } else {
            const resolved = await val;
            process.stdout.write(JSON.stringify({ result: resolved ?? null }) + "\\n");
          }
          process.exit(0);
        } catch (err) {
          process.stderr.write((err instanceof Error ? err.message : String(err)) + "\\n");
          process.exit(1);
        }
      })();
    };
  }
}
`

describe("Darwin arm64 AOT Keychain obligation and admission invariants", () => {
  test("binds all 13 explicit-macos-keychain native edits and keeps Darwin releaseEligible fail-closed under ADR-0007", () => {
    const kcGroup = darwinTarget.editGroups.find((g) => g.id === "explicit-macos-keychain")
    expect(kcGroup).toBeDefined()
    expect(kcGroup?.applyInProbe).toBe(false)
    expect(kcGroup?.edits).toHaveLength(13)
    expect(darwinTarget.preload.appendSourceFiles).toEqual(["macos-keychain.js"])

    const receiptPath = resolve(root, darwinDirectory, "receipt.json")
    if (existsSync(receiptPath)) {
      const receipt = JSON.parse(readFileSync(receiptPath, "utf8")) as { releaseEligible: boolean; aotEdits: unknown[] }
      expect(receipt.releaseEligible).toBe(false)
      expect(receipt.aotEdits).toHaveLength(250)
      const report = deriveAotAdmissionFromReceipt(receiptPath, { root })
      expect(report.releaseEligible).toBe(false)
      expect(report.blockerCategories.missingRealizationOrEdit).toEqual([])
      expect(report.errors.filter((e) => e.startsWith("aotEdits:"))).toEqual([])
      expect(report.errors.filter((e) => e.startsWith("manifest feature"))).toEqual([])
    }
  })
})

describe.skipIf(!canRunDarwinRuntime)("Darwin arm64 AOT explicit macOS Keychain real-OS runtime & PTY/TUI", () => {
  let suite = ""
  let stockBin = ""
  let patchedBin = ""
  let unpreloadedBin = ""
  let harnessBin = ""
  let shimDir = ""
  let pluginDir = ""
  const tempDirs: string[] = []

  function makeHome(prefix: string): string {
    const d = realpathSync(mkdtempSync(join(suite, prefix)))
    tempDirs.push(d)
    return d
  }

  beforeAll(() => {
    suite = realpathSync(mkdtempSync(join(tmpdir(), "aot-darwin-keychain-")))
    const stockBytes = readFileSync(stockFullPath)
    expect(sha256(stockBytes)).toBe(darwinInputHash)

    stockBin = join(suite, "claude.stock")
    copyFileSync(stockFullPath, stockBin)
    chmodSync(stockBin, 0o755)

    const distBin = resolve(root, darwinDirectory, "claude")
    expect(existsSync(distBin)).toBe(true)
    patchedBin = join(suite, "claude.patched")
    copyFileSync(distBin, patchedBin)
    chmodSync(patchedBin, 0o755)

    pluginDir = join(suite, "mods")
    cpSync(resolve(root, darwinDirectory, "mods"), pluginDir, { recursive: true })

    // Build an unpreloaded Mach-O control (anti-trace.js ONLY, without macos-keychain.js)
    // to prove the pure-native AArch64 entrypoint_guard fails closed when the bridge is absent.
    const { files } = packageSources()
    const antiTraceOnly = files.get("anti-trace.js")
    if (!antiTraceOnly) throw new Error("missing anti-trace.js")
    unpreloadedBin = join(suite, "claude.no-kc-bridge")
    buildCustomMachoBinary(stockBytes, unpreloadedBin, antiTraceOnly)

    // Build a direct AArch64 in-binary harness clone to invoke internal storage/legacy/oauthSaver/doctor functions.
    const fullDarwinPreload = composeTargetPreloadSource(files, darwinTarget.preload, { repoRoot: root })
    if (!fullDarwinPreload) throw new Error("missing composed Darwin preload")
    harnessBin = join(suite, "claude.kc-harness")
    buildCustomMachoBinary(
      stockBytes,
      harnessBin,
      Buffer.concat([fullDarwinPreload, Buffer.from("\n"), Buffer.from(HARNESS_DRIVER_JS, "utf8")]),
      buildNativeHarnessEdits(stockBytes),
    )

    // PATH shim for bare `security` invocations (stock default-Keychain code calls `security` via PATH,
    // whereas our explicit Keychain bridge invokes `/usr/bin/security` directly).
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
        'exec /usr/bin/security "$@"',
        "",
      ].join("\n"),
    )
    chmodSync(shimPath, 0o755)
  }, 120_000)

  afterAll(() => {
    if (suite) rmSync(suite, { recursive: true, force: true })
  }, 60_000)

  function runCli(
    bin: string,
    home: string,
    args: string[],
    extraEnv: Record<string, string | undefined> = {},
    timeoutMs = 90_000,
  ) {
    const res = Bun.spawnSync({
      cmd: [bin, ...args],
      cwd: home,
      env: {
        ...process.env,
        ...CLEARED_AUTH_ENV,
        HOME: home,
        CLAUDE_CONFIG_DIR: join(home, ".claude"),
        CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
        ...extraEnv,
      },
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
      env: {
        ...process.env,
        ...CLEARED_AUTH_ENV,
        HOME: home,
        CLAUDE_CONFIG_DIR: join(home, ".claude"),
        CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
        ...extraEnv,
      },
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

  test("entrypoint_guard fails closed without preload bridge and rejects missing or relative Keychain paths", () => {
    const home = makeHome("ep-guard-")
    prepareProfile(home)
    const missingKc = join(home, "missing.keychain-db")

    // 1. Pure native AArch64 entrypoint_guard when preload bridge is absent
    const raw = runCli(unpreloadedBin, home, ["auth", "status", "--json"], {
      CLAUDE_CODE_KEYCHAIN_PATH: missingKc,
    })
    expect(raw.exitCode).not.toBe(0)
    expect(`${raw.stdout}\n${raw.stderr}`).toContain("requires the packaged claude-patched launcher")
    expect(raw.stdout).not.toContain('"loggedIn": true')

    // 2. Preloaded binary rejects missing Keychain before CLI command handler runs
    const missing = runCli(patchedBin, home, ["auth", "status", "--json"], {
      CLAUDE_CODE_KEYCHAIN_PATH: missingKc,
    })
    expect(missing.exitCode).not.toBe(0)
    expect(`${missing.stdout}\n${missing.stderr}`).toContain(
      "Unable to access the Keychain requested by CLAUDE_CODE_KEYCHAIN_PATH",
    )
    expect(missing.stdout).not.toContain('"loggedIn": true')

    // 3. Preloaded binary rejects relative Keychain path
    const rel = runCli(patchedBin, home, ["auth", "status", "--json"], {
      CLAUDE_CODE_KEYCHAIN_PATH: "relative.keychain-db",
    })
    expect(rel.exitCode).not.toBe(0)
    expect(`${rel.stdout}\n${rel.stderr}`).toContain("CLAUDE_CODE_KEYCHAIN_PATH must be an absolute path")
    expect(rel.stdout).not.toContain('"loggedIn": true')
  }, 120_000)

  test("disable_default_prefetch suppresses default-Keychain lookups under explicit and materialized selection vs stock control", () => {
    const home = makeHome("prefetch-")
    prepareProfile(home)
    const kcPath = join(home, "prefetch.keychain-db")
    createAndUnlockKeychain(kcPath)

    try {
      const shimmedPath = `${shimDir}:${process.env.PATH ?? "/usr/bin:/bin"}`

      // Positive control: stock binary without selection queries bare `security find-generic-password`
      // (`auth status --json` exits 1 when loggedIn is false)
      const stockLog = join(home, "stock-security.log")
      const stockRes = runCli(stockBin, home, ["auth", "status", "--json"], {
        PATH: shimmedPath,
        PCC_BARE_SECURITY_LOG: stockLog,
      })
      expect([0, 1]).toContain(stockRes.exitCode)
      expect(JSON.parse(stockRes.stdout)).toMatchObject({ loggedIn: false })
      const stockCalls = existsSync(stockLog) ? readFileSync(stockLog, "utf8").trim().split("\n").filter(Boolean) : []
      expect(stockCalls.some((line) => line.startsWith("find-generic-password"))).toBe(true)

      // Patched under explicit Keychain selection, materialized mode, and both: zero bare `security` calls!
      for (const [idx, envCase] of [
        { CLAUDE_CODE_KEYCHAIN_PATH: kcPath, [MATERIALIZED_ENV]: "0" },
        { CLAUDE_CODE_KEYCHAIN_PATH: undefined, [MATERIALIZED_ENV]: "1" },
        { CLAUDE_CODE_KEYCHAIN_PATH: kcPath, [MATERIALIZED_ENV]: "1" },
      ].entries()) {
        const logFile = join(home, `patched-security-${idx}.log`)
        const res = runCli(patchedBin, home, ["auth", "status", "--json"], {
          ...envCase,
          PATH: shimmedPath,
          PCC_BARE_SECURITY_LOG: logFile,
        })
        expect([0, 1], res.stderr).toContain(res.exitCode)
        expect(JSON.parse(res.stdout)).toMatchObject({ loggedIn: false })
        const calls = existsSync(logFile) ? readFileSync(logFile, "utf8").trim().split("\n").filter(Boolean) : []
        expect(calls).toEqual([])
      }
    } finally {
      security(["delete-keychain", kcPath])
    }
  }, 120_000)

  test("storage_bridge isolates OAuth read/write/mutate/delete, outranks materialized plaintext, and propagates oauthSaver failures", async () => {
    const home = makeHome("storage-")
    const configDir = prepareProfile(home)
    const kcPath = join(home, "oauth profile.keychain-db")
    const account = accountName()
    const oauthService = serviceName(configDir, "-credentials")
    const defaultPath = security(["default-keychain", "-d", "user"]).stdout.replace(/^"|"$/g, "")
    const defaultSentinel = `default-oauth-sentinel-${crypto.randomUUID()}`

    createAndUnlockKeychain(kcPath)
    writeGenericPassword(defaultPath, oauthService, account, defaultSentinel)
    writeFileSync(join(configDir, ".credentials.json"), `${makeOauthPayload("plaintext-fallback-token")}\n`)

    try {
      // 1. Empty explicit Keychain outranks both MATERIALIZED_ENV=1 (.credentials.json) and default Keychain
      const emptyRead = runCli(harnessBin, home, ["auth", "logout"], {
        CLAUDE_CODE_KEYCHAIN_PATH: kcPath,
        [MATERIALIZED_ENV]: "1",
        PCC_KC_HARNESS_ACTION: "storage-read",
      })
      expect(emptyRead.exitCode, emptyRead.stderr).toBe(0)
      expect(JSON.parse(emptyRead.stdout)).toEqual({
        name: "keychain-explicit",
        syncVal: {},
        asyncVal: {},
      })

      // 2. Write, mutate, and delete strictly in selected Keychain while default Keychain sentinel stays untouched
      const writeDel = runCli(harnessBin, home, ["auth", "logout"], {
        CLAUDE_CODE_KEYCHAIN_PATH: kcPath,
        PCC_KC_HARNESS_ACTION: "storage-write-delete",
        PCC_KC_ACCESS_A: "synthetic-aot-access-a",
        PCC_KC_REFRESH_A: "synthetic-aot-refresh-a",
        PCC_KC_ACCESS_B: "synthetic-aot-access-b",
        PCC_KC_REFRESH_B: "synthetic-aot-refresh-b",
        PCC_KC_DO_DELETE: "0",
      })
      expect(writeDel.exitCode, writeDel.stderr).toBe(0)
      expect(JSON.parse(writeDel.stdout)).toMatchObject({
        u1: { success: true },
        u2: { success: true },
        afterWrite: {
          claudeAiOauth: {
            accessToken: "synthetic-aot-access-b",
            refreshToken: "synthetic-aot-refresh-b",
          },
        },
      })
      expect(readGenericPassword(defaultPath, oauthService, account).stdout).toBe(defaultSentinel)

      // 3. Concurrent cross-process atomic mutations preserve both fields
      const spawnMutate = (field: string, value: string) =>
        Bun.spawn({
          cmd: [harnessBin, "auth", "logout"],
          cwd: home,
          env: {
            ...process.env,
            ...CLEARED_AUTH_ENV,
            HOME: home,
            CLAUDE_CONFIG_DIR: configDir,
            CLAUDE_CODE_KEYCHAIN_PATH: kcPath,
            PCC_KC_HARNESS_ACTION: "storage-mutate",
            PCC_KC_MUTATE_FIELD: field,
            PCC_KC_MUTATE_VALUE: value,
          },
          stdout: "pipe",
          stderr: "pipe",
        })
      const p1 = spawnMutate("procOne", "ok-1")
      const p2 = spawnMutate("procTwo", "ok-2")
      const [c1, c2] = await Promise.all([p1.exited, p2.exited])
      expect([c1, c2]).toEqual([0, 0])

      const stored = JSON.parse(readGenericPassword(kcPath, oauthService, account).stdout)
      expect(stored).toMatchObject({
        procOne: "ok-1",
        procTwo: "ok-2",
        claudeAiOauth: { accessToken: "synthetic-aot-access-b" },
      })

      // 4. Native oauthSaver saves to selected Keychain, and propagates write failures when Keychain disappears
      const saverOk = runCli(harnessBin, home, ["auth", "logout"], {
        CLAUDE_CODE_KEYCHAIN_PATH: kcPath,
        PCC_KC_HARNESS_ACTION: "oauth-saver",
        PCC_KC_ACCESS: "synthetic-saver-access",
        PCC_KC_REFRESH: "synthetic-saver-refresh",
      })
      expect(saverOk.exitCode, saverOk.stderr).toBe(0)
      expect(JSON.parse(readGenericPassword(kcPath, oauthService, account).stdout)).toMatchObject({
        claudeAiOauth: { accessToken: "synthetic-saver-access" },
      })

      rmSync(join(configDir, ".credentials.json"), { force: true })
      const saverFail = runCli(harnessBin, home, ["auth", "logout"], {
        CLAUDE_CODE_KEYCHAIN_PATH: kcPath,
        PCC_KC_HARNESS_ACTION: "oauth-saver",
        PCC_KC_REMOVE_BEFORE: "1",
        PCC_KC_ACCESS: "synthetic-should-not-write",
      })
      expect(saverFail.exitCode).not.toBe(0)
      expect(saverFail.stderr).toContain("Unable to access the explicitly selected macOS Keychain")
      expect(saverFail.stderr).not.toContain("synthetic-should-not-write")
      expect(existsSync(join(configDir, ".credentials.json"))).toBe(false)
      expect(readGenericPassword(defaultPath, oauthService, account).stdout).toBe(defaultSentinel)
    } finally {
      deleteGenericPassword(defaultPath, oauthService, account)
      if (existsSync(kcPath)) security(["delete-keychain", kcPath])
    }
  }, 180_000)

  test("legacy API-key sync/async read, write, delete, guards, materialized refusals, and outer delete error propagation hold", () => {
    const home = makeHome("legacy-")
    const configDir = prepareProfile(home)
    const kcPath = join(home, "legacy.keychain-db")
    const account = accountName()
    const legacyService = serviceName(configDir, "")
    const defaultPath = security(["default-keychain", "-d", "user"]).stdout.replace(/^"|"$/g, "")
    const defaultSentinel = `default-legacy-sentinel-${crypto.randomUUID()}`
    const apiKey = "sk-ant-api03-synthetic_darwin_aot_legacy_key"

    createAndUnlockKeychain(kcPath)
    writeGenericPassword(defaultPath, legacyService, account, defaultSentinel)

    try {
      // 1. Write legacy API key to selected Keychain (with MATERIALIZED_ENV=1 also set to verify explicit precedence)
      const saved = runCli(harnessBin, home, ["auth", "logout"], {
        CLAUDE_CODE_KEYCHAIN_PATH: kcPath,
        [MATERIALIZED_ENV]: "1",
        PCC_KC_HARNESS_ACTION: "legacy-write",
        PCC_KC_API_KEY: apiKey,
      })
      expect(saved.exitCode, saved.stderr).toBe(0)
      expect(readGenericPassword(kcPath, legacyService, account).stdout).toBe(apiKey)
      expect(readGenericPassword(defaultPath, legacyService, account).stdout).toBe(defaultSentinel)

      // 2. Sync & async reads return /login managed key from selected Keychain
      for (const act of ["legacy-sync-read", "legacy-async-read"] as const) {
        const rd = runCli(harnessBin, home, ["auth", "logout"], {
          CLAUDE_CODE_KEYCHAIN_PATH: kcPath,
          [MATERIALIZED_ENV]: "1",
          PCC_KC_HARNESS_ACTION: act,
        })
        expect(rd.exitCode, rd.stderr).toBe(0)
        expect(JSON.parse(rd.stdout)).toEqual({
          result: { key: apiKey, source: "/login managed key" },
        })
      }

      // 3. End-to-end `claude auth status --json` sees `/login managed key` from selected Keychain,
      //    while `--bare` and `CLAUDE_CODE_PROVIDER_MANAGED_BY_HOST=1` guard before Keychain lookup!
      const authStatus = runCli(patchedBin, home, ["auth", "status", "--json"], {
        CLAUDE_CODE_KEYCHAIN_PATH: kcPath,
      })
      expect(authStatus.exitCode, authStatus.stderr).toBe(0)
      expect(JSON.parse(authStatus.stdout)).toMatchObject({
        loggedIn: true,
        authMethod: "api_key",
      })

      const bareStatus = runCli(patchedBin, home, ["auth", "status", "--json"], {
        CLAUDE_CODE_KEYCHAIN_PATH: kcPath,
        CLAUDE_CODE_SIMPLE: "1",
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
          })
          expect(guarded.exitCode, guarded.stderr).toBe(0)
          expect(JSON.parse(guarded.stdout)).toEqual({ result: null })
        }
      }

      // 4. Materialized mode returns null on sync/async read and refuses writes and deletions without touching default Keychain
      for (const act of ["legacy-sync-read", "legacy-async-read"] as const) {
        const matRead = runCli(harnessBin, home, ["auth", "logout"], {
          [MATERIALIZED_ENV]: "1",
          PCC_KC_HARNESS_ACTION: act,
        })
        expect(matRead.exitCode, matRead.stderr).toBe(0)
        expect(JSON.parse(matRead.stdout)).toEqual({ result: null })
      }
      const matWrite = runCli(harnessBin, home, ["auth", "logout"], {
        [MATERIALIZED_ENV]: "1",
        PCC_KC_HARNESS_ACTION: "legacy-write",
        PCC_KC_API_KEY: apiKey,
      })
      expect(matWrite.exitCode).not.toBe(0)
      expect(matWrite.stderr).toContain("Materialized credential mode refuses legacy Keychain")

      const matDelOuter = runCli(harnessBin, home, ["auth", "logout"], {
        [MATERIALIZED_ENV]: "1",
        PCC_KC_HARNESS_ACTION: "legacy-delete-outer",
      })
      expect(matDelOuter.exitCode).not.toBe(0)
      expect(matDelOuter.stderr).toContain("Materialized credential mode refuses legacy Keychain deletion.")
      expect(readGenericPassword(defaultPath, legacyService, account).stdout).toBe(defaultSentinel)

      // 5. Delete removes key strictly from selected Keychain, and outer delete wrapper propagates inaccessible-Keychain errors
      const delOk = runCli(harnessBin, home, ["auth", "logout"], {
        CLAUDE_CODE_KEYCHAIN_PATH: kcPath,
        PCC_KC_HARNESS_ACTION: "legacy-delete",
      })
      expect(delOk.exitCode, delOk.stderr).toBe(0)
      expect(readGenericPassword(kcPath, legacyService, account).exitCode).toBe(44)
      expect(readGenericPassword(defaultPath, legacyService, account).stdout).toBe(defaultSentinel)

      const delFail = runCli(harnessBin, home, ["auth", "logout"], {
        CLAUDE_CODE_KEYCHAIN_PATH: kcPath,
        PCC_KC_HARNESS_ACTION: "legacy-delete-outer",
        PCC_KC_REMOVE_BEFORE: "1",
      })
      expect(delFail.exitCode).not.toBe(0)
      expect(delFail.stderr).toContain("Unable to access the Keychain requested by CLAUDE_CODE_KEYCHAIN_PATH")
      expect(readGenericPassword(defaultPath, legacyService, account).stdout).toBe(defaultSentinel)
    } finally {
      deleteGenericPassword(defaultPath, legacyService, account)
      if (existsSync(kcPath)) security(["delete-keychain", kcPath])
    }
  }, 180_000)

  test("doctor_probe checks only the selected Keychain and returns unavailable diagnostic in materialized mode", () => {
    const home = makeHome("doctor-")
    prepareProfile(home)
    const kcPath = join(home, "doctor.keychain-db")
    const account = accountName()
    const doctorService = "Claude Code-doctor-probe"
    const defaultPath = security(["default-keychain", "-d", "user"]).stdout.replace(/^"|"$/g, "")
    const defaultSentinel = `default-doctor-sentinel-${crypto.randomUUID()}`

    createAndUnlockKeychain(kcPath)
    writeGenericPassword(defaultPath, doctorService, account, defaultSentinel)

    try {
      // 1. Healthy selected Keychain -> null, probe cleaned up, default sentinel untouched
      const healthy = runCli(harnessBin, home, ["auth", "logout"], {
        CLAUDE_CODE_KEYCHAIN_PATH: kcPath,
        PCC_KC_HARNESS_ACTION: "doctor-probe",
      })
      expect(healthy.exitCode, healthy.stderr).toBe(0)
      expect(JSON.parse(healthy.stdout)).toEqual({ result: null })
      expect(readGenericPassword(kcPath, doctorService, account).exitCode).toBe(44)
      expect(readGenericPassword(defaultPath, doctorService, account).stdout).toBe(defaultSentinel)

      // 2. Materialized mode -> unavailable diagnostic without probing default Keychain
      const mat = runCli(harnessBin, home, ["auth", "logout"], {
        [MATERIALIZED_ENV]: "1",
        PCC_KC_HARNESS_ACTION: "doctor-probe",
      })
      expect(mat.exitCode, mat.stderr).toBe(0)
      expect(JSON.parse(mat.stdout)).toEqual({
        result: {
          issue: "macOS Keychain diagnostics are unavailable in materialized credential mode.",
          fix: "Run doctor from the parent claude-patched process.",
        },
      })
      expect(readGenericPassword(defaultPath, doctorService, account).stdout).toBe(defaultSentinel)

      // 3. Removed/inaccessible selected Keychain -> actionable CLAUDE_CODE_KEYCHAIN_PATH diagnostic
      const broken = runCli(harnessBin, home, ["auth", "logout"], {
        CLAUDE_CODE_KEYCHAIN_PATH: kcPath,
        PCC_KC_HARNESS_ACTION: "doctor-probe",
        PCC_KC_REMOVE_BEFORE: "1",
      })
      expect(broken.exitCode, broken.stderr).toBe(0)
      const parsedBroken = JSON.parse(broken.stdout) as { result: { issue: string; fix: string } }
      expect(parsedBroken.result.issue).toContain("macOS Keychain is not writable")
      expect(parsedBroken.result.fix).toBe(
        "Create or unlock the Keychain selected by CLAUDE_CODE_KEYCHAIN_PATH, then retry.",
      )
      expect(readGenericPassword(defaultPath, doctorService, account).stdout).toBe(defaultSentinel)
    } finally {
      deleteGenericPassword(defaultPath, doctorService, account)
      if (existsSync(kcPath)) security(["delete-keychain", kcPath])
    }
  }, 120_000)

  test("real claude plugin eval child authenticates from selected Keychain while ignoring caller env tokens and plaintext credentials", async () => {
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
    const account = accountName()
    const oauthService = serviceName(configDir, "-credentials")
    const selectedAccess = "sk-ant-oat01-synthetic-aot-plugin-eval-selected-access"
    const stub = await startClaudeApiStub({ text: "KEYCHAIN_EVAL_OK" })

    createAndUnlockKeychain(kcPath)
    writeGenericPassword(kcPath, oauthService, account, makeOauthPayload(selectedAccess))
    writeFileSync(
      join(configDir, ".credentials.json"),
      `${makeOauthPayload("sk-ant-oat01-synthetic-plaintext-ignored")}\n`,
    )

    try {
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
        },
        180_000,
      )
      expect(res.exitCode, `${res.stdout}\n${res.stderr}`).toBe(0)
      expect(res.stderr).not.toContain("requires the packaged claude-patched launcher")
      expect(res.stdout).not.toContain("synthetic-aot-plugin-eval")

      const report = JSON.parse(res.stdout) as {
        cases?: Array<{ arms?: { with?: Array<{ score?: number; error?: string | null }> } }>
      }
      expect(report.cases?.[0]?.arms?.with?.[0]).toMatchObject({ score: 1, error: null })

      const req = await stub.waitForRequest(({ path }) => path.endsWith("/messages"))
      expect(req.headers.authorization).toBe(`Bearer ${selectedAccess}`)
      expect(req.headers["x-api-key"]).toBeUndefined()
      expect(req.rawBody).not.toContain(selectedAccess)
    } finally {
      stub.stop()
      proxy.stop(true)
      security(["delete-keychain", kcPath])
    }
  }, 200_000)

  test("--resume session continuation and interactive rendered PTY/TUI use only selected-Keychain OAuth credentials", async () => {
    const home = makeHome("resume-tui-")
    const configDir = prepareProfile(home)
    const kcPath = join(home, "resume-tui.keychain-db")
    const account = accountName()
    const oauthService = serviceName(configDir, "-credentials")
    const selectedAccess = "sk-ant-oat01-synthetic-aot-selected-session-access"
    const defaultPath = security(["default-keychain", "-d", "user"]).stdout.replace(/^"|"$/g, "")
    const defaultSentinel = makeOauthPayload("sk-ant-oat01-synthetic-default-session-sentinel")
    const bareSecurityLog = join(home, "bare-security.log")
    const shimmedPath = `${shimDir}:${process.env.PATH ?? "/usr/bin:/bin"}`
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
    writeGenericPassword(defaultPath, oauthService, account, defaultSentinel)
    writeFileSync(
      join(configDir, ".credentials.json"),
      `${makeOauthPayload("sk-ant-oat01-synthetic-plaintext-session-ignored")}\n`,
    )

    try {
      // 1. Initial session turn (`-p`) + find saved session ID -> `--resume <sessionId> -p`
      const first = await runCliAsync(
        patchedBin,
        home,
        ["-p", "First turn under selected Keychain", "--plugin-dir", pluginDir],
        {
          ...proxyEnv,
          CLAUDE_CODE_KEYCHAIN_PATH: kcPath,
          ANTHROPIC_BASE_URL: stub.baseUrl,
          PATH: shimmedPath,
          PCC_BARE_SECURITY_LOG: bareSecurityLog,
        },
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
        {
          ...proxyEnv,
          CLAUDE_CODE_KEYCHAIN_PATH: kcPath,
          ANTHROPIC_BASE_URL: stub.baseUrl,
          PATH: shimmedPath,
          PCC_BARE_SECURITY_LOG: bareSecurityLog,
        },
      )
      expect(resumed.exitCode, resumed.stderr).toBe(0)
      expect(resumed.stdout).toContain("KEYCHAIN_SESSION_OK")

      // 2. Interactive rendered PTY/TUI session authenticated strictly from selected Keychain, then `/exit`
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
        env: {
          ...process.env,
          ...CLEARED_AUTH_ENV,
          ...proxyEnv,
          HOME: home,
          CLAUDE_CONFIG_DIR: configDir,
          CLAUDE_CODE_KEYCHAIN_PATH: kcPath,
          ANTHROPIC_BASE_URL: stub.baseUrl,
          CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
          PATH: shimmedPath,
          PCC_BARE_SECURITY_LOG: bareSecurityLog,
          TERM: "xterm-256color",
        },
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

      // Every API request (initial -p, --resume -p, and interactive TUI) used Bearer selectedAccess
      const msgReqs = stub.requests.filter((r) => r.path.endsWith("/messages"))
      expect(msgReqs.length).toBeGreaterThanOrEqual(3)
      for (const r of msgReqs) {
        expect(r.headers.authorization).toBe(`Bearer ${selectedAccess}`)
        expect(r.headers["x-api-key"]).toBeUndefined()
      }

      // Zero bare `security` invocations hit default Keychain across all three runs!
      const bareCalls = existsSync(bareSecurityLog)
        ? readFileSync(bareSecurityLog, "utf8").trim().split("\n").filter(Boolean)
        : []
      expect(bareCalls).toEqual([])
      expect(readGenericPassword(defaultPath, oauthService, account).stdout).toBe(defaultSentinel)
    } finally {
      stub.stop()
      proxy.stop(true)
      deleteGenericPassword(defaultPath, oauthService, account)
      security(["delete-keychain", kcPath])
    }
  }, 150_000)

  test("aot-release-package blocks non-experimental Darwin packaging and writes deterministic experimental Darwin packages", () => {
    const outDir = join(suite, "pkg-out")
    const packager = resolve(root, "tools/patch/aot-release-package.ts")

    const blocked = Bun.spawnSync({
      cmd: [
        process.execPath,
        packager,
        "2.1.347",
        "patch.kctest",
        "--platform",
        "darwin-arm64",
        "--stock",
        stockFullPath,
        "--out-dir",
        join(suite, "pkg-blocked"),
      ],
      cwd: root,
      stdout: "pipe",
      stderr: "pipe",
      timeout: 120_000,
    })
    expect(blocked.exitCode).not.toBe(0)
    expect(blocked.stderr.toString()).toContain("receipt.releaseEligible is false")

    const expArgs = [
      process.execPath,
      packager,
      "2.1.347",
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

    const base = "patched-claude-code-2.1.347-darwin-arm64-patch.kctest-experimental"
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
    expect(manifest.releaseEligible).toBe(false)
    expect(manifest.admission).toBe("experimental-local-only")
    expect(manifest.aotEdits).toHaveLength(250)

    const second = Bun.spawnSync({ cmd: expArgs, cwd: root, stdout: "pipe", stderr: "pipe", timeout: 120_000 })
    expect(second.exitCode, second.stderr.toString()).toBe(0)
    expect(sha256(readFileSync(archivePath))).toBe(firstSha)
  }, 180_000)
})
