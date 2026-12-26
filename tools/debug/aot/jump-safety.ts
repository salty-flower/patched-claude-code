// Static mid-function forward-jump stack-slot verifier for BUNAOT01 targets.
// Verifies across both elf64-x86_64 (linux-x64) and macho64-arm64 (darwin-arm64)
// that no mid-function forward jump introduced by a lockfile edit skips a frame
// stack-slot write ([rsp+disp], [rbp+disp], [sp+disp], [x29+disp]) whose value
// remains live at the jump target without prior initialization.

import { type AotTargetLockfile, selectTargetEdits } from "../../patch/aot/target"
import { parseImage } from "./image"

export type DecodedInsn = {
  pc: number
  length: number
  targets: number[]
  fallsThrough: boolean
  isUnconditionalJump: boolean
  slotReads: string[]
  slotWrites: string[]
}

export type JumpSlotViolation = {
  editName: string
  functionIndex: number
  functionId: number
  jumpPc: number
  jumpTarget: number
  slot: string
  skippedWriterPc: number
  liveReaderPc: number
}

export type TargetJumpSafetyReport = {
  platform: string
  checkedBodies: number
  checkedForwardJumps: number
  violations: JumpSlotViolation[]
}

function signExtend(value: number, bits: number): number {
  const shift = 32 - bits
  return (value << shift) >> shift
}

function formatSlot(slot: string): string {
  const sep = slot.indexOf(":")
  const base = slot.slice(0, sep)
  const disp = Number.parseInt(slot.slice(sep + 1), 10)
  if (disp === 0) return `[${base}]`
  if (disp > 0) return `[${base}+0x${disp.toString(16)}]`
  return `[${base}-0x${(-disp).toString(16)}]`
}

function hexPc(pc: number): string {
  return `0x${pc.toString(16)}`
}

// Decode one AArch64 32-bit little-endian instruction at buf[pos..pos+4).
export function decodeArm64Insn(buf: Buffer, pos: number, pc: number): DecodedInsn {
  if (pos + 4 > buf.length) {
    throw new Error(`truncated arm64 instruction at ${hexPc(pc)}`)
  }
  const insn = buf.readUInt32LE(pos)
  const targets: number[] = []
  let fallsThrough = true
  let isUnconditionalJump = false
  const slotReads: string[] = []
  const slotWrites: string[] = []

  const addSlot = (list: string[], rn: number, offset: number, pairScale = 0) => {
    const base = rn === 31 ? "sp" : rn === 29 ? "x29" : null
    if (!base) return
    list.push(`${base}:${offset}`)
    if (pairScale > 0) list.push(`${base}:${offset + pairScale}`)
  }

  // Unconditional B / BL imm26
  if ((insn & 0x7c000000) >>> 0 === 0x14000000) {
    const isBl = insn >>> 31 === 1
    const imm26 = signExtend(insn & 0x03ffffff, 26) * 4
    if (!isBl) {
      targets.push(pc + imm26)
      fallsThrough = false
      isUnconditionalJump = true
    }
  } else if ((insn & 0xff000010) >>> 0 === 0x54000000) {
    // B.cond
    const imm19 = signExtend((insn >>> 5) & 0x7ffff, 19) * 4
    const cond = insn & 0xf
    targets.push(pc + imm19)
    if (cond === 0xe || cond === 0xf) {
      fallsThrough = false
      isUnconditionalJump = true
    }
  } else if ((insn & 0x7e000000) >>> 0 === 0x34000000) {
    // CBZ / CBNZ
    const imm19 = signExtend((insn >>> 5) & 0x7ffff, 19) * 4
    targets.push(pc + imm19)
  } else if ((insn & 0x7e000000) >>> 0 === 0x36000000) {
    // TBZ / TBNZ
    const imm14 = signExtend((insn >>> 5) & 0x3fff, 14) * 4
    targets.push(pc + imm14)
  } else if (
    (insn & 0xfffffc1f) >>> 0 === 0xd61f0000 || // BR Xn
    (insn & 0xfefff800) >>> 0 === 0xd61f0800 || // BRAA / BRAB / BRAAZ / BRABZ
    (insn & 0xfffff000) >>> 0 === 0xd65f0000 || // RET / RETAA / RETAB
    (insn & 0xffe0001f) >>> 0 === 0xd4200000 || // BRK
    (insn & 0xffff0000) >>> 0 === 0x00000000 // UDF
  ) {
    fallsThrough = false
  }

  // Load/store register pair (STP / LDP, GP and SIMD):
  // [29:27]=101, [25]=0; [24:23]=mode (01 post-index, 11 pre-index, 10 signed offset, 00 non-temporal)
  if ((insn & 0x3a000000) === 0x28000000) {
    const mode = (insn >>> 23) & 3
    // Only fixed-frame signed-offset / non-temporal pairs (mode === 2 or 0) address mid-function local slots;
    // pre-index [sp, #-N]! and post-index [sp], #N are prologue/epilogue callee-saved frame push/pops.
    if (mode === 2 || mode === 0) {
      const isSimd = ((insn >>> 26) & 1) === 1
      const opc = (insn >>> 30) & 3
      const scale = isSimd ? 4 << opc : opc === 2 ? 8 : 4
      const isLoad = ((insn >>> 22) & 1) === 1
      const imm7 = signExtend((insn >>> 15) & 0x7f, 7) * scale
      const rn = (insn >>> 5) & 31
      // Require >= 4-byte slot writes to count as initializing a slot.
      if (scale >= 4) {
        addSlot(isLoad ? slotReads : slotWrites, rn, imm7, scale)
      }
    }
  } else if ((insn & 0x3b000000) === 0x39000000) {
    // Load/store register (unsigned immediate): STR / LDR / LDRSW / STRB / LDRB / STRH / LDRH (GP & SIMD)
    const size = (insn >>> 30) & 3
    const isSimd = ((insn >>> 26) & 1) === 1
    const opc = (insn >>> 22) & 3
    const imm12 = (insn >>> 10) & 0xfff
    const rn = (insn >>> 5) & 31
    const shift = isSimd && (opc & 2) !== 0 && size === 0 ? 4 : size
    const byteWidth = 1 << shift
    const offset = imm12 << shift
    const isStore = isSimd ? (opc & 1) === 0 : opc === 0
    if (isStore) {
      if (byteWidth >= 4) addSlot(slotWrites, rn, offset, byteWidth === 16 ? 8 : 0)
    } else {
      addSlot(slotReads, rn, offset, byteWidth === 16 ? 8 : 0)
    }
  } else if ((insn & 0x3b200c00) === 0x38000000) {
    // Load/store register (unscaled immediate): STUR / LDUR
    const size = (insn >>> 30) & 3
    const isSimd = ((insn >>> 26) & 1) === 1
    const opc = (insn >>> 22) & 3
    const imm9 = signExtend((insn >>> 12) & 0x1ff, 9)
    const rn = (insn >>> 5) & 31
    const shift = isSimd && (opc & 2) !== 0 && size === 0 ? 4 : size
    const byteWidth = 1 << shift
    const isStore = isSimd ? (opc & 1) === 0 : opc === 0
    if (isStore) {
      if (byteWidth >= 4) addSlot(slotWrites, rn, imm9, byteWidth === 16 ? 8 : 0)
    } else {
      addSlot(slotReads, rn, imm9, byteWidth === 16 ? 8 : 0)
    }
  }

  return {
    pc,
    length: 4,
    targets,
    fallsThrough,
    isUnconditionalJump,
    slotReads,
    slotWrites,
  }
}

type ModRmDecoded = {
  nextPos: number
  mod: number
  reg: number
  rawReg: number
  rm: number
  slot: string | null
}

function decodeModRm(
  buf: Buffer,
  pos: number,
  pc: number,
  rexR: boolean,
  rexX: boolean,
  rexB: boolean,
  addr32: boolean,
): ModRmDecoded {
  if (pos >= buf.length) throw new Error(`truncated x64 ModR/M at ${hexPc(pc)}`)
  const modrm = buf[pos] as number
  let p = pos + 1
  const mod = (modrm >>> 6) & 3
  const rawReg = (modrm >>> 3) & 7
  const reg = rawReg | (rexR ? 8 : 0)
  const rawRm = modrm & 7
  const rm = rawRm | (rexB ? 8 : 0)

  if (mod === 3) {
    return { nextPos: p, mod, reg, rawReg, rm, slot: null }
  }

  let baseReg: number | null = null
  let hasIndex = false
  let disp = 0
  let consumedDisp32 = false

  if (rawRm === 4) {
    if (p >= buf.length) throw new Error(`truncated x64 SIB at ${hexPc(pc)}`)
    const sib = buf[p] as number
    p++
    const rawIndex = (sib >>> 3) & 7
    const indexReg = rawIndex | (rexX ? 8 : 0)
    const rawBase = sib & 7
    const sibBase = rawBase | (rexB ? 8 : 0)
    hasIndex = indexReg !== 4
    if (mod === 0 && rawBase === 5) {
      if (p + 4 > buf.length) throw new Error(`truncated x64 SIB disp32 at ${hexPc(pc)}`)
      disp = buf.readInt32LE(p)
      p += 4
      consumedDisp32 = true
    } else {
      baseReg = sibBase
    }
  } else if (mod === 0 && rawRm === 5) {
    if (p + 4 > buf.length) throw new Error(`truncated x64 RIP disp32 at ${hexPc(pc)}`)
    disp = buf.readInt32LE(p)
    p += 4
    consumedDisp32 = true
  } else {
    baseReg = rm
  }

  if (!consumedDisp32) {
    if (mod === 1) {
      if (p + 1 > buf.length) throw new Error(`truncated x64 disp8 at ${hexPc(pc)}`)
      disp = buf.readInt8(p)
      p += 1
    } else if (mod === 2) {
      if (p + 4 > buf.length) throw new Error(`truncated x64 disp32 at ${hexPc(pc)}`)
      disp = buf.readInt32LE(p)
      p += 4
    }
  }

  let slot: string | null = null
  if (!addr32 && !hasIndex && (baseReg === 4 || baseReg === 5)) {
    slot = `${baseReg === 4 ? "rsp" : "rbp"}:${disp}`
  }

  return { nextPos: p, mod, reg, rawReg, rm, slot }
}

const X64_LEGACY_PREFIXES = new Set([0x26, 0x2e, 0x36, 0x3e, 0x64, 0x65, 0x66, 0x67, 0xf0, 0xf2, 0xf3])

const X64_MAP0_SINGLE = new Set([
  0x50, 0x51, 0x52, 0x53, 0x54, 0x55, 0x56, 0x57, 0x58, 0x59, 0x5a, 0x5b, 0x5c, 0x5d, 0x5e, 0x5f, 0x90, 0x91, 0x92,
  0x93, 0x94, 0x95, 0x96, 0x97, 0x98, 0x99, 0x9b, 0x9c, 0x9d, 0x9e, 0x9f, 0xa4, 0xa5, 0xa6, 0xa7, 0xaa, 0xab, 0xac,
  0xad, 0xae, 0xaf, 0xc3, 0xc9, 0xcb, 0xcc, 0xce, 0xcf, 0xd6, 0xd7, 0xf1, 0xf4, 0xf5, 0xf8, 0xf9, 0xfa, 0xfb, 0xfc,
  0xfd,
])

const X64_MAP0_IMM8 = new Set([
  0x04, 0x0c, 0x14, 0x1c, 0x24, 0x2c, 0x34, 0x3c, 0x6a, 0xa8, 0xb0, 0xb1, 0xb2, 0xb3, 0xb4, 0xb5, 0xb6, 0xb7, 0xcd,
  0xd4, 0xd5, 0xe0, 0xe1, 0xe2, 0xe3, 0xe4, 0xe5, 0xe6, 0xe7, 0xeb,
])

const X64_MAP0_IMM16_32 = new Set([0x05, 0x0d, 0x15, 0x1d, 0x25, 0x2d, 0x35, 0x3d, 0x68, 0xa9, 0xe8, 0xe9])

const X64_MAP1_NO_MODRM = new Set([
  0x05, 0x06, 0x08, 0x09, 0x0b, 0x30, 0x31, 0x32, 0x33, 0x34, 0x35, 0x37, 0x77, 0xa0, 0xa1, 0xa2, 0xa8, 0xa9, 0xaa,
  0xc8, 0xc9, 0xca, 0xcb, 0xcc, 0xcd, 0xce, 0xcf,
])

const X64_MAP1_MODRM_IMM8 = new Set([0x70, 0x71, 0x72, 0x73, 0xa4, 0xac, 0xba, 0xc2, 0xc4, 0xc5, 0xc6])

// Decode one x86-64 instruction at buf[pos..).
export function decodeX64Insn(buf: Buffer, pos: number, pc: number): DecodedInsn {
  let p = pos
  let has66 = false
  let addr32 = false
  let hasF2 = false
  let hasF3 = false
  let rexW = false
  let rexR = false
  let rexX = false
  let rexB = false

  while (p < buf.length && X64_LEGACY_PREFIXES.has(buf[p] as number)) {
    const b = buf[p] as number
    if (b === 0x66) has66 = true
    else if (b === 0x67) addr32 = true
    else if (b === 0xf2) hasF2 = true
    else if (b === 0xf3) hasF3 = true
    p++
  }

  if (p < buf.length && (buf[p] as number) >= 0x40 && (buf[p] as number) <= 0x4f) {
    const rex = buf[p] as number
    rexW = (rex & 8) !== 0
    rexR = (rex & 4) !== 0
    rexX = (rex & 2) !== 0
    rexB = (rex & 1) !== 0
    p++
  }

  if (p >= buf.length) throw new Error(`truncated x64 opcode at ${hexPc(pc)}`)

  let map = 0
  let op = buf[p] as number
  let isVex = false
  let vexPp = 0

  if (op === 0xc5) {
    // 2-byte VEX
    if (p + 2 >= buf.length) throw new Error(`truncated 2-byte VEX at ${hexPc(pc)}`)
    isVex = true
    const v1 = buf[p + 1] as number
    rexR = (v1 & 0x80) === 0
    vexPp = v1 & 3
    map = 1
    op = buf[p + 2] as number
    p += 3
  } else if (op === 0xc4) {
    // 3-byte VEX
    if (p + 3 >= buf.length) throw new Error(`truncated 3-byte VEX at ${hexPc(pc)}`)
    isVex = true
    const v1 = buf[p + 1] as number
    const v2 = buf[p + 2] as number
    rexR = (v1 & 0x80) === 0
    rexX = (v1 & 0x40) === 0
    rexB = (v1 & 0x20) === 0
    map = v1 & 0x1f
    rexW = (v2 & 0x80) !== 0
    vexPp = v2 & 3
    op = buf[p + 3] as number
    p += 4
  } else if (op === 0x0f) {
    if (p + 1 >= buf.length) throw new Error(`truncated 0F opcode at ${hexPc(pc)}`)
    const b1 = buf[p + 1] as number
    if (b1 === 0x38) {
      if (p + 2 >= buf.length) throw new Error(`truncated 0F 38 opcode at ${hexPc(pc)}`)
      map = 2
      op = buf[p + 2] as number
      p += 3
    } else if (b1 === 0x3a) {
      if (p + 2 >= buf.length) throw new Error(`truncated 0F 3A opcode at ${hexPc(pc)}`)
      map = 3
      op = buf[p + 2] as number
      p += 3
    } else {
      map = 1
      op = b1
      p += 2
    }
  } else {
    p += 1
  }

  if (isVex) {
    if (vexPp === 1) has66 = true
    else if (vexPp === 2) hasF3 = true
    else if (vexPp === 3) hasF2 = true
  }

  const targets: number[] = []
  let fallsThrough = true
  let isUnconditionalJump = false
  const slotReads: string[] = []
  const slotWrites: string[] = []

  const recordSlot = (list: string[], slot: string | null, wide16 = false) => {
    if (!slot) return
    list.push(slot)
    if (wide16) {
      const sep = slot.indexOf(":")
      const base = slot.slice(0, sep)
      const disp = Number.parseInt(slot.slice(sep + 1), 10)
      list.push(`${base}:${disp + 8}`)
    }
  }

  if (map === 0) {
    if (X64_MAP0_SINGLE.has(op)) {
      if (op === 0xc3 || op === 0xcb || op === 0xcf || op === 0xd6 || op === 0xf4 || op === 0xcc) {
        fallsThrough = false
      }
    } else if (op >= 0x70 && op <= 0x7f) {
      if (p + 1 > buf.length) throw new Error(`truncated jcc rel8 at ${hexPc(pc)}`)
      const rel = buf.readInt8(p)
      p += 1
      targets.push(pc + (p - pos) + rel)
    } else if (X64_MAP0_IMM8.has(op)) {
      if (p + 1 > buf.length) throw new Error(`truncated imm8 at ${hexPc(pc)}`)
      const rel = buf.readInt8(p)
      p += 1
      if (op === 0xeb) {
        targets.push(pc + (p - pos) + rel)
        fallsThrough = false
        isUnconditionalJump = true
      } else if (op >= 0xe0 && op <= 0xe3) {
        targets.push(pc + (p - pos) + rel)
      }
    } else if (X64_MAP0_IMM16_32.has(op)) {
      const immBytes = has66 && op !== 0xe8 && op !== 0xe9 && op !== 0x68 ? 2 : 4
      if (p + immBytes > buf.length) throw new Error(`truncated imm32 at ${hexPc(pc)}`)
      const rel = immBytes === 4 ? buf.readInt32LE(p) : buf.readInt16LE(p)
      p += immBytes
      if (op === 0xe9) {
        targets.push(pc + (p - pos) + rel)
        fallsThrough = false
        isUnconditionalJump = true
      }
    } else if (op >= 0xb8 && op <= 0xbf) {
      const immBytes = rexW ? 8 : has66 ? 2 : 4
      if (p + immBytes > buf.length) throw new Error(`truncated mov imm at ${hexPc(pc)}`)
      p += immBytes
    } else if (op >= 0xa0 && op <= 0xa3) {
      const moffsBytes = addr32 ? 4 : 8
      if (p + moffsBytes > buf.length) throw new Error(`truncated moffs at ${hexPc(pc)}`)
      p += moffsBytes
    } else if (op === 0xc2 || op === 0xca) {
      if (p + 2 > buf.length) throw new Error(`truncated ret imm16 at ${hexPc(pc)}`)
      p += 2
      fallsThrough = false
    } else if (op === 0xc8) {
      if (p + 3 > buf.length) throw new Error(`truncated enter at ${hexPc(pc)}`)
      p += 3
    } else {
      // ModR/M map-0 opcodes
      const m = decodeModRm(buf, p, pc, rexR, rexX, rexB, addr32)
      p = m.nextPos
      if (op === 0x80 || op === 0x82 || op === 0x83 || op === 0x6b || op === 0xc0 || op === 0xc1 || op === 0xc6) {
        if (p + 1 > buf.length) throw new Error(`truncated ModR/M imm8 at ${hexPc(pc)}`)
        p += 1
      } else if (op === 0x81 || op === 0x69 || op === 0xc7) {
        const immBytes = has66 ? 2 : 4
        if (p + immBytes > buf.length) throw new Error(`truncated ModR/M imm32 at ${hexPc(pc)}`)
        p += immBytes
      } else if (op === 0xf6 && m.rawReg <= 1) {
        if (p + 1 > buf.length) throw new Error(`truncated test imm8 at ${hexPc(pc)}`)
        p += 1
      } else if (op === 0xf7 && m.rawReg <= 1) {
        const immBytes = has66 ? 2 : 4
        if (p + immBytes > buf.length) throw new Error(`truncated test imm32 at ${hexPc(pc)}`)
        p += immBytes
      }

      if (m.mod !== 3 && m.slot) {
        if (op === 0x8d) {
          // LEA computes address only
        } else if (op === 0x89 || op === 0xc7 || op === 0x8f) {
          // 32/64-bit pure overwrite (MOV r/m, r; MOV r/m, imm32; POP r/m64)
          if (!has66) recordSlot(slotWrites, m.slot)
        } else if (op === 0x88 || op === 0xc6) {
          // 8-bit byte write does not initialize a full 64-bit stack slot
        } else if (
          op === 0x8a ||
          op === 0x8b ||
          op === 0x63 ||
          op === 0x84 ||
          op === 0x85 ||
          (op >= 0x38 && op <= 0x3b) ||
          op === 0x69 ||
          op === 0x6b ||
          (op & 0xc6) === 0x02 // ALU reg, r/m
        ) {
          recordSlot(slotReads, m.slot)
        } else if (
          (op & 0xc6) === 0x00 ||
          op === 0x86 ||
          op === 0x87 ||
          (op >= 0xc0 && op <= 0xc1) ||
          (op >= 0xd0 && op <= 0xd3) ||
          op === 0xfe
        ) {
          // ALU r/m, reg; XCHG; shifts; Grp4 INC/DEC
          recordSlot(slotReads, m.slot)
          if (!has66 && op !== 0xfe && (op & 1) === 1) recordSlot(slotWrites, m.slot)
        } else if (op >= 0x80 && op <= 0x83) {
          recordSlot(slotReads, m.slot)
          if (m.rawReg !== 7 && (op === 0x81 || op === 0x83) && !has66) recordSlot(slotWrites, m.slot)
        } else if (op === 0xf6 || op === 0xf7) {
          recordSlot(slotReads, m.slot)
          if ((m.rawReg === 2 || m.rawReg === 3) && op === 0xf7 && !has66) recordSlot(slotWrites, m.slot)
        } else if (op === 0xff) {
          recordSlot(slotReads, m.slot)
          if ((m.rawReg === 0 || m.rawReg === 1) && !has66) recordSlot(slotWrites, m.slot)
        } else if (op >= 0xd8 && op <= 0xdf) {
          // x87 FPU memory operands: conservative read unless fstp/fistp
          recordSlot(slotReads, m.slot)
        }
      }

      if (op === 0xff && (m.rawReg === 4 || m.rawReg === 5)) {
        // Indirect JMP r/m64
        fallsThrough = false
      }
    }
  } else if (map === 1) {
    if (op >= 0x80 && op <= 0x8f) {
      if (p + 4 > buf.length) throw new Error(`truncated jcc rel32 at ${hexPc(pc)}`)
      const rel = buf.readInt32LE(p)
      p += 4
      targets.push(pc + (p - pos) + rel)
    } else if (X64_MAP1_NO_MODRM.has(op)) {
      if (op === 0x0b) fallsThrough = false // ud2
    } else {
      const m = decodeModRm(buf, p, pc, rexR, rexX, rexB, addr32)
      p = m.nextPos
      if (X64_MAP1_MODRM_IMM8.has(op)) {
        if (p + 1 > buf.length) throw new Error(`truncated 0F imm8 at ${hexPc(pc)}`)
        p += 1
      }
      if (m.mod !== 3 && m.slot) {
        if (op === 0x1f || op === 0x0d || op === 0x18) {
          // Multi-byte NOP / PREFETCH: no memory access
        } else if (op >= 0x90 && op <= 0x9f) {
          // SETcc writes 1 byte only
        } else if (op === 0x11 || op === 0x29 || op === 0x2b || op === 0x7f || op === 0xe7) {
          const isScalar = op === 0x11 && (hasF2 || hasF3)
          recordSlot(slotWrites, m.slot, !isScalar)
        } else if (op === 0x13 || op === 0x17 || op === 0xd6) {
          recordSlot(slotWrites, m.slot, false)
        } else if (op === 0x7e && !hasF3) {
          // 66 0F 7E / 0F 7E: MOVD/MOVQ r/m, xmm (F3 0F 7E is MOVQ xmm, r/m)
          recordSlot(slotWrites, m.slot, false)
        } else if (op === 0x10 || op === 0x28 || op === 0x6f) {
          const isScalar = op === 0x10 && (hasF2 || hasF3)
          recordSlot(slotReads, m.slot, !isScalar)
        } else {
          recordSlot(slotReads, m.slot, false)
        }
      }
    }
  } else if (map === 2) {
    const m = decodeModRm(buf, p, pc, rexR, rexX, rexB, addr32)
    p = m.nextPos
    if (m.mod !== 3 && m.slot) {
      if (op === 0xf1 && !hasF2) {
        if (!has66) recordSlot(slotWrites, m.slot)
      } else {
        recordSlot(slotReads, m.slot)
      }
    }
  } else if (map === 3) {
    const m = decodeModRm(buf, p, pc, rexR, rexX, rexB, addr32)
    p = m.nextPos
    if (p + 1 > buf.length) throw new Error(`truncated 0F 3A imm8 at ${hexPc(pc)}`)
    p += 1
    if (m.mod !== 3 && m.slot) {
      if (op === 0x16 || op === 0x17) {
        recordSlot(slotWrites, m.slot)
      } else if (op === 0x14 || op === 0x15) {
        // PEXTRB / PEXTRW write 1-2 bytes only
      } else {
        recordSlot(slotReads, m.slot)
      }
    }
  } else {
    throw new Error(`unsupported VEX map ${map} at ${hexPc(pc)}`)
  }

  return {
    pc,
    length: p - pos,
    targets,
    fallsThrough,
    isUnconditionalJump,
    slotReads,
    slotWrites,
  }
}

function decodeBodyCfg(
  slice: Buffer,
  bodyStart: number,
  arch: "x64" | "arm64",
  seeds: Iterable<number>,
): Map<number, DecodedInsn> {
  const bodyEnd = bodyStart + slice.length
  const insns = new Map<number, DecodedInsn>()
  const queue: number[] = []
  for (const seed of seeds) {
    if (seed >= bodyStart && seed < bodyEnd) queue.push(seed)
  }

  while (queue.length > 0) {
    const pc = queue.pop() as number
    if (pc < bodyStart || pc >= bodyEnd || insns.has(pc)) continue
    const insn =
      arch === "arm64" ? decodeArm64Insn(slice, pc - bodyStart, pc) : decodeX64Insn(slice, pc - bodyStart, pc)
    insns.set(pc, insn)
    if (insn.fallsThrough) {
      const next = pc + insn.length
      if (next >= bodyStart && next < bodyEnd && !insns.has(next)) queue.push(next)
    }
    for (const target of insn.targets) {
      if (target >= bodyStart && target < bodyEnd && !insns.has(target)) queue.push(target)
    }
  }
  return insns
}

// Return the first reachable PC from startPc that reads `slot` before `slot` is overwritten, or null if dead.
function findLiveSlotReader(insns: ReadonlyMap<number, DecodedInsn>, startPc: number, slot: string): number | null {
  const visited = new Set<number>()
  const queue: number[] = [startPc]
  while (queue.length > 0) {
    const pc = queue.shift() as number
    if (visited.has(pc)) continue
    visited.add(pc)
    const insn = insns.get(pc)
    if (!insn) continue
    if (insn.slotReads.includes(slot)) return pc
    if (insn.slotWrites.includes(slot)) continue
    if (insn.fallsThrough) queue.push(pc + insn.length)
    for (const t of insn.targets) queue.push(t)
  }
  return null
}

// Check whether `slot` is guaranteed written on every path from `entryPc` to `goalPc` in `insns`
// (and `goalPc` is actually reachable from `entryPc`).
function isMustInitializedBeforeJump(
  insns: ReadonlyMap<number, DecodedInsn>,
  entryPc: number,
  goalPc: number,
  slot: string,
): boolean {
  // First confirm goalPc is reachable from entryPc at all; if not (e.g. indirect switch dispatch), fail closed.
  const reachable = new Set<number>()
  const rQueue: number[] = [entryPc]
  while (rQueue.length > 0) {
    const pc = rQueue.pop() as number
    if (reachable.has(pc)) continue
    const insn = insns.get(pc)
    if (!insn) continue
    reachable.add(pc)
    if (pc === goalPc) continue
    if (insn.fallsThrough) rQueue.push(pc + insn.length)
    for (const t of insn.targets) rQueue.push(t)
  }
  if (!reachable.has(goalPc)) return false

  // Explore paths from entryPc without crossing a pure write to `slot`; if goalPc is reached, an uninitialized path exists.
  const uninitVisited = new Set<number>()
  const uQueue: number[] = [entryPc]
  while (uQueue.length > 0) {
    const pc = uQueue.pop() as number
    if (uninitVisited.has(pc)) continue
    uninitVisited.add(pc)
    if (pc === goalPc) return false
    const insn = insns.get(pc)
    if (!insn) continue
    const pureWrite = insn.slotWrites.includes(slot) && !insn.slotReads.includes(slot)
    if (pureWrite) continue
    if (insn.fallsThrough) uQueue.push(pc + insn.length)
    for (const t of insn.targets) uQueue.push(t)
  }
  return true
}

export function auditTargetMidFunctionJumps(stockBytes: Buffer, target: AotTargetLockfile): TargetJumpSafetyReport {
  if (target.arch !== "x64" && target.arch !== "arm64") {
    throw new Error(`unsupported AOT target architecture for jump safety audit: ${target.arch}`)
  }
  const arch = target.arch
  const image = parseImage(stockBytes, "stock")
  const edits = selectTargetEdits(target, false)

  const editsByBody = new Map<number, typeof edits>()
  for (const edit of edits) {
    const origBytes = Buffer.from(edit.original, "hex")
    const actualStock = stockBytes.subarray(edit.fileOffset, edit.fileOffset + origBytes.length)
    if (!actualStock.equals(origBytes)) {
      throw new Error(
        `AOT edit ${edit.name} at ${hexPc(edit.fileOffset)} stock mismatch: expected ${edit.original}, got ${actualStock.toString("hex")}`,
      )
    }
    const bodyIndex = image.locate(edit.fileOffset)
    if (bodyIndex === null) continue
    const list = editsByBody.get(bodyIndex) ?? []
    list.push(edit)
    editsByBody.set(bodyIndex, list)
  }

  let checkedForwardJumps = 0
  const violations: JumpSlotViolation[] = []

  for (const [bodyIndex, bodyEdits] of editsByBody) {
    const b = image.body(bodyIndex)
    const stockSlice = stockBytes.subarray(b.start, b.end)
    const patchedSlice = Buffer.from(stockSlice)
    for (const edit of bodyEdits) {
      if (edit.fileOffset + edit.patched.length / 2 > b.end) {
        throw new Error(`AOT edit ${edit.name} crosses end of function body fn#${b.functionId}`)
      }
      Buffer.from(edit.patched, "hex").copy(patchedSlice, edit.fileOffset - b.start)
    }

    const siteReturnPcs = b.sites
      .filter((s) => {
        if (s.returnOffset <= 0 || s.returnOffset >= stockSlice.length) return false
        if (s.kind === "FirstRead" || s.kind === "TailCall" || s.kind === "TailConstruct") return false
        if (target.arch === "arm64") return s.returnOffset % 4 === 0
        return s.returnOffset >= 5 && stockSlice[s.returnOffset - 5] === 0xe8
      })
      .map((s) => b.start + s.returnOffset)
    const editStartPcs = bodyEdits.map((e) => e.fileOffset)
    const stockInsns = decodeBodyCfg(stockSlice, b.start, arch, [b.start, ...siteReturnPcs, ...editStartPcs])

    // Decode patched instructions starting from body entry, edit starts, and non-overwritten call-return sites.
    const validPatchedSeeds = [
      b.start,
      ...editStartPcs,
      ...siteReturnPcs.filter(
        (retPc) => !bodyEdits.some((e) => retPc > e.fileOffset && retPc < e.fileOffset + e.patched.length / 2),
      ),
    ]
    const patchedInsns = decodeBodyCfg(patchedSlice, b.start, arch, validPatchedSeeds)

    for (const edit of bodyEdits) {
      const editEnd = edit.fileOffset + edit.patched.length / 2
      // Check every patched unconditional jump inside [edit.fileOffset, editEnd) that lands forward inside (editEnd, b.end).
      const editInsns = [...patchedInsns.values()]
        .filter((insn) => insn.pc >= edit.fileOffset && insn.pc < editEnd && insn.isUnconditionalJump)
        .sort((x, y) => x.pc - y.pc)

      for (const jumpInsn of editInsns) {
        const jumpTarget = jumpInsn.targets[0]
        if (jumpTarget === undefined || jumpTarget <= jumpInsn.pc + jumpInsn.length || jumpTarget >= b.end) continue
        checkedForwardJumps++

        // If stock already had a direct branch inside [edit.fileOffset, editEnd) targeting this exact jumpTarget
        // without intervening slot writes before that stock branch, record stock pre-branch writes too.
        let stockAlreadyBranchedFromEditStart = false
        const stockStartInsn = stockInsns.get(edit.fileOffset)
        if (stockStartInsn?.targets.includes(jumpTarget)) {
          stockAlreadyBranchedFromEditStart = true
        }
        if (stockAlreadyBranchedFromEditStart) continue

        // Collect all frame stack slots written by stock instructions in the skipped interval [edit.fileOffset, jumpTarget).
        const skippedSlotWriters = new Map<string, number>()
        for (const sInsn of stockInsns.values()) {
          if (sInsn.pc < edit.fileOffset || sInsn.pc >= jumpTarget) continue
          for (const slot of sInsn.slotWrites) {
            if (!skippedSlotWriters.has(slot)) {
              skippedSlotWriters.set(slot, sInsn.pc)
            }
          }
        }
        if (skippedSlotWriters.size === 0) continue

        for (const [slot, skippedWriterPc] of skippedSlotWriters) {
          const liveReaderPc = findLiveSlotReader(patchedInsns, jumpTarget, slot)
          if (liveReaderPc === null) continue

          // Slot is live at jumpTarget! Verify it is guaranteed initialized before jumpInsn.pc:
          // either within the edit's own prefix [edit.fileOffset, jumpInsn.pc), or on every path from b.start to jumpInsn.pc.
          const initInEditPrefix = isMustInitializedBeforeJump(patchedInsns, edit.fileOffset, jumpInsn.pc, slot)
          const initFromBodyStart =
            initInEditPrefix || isMustInitializedBeforeJump(patchedInsns, b.start, jumpInsn.pc, slot)

          if (!initFromBodyStart) {
            violations.push({
              editName: edit.name,
              functionIndex: bodyIndex,
              functionId: b.functionId,
              jumpPc: jumpInsn.pc,
              jumpTarget,
              slot,
              skippedWriterPc,
              liveReaderPc,
            })
          }
        }
      }
    }
  }

  return {
    platform: target.platform,
    checkedBodies: editsByBody.size,
    checkedForwardJumps,
    violations,
  }
}

export function verifyTargetMidFunctionJumpSafety(
  stockBytes: Buffer,
  target: AotTargetLockfile,
): TargetJumpSafetyReport {
  const report = auditTargetMidFunctionJumps(stockBytes, target)
  if (report.violations.length > 0) {
    const details = report.violations
      .map(
        (v) =>
          `${v.editName} (${hexPc(v.jumpPc)} -> ${hexPc(v.jumpTarget)} in fn#${v.functionId}): skips write to ${formatSlot(v.slot)} at ${hexPc(v.skippedWriterPc)} consumed live at ${hexPc(v.liveReaderPc)}`,
      )
      .join("\n")
    throw new Error(`unsafe AOT mid-function jump stack-slot skip on ${target.platform}:\n${details}`)
  }
  return report
}
