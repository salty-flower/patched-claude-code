// Read-only structural audit of all 3,580 direct E8 -> 0x8e68732 analytics
// wrapper call sites and adjacent telemetry surfaces in the pinned Linux x64
// 2.1.347 AOT ELF. Never loads or executes target code; disassembles owning
// bodies via GNU objdump in a single pass.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { inputHash, stock } from "../patch/aot-linux"
import { parseImage } from "./aot/image"
import { check } from "./aot/streams"

const ANALYTICS_WRAPPER = 0x8e68732
const AOT_FILE_OFFSET = 0x51ca000
const INLINED_FEATURE_HELPERS = new Set([6553, 6556, 6557])

const GPR_LIST = [
  "rax",
  "rcx",
  "rdx",
  "rbx",
  "rsp",
  "rbp",
  "rsi",
  "rdi",
  "r8",
  "r9",
  "r10",
  "r11",
  "r12",
  "r13",
  "r14",
  "r15",
] as const
const GPR_INDEX = new Map<string, number>(GPR_LIST.map((r, i) => [r, i]))
const BIT = (r: string) => {
  const idx = GPR_INDEX.get(r)
  check(idx !== undefined, `unknown GPR ${r}`)
  return 1 << idx
}

function parseSignedInt(raw: string): number {
  const neg = raw.startsWith("-")
  const body = neg ? raw.slice(1) : raw
  const value =
    body.startsWith("0x") || body.startsWith("0X") ? Number.parseInt(body.slice(2), 16) : Number.parseInt(body, 10)
  return neg ? -value : value
}

const CALLER_SAVED_MASK =
  BIT("rax") | BIT("rcx") | BIT("rdx") | BIT("rsi") | BIT("rdi") | BIT("r8") | BIT("r9") | BIT("r10") | BIT("r11")
const CALLEE_SAVED_MASK = BIT("rbx") | BIT("rbp") | BIT("r12") | BIT("r13") | BIT("r14") | BIT("r15")
const GENERAL_CALL_ARG_MASK = BIT("rcx") | BIT("rdx") | BIT("rsi") | BIT("rdi") | BIT("r8") | BIT("r9") | BIT("r10")
const INFRA_REG_MASK = BIT("r13") | BIT("r14") | BIT("rbp") | BIT("rsp")

const REG_ALIAS: Record<string, string> = {
  rax: "rax",
  eax: "rax",
  ax: "rax",
  al: "rax",
  ah: "rax",
  rbx: "rbx",
  ebx: "rbx",
  bx: "rbx",
  bl: "rbx",
  bh: "rbx",
  rcx: "rcx",
  ecx: "rcx",
  cx: "rcx",
  cl: "rcx",
  ch: "rcx",
  rdx: "rdx",
  edx: "rdx",
  dx: "rdx",
  dl: "rdx",
  dh: "rdx",
  rsi: "rsi",
  esi: "rsi",
  si: "rsi",
  sil: "rsi",
  rdi: "rdi",
  edi: "rdi",
  di: "rdi",
  dil: "rdi",
  rbp: "rbp",
  ebp: "rbp",
  bp: "rbp",
  bpl: "rbp",
  rsp: "rsp",
  esp: "rsp",
  sp: "rsp",
  spl: "rsp",
  r8: "r8",
  r8d: "r8",
  r8w: "r8",
  r8b: "r8",
  r9: "r9",
  r9d: "r9",
  r9w: "r9",
  r9b: "r9",
  r10: "r10",
  r10d: "r10",
  r10w: "r10",
  r10b: "r10",
  r11: "r11",
  r11d: "r11",
  r11w: "r11",
  r11b: "r11",
  r12: "r12",
  r12d: "r12",
  r12w: "r12",
  r12b: "r12",
  r13: "r13",
  r13d: "r13",
  r13w: "r13",
  r13b: "r13",
  r14: "r14",
  r14d: "r14",
  r14w: "r14",
  r14b: "r14",
  r15: "r15",
  r15d: "r15",
  r15w: "r15",
  r15b: "r15",
}

const hex = (n: number) => `0x${n.toString(16)}`
const maskToRegs = (mask: number) => GPR_LIST.filter((_, i) => (mask & (1 << i)) !== 0)

type PatchEdit = {
  name: string
  offset: number
  original: string
  patched: string
}

type Insn = {
  pc: number
  len: number
  mnem: string
  callTarget: number | null
  branchTarget: number | null
  isUncondJmp: boolean
  isCondJmp: boolean
  isRet: boolean
  isIndirectJmp: boolean
  isIndirectCall: boolean
  useMask: number
  defMask: number
  stackReads: string[]
  stackWrites: string[]
  memWriteBase: string | null
  memWriteIsGlobal: boolean
  immLoad: { reg: string; imm: number } | null
  movRegs: { src: string; dst: string } | null
  stackLoad: { slot: string; dst: string } | null
  stackStore: { src: string | null; slot: string } | null
  undefLoadReg: string | null
}

type BasicBlock = {
  id: number
  startIdx: number
  endIdx: number
  succs: number[]
  preds: number[]
}

type StubCatalog = {
  allocators: Map<number, string>
  stringResolvers: Map<number, string>
  pureRuntimeStubs: Set<number>
  objectPutStubs: Set<number>
  getterStubs: Set<number>
  dynamicCallStubs: Set<number>
  raxReadingStubs: Set<number>
}

type SiteCategory =
  | "pure_body_entry_return"
  | "auto_constant_or_empty_sese"
  | "auto_single_block_sese_with_inputs"
  | "auto_multi_block_sese"
  | "blocked_by_handlers_only"
  | "blocked_by_getter_only"
  | "complex_interleaved_or_impure"
  | "complex_liveout_hazard"
  | "complex_non_sese_cfg"
  | "complex_external_or_param_arg"

export type SiteAudit = {
  pc: number
  bodyIdx: number
  functionId: number
  siteFunctionId: number | undefined
  eventName: string | null
  patched: boolean
  patchedKind: "entry_return" | "jump_skip" | null
  patchedEditNames: string[]
  argOrigin: "no_metadata" | "same_block_alloc" | "multi_block_alloc" | "helper_or_param"
  allocPc: number | null
  allocShapeId: number | null
  regionStart: number | null
  regionBytes: number | null
  category: SiteCategory
  strictAutoSafe: boolean
  relaxedAutoSafe: boolean
  emptyOrConstPayload: boolean
  hasPreAllocDeadInputs: boolean
  deadInputCount: number
  reasons: string[]
  inlinedFeatureHelper: boolean
  bodyPureStrict: boolean
  bodyPureReadOnly: boolean
  bodyHasHandlers: boolean
  bodyInClosureTable: boolean
  bodyCallsToWrapper: number
}

function parsePatchEdits(aotLinuxSource: string): PatchEdit[] {
  const edits: PatchEdit[] = []
  const re =
    /name:\s*"([^"]+)",\s*\n?\s*fileOffset:\s*(0x[0-9a-f]+|aotFileOffset\s*\+\s*0x[0-9a-f]+),\s*\n?\s*original:\s*"([0-9a-f]+)"(?:\.repeat\((\d+)\))?,\s*\n?\s*patched:\s*\n?\s*"([0-9a-f]+)"/g
  for (const m of aotLinuxSource.matchAll(re)) {
    const offset = m[2].startsWith("aotFileOffset")
      ? AOT_FILE_OFFSET + Number.parseInt(m[2].split("+")[1].trim(), 16)
      : Number.parseInt(m[2], 16)
    const original = m[4] ? m[3].repeat(Number.parseInt(m[4], 10)) : m[3]
    edits.push({ name: m[1], offset, original, patched: m[5] })
  }
  return edits
}

function discoverStubs(file: Buffer, codeStart: number, sharedEnd: number, funcEnd: number) {
  const allocators = new Map<number, string>()
  const stringResolvers = new Map<number, string>()
  const pureRuntimeStubs = new Set<number>()
  const objectPutStubs = new Set<number>()
  const getterStubs = new Set<number>()
  const dynamicCallStubs = new Set<number>()
  const raxReadingStubs = new Set<number>()
  const globalStubCalls = new Map<number, number>()
  const globalUserCalls = new Map<number, number>()
  const bfImms = new Map<number, { count: number; min: number; max: number }>()

  for (let pc = sharedEnd; pc + 5 <= funcEnd; pc++) {
    if (file[pc] !== 0xe8) continue
    const dst = pc + 5 + file.readInt32LE(pc + 1)
    if (dst >= codeStart && dst < sharedEnd) {
      globalStubCalls.set(dst, (globalStubCalls.get(dst) ?? 0) + 1)
      if (pc >= sharedEnd + 5 && file[pc - 5] === 0xbf) {
        const imm = file.readUInt32LE(pc - 4)
        const prev = bfImms.get(dst)
        if (prev) {
          prev.count++
          if (imm < prev.min) prev.min = imm
          if (imm > prev.max) prev.max = imm
        } else {
          bfImms.set(dst, { count: 1, min: imm, max: imm })
        }
      }
    } else if (dst >= sharedEnd && dst < funcEnd) {
      globalUserCalls.set(dst, (globalUserCalls.get(dst) ?? 0) + 1)
    }
  }

  const regByModRm = ["rax", "rcx", "rdx", "rbx", "rsp", "rbp", "rsi", "rdi"]
  const regExtByModRm = ["r8", "r9", "r10", "r11", "r12", "r13", "r14", "r15"]

  for (const stub of globalStubCalls.keys()) {
    const win = file.subarray(stub, Math.min(sharedEnd, stub + 64))
    if (
      (win[0] === 0x49 && win[1] === 0x85 && win[2] === 0x45) ||
      (win[0] === 0x48 && win[1] === 0x83 && win[2] === 0xf8) ||
      (win[0] === 0x44 && win[1] === 0x8b && (win[2] & 0xc7) === 0x00) ||
      (win[0] === 0x48 && win[1] === 0x8b && (win[2] & 0xc7) === 0x00) ||
      (win[0] === 0x48 && win[1] === 0x85 && win[2] === 0xc0)
    ) {
      raxReadingStubs.add(stub)
    }

    const allocSig = win.indexOf(Buffer.from("4d8b8db8230000", "hex"))
    if (allocSig >= 0 && allocSig <= 16) {
      let dstReg = "rsi"
      for (let i = allocSig; i + 4 <= win.length; i++) {
        if (
          (win[i] === 0x49 || win[i] === 0x4d) &&
          win[i + 1] === 0x8b &&
          (win[i + 2] & 0xc7) === 0x42 &&
          win[i + 3] === 0x18
        ) {
          const rIdx = (win[i + 2] >>> 3) & 7
          dstReg = win[i] === 0x4d ? regExtByModRm[rIdx] : regByModRm[rIdx]
          break
        }
      }
      allocators.set(stub, dstReg)
      pureRuntimeStubs.add(stub)
      continue
    }

    const strSig = win.indexOf(Buffer.from("00000600", "hex"))
    if (stub >= 0x89f9000 && stub < 0x89fc000 && strSig >= 0 && strSig <= 16) {
      let dstReg = "rdi"
      for (let i = strSig; i + 4 <= win.length; i++) {
        if (
          (win[i] === 0x4b || win[i] === 0x4f) &&
          win[i + 1] === 0x8d &&
          (win[i + 2] & 0xc7) === 0x04 &&
          win[i + 3] === 0xde
        ) {
          const rIdx = (win[i + 2] >>> 3) & 7
          dstReg = win[i] === 0x4f ? regExtByModRm[rIdx] : regByModRm[rIdx]
          break
        }
      }
      stringResolvers.set(stub, dstReg)
      pureRuntimeStubs.add(stub)
      continue
    }

    const bf = bfImms.get(stub)
    if (bf && bf.min >= 0x13e4000 && bf.max <= 0x1640000) {
      if (stub >= 0x8a7d000 && stub < 0x8a87000) getterStubs.add(stub)
      else if (stub >= 0x8a8e000 && stub < 0x8a97000) dynamicCallStubs.add(stub)
    }
  }

  for (const s of [
    0x89fdb0e, 0x89fd503, 0x89ff531, 0x8a00485, 0x8a05bbd, 0x8a05ccc, 0x8a05d81, 0x8c0999e, 0x89f9aae, 0x89f9b0c,
    0x89f9b3b, 0x89fa2d4, 0x89fa541,
  ]) {
    pureRuntimeStubs.add(s)
  }
  allocators.set(0x8ab6ed2, "rax")
  pureRuntimeStubs.add(0x8ab6ed2)

  for (const s of [0x8aa2026, 0x8aa23ca, 0x8a99f92, 0x8ab7829]) objectPutStubs.add(s)
  for (const s of [0x8a592fd, 0x8a59267, 0x8a5968a, 0x8a58177, 0x8a8feeb, 0x8a8f489, 0x8a8f9b5]) {
    dynamicCallStubs.add(s)
  }

  return {
    catalog: {
      allocators,
      stringResolvers,
      pureRuntimeStubs,
      objectPutStubs,
      getterStubs,
      dynamicCallStubs,
      raxReadingStubs,
    } satisfies StubCatalog,
    globalStubCalls,
    globalUserCalls,
  }
}

function splitOperands(ops: string): string[] {
  const result: string[] = []
  let depth = 0
  let cur = ""
  for (const ch of ops) {
    if (ch === "(") depth++
    else if (ch === ")") depth--
    else if (ch === "," && depth === 0) {
      result.push(cur.trim())
      cur = ""
      continue
    }
    cur += ch
  }
  if (cur.trim()) result.push(cur.trim())
  return result
}

function extractRegs(operand: string): string[] {
  const out: string[] = []
  for (const m of operand.matchAll(/%([a-z0-9]+)/g)) {
    const canon = REG_ALIAS[m[1]]
    if (canon) out.push(canon)
  }
  return out
}

function regsMask(regs: string[]): number {
  let m = 0
  for (const r of regs) m |= BIT(r)
  return m
}

function parseStackSlot(operand: string): string | null {
  const m = operand.match(/^(-?0x[0-9a-f]+|-?\d+)?\(%(rbp|rsp)\)$/)
  if (!m) return null
  const disp = m[1] ? parseSignedInt(m[1]) : 0
  return `${m[2]}${disp >= 0 ? "+" : ""}${disp}`
}

function parseMemBase(operand: string): string | null {
  const m = operand.match(/\(%([a-z0-9]+)(?:,|\))/)
  if (!m) return null
  return REG_ALIAS[m[1]] ?? m[1]
}

function parseInsn(pc: number, len: number, mnem: string, ops: string, file: Buffer, stubs: StubCatalog): Insn {
  let useMask = 0
  let defMask = 0
  const stackReads: string[] = []
  const stackWrites: string[] = []
  let memWriteBase: string | null = null
  let memWriteIsGlobal = false
  let callTarget: number | null = null
  let branchTarget: number | null = null
  let isUncondJmp = false
  let isCondJmp = false
  let isRet = false
  let isIndirectJmp = false
  let isIndirectCall = false
  let immLoad: { reg: string; imm: number } | null = null
  let movRegs: { src: string; dst: string } | null = null
  let stackLoad: { slot: string; dst: string } | null = null
  let stackStore: { src: string | null; slot: string } | null = null
  let undefLoadReg: string | null = null

  const cleanOps = ops.replace(/\s*#.*$/, "").trim()
  const parts = cleanOps ? splitOperands(cleanOps) : []

  if (mnem === "call" || mnem === "callq") {
    if (file[pc] === 0xe8 && len === 5) {
      callTarget = pc + 5 + file.readInt32LE(pc + 1)
    } else {
      isIndirectCall = true
      useMask |= regsMask(extractRegs(cleanOps))
    }
    const allocDst = callTarget !== null ? stubs.allocators.get(callTarget) : undefined
    const strDst = callTarget !== null ? stubs.stringResolvers.get(callTarget) : undefined
    if (allocDst !== undefined) {
      useMask |= BIT("rdi")
      defMask |= BIT(allocDst) | BIT("r9") | BIT("r10") | BIT("r11")
    } else if (strDst !== undefined) {
      useMask |= BIT("rdi")
      defMask |= BIT(strDst) | BIT("r11")
    } else if (callTarget === ANALYTICS_WRAPPER) {
      useMask |= BIT("rdi") | BIT("rsi")
      defMask |= CALLER_SAVED_MASK
    } else if (callTarget !== null && stubs.getterStubs.has(callTarget)) {
      useMask |= BIT("rdi") | BIT("rdx") | (stubs.raxReadingStubs.has(callTarget) ? BIT("rax") : 0)
      defMask |= CALLER_SAVED_MASK
    } else {
      useMask |= GENERAL_CALL_ARG_MASK | (callTarget !== null && stubs.raxReadingStubs.has(callTarget) ? BIT("rax") : 0)
      defMask |= CALLER_SAVED_MASK
    }
  } else if (mnem === "jmp" || mnem === "jmpq") {
    if (file[pc] === 0xeb && len === 2) {
      isUncondJmp = true
      branchTarget = pc + 2 + file.readInt8(pc + 1)
    } else if (file[pc] === 0xe9 && len === 5) {
      isUncondJmp = true
      branchTarget = pc + 5 + file.readInt32LE(pc + 1)
    } else {
      isIndirectJmp = true
      useMask |= regsMask(extractRegs(cleanOps))
    }
  } else if (mnem.startsWith("j") || mnem.startsWith("loop")) {
    isCondJmp = true
    if (len === 2) branchTarget = pc + 2 + file.readInt8(pc + 1)
    else if (len === 6 && file[pc] === 0x0f) branchTarget = pc + 6 + file.readInt32LE(pc + 2)
  } else if (mnem === "ret" || mnem === "retq") {
    isRet = true
    useMask |= BIT("rax")
  } else if (mnem === "push" || mnem === "pushq") {
    useMask |= regsMask(extractRegs(cleanOps))
  } else if (mnem === "pop" || mnem === "popq") {
    const regs = extractRegs(cleanOps)
    if (regs.length === 1 && !cleanOps.includes("(")) defMask |= BIT(regs[0])
  } else if (
    mnem === "nop" ||
    mnem === "nopl" ||
    mnem === "nopw" ||
    mnem === "hlt" ||
    mnem === "ud2" ||
    mnem === "int3"
  ) {
    // No GPR effects
  } else if (parts.length === 2) {
    const [src, dst] = parts
    const srcIsMem = src.includes("(")
    const dstIsMem = dst.includes("(")
    const srcRegs = extractRegs(src)
    const dstRegs = extractRegs(dst)
    const isReadModify =
      mnem.startsWith("add") ||
      mnem.startsWith("sub") ||
      mnem.startsWith("and") ||
      mnem.startsWith("or") ||
      mnem.startsWith("xor") ||
      mnem.startsWith("shl") ||
      mnem.startsWith("shr") ||
      mnem.startsWith("sar") ||
      mnem.startsWith("imul") ||
      mnem.startsWith("cmov")
    const isCmpTest = mnem.startsWith("cmp") || mnem.startsWith("test") || mnem.startsWith("ucomi")
    const isSelfXor =
      (mnem === "xor" || mnem === "xorl" || mnem === "xorq") &&
      !srcIsMem &&
      !dstIsMem &&
      srcRegs[0] &&
      srcRegs[0] === dstRegs[0]

    if (!isSelfXor) useMask |= regsMask(srcRegs)
    if (srcIsMem) {
      const slot = parseStackSlot(src)
      if (slot) stackReads.push(slot)
    }

    if (isCmpTest) {
      useMask |= regsMask(dstRegs)
      if (dstIsMem) {
        const slot = parseStackSlot(dst)
        if (slot) stackReads.push(slot)
      }
    } else if (dstIsMem) {
      useMask |= regsMask(dstRegs)
      const slot = parseStackSlot(dst)
      if (slot) {
        stackWrites.push(slot)
        if (isReadModify) stackReads.push(slot)
        if (mnem.startsWith("mov")) {
          stackStore = { src: !srcIsMem && srcRegs.length === 1 ? srcRegs[0] : null, slot }
        }
      } else {
        const base = parseMemBase(dst)
        memWriteBase = base
        if (base === "r13") memWriteIsGlobal = true
      }
    } else if (dstRegs.length === 1) {
      const dstReg = dstRegs[0]
      if (isReadModify && !isSelfXor) useMask |= BIT(dstReg)
      defMask |= BIT(dstReg)

      if (mnem.startsWith("mov") && !srcIsMem) {
        const immMatch = src.match(/^\$(0x[0-9a-f]+|-?\d+)$/)
        if (immMatch) {
          const imm = parseSignedInt(immMatch[1]) >>> 0
          immLoad = { reg: dstReg, imm }
          if (imm === 0xa) undefLoadReg = dstReg
        } else if (srcRegs.length === 1) {
          movRegs = { src: srcRegs[0], dst: dstReg }
        }
      } else if (mnem.startsWith("mov") && srcIsMem) {
        const slot = parseStackSlot(src)
        if (slot) stackLoad = { slot, dst: dstReg }
      } else if (mnem === "lea" && src === "0xa(%r14)") {
        undefLoadReg = dstReg
      }
    }
  } else if (parts.length === 1) {
    const op = parts[0]
    const regs = extractRegs(op)
    const isMem = op.includes("(")
    if (mnem.startsWith("set")) {
      if (isMem) {
        useMask |= regsMask(regs)
        const slot = parseStackSlot(op)
        if (slot) stackWrites.push(slot)
        else {
          memWriteBase = parseMemBase(op)
          if (memWriteBase === "r13") memWriteIsGlobal = true
        }
      } else if (regs.length === 1) {
        defMask |= BIT(regs[0])
      }
    } else {
      useMask |= regsMask(regs)
      if (isMem) {
        const slot = parseStackSlot(op)
        if (slot) {
          stackReads.push(slot)
          if (mnem.startsWith("inc") || mnem.startsWith("dec") || mnem.startsWith("neg") || mnem.startsWith("not")) {
            stackWrites.push(slot)
          }
        } else if (
          mnem.startsWith("inc") ||
          mnem.startsWith("dec") ||
          mnem.startsWith("neg") ||
          mnem.startsWith("not")
        ) {
          memWriteBase = parseMemBase(op)
          if (memWriteBase === "r13") memWriteIsGlobal = true
        }
      } else if (regs.length === 1 && !mnem.startsWith("mul") && !mnem.startsWith("div")) {
        defMask |= BIT(regs[0])
      }
    }
  } else if (parts.length === 3) {
    useMask |= regsMask(extractRegs(parts[0])) | regsMask(extractRegs(parts[1]))
    const dstRegs = extractRegs(parts[2])
    if (dstRegs.length === 1) defMask |= BIT(dstRegs[0])
  }

  return {
    pc,
    len,
    mnem,
    callTarget,
    branchTarget,
    isUncondJmp,
    isCondJmp,
    isRet,
    isIndirectJmp,
    isIndirectCall,
    useMask,
    defMask,
    stackReads,
    stackWrites,
    memWriteBase,
    memWriteIsGlobal,
    immLoad,
    movRegs,
    stackLoad,
    stackStore,
    undefLoadReg,
  }
}

function disassembleBodies(
  file: Buffer,
  bodies: { index: number; start: number; end: number }[],
  stubs: StubCatalog,
): Map<number, Insn[]> {
  const sep = Buffer.alloc(16, 0xcc)
  const chunks: Buffer[] = []
  const offsets: { bodyIndex: number; packedStart: number; packedEnd: number; realStart: number }[] = []
  let cursor = 0
  for (const b of bodies) {
    const size = b.end - b.start
    offsets.push({ bodyIndex: b.index, packedStart: cursor, packedEnd: cursor + size, realStart: b.start })
    chunks.push(file.subarray(b.start, b.end), sep)
    cursor += size + 16
  }
  const packed = Buffer.concat(chunks)
  const dir = mkdtempSync(join(tmpdir(), "aot-analytics-audit-"))
  let stdout: string
  try {
    const binPath = join(dir, "bodies.bin")
    writeFileSync(binPath, packed)
    const proc = Bun.spawnSync(["objdump", "-D", "-b", "binary", "-mi386:x86-64", "--no-show-raw-insn", binPath], {
      stdout: "pipe",
      stderr: "pipe",
    })
    check(proc.exitCode === 0, `objdump failed: ${proc.stderr.toString()}`)
    stdout = proc.stdout.toString()
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }

  const result = new Map<number, Insn[]>()
  let curBody = 0
  const rawPerBody: { off: number; mnem: string; ops: string }[][] = offsets.map(() => [])

  for (const line of stdout.split("\n")) {
    const m = line.match(/^\s*([0-9a-f]+):\t([a-z0-9]+)(?:\s+(.*))?$/)
    if (!m) continue
    const off = Number.parseInt(m[1], 16)
    while (curBody < offsets.length && off >= offsets[curBody].packedEnd) curBody++
    if (curBody >= offsets.length) break
    const seg = offsets[curBody]
    if (off < seg.packedStart) continue
    rawPerBody[curBody].push({ off, mnem: m[2], ops: m[3] ?? "" })
  }

  for (let i = 0; i < offsets.length; i++) {
    const seg = offsets[i]
    const raw = rawPerBody[i]
    const insns: Insn[] = []
    for (let j = 0; j < raw.length; j++) {
      const cur = raw[j]
      const nextOff = j + 1 < raw.length ? raw[j + 1].off : seg.packedEnd
      const len = nextOff - cur.off
      const realPc = seg.realStart + (cur.off - seg.packedStart)
      insns.push(parseInsn(realPc, len, cur.mnem, cur.ops, file, stubs))
    }
    result.set(seg.bodyIndex, insns)
  }

  return result
}

function buildCfg(insns: Insn[], bodyStart: number, bodyEnd: number) {
  const pcToIdx = new Map<number, number>()
  for (let i = 0; i < insns.length; i++) pcToIdx.set(insns[i].pc, i)

  const leaderSet = new Set<number>([0])
  let hasIndirectJmp = false
  for (let i = 0; i < insns.length; i++) {
    const ins = insns[i]
    if (ins.isIndirectJmp) hasIndirectJmp = true
    if (ins.branchTarget !== null && ins.branchTarget >= bodyStart && ins.branchTarget < bodyEnd) {
      const tIdx = pcToIdx.get(ins.branchTarget)
      if (tIdx !== undefined) leaderSet.add(tIdx)
    }
    if (
      (ins.isUncondJmp ||
        ins.isCondJmp ||
        ins.isRet ||
        ins.isIndirectJmp ||
        ins.mnem === "hlt" ||
        ins.mnem === "ud2") &&
      i + 1 < insns.length
    ) {
      leaderSet.add(i + 1)
    }
  }

  const leaders = [...leaderSet].sort((a, b) => a - b)
  const blocks: BasicBlock[] = []
  const insnToBlock = new Int32Array(insns.length)
  const startIdxToBlock = new Map<number, number>()

  for (let b = 0; b < leaders.length; b++) {
    const startIdx = leaders[b]
    const endIdx = b + 1 < leaders.length ? leaders[b + 1] : insns.length
    startIdxToBlock.set(startIdx, b)
    for (let i = startIdx; i < endIdx; i++) insnToBlock[i] = b
    blocks.push({ id: b, startIdx, endIdx, succs: [], preds: [] })
  }

  for (const blk of blocks) {
    const last = insns[blk.endIdx - 1]
    const addEdge = (toBlk: number) => {
      if (!blk.succs.includes(toBlk)) blk.succs.push(toBlk)
      if (!blocks[toBlk].preds.includes(blk.id)) blocks[toBlk].preds.push(blk.id)
    }
    if (last.isUncondJmp) {
      if (last.branchTarget !== null && last.branchTarget >= bodyStart && last.branchTarget < bodyEnd) {
        const tIdx = pcToIdx.get(last.branchTarget)
        const targetBlk = tIdx !== undefined ? startIdxToBlock.get(tIdx) : undefined
        if (targetBlk !== undefined) addEdge(targetBlk)
      }
    } else if (last.isCondJmp) {
      if (last.branchTarget !== null && last.branchTarget >= bodyStart && last.branchTarget < bodyEnd) {
        const tIdx = pcToIdx.get(last.branchTarget)
        const targetBlk = tIdx !== undefined ? startIdxToBlock.get(tIdx) : undefined
        if (targetBlk !== undefined) addEdge(targetBlk)
      }
      if (blk.id + 1 < blocks.length) addEdge(blk.id + 1)
    } else if (!last.isRet && !last.isIndirectJmp && last.mnem !== "hlt" && last.mnem !== "ud2") {
      if (blk.id + 1 < blocks.length) addEdge(blk.id + 1)
    }
  }

  return { blocks, insnToBlock, hasIndirectJmp }
}

// Fast bitset-backed backward liveness for 16 GPRs and body stack slots.
function computeLiveness(insns: Insn[], blocks: BasicBlock[]) {
  const n = blocks.length
  const slotIds = new Map<string, number>()
  const slotNames: string[] = []
  const getSlotId = (s: string) => {
    let id = slotIds.get(s)
    if (id === undefined) {
      id = slotNames.length
      slotIds.set(s, id)
      slotNames.push(s)
    }
    return id
  }
  for (const ins of insns) {
    for (const s of ins.stackReads) getSlotId(s)
    for (const s of ins.stackWrites) getSlotId(s)
  }
  const numSlots = slotNames.length
  const words = Math.ceil(numSlots / 32)

  const useReg = new Int32Array(n)
  const defReg = new Int32Array(n)
  const useSlot = new Uint32Array(n * words)
  const defSlot = new Uint32Array(n * words)

  for (let b = 0; b < n; b++) {
    const blk = blocks[b]
    let ur = 0
    let dr = 0
    const base = b * words
    for (let i = blk.startIdx; i < blk.endIdx; i++) {
      const ins = insns[i]
      ur |= ins.useMask & ~dr
      dr |= ins.defMask
      for (const s of ins.stackReads) {
        const id = slotIds.get(s)
        if (id === undefined) continue
        const w = id >>> 5
        const bit = 1 << (id & 31)
        if ((defSlot[base + w] & bit) === 0) useSlot[base + w] |= bit
      }
      for (const s of ins.stackWrites) {
        const id = slotIds.get(s)
        if (id !== undefined) defSlot[base + (id >>> 5)] |= 1 << (id & 31)
      }
    }
    useReg[b] = ur
    defReg[b] = dr
  }

  const inReg = new Int32Array(n)
  const outReg = new Int32Array(n)
  const inSlot = new Uint32Array(n * words)
  const outSlot = new Uint32Array(n * words)

  let changed = true
  let iters = 0
  while (changed && iters < 200) {
    changed = false
    iters++
    for (let b = n - 1; b >= 0; b--) {
      const succs = blocks[b].succs
      let newOutR = 0
      for (let k = 0; k < succs.length; k++) newOutR |= inReg[succs[k]]
      const newInR = useReg[b] | (newOutR & ~defReg[b])
      if (newOutR !== outReg[b] || newInR !== inReg[b]) {
        outReg[b] = newOutR
        inReg[b] = newInR
        changed = true
      }

      if (words > 0) {
        const base = b * words
        for (let w = 0; w < words; w++) {
          let newOutW = 0
          for (let k = 0; k < succs.length; k++) newOutW |= inSlot[succs[k] * words + w]
          const newInW = (useSlot[base + w] | (newOutW & ~defSlot[base + w])) >>> 0
          const outU = newOutW >>> 0
          if (outU !== outSlot[base + w] || newInW !== inSlot[base + w]) {
            outSlot[base + w] = outU
            inSlot[base + w] = newInW
            changed = true
          }
        }
      }
    }
  }

  function liveAfterInsn(insnIdx: number, insnToBlock: Int32Array) {
    const blkId = insnToBlock[insnIdx]
    const blk = blocks[blkId]
    let liveR = outReg[blkId]
    const liveS = new Uint32Array(words)
    if (words > 0) {
      const base = blkId * words
      for (let w = 0; w < words; w++) liveS[w] = outSlot[base + w]
    }
    for (let i = blk.endIdx - 1; i > insnIdx; i--) {
      const ins = insns[i]
      liveR = (liveR & ~ins.defMask) | ins.useMask
      for (const s of ins.stackWrites) {
        const id = slotIds.get(s)
        if (id !== undefined) liveS[id >>> 5] &= ~(1 << (id & 31))
      }
      for (const s of ins.stackReads) {
        const id = slotIds.get(s)
        if (id !== undefined) liveS[id >>> 5] |= 1 << (id & 31)
      }
    }
    const isSlotLive = (s: string) => {
      const id = slotIds.get(s)
      if (id === undefined) return false
      return (liveS[id >>> 5] & (1 << (id & 31))) !== 0
    }
    return { liveR, isSlotLive }
  }

  return { liveAfterInsn }
}

function classifyPureBody(insns: Insn[], stubs: StubCatalog) {
  let hasWrapperCall = false
  let hasUndefReturn = false
  let hasNonUndefReturn = false
  let hasGlobalOrHeapWrite = false
  let hasNonPureCall = false
  let hasGetterCall = false

  let freshMask = 0
  const freshSlots = new Set<string>()

  for (let i = 0; i < insns.length; i++) {
    const ins = insns[i]
    if (ins.callTarget === ANALYTICS_WRAPPER) {
      hasWrapperCall = true
      freshMask &= ~CALLER_SAVED_MASK
      continue
    }
    if (ins.isIndirectCall || ins.isIndirectJmp) {
      hasNonPureCall = true
      continue
    }
    if (ins.callTarget !== null) {
      const allocDst = stubs.allocators.get(ins.callTarget)
      if (allocDst !== undefined) {
        freshMask |= BIT(allocDst)
      } else if (stubs.pureRuntimeStubs.has(ins.callTarget) || stubs.objectPutStubs.has(ins.callTarget)) {
        // Allowed
      } else if (stubs.getterStubs.has(ins.callTarget)) {
        hasGetterCall = true
      } else {
        hasNonPureCall = true
      }
      continue
    }
    if (ins.movRegs) {
      const srcBit = BIT(ins.movRegs.src)
      const dstBit = BIT(ins.movRegs.dst)
      if ((freshMask & srcBit) !== 0) freshMask |= dstBit
      else freshMask &= ~dstBit
    } else {
      freshMask &= ~ins.defMask
    }
    if (ins.stackStore) {
      if (ins.stackStore.src && (freshMask & BIT(ins.stackStore.src)) !== 0) freshSlots.add(ins.stackStore.slot)
      else freshSlots.delete(ins.stackStore.slot)
    }
    if (ins.stackLoad) {
      const dstBit = BIT(ins.stackLoad.dst)
      if (freshSlots.has(ins.stackLoad.slot)) freshMask |= dstBit
      else freshMask &= ~dstBit
    }
    if (ins.memWriteIsGlobal || (ins.memWriteBase && (freshMask & BIT(ins.memWriteBase)) === 0)) {
      hasGlobalOrHeapWrite = true
    }
    if (ins.isRet) {
      let foundUndef = false
      for (let k = Math.max(0, i - 6); k < i; k++) {
        if (insns[k].undefLoadReg === "rax") foundUndef = true
        else if ((insns[k].defMask & BIT("rax")) !== 0) foundUndef = false
      }
      if (foundUndef) hasUndefReturn = true
      else hasNonUndefReturn = true
    }
  }

  const strict =
    hasWrapperCall && hasUndefReturn && !hasNonUndefReturn && !hasGlobalOrHeapWrite && !hasNonPureCall && !hasGetterCall
  const readOnly = hasWrapperCall && hasUndefReturn && !hasNonUndefReturn && !hasGlobalOrHeapWrite && !hasNonPureCall
  return { strict, readOnly }
}

function resolveLiteral(file: Buffer, image: ReturnType<typeof parseImage>, id: number): string | null {
  const { header, text } = image
  if (id < header.numbers.numberOfPlacedConstants) return text.placed(id)
  if (id > 0x2b000) return null
  const word = file.readUInt32LE(header.sections.StringConstants.fileOffset + 4 * id)
  if ([0x10, 0x16].includes(word >>> 24)) {
    const index = word & 0x3ffff
    if (index < header.numbers.endOfStringHeaders) {
      const impl = header.sections.StringHeaders.fileOffset + 24 * index
      const start = file.readUInt32LE(impl + 8) - 0x542c000
      const size = file.readUInt32LE(impl + 4)
      const section = header.sections.Text
      if (size <= 127 && start >= section.fileOffset && start + size <= section.fileOffset + section.size) {
        return file.toString("utf8", start, start + size)
      }
    }
  }
  return null
}

function traceRegOriginInBlock(
  insns: Insn[],
  blockStart: number,
  fromIdx: number,
  targetReg: string,
  stubs: StubCatalog,
) {
  let reg: string | null = targetReg
  let slot: string | null = null
  for (let i = fromIdx - 1; i >= blockStart; i--) {
    const ins = insns[i]
    if (reg) {
      if (ins.undefLoadReg === reg) return { kind: "undef" as const, defIdx: i, shapeId: null }
      if (ins.callTarget !== null && stubs.allocators.get(ins.callTarget) === reg) {
        let shapeId: number | null = null
        let startIdx = i
        const prevImm = i > blockStart ? insns[i - 1].immLoad : null
        if (prevImm?.reg === "rdi") {
          shapeId = prevImm.imm
          startIdx = i - 1
        }
        return { kind: "alloc" as const, defIdx: startIdx, allocCallIdx: i, shapeId }
      }
      if (ins.callTarget !== null && stubs.stringResolvers.get(ins.callTarget) === reg) {
        let strId: number | null = null
        let startIdx = i
        const prevImm = i > blockStart ? insns[i - 1].immLoad : null
        if (prevImm?.reg === "rdi") {
          strId = prevImm.imm
          startIdx = i - 1
        }
        return { kind: "string" as const, defIdx: startIdx, strId }
      }
      if (ins.movRegs && ins.movRegs.dst === reg) {
        reg = ins.movRegs.src
        continue
      }
      if (ins.stackLoad && ins.stackLoad.dst === reg) {
        slot = ins.stackLoad.slot
        reg = null
        continue
      }
      if ((ins.defMask & BIT(reg)) !== 0) return { kind: "other" as const, defIdx: i, shapeId: null }
    } else if (slot) {
      if (ins.stackStore && ins.stackStore.slot === slot) {
        if (ins.stackStore.src) {
          reg = ins.stackStore.src
          slot = null
          continue
        }
        return { kind: "other" as const, defIdx: i, shapeId: null }
      }
    }
  }
  return { kind: "before_block" as const, pendingReg: reg, pendingSlot: slot }
}

function findMultiBlockAlloc(
  insns: Insn[],
  blocks: BasicBlock[],
  callBlkId: number,
  pendingReg: string | null,
  pendingSlot: string | null,
  stubs: StubCatalog,
) {
  const visited = new Set<number>([callBlkId])
  const queue: number[] = [...blocks[callBlkId].preds]
  const found: { blkId: number; defIdx: number; allocCallIdx: number; shapeId: number | null }[] = []

  while (queue.length > 0 && visited.size <= 64) {
    const bId = queue.shift()
    if (bId === undefined || visited.has(bId)) continue
    visited.add(bId)
    const blk = blocks[bId]
    let reg = pendingReg
    let slot = pendingSlot
    let resolved = false
    for (let i = blk.endIdx - 1; i >= blk.startIdx; i--) {
      const ins = insns[i]
      if (slot) {
        if (ins.stackStore && ins.stackStore.slot === slot) {
          if (ins.stackStore.src) {
            reg = ins.stackStore.src
            slot = null
          } else {
            resolved = true
            break
          }
        }
      } else if (reg) {
        if (ins.callTarget !== null && stubs.allocators.get(ins.callTarget) === reg) {
          let shapeId: number | null = null
          let startIdx = i
          const prevImm = i > blk.startIdx ? insns[i - 1].immLoad : null
          if (prevImm?.reg === "rdi") {
            shapeId = prevImm.imm
            startIdx = i - 1
          }
          found.push({ blkId: bId, defIdx: startIdx, allocCallIdx: i, shapeId })
          resolved = true
          break
        }
        if (ins.movRegs && ins.movRegs.dst === reg) {
          reg = ins.movRegs.src
        } else if (ins.stackLoad && ins.stackLoad.dst === reg) {
          slot = ins.stackLoad.slot
          reg = null
        } else if ((ins.defMask & BIT(reg)) !== 0) {
          resolved = true
          break
        }
      }
    }
    if (!resolved) {
      for (const p of blk.preds) if (!visited.has(p)) queue.push(p)
    }
  }

  return found.length === 1 ? found[0] : null
}

function checkMultiBlockSese(blocks: BasicBlock[], entryBlkId: number, exitBlkId: number) {
  const forward = new Set<number>([entryBlkId])
  const stack = [entryBlkId]
  while (stack.length) {
    const cur = stack.pop()
    if (cur === undefined || cur === exitBlkId) continue
    for (const s of blocks[cur].succs) {
      if (!forward.has(s)) {
        forward.add(s)
        stack.push(s)
      }
    }
  }
  if (!forward.has(exitBlkId)) {
    return { ok: false, regionBlocks: forward, entryViolation: false, exitViolation: true }
  }

  const canReachExit = new Set<number>([exitBlkId])
  const revStack = [exitBlkId]
  while (revStack.length) {
    const cur = revStack.pop()
    if (cur === undefined || cur === entryBlkId) continue
    for (const p of blocks[cur].preds) {
      if (forward.has(p) && !canReachExit.has(p)) {
        canReachExit.add(p)
        revStack.push(p)
      }
    }
  }
  let exitViolation = false
  for (const b of forward) {
    if (!canReachExit.has(b) || (b !== exitBlkId && blocks[b].succs.length === 0)) {
      exitViolation = true
      break
    }
  }

  let entryViolation = false
  for (const b of forward) {
    if (b === entryBlkId) continue
    for (const p of blocks[b].preds) {
      if (!forward.has(p)) {
        entryViolation = true
        break
      }
    }
    if (entryViolation) break
  }

  return { ok: !entryViolation && !exitViolation, regionBlocks: forward, entryViolation, exitViolation }
}

export function runAudit() {
  const file = readFileSync(stock)
  check(new Bun.CryptoHasher("sha256").update(file).digest("hex") === inputHash, "stock SHA-256")
  const image = parseImage(file)
  const { header } = image
  const codeStart = header.codeBase
  const sharedEnd = codeStart + header.code.sharedCodeSize
  const funcEnd = codeStart + header.code.functionsEnd

  const { catalog: stubs, globalStubCalls, globalUserCalls } = discoverStubs(file, codeStart, sharedEnd, funcEnd)

  // Parse existing 512 edits from tools/patch/aot-linux.ts
  const edits = parsePatchEdits(readFileSync("tools/patch/aot-linux.ts", "utf8"))
  const entryReturns = new Map<number, string[]>()
  const jumpSkips: { start: number; target: number; bodyIdx: number; name: string }[] = []
  for (const e of edits) {
    const idx = image.locate(e.offset)
    if (idx === null) continue
    const b = image.body(idx)
    if (e.patched === "418d460ac3" || e.patched === "418d4606c3") {
      if (e.offset === b.start) {
        const list = entryReturns.get(idx) ?? []
        list.push(e.name)
        entryReturns.set(idx, list)
      } else {
        jumpSkips.push({ start: e.offset, target: b.end, bodyIdx: idx, name: e.name })
      }
    } else {
      const buf = Buffer.from(e.patched, "hex")
      for (let k = 0; k + 5 <= buf.length; k++) {
        if (buf[k] === 0xe9) {
          const dst = e.offset + k + 5 + buf.readInt32LE(k + 1)
          if (dst >= b.start && dst <= b.end && dst > e.offset + k) {
            jumpSkips.push({ start: e.offset, target: dst, bodyIdx: idx, name: e.name })
          }
          break
        }
      }
    }
  }

  // Locate all 3,580 E8 -> 0x8e68732 sites
  const rawCalls: { pc: number; bodyIdx: number }[] = []
  const bodyMap = new Map<number, ReturnType<typeof image.body>>()
  const bodyCallCount = new Map<number, number>()
  for (let pc = sharedEnd; pc + 5 <= funcEnd; pc++) {
    if (file[pc] !== 0xe8) continue
    if (pc + 5 + file.readInt32LE(pc + 1) !== ANALYTICS_WRAPPER) continue
    const idx = image.locate(pc)
    check(idx !== null, `call at ${hex(pc)} outside body`)
    rawCalls.push({ pc, bodyIdx: idx })
    bodyCallCount.set(idx, (bodyCallCount.get(idx) ?? 0) + 1)
    if (!bodyMap.has(idx)) bodyMap.set(idx, image.body(idx))
  }

  const closureEntries = new Set<number>()
  for (const row of image.closures()) closureEntries.add(row.entry)
  const methodEntries = new Set<number>()
  for (const row of image.methods()) methodEntries.add(row.entry)

  // Reachability census across all 2,271 analytics bodies
  const bodyStartToIdx = new Map<number, number>()
  for (const [idx, b] of bodyMap) bodyStartToIdx.set(b.start, idx)
  const directRefBodies = new Set<number>()
  for (let pc = sharedEnd; pc + 5 <= funcEnd; pc++) {
    const op = file[pc]
    if (op !== 0xe8 && op !== 0xe9) continue
    const idx = bodyStartToIdx.get(pc + 5 + file.readInt32LE(pc + 1))
    if (idx !== undefined) directRefBodies.add(idx)
  }
  let directOnlyBodies = 0
  let closureOnlyBodies = 0
  let bothRefBodies = 0
  let zeroDirectOrClosureBodies = 0
  let zeroDirectOrClosureCalls = 0
  let zeroRefHighAsyncFnIds = 0
  for (const [idx, b] of bodyMap) {
    const d = directRefBodies.has(idx)
    const c = closureEntries.has(b.start) || methodEntries.has(b.start)
    if (d && c) bothRefBodies++
    else if (d) directOnlyBodies++
    else if (c) closureOnlyBodies++
    else {
      zeroDirectOrClosureBodies++
      zeroDirectOrClosureCalls += bodyCallCount.get(idx) ?? 0
      if (b.functionId >= 473000) zeroRefHighAsyncFnIds++
    }
  }

  // Shared stub and app-helper share within 256B before E8 -> 0x8e68732
  const nearStubSites = new Map<number, number>()
  const nearUserSites = new Map<number, number>()
  for (const { pc, bodyIdx } of rawCalls) {
    const b = bodyMap.get(bodyIdx)
    if (!b) continue
    const winStart = Math.max(b.start, pc - 256)
    const seenS = new Set<number>()
    const seenU = new Set<number>()
    for (let p = winStart; p < pc; p++) {
      if (file[p] !== 0xe8) continue
      const dst = p + 5 + file.readInt32LE(p + 1)
      if (dst >= codeStart && dst < sharedEnd) seenS.add(dst)
      else if (dst >= sharedEnd && dst < funcEnd && dst !== ANALYTICS_WRAPPER) seenU.add(dst)
    }
    for (const s of seenS) nearStubSites.set(s, (nearStubSites.get(s) ?? 0) + 1)
    for (const u of seenU) nearUserSites.set(u, (nearUserSites.get(u) ?? 0) + 1)
  }

  const topSharedStubs = [...nearStubSites.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([addr, near]) => {
      const global = globalStubCalls.get(addr) ?? near
      return {
        stub: hex(addr),
        nearAnalyticsSites: near,
        nearAnalyticsPct: +((near / rawCalls.length) * 100).toFixed(1),
        globalCalls: global,
        analyticsShareOfGlobalPct: +((near / global) * 100).toFixed(2),
      }
    })

  const topAppHelpers = [...nearUserSites.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([addr, near]) => {
      const global = globalUserCalls.get(addr) ?? near
      const idx = image.locate(addr)
      return {
        target: hex(addr),
        functionId: idx !== null ? image.body(idx).functionId : null,
        nearAnalyticsSites: near,
        nearAnalyticsPct: +((near / rawCalls.length) * 100).toFixed(1),
        globalCalls: global,
        analyticsShareOfGlobalPct: +((near / global) * 100).toFixed(1),
      }
    })

  // Disassemble all 2,271 owning bodies in one pass
  const sortedBodies = [...bodyMap.values()].sort((a, b) => a.index - b.index)
  const disasm = disassembleBodies(file, sortedBodies, stubs)

  // Count global shapeId usage across the entire binary
  const globalShapeCalls = new Map<number, number>()
  for (let pc = sharedEnd; pc + 10 <= funcEnd; pc++) {
    if (file[pc] === 0xbf && file[pc + 5] === 0xe8) {
      const dst = pc + 10 + file.readInt32LE(pc + 6)
      if (stubs.allocators.has(dst)) {
        const shape = file.readUInt32LE(pc + 1)
        globalShapeCalls.set(shape, (globalShapeCalls.get(shape) ?? 0) + 1)
      }
    }
  }

  const audits: SiteAudit[] = []

  for (const b of sortedBodies) {
    const insns = disasm.get(b.index)
    check(insns !== undefined, `missing disassembly for body ${b.index}`)
    const cfg = buildCfg(insns, b.start, b.end)
    const liveness = computeLiveness(insns, cfg.blocks)
    const purity = classifyPureBody(insns, stubs)
    const bodyHasHandlers = (b.bits & 2) !== 0
    const bodyInClosureTable = closureEntries.has(b.start)
    const bodyCallsToWrapper = bodyCallCount.get(b.index) ?? 0

    for (let i = 0; i < insns.length; i++) {
      const ins = insns[i]
      if (ins.callTarget !== ANALYTICS_WRAPPER) continue
      const callPc = ins.pc
      const callEnd = callPc + 5
      const blkId = cfg.insnToBlock[i]
      const blk = cfg.blocks[blkId]

      const retOff = callEnd - b.start
      const exact = b.sites.filter((s) => s.returnOffset === retOff)
      const frame = exact[0]?.inlineFrame ?? b.sites.filter((s) => s.returnOffset < retOff).at(-1)?.inlineFrame
      const siteFunctionId = frame === undefined ? undefined : frame ? b.inline[frame - 1].functionId : b.functionId
      const inlinedFeatureHelper = siteFunctionId !== undefined && INLINED_FEATURE_HELPERS.has(siteFunctionId)

      const entryNames = entryReturns.get(b.index)
      const coveringJumps = jumpSkips.filter((j) => j.bodyIdx === b.index && callPc >= j.start && callPc < j.target)
      const patched = Boolean(entryNames?.length || coveringJumps.length)
      const patchedKind = entryNames?.length ? "entry_return" : coveringJumps.length ? "jump_skip" : null
      const patchedEditNames = [...(entryNames ?? []), ...coveringJumps.map((j) => j.name)]

      const rdiOrigin = traceRegOriginInBlock(insns, blk.startIdx, i, "rdi", stubs)
      const eventName =
        rdiOrigin.kind === "string" && rdiOrigin.strId !== null ? resolveLiteral(file, image, rdiOrigin.strId) : null

      const rsiOrigin = traceRegOriginInBlock(insns, blk.startIdx, i, "rsi", stubs)
      let argOrigin: SiteAudit["argOrigin"] = "helper_or_param"
      let allocPc: number | null = null
      let allocShapeId: number | null = null
      let regionStartIdx: number | null = null
      let regionBlocks: Set<number> | null = null
      const reasons: string[] = []

      if (rsiOrigin.kind === "undef") {
        argOrigin = "no_metadata"
        regionStartIdx = Math.min(rsiOrigin.defIdx, rdiOrigin.kind === "string" ? rdiOrigin.defIdx : i)
        regionBlocks = new Set([blkId])
      } else if (rsiOrigin.kind === "alloc") {
        argOrigin = "same_block_alloc"
        allocPc = insns[rsiOrigin.allocCallIdx].pc
        allocShapeId = rsiOrigin.shapeId
        regionStartIdx = Math.min(rsiOrigin.defIdx, rdiOrigin.kind === "string" ? rdiOrigin.defIdx : rsiOrigin.defIdx)
        regionBlocks = new Set([blkId])
      } else if (rsiOrigin.kind === "before_block") {
        const mb = findMultiBlockAlloc(insns, cfg.blocks, blkId, rsiOrigin.pendingReg, rsiOrigin.pendingSlot, stubs)
        if (mb) {
          argOrigin = "multi_block_alloc"
          allocPc = insns[mb.allocCallIdx].pc
          allocShapeId = mb.shapeId
          const sese = checkMultiBlockSese(cfg.blocks, mb.blkId, blkId)
          regionStartIdx = mb.defIdx
          regionBlocks = sese.regionBlocks
          if (sese.entryViolation) reasons.push("non_sese_entry")
          if (sese.exitViolation) reasons.push("non_sese_exit")
        } else {
          reasons.push("arg_from_helper_or_param")
        }
      } else {
        reasons.push("arg_from_helper_or_param")
      }

      if (cfg.hasIndirectJmp) reasons.push("indirect_jmp_in_body")
      if (bodyHasHandlers) reasons.push("has_handlers_in_body")

      let emptyOrConstPayload = false
      let hasPreAllocDeadInputs = false
      let deadInputCount = 0

      if (regionStartIdx !== null && regionBlocks !== null) {
        const { liveR, isSlotLive } = liveness.liveAfterInsn(i, cfg.insnToBlock)
        const regionInsns: Insn[] = []
        const entryBlkId = cfg.insnToBlock[regionStartIdx]
        if (regionBlocks.size === 1 && entryBlkId === blkId) {
          for (let k = regionStartIdx; k <= i; k++) regionInsns.push(insns[k])
        } else {
          for (const rb of [...regionBlocks].sort((a, b2) => a - b2)) {
            const rBlk = cfg.blocks[rb]
            const s = rb === entryBlkId ? regionStartIdx : rBlk.startIdx
            const e = rb === blkId ? i + 1 : rBlk.endIdx
            for (let k = s; k < e; k++) regionInsns.push(insns[k])
          }
        }

        let freshMask = 0
        const freshSlots = new Set<string>()
        let writtenRegMask = 0
        const writtenSlots = new Set<string>()
        let extRegInputMask = 0
        const extSlotInputs = new Set<string>()
        let sawImpureCall = false
        let sawGetterCall = false
        let sawNonLocalWrite = false

        for (const rins of regionInsns) {
          if (rins.pc === callPc) continue
          extRegInputMask |= rins.useMask & ~INFRA_REG_MASK & ~writtenRegMask
          for (const s of rins.stackReads) if (!writtenSlots.has(s)) extSlotInputs.add(s)

          if (rins.isIndirectCall) {
            sawImpureCall = true
          } else if (rins.callTarget !== null) {
            const allocDst = stubs.allocators.get(rins.callTarget)
            if (allocDst !== undefined) {
              const dstBit = BIT(allocDst)
              freshMask |= dstBit
              writtenRegMask |= dstBit
            } else if (stubs.pureRuntimeStubs.has(rins.callTarget) || stubs.objectPutStubs.has(rins.callTarget)) {
              writtenRegMask |= rins.defMask
            } else if (stubs.getterStubs.has(rins.callTarget)) {
              sawGetterCall = true
              writtenRegMask |= rins.defMask
            } else {
              sawImpureCall = true
              writtenRegMask |= rins.defMask
            }
            continue
          }

          if (rins.movRegs) {
            const srcBit = BIT(rins.movRegs.src)
            const dstBit = BIT(rins.movRegs.dst)
            if ((freshMask & srcBit) !== 0) freshMask |= dstBit
            else freshMask &= ~dstBit
          } else {
            freshMask &= ~rins.defMask
          }
          if (rins.stackStore) {
            if (rins.stackStore.src && (freshMask & BIT(rins.stackStore.src)) !== 0)
              freshSlots.add(rins.stackStore.slot)
            else freshSlots.delete(rins.stackStore.slot)
          }
          if (rins.stackLoad) {
            const dstBit = BIT(rins.stackLoad.dst)
            if (freshSlots.has(rins.stackLoad.slot)) freshMask |= dstBit
            else freshMask &= ~dstBit
          }

          writtenRegMask |= rins.defMask
          for (const s of rins.stackWrites) writtenSlots.add(s)
          if (rins.memWriteIsGlobal || (rins.memWriteBase && (freshMask & BIT(rins.memWriteBase)) === 0)) {
            sawNonLocalWrite = true
          }
        }

        emptyOrConstPayload = extRegInputMask === 0 && extSlotInputs.size === 0
        const deadRegInputs = maskToRegs(extRegInputMask & ~liveR)
        const deadSlotInputs = [...extSlotInputs].filter((s) => !isSlotLive(s))
        deadInputCount = deadRegInputs.length + deadSlotInputs.length
        hasPreAllocDeadInputs = deadInputCount > 0

        if (sawImpureCall) reasons.push("impure_call_in_region")
        if (sawGetterCall) reasons.push("getter_call_in_region")
        if (sawNonLocalWrite) reasons.push("nonlocal_mem_write")

        const liveOutCallee = maskToRegs(writtenRegMask & CALLEE_SAVED_MASK & liveR)
        if (liveOutCallee.length > 0) reasons.push(`liveout_callee_reg:${liveOutCallee.join(",")}`)
        if ((liveR & BIT("rax")) !== 0) reasons.push("liveout_rax_return_val")

        const liveOutSlots = [...writtenSlots].filter((s) => isSlotLive(s))
        if (liveOutSlots.length > 0) reasons.push(`liveout_stack_slot:${liveOutSlots.slice(0, 3).join(",")}`)

        const entryPc = insns[regionStartIdx].pc
        const dist = callEnd - entryPc
        if (dist < 2 || (dist > 129 && dist < 5)) reasons.push("insufficient_patch_room")
      }

      const hardReasons = reasons.filter((r) => r !== "has_handlers_in_body" && r !== "getter_call_in_region")
      const strictAutoSafe = purity.strict || (regionStartIdx !== null && reasons.length === 0)
      const relaxedAutoSafe = purity.readOnly || (regionStartIdx !== null && hardReasons.length === 0)

      let category: SiteCategory
      if (purity.strict) {
        category = "pure_body_entry_return"
      } else if (regionStartIdx !== null && reasons.length === 0) {
        category =
          argOrigin === "same_block_alloc" && emptyOrConstPayload
            ? "auto_constant_or_empty_sese"
            : argOrigin === "same_block_alloc"
              ? "auto_single_block_sese_with_inputs"
              : "auto_multi_block_sese"
      } else if (regionStartIdx !== null && hardReasons.length === 0) {
        category = reasons.includes("getter_call_in_region") ? "blocked_by_getter_only" : "blocked_by_handlers_only"
      } else if (argOrigin === "helper_or_param") {
        category = "complex_external_or_param_arg"
      } else if (reasons.some((r) => r === "non_sese_entry" || r === "non_sese_exit" || r === "indirect_jmp_in_body")) {
        category = "complex_non_sese_cfg"
      } else if (reasons.some((r) => r === "impure_call_in_region" || r === "nonlocal_mem_write")) {
        category = "complex_interleaved_or_impure"
      } else {
        category = "complex_liveout_hazard"
      }

      audits.push({
        pc: callPc,
        bodyIdx: b.index,
        functionId: b.functionId,
        siteFunctionId,
        eventName,
        patched,
        patchedKind,
        patchedEditNames,
        argOrigin,
        allocPc,
        allocShapeId,
        regionStart: regionStartIdx !== null ? insns[regionStartIdx].pc : null,
        regionBytes: regionStartIdx !== null ? callEnd - insns[regionStartIdx].pc : null,
        category,
        strictAutoSafe,
        relaxedAutoSafe,
        emptyOrConstPayload,
        hasPreAllocDeadInputs,
        deadInputCount,
        reasons,
        inlinedFeatureHelper,
        bodyPureStrict: purity.strict,
        bodyPureReadOnly: purity.readOnly,
        bodyHasHandlers,
        bodyInClosureTable,
        bodyCallsToWrapper,
      })
    }
  }

  const analyticsShapes = new Map<number, number>()
  for (const a of audits) {
    if (a.allocShapeId !== null) analyticsShapes.set(a.allocShapeId, (analyticsShapes.get(a.allocShapeId) ?? 0) + 1)
  }
  let uniqueToAnalytics = 0
  let sharedWithNonAnalytics = 0
  for (const [shape, aCount] of analyticsShapes) {
    const gCount = globalShapeCalls.get(shape) ?? aCount
    if (gCount <= aCount) uniqueToAnalytics++
    else sharedWithNonAnalytics++
  }

  const summarize = (list: SiteAudit[]) => {
    const byCategory: Record<string, number> = {}
    const byOrigin: Record<string, number> = {}
    const byReason: Record<string, number> = {}
    let strictSafe = 0
    let relaxedSafe = 0
    let strictEmptyOrConst = 0
    let strictWithPreAllocDeadInputs = 0
    let relaxedEmptyOrConst = 0
    let relaxedWithPreAllocDeadInputs = 0
    let namedEvents = 0
    let inlinedFeat = 0
    const pureStrictBodies = new Set<number>()
    const pureReadOnlyBodies = new Set<number>()
    for (const a of list) {
      byCategory[a.category] = (byCategory[a.category] ?? 0) + 1
      byOrigin[a.argOrigin] = (byOrigin[a.argOrigin] ?? 0) + 1
      if (a.strictAutoSafe) {
        strictSafe++
        if (a.bodyPureStrict || a.emptyOrConstPayload) strictEmptyOrConst++
        else if (a.hasPreAllocDeadInputs) strictWithPreAllocDeadInputs++
      }
      if (a.relaxedAutoSafe) {
        relaxedSafe++
        if (a.bodyPureReadOnly || a.emptyOrConstPayload) relaxedEmptyOrConst++
        else if (a.hasPreAllocDeadInputs) relaxedWithPreAllocDeadInputs++
      }
      if (a.eventName) namedEvents++
      if (a.inlinedFeatureHelper) inlinedFeat++
      if (a.bodyPureStrict) pureStrictBodies.add(a.bodyIdx)
      if (a.bodyPureReadOnly) pureReadOnlyBodies.add(a.bodyIdx)
      for (const r of a.reasons) {
        const key = r.split(":")[0]
        byReason[key] = (byReason[key] ?? 0) + 1
      }
    }
    return {
      totalSites: list.length,
      distinctBodies: new Set(list.map((a) => a.bodyIdx)).size,
      strictAutoSafe: strictSafe,
      strictAutoSafePct: +((strictSafe / (list.length || 1)) * 100).toFixed(1),
      strictFullyPreCollectionFree: strictEmptyOrConst,
      strictWithPreAllocDeadInputs,
      relaxedAutoSafe: relaxedSafe,
      relaxedAutoSafePct: +((relaxedSafe / (list.length || 1)) * 100).toFixed(1),
      relaxedFullyPreCollectionFree: relaxedEmptyOrConst,
      relaxedWithPreAllocDeadInputs,
      namedEvents,
      inlinedFeatureHelperSites: inlinedFeat,
      pureStrictBodies: pureStrictBodies.size,
      pureReadOnlyBodies: pureReadOnlyBodies.size,
      byCategory,
      byOrigin,
      byReason,
    }
  }

  const unpatched = audits.filter((a) => !a.patched)
  const patched = audits.filter((a) => a.patched)

  const patchedCalibration = patched
    .filter((a) => a.strictAutoSafe)
    .map((a) => {
      const editObjs = edits.filter((e) => a.patchedEditNames.includes(e.name))
      const hasExtraBytes = editObjs.some((e) => {
        const b = Buffer.from(e.patched, "hex")
        if (e.patched === "418d460ac3") return false
        if (b[0] === 0xe9 && b.subarray(5).every((x) => x === 0x90)) return false
        if (b[0] === 0x90 && b[1] === 0xe9 && b.subarray(6).every((x) => x === 0x90)) return false
        return true
      })
      return {
        pc: hex(a.pc),
        fnId: a.functionId,
        event: a.eventName,
        category: a.category,
        regionStart: a.regionStart ? hex(a.regionStart) : null,
        patchedKind: a.patchedKind,
        patchedEditNames: a.patchedEditNames,
        editOffsets: editObjs.map((e) => hex(e.offset)),
        hasExtraPrefixOrSpecialFix: hasExtraBytes,
      }
    })

  return {
    sha256: inputHash,
    parsedAotEdits: edits.length,
    stubsDiscovered: {
      allocators: stubs.allocators.size,
      stringResolvers: stubs.stringResolvers.size,
      pureRuntimeStubs: stubs.pureRuntimeStubs.size,
      objectPutStubs: stubs.objectPutStubs.size,
      getterStubs: stubs.getterStubs.size,
    },
    topSharedStubs,
    topAppHelpers,
    shapeIdAnalysis: {
      distinctAnalyticsShapes: analyticsShapes.size,
      uniqueToAnalytics,
      sharedWithNonAnalytics,
    },
    bodyReachability: {
      totalAnalyticsBodies: bodyMap.size,
      directOnlyBodies,
      closureOnlyBodies,
      bothRefBodies,
      zeroDirectOrClosureBodies,
      zeroDirectOrClosureCalls,
      zeroRefHighAsyncFnIds,
    },
    all: summarize(audits),
    unpatched: summarize(unpatched),
    patched: summarize(patched),
    calibrationStrictSafePatchedCount: patchedCalibration.length,
    calibrationWithSpecialHandFix: patchedCalibration.filter((c) => c.hasExtraPrefixOrSpecialFix),
    calibrationEarlierHumanEditCount: patchedCalibration.filter(
      (c) => c.patchedKind === "jump_skip" && c.regionStart && !c.editOffsets.includes(c.regionStart),
    ).length,
    calibrationJumpStartMismatches: patchedCalibration.filter(
      (c) => c.patchedKind === "jump_skip" && c.regionStart && !c.editOffsets.includes(c.regionStart),
    ),
  }
}

if (import.meta.main) {
  console.log(JSON.stringify(runAudit(), null, 2))
}
