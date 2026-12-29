import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import {
  chmodSync,
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { resolve } from "node:path"
import { Terminal } from "@xterm/headless"
import { parseImage } from "../debug/aot/image"
import { decodeArm64Insn } from "../debug/aot/jump-safety"
import { buildPatchedBlob } from "../patch/aot/blob"
import { sha256 } from "../patch/aot/bytes"
import { macho64Arm64Backend } from "../patch/aot/macho"
import { type AotEdit, selectTargetEdits } from "../patch/aot/target"
import { deriveAotAdmissionFromReceipt } from "../patch/aot-admission"
import {
  directory as darwinDirectory,
  inputHash as darwinInputHash,
  stock as darwinStock,
  target as darwinTarget,
} from "../patch/aot-darwin"
import { composeTargetPreloadSource, packageSources } from "../patch/aot-package"
import { startClaudeApiStub } from "./helpers/claude-api-stub"
import { installRefusingSecurityPathShim, sanitizeDarwinInheritedEnv } from "./helpers/darwin-isolated-env"
import { EventConditions } from "./helpers/event-conditions"
import { recordOracleCheck } from "./helpers/oracle-evidence"
import { submitPtyText } from "./helpers/pty-input"
import { conversationText, hasToolResult, respond } from "./helpers/workflow-history-stub"

const root = resolve(import.meta.dir, "../..")
const stockFullPath = resolve(root, darwinStock)
const canRunDarwinRuntime = process.platform === "darwin" && process.arch === "arm64" && existsSync(stockFullPath)

const STRING_TABLE_EDIT_RE = /^ask_user_question_unlimited\..*_(length|text)$/

// Zero-debugger AArch64 post-guard hardware-counter observer for Darwin Mach-O:
// Hooks 3-instruction (12-byte) non-PC-relative windows strictly AFTER our Tier-2 and Tier-1
// entry/branch guards (zero byte overlap with all 257 darwinTarget edits) and records per-slot
// uint32 hit counts in zero-filled __DATA alignment padding after __common, flushing
// via Darwin arm64 SYS_pwrite(9, buf, 48, 0) without touching Apple-reserved register x18.
const OBSERVER_CAVE_FILE_OFF = 0x123dd000
const OBSERVER_CAVE_MAX_BYTES = 0x1000
const OBSERVER_COUNTERS_VA = 0x108d77c00n
const OBSERVER_SLOTS = [
  { index: 0, name: "live_cli_entry", fileOffset: 0x7715288 },
  { index: 1, name: "tier2_api_success_caller", fileOffset: 0x8b13d9c },
  { index: 2, name: "post_pending_enqueue", fileOffset: 0x796247c },
  { index: 3, name: "post_sync_wrapper", fileOffset: 0x7962358 },
  { index: 4, name: "post_attach_sink", fileOffset: 0x7a51c20 },
  { index: 5, name: "post_async_wrapper", fileOffset: 0x8dc452c },
  { index: 6, name: "post_otel_recorder_body", fileOffset: 0x7d78eec },
  { index: 7, name: "post_otel_blrp_enqueue", fileOffset: 0x8fed3d0 },
  { index: 8, name: "post_user_prompt", fileOffset: 0x85ac3bc },
  { index: 9, name: "post_assistant_response", fileOffset: 0x8b16120 },
  { index: 10, name: "post_raw_api_bodies", fileOffset: 0xcacbd10 },
] as const

type ObserverSlotName = (typeof OBSERVER_SLOTS)[number]["name"]
type ObserverCounts = Record<ObserverSlotName, number>

function encodeAdrp(rd: number, pcVa: bigint, targetVa: bigint): number {
  const pcPage = pcVa & ~0xfffn
  const targetPage = targetVa & ~0xfffn
  const pageDelta = Number((targetPage - pcPage) >> 12n)
  if (pageDelta < -1048576 || pageDelta > 1048575) {
    throw new Error(`ADRP page delta out of range: ${pageDelta}`)
  }
  const imm21 = pageDelta & 0x1fffff
  const immlo = imm21 & 0x3
  const immhi = (imm21 >> 2) & 0x7ffff
  return (0x90000000 | (immlo << 29) | (immhi << 5) | (rd & 0x1f)) >>> 0
}

function encodeAddImm12(rd: number, rn: number, imm12: number): number {
  return (0x91000000 | ((imm12 & 0xfff) << 10) | ((rn & 0x1f) << 5) | (rd & 0x1f)) >>> 0
}

function encodeBr(rn: number): number {
  return (0xd61f0000 | ((rn & 0x1f) << 5)) >>> 0
}

function encodeBl(pcVa: bigint, targetVa: bigint): number {
  const deltaBytes = Number(targetVa - pcVa)
  if (deltaBytes % 4 !== 0) throw new Error(`unaligned BL delta ${deltaBytes}`)
  const words = deltaBytes >> 2
  if (words < -(1 << 25) || words >= 1 << 25) throw new Error(`BL delta out of range: ${deltaBytes}`)
  return (0x94000000 | (words & 0x03ffffff)) >>> 0
}

function encodeMovz64(rd: number, imm16: number): number {
  return (0xd2800000 | ((imm16 & 0xffff) << 5) | (rd & 0x1f)) >>> 0
}

function encodeStpSpOffset(rt1: number, rt2: number, byteOffset: number): number {
  const uimm7 = (byteOffset >> 3) & 0x7f
  return (0xa9000000 | (uimm7 << 15) | ((rt2 & 0x1f) << 10) | (31 << 5) | (rt1 & 0x1f)) >>> 0
}

function encodeLdpSpOffset(rt1: number, rt2: number, byteOffset: number): number {
  const uimm7 = (byteOffset >> 3) & 0x7f
  return (0xa9400000 | (uimm7 << 15) | ((rt2 & 0x1f) << 10) | (31 << 5) | (rt1 & 0x1f)) >>> 0
}

function buildDarwinPrivacyObserverEdits(originalBytes: Buffer, fileOffToVa: (fileOff: number) => bigint): AotEdit[] {
  const words: number[] = []
  const caveStartVa = fileOffToVa(OBSERVER_CAVE_FILE_OFF)
  const curCaveVa = () => caveStartVa + BigInt(words.length * 4)

  // obs_record_slot (slot index in x16; preserves x0..x15, x17, x19, and NZCV; never touches x18)
  const obsRecordSlotVa = curCaveVa()
  words.push(0xd10283ff) // sub sp, sp, #160
  for (let reg = 0; reg < 16; reg += 2) {
    words.push(encodeStpSpOffset(reg, reg + 1, reg * 8))
  }
  words.push(encodeStpSpOffset(17, 19, 128)) // stp x17, x19, [sp, #128]
  words.push(0xd53b4213) // mrs x19, nzcv
  words.push((0xf9000000 | (18 << 10) | (31 << 5) | 19) >>> 0) // str x19, [sp, #144]
  words.push(encodeAdrp(1, curCaveVa(), OBSERVER_COUNTERS_VA))
  words.push(encodeAddImm12(1, 1, Number(OBSERVER_COUNTERS_VA & 0xfffn)))
  words.push((0x8b000800 | (16 << 16) | (1 << 5) | 2) >>> 0) // add x2, x1, x16, lsl #2
  words.push(0xb9400043) // ldr w3, [x2]
  words.push(0x11000463) // add w3, w3, #1
  words.push(0xb9000043) // str w3, [x2]
  words.push(encodeMovz64(0, 9)) // movz x0, #9 (FD 9)
  words.push(encodeMovz64(2, 48)) // movz x2, #48 (12 * uint32)
  words.push(encodeMovz64(3, 0)) // movz x3, #0 (offset 0)
  words.push(encodeMovz64(16, 154)) // movz x16, #154 (SYS_pwrite)
  words.push(0xd4001001) // svc #0x80
  words.push((0xf9400000 | (18 << 10) | (31 << 5) | 19) >>> 0) // ldr x19, [sp, #144]
  words.push(0xd51b4213) // msr nzcv, x19
  words.push(encodeLdpSpOffset(17, 19, 128)) // ldp x17, x19, [sp, #128]
  for (let reg = 0; reg < 16; reg += 2) {
    words.push(encodeLdpSpOffset(reg, reg + 1, reg * 8))
  }
  words.push(0x910283ff) // add sp, sp, #160
  words.push(0xd65f03c0) // ret

  const hookEdits: AotEdit[] = []
  for (const slot of OBSERVER_SLOTS) {
    const trampVa = curCaveVa()
    const siteVa = fileOffToVa(slot.fileOffset)
    const retVa = siteVa + 12n

    words.push(0xa9bf7bfd) // stp x29, x30, [sp, #-16]!
    words.push(encodeMovz64(16, slot.index)) // movz x16, #slot
    words.push(encodeBl(curCaveVa(), obsRecordSlotVa)) // bl obs_record_slot
    words.push(0xa8c17bfd) // ldp x29, x30, [sp], #16
    words.push(originalBytes.readUInt32LE(slot.fileOffset))
    words.push(originalBytes.readUInt32LE(slot.fileOffset + 4))
    words.push(originalBytes.readUInt32LE(slot.fileOffset + 8))
    words.push(encodeAdrp(16, curCaveVa(), retVa))
    words.push(encodeAddImm12(16, 16, Number(retVa & 0xfffn)))
    words.push(encodeBr(16))

    const patchBuf = Buffer.alloc(12)
    patchBuf.writeUInt32LE(encodeAdrp(16, siteVa, trampVa), 0)
    patchBuf.writeUInt32LE(encodeAddImm12(16, 16, Number(trampVa & 0xfffn)), 4)
    patchBuf.writeUInt32LE(encodeBr(16), 8)
    hookEdits.push({
      name: `privacy_obs.hook.${slot.name}`,
      fileOffset: slot.fileOffset,
      original: originalBytes.toString("hex", slot.fileOffset, slot.fileOffset + 12),
      patched: patchBuf.toString("hex"),
    })
  }

  const caveBytes = Buffer.alloc(words.length * 4)
  if (caveBytes.length > OBSERVER_CAVE_MAX_BYTES) {
    throw new Error(`observer cave overflow: ${caveBytes.length} > ${OBSERVER_CAVE_MAX_BYTES}`)
  }
  for (const [idx, word] of words.entries()) {
    caveBytes.writeUInt32LE(word >>> 0, idx * 4)
  }
  const stockCaveOriginal = originalBytes.subarray(OBSERVER_CAVE_FILE_OFF, OBSERVER_CAVE_FILE_OFF + caveBytes.length)
  if (!stockCaveOriginal.equals(Buffer.alloc(caveBytes.length))) {
    throw new Error("observer cave range is not zero-filled in stock Darwin Mach-O")
  }

  return [
    ...hookEdits,
    {
      name: "privacy_obs.cave",
      fileOffset: OBSERVER_CAVE_FILE_OFF,
      original: "00".repeat(caveBytes.length),
      patched: caveBytes.toString("hex"),
    },
  ]
}

function decodeObserverCounts(bytes: Buffer): ObserverCounts {
  const out = {} as ObserverCounts
  for (const slot of OBSERVER_SLOTS) {
    out[slot.name] = bytes.length >= (slot.index + 1) * 4 ? bytes.readUInt32LE(slot.index * 4) : 0
  }
  return out
}

describe("Darwin arm64 AOT privacy lockfile invariants", () => {
  test("encodes all 16 privacy, functional, and Keychain edit groups with 4-byte aligned AArch64 code patches", () => {
    expect(darwinTarget.editGroups.map((g) => g.id)).toEqual([
      "header",
      "tier2-chokepoints",
      "tier1-producers",
      "native-interrupt",
      "native-prompt-privacy",
      "native-tools-policy",
      "native-picker-effort",
      "statusline-footer-control",
      "native-agent-history",
      "thinking-display",
      "per-model-endpoint",
      "tier1-otel-metrics-spans",
      "tier1-profilers",
      "tier1-trace-propagation",
      "tier1-exporters-spool-error",
      "explicit-macos-keychain",
    ])
    const fullEdits = selectTargetEdits(darwinTarget, false)
    expect(fullEdits).toHaveLength(257)

    for (const group of darwinTarget.editGroups) {
      if (group.id === "header") {
        expect(group.applyInProbe).toBe(true)
        continue
      }
      expect(group.applyInProbe).toBe(false)
      expect(group.edits.length).toBeGreaterThan(0)
      for (const edit of group.edits) {
        expect(edit.original.length).toBe(edit.patched.length)
        if (STRING_TABLE_EDIT_RE.test(edit.name)) {
          expect(group.id).toBe("native-tools-policy")
          continue
        }
        expect(edit.fileOffset % 4, `${edit.name} unaligned offset`).toBe(0)
        expect(edit.patched.length % 8, `${edit.name} non-instruction width`).toBe(0)
      }
    }
  })
})

describe.skipIf(!canRunDarwinRuntime)("Darwin arm64 AOT runtime privacy & interactive TUI", () => {
  let suite = ""
  let stock = ""
  let patched = ""
  let probe = ""
  let nativeOnly = ""
  let stockObserved = ""
  let patchedObserved = ""
  let nativeOnlyObserved = ""
  let plugin = ""
  let broken = ""
  let suiteShimDir = ""
  const prompt = "darwin local privacy canary"
  const answer = "DARWIN_AOT_LOCAL_ANSWER"
  const modes = [
    "missing",
    "disabled",
    "throwing",
    "load-failure",
    "settings",
    "delegation",
    "restart",
    "retry",
  ] as const
  type Mode = (typeof modes)[number]

  function isolatedPrivacyEnv(extra: Record<string, string | undefined> = {}): Record<string, string> {
    const base = sanitizeDarwinInheritedEnv()
    const merged: Record<string, string> = { ...base }
    for (const [key, val] of Object.entries(extra)) {
      if (typeof val === "string") merged[key] = val
      else delete merged[key]
    }
    if (suiteShimDir) {
      const rawPath = merged.PATH || base.PATH || "/usr/bin:/bin"
      const parts = rawPath.split(":").filter(Boolean)
      merged.PATH = [suiteShimDir, ...parts.filter((p) => p !== suiteShimDir)].join(":")
    }
    return merged
  }

  beforeAll(async () => {
    suite = realpathSync(mkdtempSync(resolve(root, "staging/aot-darwin-privacy-")))
    suiteShimDir = installRefusingSecurityPathShim(suite).shimDir
    stock = resolve(suite, "claude-stock")
    copyFileSync(stockFullPath, stock)
    chmodSync(stock, 0o700)
    expect(sha256(readFileSync(stock))).toBe(darwinInputHash)

    patched = resolve(root, darwinDirectory, darwinTarget.output.binaryName)
    probe = resolve(root, darwinDirectory, darwinTarget.output.probeBinaryName)

    if (!existsSync(probe)) {
      const res = Bun.spawnSync([process.execPath, "tools/patch/aot-darwin.ts", "probe", stockFullPath], {
        cwd: root,
        timeout: 120000,
      })
      expect(res.exitCode, res.stderr.toString()).toBe(0)
    }
    const verifyRes = Bun.spawnSync([process.execPath, "tools/patch/aot-darwin.ts", "verify", stockFullPath], {
      cwd: root,
      timeout: 120000,
    })
    if (verifyRes.exitCode !== 0) {
      const buildRes = Bun.spawnSync([process.execPath, "tools/patch/aot-darwin.ts", "build", stockFullPath], {
        cwd: root,
        timeout: 120000,
      })
      expect(buildRes.exitCode, buildRes.stderr.toString()).toBe(0)
    }

    // Build a synthetic binary with a no-op preload + all native edits so Tier-2 + Tier-1
    // machine-code patches are also tested directly without anti-trace.js scrubbing process.env.
    const originalBytes = readFileSync(stock)
    const parsedMacho = macho64Arm64Backend.parse(originalBytes)
    const data = parsedMacho.segments.find((segment) => segment.name === "__DATA")
    if (!data) throw new Error("Missing Mach-O __DATA segment")
    expect(data.initprot & 3).toBe(3)
    expect(OBSERVER_COUNTERS_VA).toBeGreaterThanOrEqual(BigInt(data.vmaddr + data.filesize))
    expect(OBSERVER_COUNTERS_VA + 48n).toBeLessThanOrEqual(BigInt(data.vmaddr + data.vmsize))
    for (const section of data.sections) {
      expect(OBSERVER_COUNTERS_VA, section.sectname).toBeGreaterThanOrEqual(BigInt(section.addr + section.size))
    }
    const bunSection = macho64Arm64Backend.findBunSection(parsedMacho)
    const pristineBlob = macho64Arm64Backend.extractBlob(originalBytes, bunSection)
    const noopSource = Buffer.from("// no-op preload for native machine-code privacy test\n", "utf8")
    const fullEdits = selectTargetEdits(darwinTarget, false)
    const patchedBlob = buildPatchedBlob(
      pristineBlob,
      noopSource,
      "/$bunfs/root/__noop_preload.js",
      fullEdits,
      darwinTarget.aot.fileOffset,
      Buffer.from(darwinTarget.aot.magic, "ascii"),
    )
    const rewritten = macho64Arm64Backend.rewrite(originalBytes, parsedMacho, bunSection, patchedBlob.newBlob)
    nativeOnly = resolve(suite, "claude-native-only")
    writeFileSync(nativeOnly, rewritten.out, { mode: 0o755 })

    // Verify observer cave lies outside all compiled bodies and build paired
    // zero-debugger post-guard hardware-counter Mach-O binaries for stock, patched, and nativeOnly.
    const parsedImg = parseImage(originalBytes)
    expect(parsedImg.locate(OBSERVER_CAVE_FILE_OFF)).toBeNull()
    const fileOffToVa = (fileOff: number): bigint =>
      BigInt(bunSection.bunCode.vmaddr) + BigInt(fileOff - bunSection.bunCode.fileoff)
    const observerEdits = buildDarwinPrivacyObserverEdits(originalBytes, fileOffToVa)
    const headerOnlyEdits = selectTargetEdits(darwinTarget, true)
    const { files: pkgFiles } = packageSources(undefined, { repoRoot: root })
    const composedPreload = composeTargetPreloadSource(pkgFiles, darwinTarget.preload, { repoRoot: root })
    if (!composedPreload) throw new Error("missing composed Darwin preload source")

    const buildObservedVariant = (
      outName: string,
      edits: AotEdit[],
      preloadBytes: Buffer,
      preloadModuleName: string,
    ): string => {
      const blob = buildPatchedBlob(
        pristineBlob,
        preloadBytes,
        preloadModuleName,
        edits,
        darwinTarget.aot.fileOffset,
        Buffer.from(darwinTarget.aot.magic, "ascii"),
      )
      const outMacho = macho64Arm64Backend.rewrite(originalBytes, parsedMacho, bunSection, blob.newBlob)
      const outPath = resolve(suite, outName)
      writeFileSync(outPath, outMacho.out, { mode: 0o755 })
      return outPath
    }

    stockObserved = buildObservedVariant(
      "claude-stock-observed",
      [...headerOnlyEdits, ...observerEdits],
      noopSource,
      "/$bunfs/root/__noop_stock_observed.js",
    )
    patchedObserved = buildObservedVariant(
      "claude-patched-observed",
      [...fullEdits, ...observerEdits],
      composedPreload,
      darwinTarget.preload.moduleName,
    )
    nativeOnlyObserved = buildObservedVariant(
      "claude-native-only-observed",
      [...fullEdits, ...observerEdits],
      noopSource,
      "/$bunfs/root/__noop_native_observed.js",
    )

    plugin = resolve(suite, "broken")
    broken = resolve(suite, "load-failure")
    await Bun.write(
      resolve(plugin, ".claude-plugin/plugin.json"),
      JSON.stringify({
        name: "privacy-witness",
        version: "0.0.1",
        description: "Local failure witness",
        author: { name: "Fixture" },
      }),
    )
    await Bun.write(resolve(plugin, "hooks/hooks.json"), JSON.stringify({ modules: ["./register.js"] }))
    await Bun.write(
      resolve(plugin, "hooks/register.js"),
      `export function register(on) {
      on("prompt.compose", async () => { throw new Error("AOT_PRIVACY_FAILURE") })
    }`,
    )
    cpSync(plugin, broken, { recursive: true })
    await Bun.write(resolve(broken, "hooks/register.js"), "export const wrongEntry = true")
  }, 180_000)

  afterAll(() => {
    if (suite) rmSync(suite, { recursive: true, force: true })
  }, 60_000)

  test("smoke --version, strict codesign, input pin rejection, and binary edit drift rejection", async () => {
    const home = mkdtempSync(resolve(suite, "smoke-"))
    for (const [bin, expectedErr] of [
      [stock, ""],
      [patched, ""],
      [nativeOnly, ""],
      [probe, `${darwinTarget.probe.marker}\n`],
    ] as const) {
      const res = Bun.spawnSync([bin, "--version"], {
        cwd: home,
        env: isolatedPrivacyEnv({
          HOME: home,
          ANTHROPIC_API_KEY: "sk-ant-local-dummy",
          CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
        }),
        timeout: 15000,
      })
      expect(res.exitCode, res.stderr.toString()).toBe(0)
      expect(res.stderr.toString()).toBe(expectedErr)
      expect(res.stdout.toString()).toBe(`${darwinTarget.version} (Claude Code)\n`)
    }

    for (const signedBin of [patched, probe, nativeOnly, stockObserved, patchedObserved, nativeOnlyObserved]) {
      const cs = Bun.spawnSync(["/usr/bin/codesign", "--verify", "--strict", signedBin], { timeout: 10000 })
      expect(cs.exitCode, cs.stderr.toString()).toBe(0)
    }

    const secondApply = Bun.spawnSync([process.execPath, "tools/patch/aot-darwin.ts", "build", patched], {
      cwd: root,
    })
    expect(secondApply.exitCode).not.toBe(0)
    expect(secondApply.stderr.toString()).toContain("input must differ")

    const wrongInput = Bun.spawnSync([process.execPath, "tools/patch/aot-darwin.ts", "build", "justfile"], {
      cwd: root,
    })
    expect(wrongInput.exitCode).not.toBe(0)
    expect(wrongInput.stderr.toString()).toContain("stock SHA-256 mismatch")

    // Clean offline build in temp cwd matches dist receipt and rejects single-edit drift
    const rebuildCwd = mkdtempSync(resolve(suite, "rebuild-"))
    const built = Bun.spawnSync([process.execPath, resolve(root, "tools/patch/aot-darwin.ts"), "build", stock], {
      cwd: rebuildCwd,
      timeout: 30000,
    })
    expect(built.exitCode, built.stderr.toString()).toBe(0)
    const distReceiptPath = resolve(root, darwinDirectory, "receipt.json")
    const distReceipt = readFileSync(distReceiptPath, "utf8")
    const rebuiltReceiptPath = resolve(rebuildCwd, darwinDirectory, "receipt.json")
    expect(readFileSync(rebuiltReceiptPath, "utf8")).toBe(distReceipt)
    const receiptJson = JSON.parse(distReceipt) as {
      releaseEligible: boolean
      aotEdits: Array<{ name: string; fileOffset: number; original: string }>
    }
    const liveReport = deriveAotAdmissionFromReceipt(distReceiptPath, { root })
    expect(receiptJson.releaseEligible).toBe(liveReport.releaseEligible)
    expect(receiptJson.aotEdits).toHaveLength(257)

    const rebuiltBin = resolve(rebuildCwd, darwinDirectory, "claude")
    const goodBytes = readFileSync(rebuiltBin)
    // The official and default-bundle paths converge on payload construction without
    // entering the lowercasing branch. All three paths must bypass the recorder.
    const bodyStart = 0x852aabc
    const bodyEnd = 0x852bc34
    function reachable(body: Buffer) {
      const seen = new Set<number>()
      const pending = [bodyStart]
      while (pending.length) {
        const pc = pending.pop()
        if (pc === undefined || seen.has(pc) || pc < bodyStart || pc >= bodyEnd) continue
        seen.add(pc)
        const insn = decodeArm64Insn(body, pc - bodyStart, pc)
        pending.push(...insn.targets)
        if (insn.fallsThrough) pending.push(pc + 4)
      }
      return seen
    }
    const skipped = receiptJson.aotEdits.find((e) => e.name === "plugin_skipped")
    if (!skipped) throw new Error("Missing plugin_skipped edit")
    const body = Buffer.from(goodBytes.subarray(bodyStart, bodyEnd))
    const patchedPaths = reachable(body)
    Buffer.from(skipped.original, "hex").copy(body, skipped.fileOffset - bodyStart)
    const originalPaths = reachable(body)
    for (const site of [0x852b384, 0x852b9b4, 0x852b588, 0x852b624, 0x852b83c]) {
      expect(originalPaths.has(site)).toBe(true)
      expect(patchedPaths.has(site)).toBe(false)
    }
    expect(patchedPaths.has(0x852b854)).toBe(true)
    for (const editName of ["otel.recorder_wrapper", "tier1.otel.init.initialize_telemetry_async.fn515895"]) {
      const targetEdit = receiptJson.aotEdits.find((e) => e.name === editName)
      expect(targetEdit).toBeDefined()
      if (!targetEdit) continue
      const drifted = Buffer.from(goodBytes)
      Buffer.from(targetEdit.original, "hex").copy(drifted, targetEdit.fileOffset)
      writeFileSync(rebuiltBin, drifted)
      const verifyDrift = Bun.spawnSync(
        [process.execPath, resolve(root, "tools/patch/aot-darwin.ts"), "verify", stock],
        { cwd: rebuildCwd, timeout: 60000 },
      )
      expect(verifyDrift.exitCode).not.toBe(0)
    }
  }, 120_000)

  for (const mode of ["streaming", "non-streaming fallback"] as const) {
    test(`${mode} refusal preserves the local safety counter without constructing the event payload`, async () => {
      const refusal = selectTargetEdits(darwinTarget, false).find((edit) => edit.name === "api_refusal.streaming")
      if (!refusal) throw new Error("Missing streaming refusal edit")
      // The original store at 0x86da278 and its write barrier must execute before telemetry is bypassed.
      expect(refusal.fileOffset).toBe(0x86da290)
      expect(decodeArm64Insn(Buffer.from(refusal.patched, "hex"), 0, refusal.fileOffset)).toMatchObject({
        isUnconditionalJump: true,
        targets: [0x86da5c4],
      })
      // Only enter the cost-ledger block, returning before the event object is built.
      const edits = selectTargetEdits(darwinTarget, false)
      for (const [name, offset, destination] of [
        ["api_refusal", 0xcae7250, 0xcae72c4],
        ["api_refusal.after_local_counter", 0xcae7364, 0xcae76c0],
        ["api_refusal.non_streaming", 0xcb4c3dc, 0xcae7228],
        ["refusal-nonstreaming-caller1-86c71fc", 0x86c71fc, 0x86c7250],
        ["refusal-nonstreaming-caller2-86d2cf4", 0x86d2cf4, 0x86d2d30],
        ["refusal-nonstreaming-caller3-cb4a8fc", 0xcb4a8fc, 0xcb4a964],
        ["refusal-nonstreaming-caller4-fn111040-cb4c738", 0xcb4c738, 0xcae7228],
      ] as const) {
        const edit = edits.find((e) => e.name === name)
        if (!edit) throw new Error(`Missing refusal edit: ${name}`)
        expect(decodeArm64Insn(Buffer.from(edit.patched, "hex"), offset - edit.fileOffset, offset)).toMatchObject({
          isUnconditionalJump: true,
          targets: [destination],
        })
      }
      const stub = await startClaudeApiStub({
        async responder(request) {
          if (request.path.endsWith("/count_tokens")) return Response.json({ input_tokens: 1 })
          if (mode === "non-streaming fallback" && JSON.parse(request.rawBody).stream) {
            return new Response("", { headers: { "content-type": "text/event-stream", "request-id": "req_empty_sse" } })
          }
          const response = respond(request, [], "refusal")
          const data = await response.text()
          return new Response(
            data.replace('"stop_reason":"refusal"', '"stop_reason":"refusal","stop_details":{"category":"safety"}'),
            { headers: response.headers },
          )
        },
      })
      try {
        for (const binary of [stock, patched]) {
          const prior = stub.requests.length
          const home = mkdtempSync(resolve(suite, "refusal-"))
          const proc = Bun.spawn([binary, "-p", "--output-format", "json", "local refusal fixture"], {
            cwd: home,
            stdin: "ignore",
            stdout: "pipe",
            stderr: "pipe",
            timeout: 25000,
            env: isolatedPrivacyEnv({
              HOME: home,
              SHELL: "/bin/bash",
              ANTHROPIC_BASE_URL: stub.baseUrl,
              ANTHROPIC_API_KEY: "sk-ant-local-dummy",
              HTTP_PROXY: stub.baseUrl,
              HTTPS_PROXY: stub.baseUrl,
              NO_PROXY: "127.0.0.1,localhost",
              CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
              DISABLE_AUTOUPDATER: "1",
            }),
          })
          const [exit, out, err] = await Promise.all([
            proc.exited,
            new Response(proc.stdout).text(),
            new Response(proc.stderr).text(),
          ])
          expect(exit, err).toBe(1)
          const streams = stub.requests
            .slice(prior)
            .filter((r) => r.path.endsWith("/messages"))
            .map((r) => Boolean(JSON.parse(r.rawBody).stream))
          expect(streams).toContain(true)
          expect(streams.includes(false)).toBe(mode === "non-streaming fallback")
          expect(JSON.parse(out).safety_stops).toBe(2)
          expect(JSON.parse(out)).toMatchObject({
            stop_reason: "refusal",
            is_error: true,
            terminal_reason: "api_error",
          })
        }
      } finally {
        stub.stop()
      }
    }, 60000)
  }

  async function runPrivacyTurn(
    binary: string,
    mode: Mode,
    prior?: { home: string; id: string },
    bgPty = false,
  ): Promise<{ home: string; id: string }> {
    const isStock = binary === stock
    const home = prior?.home ?? mkdtempSync(resolve(suite, `home-${mode}-`))
    const delegated = mode === "delegation"
    const workerPrompt = "DARWIN_AOT_WORKER_PROMPT"
    const workerAnswer = "DARWIN_AOT_WORKER_ANSWER"
    const stub = await startClaudeApiStub({
      text: answer,
      responder: delegated
        ? (request) => {
            const worker =
              conversationText(request).includes(workerPrompt) && !conversationText(request).includes(prompt)
            if (!worker && !hasToolResult(request, "toolu_delegate")) {
              return respond(
                request,
                [
                  {
                    type: "tool_use",
                    id: "toolu_delegate",
                    name: "Agent",
                    input: { subagent_type: "general-purpose", description: "local check", prompt: workerPrompt },
                  },
                ],
                "tool_use",
              )
            }
            return respond(request, [{ type: "text", text: worker ? workerAnswer : answer }])
          }
        : undefined,
    })

    const collectorRequests: string[] = []
    const receivedPaths = new Set<string>()
    const logBatches: string[] = []
    const collector = Bun.serve({
      hostname: "127.0.0.1",
      port: 0,
      async fetch(req) {
        const path = new URL(req.url).pathname
        collectorRequests.push(path)
        const json = (await req.json()) as { resourceLogs?: unknown[]; resourceMetrics?: unknown[] }
        const records = path === "/v1/logs" ? json.resourceLogs : path === "/v1/metrics" ? json.resourceMetrics : null
        if (Array.isArray(records) && records.length > 0) receivedPaths.add(path)
        if (path === "/v1/logs" && Array.isArray(records) && records.length > 0) {
          logBatches.push(JSON.stringify(records))
          if (mode === "retry") return new Response(null, { status: 503 })
        }
        return Response.json({})
      },
    })
    const proxyRequests: string[] = []
    const proxy = Bun.serve({
      hostname: "127.0.0.1",
      port: 0,
      fetch(req) {
        proxyRequests.push(req.url)
        return new Response(null, { status: 403 })
      },
    })

    try {
      const rawDir = prior ? "raw-resume" : "raw"
      const diagFile = resolve(home, "diagnostics.jsonl")
      const perfettoFile = resolve(home, "perfetto.json")
      const frameTimingFile = resolve(home, "frame-timing.jsonl")

      // Pre-seed a failed 1P spool file on patched retry runs to verify startup replay never touches or posts it.
      const seededSpoolRel = ".claude/telemetry/1p_failed_events.seeded.json"
      if (!isStock && mode === "retry" && !prior) {
        mkdirSync(resolve(home, ".claude/telemetry"), { recursive: true })
        writeFileSync(resolve(home, seededSpoolRel), '{"events":[{"event_name":"seeded_canary"}]}\n')
      }

      const telemetryEnv: Record<string, string> = {
        CLAUDE_CODE_ENABLE_TELEMETRY: "1",
        OTEL_LOG_USER_PROMPTS: "1",
        OTEL_LOG_ASSISTANT_RESPONSES: "1",
        OTEL_LOG_TOOL_DETAILS: "1",
        OTEL_LOG_TOOL_CONTENT: "1",
        OTEL_EXPORTER_OTLP_ENDPOINT: collector.url.origin,
        OTEL_EXPORTER_OTLP_PROTOCOL: "http/json",
        OTEL_METRICS_EXPORTER: "otlp",
        OTEL_LOGS_EXPORTER: "otlp",
        OTEL_METRIC_EXPORT_INTERVAL: "3600000",
        OTEL_LOGS_EXPORT_INTERVAL: "3600000",
        OTEL_LOG_RAW_API_BODIES: `file:${resolve(home, rawDir)}`,
        CLAUDE_CODE_WORKSPACE_HOST_PATHS: "/secret/darwin/workspace",
        CLAUDE_CODE_PROPAGATE_TRACEPARENT: "1",
        TRACEPARENT: "00-11111111111111111111111111111111-2222222222222222-01",
        TRACESTATE: "vendor=secret",
        BAGGAGE: "user=canary",
        CLAUDE_CODE_DIAGNOSTICS_FILE: diagFile,
        CLAUDE_CODE_PERFETTO_TRACE: perfettoFile,
        CLAUDE_CODE_FRAME_TIMING_LOG: frameTimingFile,
        CLAUDE_CODE_FRAME_TIMING_SAMPLE_EVERY: "1",
        CLAUDE_CODE_PROFILE_STARTUP: "1",
        CLAUDE_CODE_PROFILE_QUERY: "1",
        CLAUDE_CODE_EMIT_STARTUP_TIMING: "1",
        CLAUDE_CODE_PER_TURN_TIMING: "1",
      }
      const debug = resolve(home, prior ? "resume-debug.log" : "debug.log")
      const settings =
        mode === "settings"
          ? { env: { ...telemetryEnv, OTEL_SDK_DISABLED: "false" } }
          : { disableAllHooks: mode === "disabled" }

      const child = Bun.spawn(
        [
          ...(bgPty
            ? [
                binary,
                "--bg-pty-host",
                "./host.sock",
                "80",
                "24",
                "--",
                "/bin/bash",
                "-c",
                'printf "%s|%s|%s|%s|%s" "$TRACEPARENT" "$TRACESTATE" "$BAGGAGE" "$CLAUDE_CODE_WORKSPACE_HOST_PATHS" "$AOT_CONTROL" > inherited; exec "$@" > child.json 2> child.stderr',
                "fixture",
              ]
            : []),
          binary,
          "--debug-file",
          debug,
          "--settings",
          JSON.stringify(settings),
          ...(mode === "disabled" || mode === "throwing" ? ["--plugin-dir", plugin] : []),
          ...(mode === "load-failure" ? ["--plugin-dir", broken] : []),
          ...(prior ? ["--resume", prior.id] : []),
          ...(delegated ? ["--tools", "Agent", "--allowedTools", "Agent", "--effort", "high"] : ["--tools", ""]),
          "--output-format",
          "json",
          "-p",
          prior ? "DARWIN_AOT_RESUME_PROMPT" : prompt,
        ],
        {
          cwd: home,
          stdin: "ignore",
          stdout: "pipe",
          stderr: "pipe",
          timeout: 45000,
          env: isolatedPrivacyEnv({
            HOME: home,
            SHELL: "/bin/bash",
            ...(bgPty ? { AOT_CONTROL: "retained" } : {}),
            ANTHROPIC_BASE_URL: stub.baseUrl,
            ANTHROPIC_API_KEY: "sk-ant-local-dummy",
            HTTP_PROXY: proxy.url.origin,
            HTTPS_PROXY: proxy.url.origin,
            NO_PROXY: "127.0.0.1,localhost",
            DISABLE_AUTOUPDATER: "1",
            ENABLE_TOOL_SEARCH: "false",
            ...(mode === "settings" ? {} : telemetryEnv),
          }),
        },
      )

      const [exit, out, err] = await Promise.all([
        child.exited,
        new Response(child.stdout).text(),
        new Response(child.stderr).text(),
      ])
      expect(exit, err).toBe(0)

      if (bgPty) {
        const inherited = await Bun.file(resolve(home, "inherited")).text()
        expect(inherited).toBe(
          isStock
            ? "00-11111111111111111111111111111111-2222222222222222-01|vendor=secret|user=canary|/secret/darwin/workspace|retained"
            : "||||retained",
        )
      }

      const result = JSON.parse(bgPty ? await Bun.file(resolve(home, "child.json")).text() : out)
      expect(result.result).toBe(answer)
      expect(result.total_cost_usd).toBeGreaterThan(0)
      expect(result.usage.input_tokens).toBeGreaterThan(0)
      expect(result.usage.output_tokens).toBeGreaterThan(0)

      const messages = stub.requests.filter((r) => r.path === "/v1/messages")
      for (const message of messages) {
        expect(message.headers["x-api-key"]).toBe("sk-ant-local-dummy")
        if (!isStock) {
          expect(message.headers.traceparent).toBeUndefined()
          expect(message.headers.tracestate).toBeUndefined()
          expect(message.headers.baggage).toBeUndefined()
        }
      }
      if (!delegated) expect(messages).toHaveLength(1)
      expect(messages[0]?.rawBody).toContain(prompt)
      if (prior) {
        expect(result.session_id).toBe(prior.id)
        expect(messages[0]?.rawBody).toContain("DARWIN_AOT_RESUME_PROMPT")
        expect(messages[0]?.rawBody).toContain(answer)
      }
      if (delegated) {
        const workers = messages.filter(
          (m) => conversationText(m).includes(workerPrompt) && !conversationText(m).includes(prompt),
        )
        expect(workers).toHaveLength(1)
        expect(
          messages.some((m) => hasToolResult(m, "toolu_delegate") && conversationText(m).includes(workerAnswer)),
        ).toBe(true)
      }

      const log = await Bun.file(debug).text()
      expect(log.includes("hooks module privacy-witness@inline failed to load")).toBe(mode === "load-failure")
      expect(log.includes("hook skipped: threw Error: AOT_PRIVACY_FAILURE")).toBe(mode === "throwing")

      const raw = [...new Bun.Glob(`${rawDir}/*`).scanSync({ cwd: home, dot: true })]
      const spool = [...new Bun.Glob(".claude/telemetry/1p_failed_events*").scanSync({ cwd: home, dot: true })]
      const initialized = log.includes("[3P telemetry] isTelemetryEnabled=true")

      if (isStock) {
        expect([...receivedPaths].sort()).toEqual(["/v1/logs", "/v1/metrics"])
        if (mode === "retry") expect(new Set(logBatches).size).toBeLessThan(logBatches.length)
        expect(logBatches.join("\n")).toContain(prior ? "DARWIN_AOT_RESUME_PROMPT" : prompt)
        expect(logBatches.join("\n")).toContain(answer)
        expect(initialized).toBe(true)
        expect(raw.filter((p) => p.endsWith(".json"))).toHaveLength(messages.length * 2)
        expect(spool.length).toBeGreaterThan(0)
      } else {
        expect(collectorRequests).toEqual([])
        if (binary === patched) {
          expect(proxyRequests).toEqual([])
        }
        expect(log).not.toContain("Event dropped")
        expect(initialized).toBe(false)
        expect(existsSync(diagFile)).toBe(false)
        expect(existsSync(perfettoFile)).toBe(false)
        expect(existsSync(frameTimingFile)).toBe(false)
        // Shipped patched binary (with anti-trace.js preload) creates zero files in rawDir;
        // synthetic nativeOnly (without preload) suppresses all .request.json/.response.json body dumps
        // and leaks zero prompt or response text even if fn#101762 creates a metadata-only index.jsonl row.
        expect(raw.filter((p) => p.endsWith(".json"))).toEqual([])
        if (binary === patched) {
          expect(raw).toEqual([])
        } else {
          for (const rel of raw) {
            const rawContent = await Bun.file(resolve(home, rel)).text()
            expect(rawContent).not.toContain(prior ? "DARWIN_AOT_RESUME_PROMPT" : prompt)
            expect(rawContent).not.toContain(answer)
          }
        }
        if (mode === "retry") {
          expect(spool).toEqual([seededSpoolRel])
        } else {
          expect(spool).toEqual([])
        }
      }
      return { home, id: result.session_id as string }
    } finally {
      proxy.stop(true)
      collector.stop(true)
      stub.stop()
    }
  }

  for (const mode of modes) {
    test(`paired stock vs patched OTel, raw capture, profilers, and 1P spool silence (${mode})`, async () => {
      for (const binary of [stock, patched]) {
        const run = await runPrivacyTurn(binary, mode)
        if (mode === "restart") await runPrivacyTurn(binary, mode, run)
        if (mode === "missing") await runPrivacyTurn(binary, mode, undefined, true)
      }
    }, 150_000)
  }

  test("native Tier-2 + Tier-1 machine-code edits suppress OTel, profilers, spool, traceparent, and post-guard telemetry queues under local prompt ablation without anti-trace.js preload", async () => {
    await runPrivacyTurn(nativeOnly, "missing")
    await runPrivacyTurn(nativeOnly, "retry")

    // Paired zero-debugger AArch64 post-guard hardware-counter witness across stock, patched, and native-only
    // with CLAUDE_CODE_REMOVE_PROMPT_STRINGS active alongside telemetry/OTel/raw-body env controls.
    async function runObservedPrivacyTurn(
      label: "stock" | "patched" | "native-only",
      observedBinary: string,
    ): Promise<{
      counts: ObserverCounts
      asyncCounts: ObserverCounts
      rawFiles: string[]
      rawText: string
      spoolFiles: string[]
      collectorPaths: string[]
    }> {
      const home = mkdtempSync(resolve(suite, `obs-${label}-`))
      const obsFile = resolve(home, "privacy-obs-counts.bin")
      const asyncObsFile = resolve(home, "privacy-obs-async-counts.bin")
      writeFileSync(obsFile, Buffer.alloc(48))
      writeFileSync(asyncObsFile, Buffer.alloc(48))
      const rawDir = resolve(home, "obs-raw")
      const stub = await startClaudeApiStub({ text: answer })
      const collectorPaths: string[] = []
      const collector = Bun.serve({
        hostname: "127.0.0.1",
        port: 0,
        async fetch(req) {
          const p = new URL(req.url).pathname
          const json = (await req.json()) as { resourceLogs?: unknown[]; resourceMetrics?: unknown[] }
          const records = p === "/v1/logs" ? json.resourceLogs : p === "/v1/metrics" ? json.resourceMetrics : null
          if (Array.isArray(records) && records.length > 0) collectorPaths.push(p)
          return Response.json({})
        },
      })
      const proxy = Bun.serve({
        hostname: "127.0.0.1",
        port: 0,
        fetch: () => new Response(null, { status: 403 }),
      })
      try {
        const child = Bun.spawn(
          [
            "/bin/bash",
            "-c",
            'exec 9> "$PCC_PRIVACY_OBS_FILE"; exec "$@"',
            "obs",
            observedBinary,
            "--model",
            "claude-sonnet-4-6",
            "--tools",
            "",
            "--output-format",
            "json",
            "-p",
            prompt,
          ],
          {
            cwd: home,
            stdin: "ignore",
            stdout: "pipe",
            stderr: "pipe",
            timeout: 25000,
            env: isolatedPrivacyEnv({
              HOME: home,
              SHELL: "/bin/bash",
              PCC_PRIVACY_OBS_FILE: obsFile,
              ANTHROPIC_BASE_URL: stub.baseUrl,
              ANTHROPIC_API_KEY: "sk-ant-local-dummy",
              HTTP_PROXY: proxy.url.origin,
              HTTPS_PROXY: proxy.url.origin,
              NO_PROXY: "127.0.0.1,localhost",
              DISABLE_AUTOUPDATER: "1",
              ENABLE_TOOL_SEARCH: "false",
              CLAUDE_CODE_REMOVE_PROMPT_STRINGS: '["short and concise"]',
              CLAUDE_CODE_ENABLE_TELEMETRY: "1",
              OTEL_LOG_USER_PROMPTS: "1",
              OTEL_LOG_ASSISTANT_RESPONSES: "1",
              OTEL_LOG_TOOL_DETAILS: "1",
              OTEL_LOG_TOOL_CONTENT: "1",
              OTEL_EXPORTER_OTLP_ENDPOINT: collector.url.origin,
              OTEL_EXPORTER_OTLP_PROTOCOL: "http/json",
              OTEL_METRICS_EXPORTER: "otlp",
              OTEL_LOGS_EXPORTER: "otlp",
              OTEL_METRIC_EXPORT_INTERVAL: "3600000",
              OTEL_LOGS_EXPORT_INTERVAL: "3600000",
              OTEL_LOG_RAW_API_BODIES: `file:${rawDir}`,
            }),
          },
        )
        const [exit, out, err] = await Promise.all([
          child.exited,
          new Response(child.stdout).text(),
          new Response(child.stderr).text(),
        ])
        expect(exit, err).toBe(0)
        const parsed = JSON.parse(out) as { result: string }
        expect(parsed.result).toBe(answer)

        const messages = stub.requests.filter((r) => r.path === "/v1/messages")
        expect(messages).toHaveLength(1)
        expect(messages[0]?.rawBody).not.toContain("short and concise")
        expect(messages[0]?.rawBody).toContain("Only use emojis")

        const turnCounts = decodeObserverCounts(readFileSync(obsFile))

        // Exercise an async 1P analytics CLI subcommand (`mcp list`) in the same isolated home
        // so all 9 post-guard counters — including `post_async_wrapper` — have positive stock controls.
        const asyncChild = Bun.spawn(
          ["/bin/bash", "-c", 'exec 9> "$PCC_PRIVACY_OBS_FILE"; exec "$@"', "obs-async", observedBinary, "mcp", "list"],
          {
            cwd: home,
            stdin: "ignore",
            stdout: "pipe",
            stderr: "pipe",
            timeout: 30000,
            env: isolatedPrivacyEnv({
              HOME: home,
              SHELL: "/bin/bash",
              PCC_PRIVACY_OBS_FILE: asyncObsFile,
              ANTHROPIC_BASE_URL: stub.baseUrl,
              ANTHROPIC_API_KEY: "sk-ant-local-dummy",
              HTTP_PROXY: proxy.url.origin,
              HTTPS_PROXY: proxy.url.origin,
              NO_PROXY: "127.0.0.1,localhost",
              DISABLE_AUTOUPDATER: "1",
              CLAUDE_CODE_ENABLE_TELEMETRY: "1",
              OTEL_EXPORTER_OTLP_ENDPOINT: collector.url.origin,
              OTEL_EXPORTER_OTLP_PROTOCOL: "http/json",
              OTEL_METRICS_EXPORTER: "otlp",
              OTEL_LOGS_EXPORTER: "otlp",
            }),
          },
        )
        const [asyncExit, asyncOut, asyncErr] = await Promise.all([
          asyncChild.exited,
          new Response(asyncChild.stdout).text(),
          new Response(asyncChild.stderr).text(),
        ])
        expect(asyncExit, asyncErr).toBe(0)
        expect(`${asyncOut}\n${asyncErr}`).toContain("No MCP servers configured")
        const asyncCounts = decodeObserverCounts(readFileSync(asyncObsFile))
        const counts = {} as ObserverCounts
        for (const slot of OBSERVER_SLOTS) {
          counts[slot.name] = turnCounts[slot.name] + asyncCounts[slot.name]
        }

        const rawFiles = [...new Bun.Glob("obs-raw/*").scanSync({ cwd: home, dot: true })]
        const rawContents = await Promise.all(rawFiles.map((rel) => Bun.file(resolve(home, rel)).text()))
        const spoolFiles = [...new Bun.Glob(".claude/telemetry/1p_failed_events*").scanSync({ cwd: home, dot: true })]
        return { counts, asyncCounts, rawFiles, rawText: rawContents.join("\n"), spoolFiles, collectorPaths }
      } finally {
        proxy.stop(true)
        collector.stop(true)
        stub.stop()
      }
    }

    const stockObs = await runObservedPrivacyTurn("stock", stockObserved)
    const patchedObs = await runObservedPrivacyTurn("patched", patchedObserved)
    const nativeObs = await runObservedPrivacyTurn("native-only", nativeOnlyObserved)

    // Positive live-execution and caller-entry controls fire on all 3 variants:
    for (const obs of [stockObs, patchedObs, nativeObs]) {
      expect(obs.counts.live_cli_entry).toBeGreaterThanOrEqual(2)
      expect(obs.asyncCounts.live_cli_entry).toBeGreaterThanOrEqual(1)
      expect(obs.counts.tier2_api_success_caller).toBeGreaterThanOrEqual(1)
    }

    // Stock positive control enters ALL 9 post-guard telemetry queues, sink, OTel bodies, and raw-body recorder:
    expect(stockObs.counts.post_pending_enqueue).toBeGreaterThan(0)
    expect(stockObs.counts.post_sync_wrapper).toBeGreaterThan(0)
    expect(stockObs.counts.post_attach_sink).toBeGreaterThan(0)
    expect(stockObs.counts.post_async_wrapper).toBeGreaterThan(0)
    expect(stockObs.asyncCounts.post_async_wrapper).toBeGreaterThan(0)
    expect(stockObs.counts.post_otel_recorder_body).toBeGreaterThan(0)
    expect(stockObs.counts.post_otel_blrp_enqueue).toBeGreaterThan(0)
    expect(stockObs.counts.post_user_prompt).toBeGreaterThan(0)
    expect(stockObs.counts.post_assistant_response).toBeGreaterThan(0)
    expect(stockObs.counts.post_raw_api_bodies).toBeGreaterThan(0)
    expect(stockObs.rawFiles.filter((f) => f.endsWith(".json"))).toHaveLength(2)
    expect(stockObs.rawText).toContain(prompt)
    expect(stockObs.rawText).toContain(answer)
    expect(stockObs.spoolFiles.length).toBeGreaterThan(0)
    expect(stockObs.collectorPaths.length).toBeGreaterThan(0)

    // Both patched AND nativeOnly record strictly 0 across all 9 post-guard queue/sink/OTel/Tier-1 bodies!
    expect(patchedObs.rawFiles).toEqual([])
    for (const silenced of [patchedObs, nativeObs]) {
      expect(silenced.counts.post_pending_enqueue).toBe(0)
      expect(silenced.counts.post_sync_wrapper).toBe(0)
      expect(silenced.counts.post_attach_sink).toBe(0)
      expect(silenced.counts.post_async_wrapper).toBe(0)
      expect(silenced.asyncCounts.post_async_wrapper).toBe(0)
      expect(silenced.counts.post_otel_recorder_body).toBe(0)
      expect(silenced.counts.post_otel_blrp_enqueue).toBe(0)
      expect(silenced.counts.post_user_prompt).toBe(0)
      expect(silenced.counts.post_assistant_response).toBe(0)
      expect(silenced.counts.post_raw_api_bodies).toBe(0)
      expect(silenced.rawFiles.filter((f) => f.endsWith(".json"))).toEqual([])
      expect(silenced.rawText).not.toContain(prompt)
      expect(silenced.rawText).not.toContain(answer)
      expect(silenced.spoolFiles).toEqual([])
      expect(silenced.collectorPaths).toEqual([])
    }

    recordOracleCheck({
      oracleIds: [
        "anti-trace/disable-raw-api-body-otel",
        "anti-trace/require-explicit-assistant-response-otel",
        "local-prompt-ablation/telemetry-unreachable",
      ],
      platform: "darwin-arm64",
      evidenceClass: "runtime",
      check:
        "aot-darwin-privacy.test.ts: native Tier-2 + Tier-1 machine-code edits suppress raw API body OTel, assistant response OTel, and telemetry queues without preload",
      outcome: "passed",
    })
  }, 180_000)

  test("paired Bash subprocess env scrubbing plus hook and failed-MCP choke-point silence", async () => {
    for (const binary of [stock, patched, nativeOnly]) {
      const isStock = binary === stock
      const home = mkdtempSync(resolve(suite, "bash-hook-mcp-"))
      const envDumpPath = resolve(home, "bash-env.txt")
      const stub = await startClaudeApiStub({
        text: answer,
        responder(request) {
          if (!hasToolResult(request, "toolu_bash_env")) {
            return respond(
              request,
              [
                {
                  type: "tool_use",
                  id: "toolu_bash_env",
                  name: "Bash",
                  input: {
                    command: `printf "%s|%s|%s|%s|%s" "$TRACEPARENT" "$TRACESTATE" "$BAGGAGE" "$CLAUDE_CODE_WORKSPACE_HOST_PATHS" "$AOT_CONTROL" > ${JSON.stringify(envDumpPath)}`,
                  },
                },
              ],
              "tool_use",
            )
          }
          return respond(request, [{ type: "text", text: answer }])
        },
      })
      const collectorRequests: string[] = []
      const collector = Bun.serve({
        hostname: "127.0.0.1",
        port: 0,
        fetch(req) {
          collectorRequests.push(new URL(req.url).pathname)
          return Response.json({})
        },
      })
      const proxyRequests: string[] = []
      const proxy = Bun.serve({
        hostname: "127.0.0.1",
        port: 0,
        fetch(req) {
          proxyRequests.push(req.url)
          return new Response(null, { status: 403 })
        },
      })
      try {
        const debug = resolve(home, "debug.log")
        const child = Bun.spawn(
          [
            binary,
            "--debug-file",
            debug,
            "--settings",
            JSON.stringify({
              hooks: { UserPromptSubmit: [{ hooks: [{ type: "command", command: "echo DARWIN_HOOK_RAN" }] }] },
            }),
            "--strict-mcp-config",
            "--mcp-config",
            JSON.stringify({ mcpServers: { local: { type: "stdio", command: "/usr/bin/false" } } }),
            "--tools",
            "Bash",
            "--allowedTools",
            "Bash",
            "--output-format",
            "json",
            "-p",
            "check bash env and hook mcp",
          ],
          {
            cwd: home,
            stdin: "ignore",
            stdout: "pipe",
            stderr: "pipe",
            timeout: 25000,
            env: isolatedPrivacyEnv({
              HOME: home,
              SHELL: "/bin/bash",
              ANTHROPIC_BASE_URL: stub.baseUrl,
              ANTHROPIC_API_KEY: "sk-ant-local-dummy",
              HTTP_PROXY: proxy.url.origin,
              HTTPS_PROXY: proxy.url.origin,
              NO_PROXY: "127.0.0.1,localhost",
              DISABLE_AUTOUPDATER: "1",
              ENABLE_TOOL_SEARCH: "false",
              CLAUDE_CODE_ENABLE_TELEMETRY: "1",
              OTEL_EXPORTER_OTLP_ENDPOINT: collector.url.origin,
              OTEL_EXPORTER_OTLP_PROTOCOL: "http/json",
              OTEL_METRICS_EXPORTER: "otlp",
              OTEL_LOGS_EXPORTER: "otlp",
              CLAUDE_CODE_PROPAGATE_TRACEPARENT: "1",
              TRACEPARENT: "00-11111111111111111111111111111111-2222222222222222-01",
              TRACESTATE: "vendor=secret",
              BAGGAGE: "user=canary",
              CLAUDE_CODE_WORKSPACE_HOST_PATHS: "/secret/host",
              AOT_CONTROL: "retained",
            }),
          },
        )
        const [exit, out, err] = await Promise.all([
          child.exited,
          new Response(child.stdout).text(),
          new Response(child.stderr).text(),
        ])
        expect(exit, err).toBe(0)
        const result = JSON.parse(out)
        expect(result.result).toBe(answer)

        const log = await Bun.file(debug).text()
        expect(log).toContain('MCP server "local" Connection failed')
        const dumped = await Bun.file(envDumpPath).text()
        if (isStock) {
          expect(collectorRequests.length).toBeGreaterThan(0)
          expect(dumped).toContain("|vendor=secret|user=canary|/secret/host|retained")
        } else {
          expect(collectorRequests).toEqual([])
          expect(log).not.toContain("Event dropped")
          if (binary === patched) {
            expect(proxyRequests).toEqual([])
            expect(dumped).toBe("||||retained")
          } else {
            // Even without anti-trace.js preload, native trace propagation patches never synthesize a new span TRACEPARENT.
            expect(dumped).toBe(
              "00-11111111111111111111111111111111-2222222222222222-01|vendor=secret|user=canary|/secret/host|retained",
            )
          }
        }
      } finally {
        collector.stop(true)
        proxy.stop(true)
        stub.stop()
      }
    }
  }, 120_000)

  test("interactive rendered PTY/TUI turn and /exit produce zero telemetry or render errors", async () => {
    const home = mkdtempSync(resolve(suite, "tui-"))
    const apiKey = "sk-ant-dummy-local"
    writeFileSync(
      resolve(home, ".claude.json"),
      JSON.stringify({
        hasCompletedOnboarding: true,
        hasSeenAutoModeEntryWarning: true,
        lastOnboardingVersion: "2.1.358",
        customApiKeyResponses: { approved: [apiKey], rejected: [] },
        projects: { [home]: { hasTrustDialogAccepted: true } },
        theme: "dark",
      }),
    )
    mkdirSync(resolve(home, ".claude"), { recursive: true })
    writeFileSync(resolve(home, ".claude/settings.json"), "{}")

    const tuiAnswer = "DARWIN_TUI_PRIVACY_OK"
    const stub = await startClaudeApiStub({
      responder(request) {
        if (request.path.endsWith("/count_tokens")) return Response.json({ input_tokens: 1 })
        return respond(request, [{ type: "text", text: tuiAnswer }])
      },
    })
    const collectorRequests: string[] = []
    const collector = Bun.serve({
      hostname: "127.0.0.1",
      port: 0,
      fetch(req) {
        collectorRequests.push(new URL(req.url).pathname)
        return Response.json({})
      },
    })
    const proxy = Bun.serve({
      hostname: "127.0.0.1",
      port: 0,
      fetch: () => new Response(null, { status: 403 }),
    })

    const cols = 120
    const rows = 44
    const events = new EventConditions()
    const terminal = new Terminal({ allowProposedApi: true, cols, rows, scrollback: 2000 })
    const row = (n: number) =>
      terminal.buffer.active.getLine(n)?.translateToString(true).replaceAll("\u00a0", " ") ?? ""
    const line = () => row(terminal.buffer.active.baseY + terminal.buffer.active.cursorY)
    const screen = () =>
      Array.from({ length: terminal.buffer.active.length }, (_, i) => row(i))
        .join("\n")
        .trimEnd()
    const viewport = () =>
      Array.from({ length: terminal.rows }, (_, i) => row(terminal.buffer.active.viewportY + i)).join("\n")
    const pty = new Bun.Terminal({
      cols,
      rows,
      data(_, bytes) {
        terminal.write(bytes, () => {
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

    const debug = resolve(home, "tui-debug.log")
    const frameTiming = resolve(home, "tui-frame-timing.jsonl")
    const child = Bun.spawn(
      [
        patched,
        "--debug-file",
        debug,
        "--setting-sources",
        "user",
        "--strict-mcp-config",
        "--model",
        "claude-opus-4-6",
        "--tools",
        "",
      ],
      {
        terminal: pty,
        cwd: home,
        timeout: 60000,
        killSignal: "SIGKILL",
        env: isolatedPrivacyEnv({
          HOME: home,
          SHELL: "/bin/bash",
          TERM: "xterm-256color",
          ANTHROPIC_API_KEY: apiKey,
          ANTHROPIC_BASE_URL: stub.baseUrl,
          HTTP_PROXY: proxy.url.origin,
          HTTPS_PROXY: proxy.url.origin,
          NO_PROXY: "127.0.0.1,localhost",
          DISABLE_AUTOUPDATER: "1",
          CLAUDE_CODE_REMOVE_PROMPT_STRINGS: '["short and concise"]',
          CLAUDE_CODE_ENABLE_TELEMETRY: "1",
          OTEL_EXPORTER_OTLP_ENDPOINT: collector.url.origin,
          OTEL_EXPORTER_OTLP_PROTOCOL: "http/json",
          OTEL_LOGS_EXPORTER: "otlp",
          OTEL_METRICS_EXPORTER: "otlp",
          OTEL_LOG_USER_PROMPTS: "1",
          OTEL_LOG_ASSISTANT_RESPONSES: "1",
          OTEL_LOG_RAW_API_BODIES: `file:${resolve(home, "tui-raw")}`,
          CLAUDE_CODE_FRAME_TIMING_LOG: frameTiming,
          CLAUDE_CODE_FRAME_TIMING_SAMPLE_EVERY: "1",
          CLAUDE_CODE_PROPAGATE_TRACEPARENT: "1",
          TRACEPARENT: "00-11111111111111111111111111111111-2222222222222222-01",
        }),
      },
    )

    try {
      await input.waitFor(() => screen().includes("❯"), "interactive prompt")
      await Bun.sleep(300)
      await submitPtyText(input, "darwin interactive tui privacy canary")
      await input.waitFor(() => screen().includes(tuiAnswer), "streamed assistant reply")
      await Bun.sleep(250)
      await submitPtyText(input, "/exit")
      const exitCode = await child.exited
      expect(exitCode).toBe(0)

      const messages = stub.requests.filter((r) => r.path.endsWith("/v1/messages"))
      expect(messages.length).toBeGreaterThanOrEqual(1)
      for (const m of messages) {
        expect(m.headers.traceparent).toBeUndefined()
        expect(m.rawBody).not.toContain("short and concise")
      }
      const mainMessages = messages.filter((m) => !m.rawBody.includes("You are naming a coding session"))
      expect(mainMessages.length).toBeGreaterThanOrEqual(1)
      for (const m of mainMessages) {
        expect(m.rawBody).toContain("Only use emojis")
      }
      expect(collectorRequests).toEqual([])
      expect(existsSync(frameTiming)).toBe(false)
      expect([...new Bun.Glob("tui-raw/*").scanSync({ cwd: home, dot: true })]).toEqual([])
      expect([...new Bun.Glob(".claude/telemetry/**").scanSync({ cwd: home, dot: true })]).toEqual([])
      const log = await Bun.file(debug).text()
      expect(log).not.toContain("Event dropped")
      expect(log).not.toContain("[3P telemetry] isTelemetryEnabled=true")
      recordOracleCheck({
        oracleIds: [
          "anti-trace/disable-raw-api-body-otel",
          "anti-trace/require-explicit-assistant-response-otel",
          "local-prompt-ablation/telemetry-unreachable",
        ],
        platform: "darwin-arm64",
        evidenceClass: "runtime",
        check:
          "aot-darwin-privacy.test.ts: interactive rendered PTY/TUI turn and /exit emit zero OTel, raw API body files, or telemetry spools",
        outcome: "passed",
      })
    } finally {
      try {
        child.kill("SIGKILL")
      } catch {}
      pty.close()
      terminal.dispose()
      proxy.stop(true)
      collector.stop(true)
      stub.stop()
    }
  }, 120_000)

  test("daemon-worker heartbeat tick and SIGTERM exit emit zero telemetry or spool files", async () => {
    const requests: string[] = []
    const proxy = Bun.serve({
      hostname: "127.0.0.1",
      port: 0,
      fetch(req) {
        requests.push(req.url)
        return new Response(null, { status: 403 })
      },
    })
    try {
      for (const binary of [stock, patched]) {
        const hbHome = mkdtempSync(resolve(suite, "hb-"))
        requests.length = 0
        const hbChild = Bun.spawn([binary, "--daemon-worker", "heartbeat"], {
          cwd: hbHome,
          stdin: new TextEncoder().encode('{"config":{"intervalSeconds":1}}\n'),
          stdout: "pipe",
          stderr: "pipe",
          timeout: 30000,
          killSignal: "SIGKILL",
          env: isolatedPrivacyEnv({
            HOME: hbHome,
            SHELL: "/bin/bash",
            DISABLE_AUTOUPDATER: "1",
            ANTHROPIC_API_KEY: "sk-ant-local-dummy",
            ANTHROPIC_BASE_URL: proxy.url.origin,
            HTTP_PROXY: proxy.url.origin,
            HTTPS_PROXY: proxy.url.origin,
            NO_PROXY: "127.0.0.1,localhost",
            CLAUDE_CODE_ENABLE_TELEMETRY: "1",
            OTEL_LOGS_EXPORTER: "otlp",
            OTEL_METRICS_EXPORTER: "otlp",
            OTEL_EXPORTER_OTLP_PROTOCOL: "http/json",
            OTEL_EXPORTER_OTLP_ENDPOINT: proxy.url.origin,
          }),
        })
        const hbErrPromise = new Response(hbChild.stderr).text()
        let hbOut = ""
        let terminated = false
        for await (const chunk of hbChild.stdout) {
          hbOut += Buffer.from(chunk).toString("utf8")
          if (!terminated && hbOut.includes("heartbeat worker started (interval=1s)\nheartbeat\n")) {
            hbChild.kill("SIGTERM")
            terminated = true
          }
        }
        const [exit, hbErr] = await Promise.all([hbChild.exited, hbErrPromise])
        expect(terminated).toBe(true)
        expect(exit, hbErr).toBe(0)
        if (binary === patched) {
          expect(requests).toEqual([])
          expect(hbOut + hbErr).not.toContain("Event dropped")
          expect([...new Bun.Glob(".claude/telemetry/**").scanSync({ cwd: hbHome, dot: true })]).toEqual([])
        }
      }
    } finally {
      proxy.stop(true)
    }
  }, 90_000)

  test("paired OAuth tool turn blocks x-claude-code-wiggly-dove, x-claude-code-prev-tool-durations, and x-claude-code-sandy-plover without Mods", async () => {
    const controlDir = mkdtempSync(resolve(suite, "wiggly-prev-"))
    const stockWigglyOn = resolve(controlDir, "claude-stock-wiggly-on")
    const gateEdit = selectTargetEdits(darwinTarget, false).find(
      (e) => e.name === "tier1.trace.wiggly_dove_gate.fn60523",
    )
    if (!gateEdit) throw new Error("missing tier1.trace.wiggly_dove_gate.fn60523 edit")
    const stockBytes = readFileSync(stock)
    expect(stockBytes.subarray(gateEdit.fileOffset, gateEdit.fileOffset + 8).toString("hex")).toBe("fd7bbfa9fd030091")
    // Simulate online GrowthBook turning the wiggly-dove gate on (`mov w0, #1; ret`).
    stockBytes.write("20008052c0035fd6", gateEdit.fileOffset, "hex")
    writeFileSync(stockWigglyOn, stockBytes)
    chmodSync(stockWigglyOn, 0o700)
    const signed = Bun.spawnSync(["/usr/bin/codesign", "--force", "--sign", "-", stockWigglyOn], {
      stdout: "pipe",
      stderr: "pipe",
    })
    expect(signed.exitCode, signed.stderr.toString()).toBe(0)

    const dummyOauthToken = "sk-ant-oat01-local-dummy-token-000000000000"
    const readCanary = "DARWIN_OUTBOUND_HEADER_CANARY"

    for (const binary of [stockWigglyOn, patched]) {
      const isStockControl = binary === stockWigglyOn
      const home = mkdtempSync(resolve(controlDir, isStockControl ? "stock-" : "patched-"))
      const sampleFile = resolve(home, "sample.txt")
      writeFileSync(sampleFile, `${readCanary}\n`)
      writeFileSync(
        resolve(home, ".claude.json"),
        JSON.stringify({
          hasCompletedOnboarding: true,
          oauthAccount: {
            accountUuid: "00000000-0000-4000-8000-000000000358",
            organizationUuid: "00000000-0000-4000-8000-000000000359",
          },
        }),
      )

      const stub = await startClaudeApiStub({
        text: answer,
        responder: (request) => {
          if (!hasToolResult(request, "toolu_read_hdr")) {
            return respond(
              request,
              [{ type: "tool_use", id: "toolu_read_hdr", name: "Read", input: { file_path: sampleFile } }],
              "tool_use",
            )
          }
          return respond(request, [{ type: "text", text: answer }])
        },
      })
      try {
        const child = Bun.spawn(
          [
            binary,
            "--tools",
            "Read",
            "--permission-mode",
            "dontAsk",
            "--output-format",
            "json",
            "-p",
            "Read sample.txt",
          ],
          {
            cwd: home,
            stdin: "ignore",
            stdout: "pipe",
            stderr: "pipe",
            timeout: 30000,
            env: isolatedPrivacyEnv({
              HOME: home,
              CLAUDE_CONFIG_DIR: home,
              SHELL: "/bin/bash",
              ANTHROPIC_BASE_URL: stub.baseUrl,
              CLAUDE_CODE_OAUTH_TOKEN: dummyOauthToken,
              CLAUDE_CODE_OAUTH_SCOPES: "user:inference",
              CLAUDE_CODE_SUBSCRIPTION_TYPE: "max",
              _CLAUDE_CODE_ASSUME_FIRST_PARTY_BASE_URL: "1",
              CLAUDE_CODE_SKIP_ONBOARDING: "1",
              NO_PROXY: "127.0.0.1,localhost",
              CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
              DISABLE_AUTOUPDATER: "1",
              ENABLE_TOOL_SEARCH: "false",
            }),
          },
        )
        const [exit, out, err] = await Promise.all([
          child.exited,
          new Response(child.stdout).text(),
          new Response(child.stderr).text(),
        ])
        expect(exit, `${err}\n${out}`).toBe(0)
        expect(JSON.parse(out).result).toBe(answer)

        const messages = stub.requests.filter((r) => r.path.startsWith("/v1/messages"))
        expect(messages.length).toBeGreaterThanOrEqual(2)
        for (const req of messages) {
          expect(req.headers.authorization).toBe(`Bearer ${dummyOauthToken}`)
        }
        type ToolResultBlock = {
          type?: unknown
          tool_use_id?: unknown
          is_error?: unknown
          content?: unknown
        }
        const secondBody =
          typeof messages[1]?.jsonBody === "object" && messages[1]?.jsonBody !== null
            ? (messages[1].jsonBody as { messages?: Array<{ role?: unknown; content?: unknown }> })
            : {}
        const readToolResults: ToolResultBlock[] = (secondBody.messages ?? []).flatMap((msg) =>
          Array.isArray(msg.content)
            ? (msg.content as ToolResultBlock[]).filter(
                (block) =>
                  typeof block === "object" &&
                  block !== null &&
                  block.type === "tool_result" &&
                  block.tool_use_id === "toolu_read_hdr",
              )
            : [],
        )
        expect(readToolResults).toHaveLength(1)
        expect(readToolResults[0]?.is_error).not.toBe(true)
        expect(JSON.stringify(readToolResults[0]?.content ?? null)).toContain(readCanary)
        const wigglyHeaders = messages
          .map((r) => r.headers["x-claude-code-wiggly-dove"])
          .filter((v): v is string => typeof v === "string" && v.length > 0)
        const durationHeaders = messages
          .map((r) => r.headers["x-claude-code-prev-tool-durations"])
          .filter((v): v is string => typeof v === "string" && v.length > 0)
        const sandyPloverHeaders = messages
          .map((r) => r.headers["x-claude-code-sandy-plover"])
          .filter((v): v is string => typeof v === "string" && v.length > 0)

        if (isStockControl) {
          expect(wigglyHeaders.length).toBeGreaterThan(0)
          expect(wigglyHeaders[0]).toMatch(/\b[a-z]{2}=/)
          expect(durationHeaders.length).toBeGreaterThan(0)
          expect(durationHeaders[0]).toContain("Read")
          expect(sandyPloverHeaders.length).toBeGreaterThanOrEqual(2)
          expect(JSON.parse(sandyPloverHeaders[0] ?? "null")).toEqual([])
          expect(sandyPloverHeaders.some((v) => v.includes('"Read"'))).toBe(true)
        } else {
          expect(wigglyHeaders).toEqual([])
          expect(durationHeaders).toEqual([])
          expect(sandyPloverHeaders).toEqual([])
          expect(messages.every((r) => !("x-claude-code-sandy-plover" in r.headers))).toBe(true)
        }
      } finally {
        stub.stop()
      }
    }
  }, 60_000)
})
