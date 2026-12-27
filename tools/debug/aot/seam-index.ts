// Single-pass dynamic indexer for BUNAOT01 x86-64 ELF and arm64 Mach-O images.
// Derives all runtime stub addresses, site-cache bases, StringCells offsets,
// direct call/tail-jump graphs (including ARM64 ADRP+ADD+BR long-branch veneers),
// and string/property references strictly from image metadata and machine code
// patterns—never from hardcoded release offsets.
import type { parseImage } from "./image"
import { check } from "./streams"

export type ParsedImage = ReturnType<typeof parseImage>
export type BodyInfo = ReturnType<ParsedImage["body"]>

export type RefKind = "literal_resolver" | "literal_cached_r13" | "literal_inline_cell" | "property_key" | "ident_stub"

export type SymbolRef = {
  pc: number
  bodyIndex: number
  kind: RefKind
  text: string
}

export type CallEdge = {
  pc: number
  target: number
  callerIndex: number
  callerFunctionId: number
  kind: "call" | "tail_jmp"
}

export type SeamIndex = {
  container: "elf64-x86_64" | "macho64-arm64"
  callSize: 4 | 5
  file: Buffer
  image: ParsedImage
  codeStart: number
  sharedEnd: number
  funcEnd: number
  isSharedPc: (pc: number) => boolean
  allocators: Set<number>
  stringResolvers: Set<number>
  identStubs: Map<number, number>
  siteCacheBase: number
  stringCellsOffset: number
  siteNames: Map<number, string>
  decodeLiteral: (id: number) => string | null
  incomingCalls: Map<number, CallEdge[]>
  bodyCalls: (bodyIndex: number) => CallEdge[]
  bodyRefs: (bodyIndex: number) => SymbolRef[]
  bodyDirectCallCount: (targetPc: number) => number
  findBodiesByMatcher: (predicate: (text: string, kind: RefKind) => boolean) => Map<number, SymbolRef[]>
  allIndexedRefs: Map<number, SymbolRef[]>
}

const ALLOCATOR_SIG = Buffer.from("4d8b8db8230000", "hex")
const STRING_CELLS_SIG = Buffer.from("00000600", "hex")

function createStringHeaderDecoder(file: Buffer, image: ParsedImage): (id: number) => string | null {
  const { header } = image
  const vaDelta = header.address - header.base
  const shOff = header.sections.StringHeaders.fileOffset
  const lsOff = header.sections.LongStrings.fileOffset
  const lsLen = header.sections.LongStrings.size
  const textSec = header.sections.Text
  const stringHeaderCount = header.numbers.endOfStringHeaders
  const imageForm = header.options.imageForm
  const cache = new Map<number, string | null>()

  return function decodeStringHeader(index: number): string | null {
    if (index < 0 || index >= stringHeaderCount) return null
    const cached = cache.get(index)
    if (cached !== undefined) return cached
    let res: string | null = null
    if (imageForm === 1) {
      const impl = shOff + 8 * index
      const w0 = file.readUInt32LE(impl)
      const w1 = file.readUInt32LE(impl + 4)
      if (w1 !== 0) {
        const wide = Boolean(w1 & 0x01000000)
        let relOff = 0
        let len = 0
        if (w0 & 255) {
          relOff = w0 >>> 8
          len = w0 & 255
        } else {
          const lp = lsOff + 4 * (w0 >>> 8)
          if (lp + 12 <= lsOff + lsLen && file.readUInt32LE(lp) === 0) {
            relOff = file.readUInt32LE(lp + 4)
            len = file.readUInt32LE(lp + 8)
          }
        }
        const byteLen = len * (wide ? 2 : 1)
        if (len > 0 && len <= 512 && relOff + byteLen <= textSec.size) {
          res = file.toString(
            wide ? "utf16le" : "latin1",
            textSec.fileOffset + relOff,
            textSec.fileOffset + relOff + byteLen,
          )
        }
      }
    } else {
      const impl = shOff + 24 * index
      const size = file.readUInt32LE(impl + 4)
      if (size > 0 && size <= 512) {
        const start = Number(file.readBigUInt64LE(impl + 8)) - vaDelta
        const flags = file.readUInt32LE(impl + 16)
        const wide = !(flags & 4)
        const byteLen = size * (wide ? 2 : 1)
        if (start >= textSec.fileOffset && start + byteLen <= textSec.fileOffset + textSec.size) {
          res = file.toString(wide ? "utf16le" : "latin1", start, start + byteLen)
        }
      }
    }
    cache.set(index, res)
    return res
  }
}

function createLiteralDecoder(
  file: Buffer,
  image: ParsedImage,
  decodeStringHeader: (id: number) => string | null,
): (id: number) => string | null {
  const { header, text, program } = image
  const scOff = header.sections.StringConstants.fileOffset
  const lsOff = header.sections.LongStrings.fileOffset
  const lsLen = header.sections.LongStrings.size
  const textSec = header.sections.Text
  const placedCount = header.numbers.numberOfPlacedConstants
  const stringCellCount = program.numberOfStringCells
  const litCache = new Map<number, string | null>()

  return function decodeLiteral(id: number): string | null {
    if (id < 0 || id >= stringCellCount) return null
    const cached = litCache.get(id)
    if (cached !== undefined) return cached
    let res: string | null = null
    if (id < placedCount) {
      res = text.placed(id)
    } else {
      const word = file.readUInt32LE(scOff + 4 * id)
      const index = word & 0xffffff
      if (word >>> 31) {
        if (word & 0x20000000) {
          if (index < placedCount) res = text.placed(index)
        } else if (index < text.coded.length) {
          const s = text.coded[index]
          if (s.length <= 512) res = s
        }
      } else if (word & 0x8000000) {
        const p = lsOff + 4 * index
        if (p + 12 <= lsOff + lsLen) {
          const v = file.readUInt32LE(p)
          const relOff = v & 255 ? v >>> 8 : file.readUInt32LE(p + 4)
          const len = v & 255 ? v & 255 : file.readUInt32LE(p + 8)
          const wide = Boolean(word & 0x1000000)
          const byteLen = len * (wide ? 2 : 1)
          if (len > 0 && len <= 512 && relOff + byteLen <= textSec.size) {
            res = file.toString(
              wide ? "utf16le" : "latin1",
              textSec.fileOffset + relOff,
              textSec.fileOffset + relOff + byteLen,
            )
          }
        }
      } else {
        res = decodeStringHeader(index)
      }
    }
    litCache.set(id, res)
    return res
  }
}

export function resolveArm64BranchTarget(
  file: Buffer,
  pc: number,
  insn: number,
  codeStart: number,
  funcEnd: number,
): number {
  const imm26 = (insn << 6) >> 6
  const dst = pc + imm26 * 4
  if (dst >= codeStart && dst + 12 <= funcEnd) {
    const w0 = file.readUInt32LE(dst)
    if ((w0 & 0x9f00001f) >>> 0 === 0x90000010) {
      const w1 = file.readUInt32LE(dst + 4)
      const w2 = file.readUInt32LE(dst + 8)
      if ((w1 & 0xffc003ff) >>> 0 === 0x91000210 && w2 === 0xd61f0200) {
        const immlo = (w0 >>> 29) & 3
        const immhi = (w0 >>> 5) & 0x7ffff
        const imm21 = (((immhi << 2) | immlo) << 11) >> 11
        const shift = (w1 >>> 22) & 1 ? 12 : 0
        const off12 = ((w1 >>> 10) & 0xfff) << shift
        return (dst & ~0xfff) + imm21 * 4096 + off12
      }
    }
  }
  return dst
}

function buildArm64SeamIndex(
  file: Buffer,
  image: ParsedImage,
  watchPredicate: (text: string, kind: RefKind) => boolean,
): SeamIndex {
  const { header, text, program } = image
  const codeStart = header.codeBase
  const sharedSize = header.code.sharedCodeSize
  const funcEnd = codeStart + header.code.functionsEnd
  const sharedRanges: readonly (readonly [number, number])[] =
    image.shared.length > 0
      ? image.shared.map((rel) => [codeStart + rel, codeStart + rel + sharedSize] as const)
      : [[codeStart, codeStart + sharedSize] as const]
  const sharedEnd = sharedRanges[0][1]
  const isSharedPc = (pc: number): boolean => {
    for (const [lo, hi] of sharedRanges) {
      if (pc >= lo && pc < hi) return true
    }
    return false
  }
  const stringCellCount = program.numberOfStringCells
  const stringHeaderCount = header.numbers.endOfStringHeaders
  const identCount = header.numbers.endOfIdentifiers
  const decodeStringHeader = createStringHeaderDecoder(file, image)
  const decodeLiteral = createLiteralDecoder(file, image, decodeStringHeader)

  // Pass 1: discover called shared stubs, per-register immediate spans, and direct user calls/tail-jumps.
  const calledStubs = new Set<number>()
  const stubRegImms = new Map<number, Map<number, { min: number; max: number; count: number }>>()
  const incomingCalls = new Map<number, CallEdge[]>()
  let curCaller: BodyInfo | null = null

  function bodyAt(pc: number): BodyInfo | null {
    if (curCaller && pc >= curCaller.start && pc < curCaller.end) return curCaller
    const idx = image.locate(pc)
    if (idx === null) return null
    curCaller = image.body(idx)
    return curCaller
  }

  const regVal = new Float64Array(32)
  const regPc = new Int32Array(32).fill(-1)
  let trackedBodyIndex = -1

  for (let pc = codeStart; pc + 4 <= funcEnd; pc += 4) {
    if (isSharedPc(pc)) continue
    const caller = bodyAt(pc)
    if (!caller) continue
    if (caller.index !== trackedBodyIndex) {
      trackedBodyIndex = caller.index
      regPc.fill(-1)
    }

    const insn = file.readUInt32LE(pc)
    const op6 = insn >>> 26

    if ((insn & 0x7f800000) === 0x52800000) {
      const rd = insn & 0x1f
      if (rd < 31) {
        const hw = (insn >>> 21) & 3
        regVal[rd] = ((insn >>> 5) & 0xffff) * 2 ** (hw * 16)
        regPc[rd] = pc
      }
      continue
    }
    if ((insn & 0x7f800000) === 0x72800000) {
      const rd = insn & 0x1f
      if (rd < 31 && regPc[rd] === pc - 4) {
        const hw = (insn >>> 21) & 3
        regVal[rd] += ((insn >>> 5) & 0xffff) * 2 ** (hw * 16)
      }
      continue
    }

    if (op6 !== 0b100101 && op6 !== 0b000101) continue
    const isCall = op6 === 0b100101
    const dst = resolveArm64BranchTarget(file, pc, insn, codeStart, funcEnd)

    if (isCall && isSharedPc(dst)) {
      calledStubs.add(dst)
      let byReg = stubRegImms.get(dst)
      if (!byReg) {
        byReg = new Map()
        stubRegImms.set(dst, byReg)
      }
      for (let r = 0; r < 16; r++) {
        if (regPc[r] >= Math.max(caller.start, pc - 20)) {
          const imm = regVal[r]
          const prev = byReg.get(r)
          if (prev) {
            prev.count++
            if (imm < prev.min) prev.min = imm
            if (imm > prev.max) prev.max = imm
          } else {
            byReg.set(r, { min: imm, max: imm, count: 1 })
          }
        }
      }
      for (let r = 0; r <= 18; r++) regPc[r] = -1
      continue
    }

    if (!isSharedPc(dst) && dst >= codeStart && dst < funcEnd) {
      if (!isCall && dst >= caller.start && dst < caller.end) continue
      // Skip the BL to an intra-body veneer ONLY? No: when BL targets an intra-body veneer,
      // `dst` is ALREADY resolved to the real external target outside `caller`!
      const edge: CallEdge = {
        pc,
        target: dst,
        callerIndex: caller.index,
        callerFunctionId: caller.functionId,
        kind: isCall ? "call" : "tail_jmp",
      }
      const list = incomingCalls.get(dst)
      if (list) list.push(edge)
      else incomingCalls.set(dst, [edge])
    }

    if (isCall) {
      for (let r = 0; r <= 18; r++) regPc[r] = -1
    }
  }

  // Classify shared stubs dynamically.
  const allocators = new Set<number>()
  const stringResolvers = new Set<number>()
  const stringResolverReg = new Map<number, { reg: number; kind: "literal_resolver" | "literal_inline_cell" }>()

  function inspectSharedStringResolver(
    startPc: number,
  ): { reg: number; kind: "literal_resolver" | "literal_inline_cell" } | null {
    let basePc = startPc
    for (let hop = 0; hop < 3; hop++) {
      const winEnd = Math.min(funcEnd, basePc + 64)
      let jumped = false
      for (let p = basePc; p + 4 <= winEnd; p += 4) {
        if (!isSharedPc(p)) break
        const w = file.readUInt32LE(p)
        // 1) ADD X<rb>, X26, #0x60, LSL #12 (0x91418340 | rb) => cached StringCells resolver ("literal_resolver")
        // 2) LDR X<rb>, [X26, #0x2438] (0xf9521f40 | rb) => fresh JSString from StringImpl table ("literal_inline_cell")
        const isCachedCells = (w & 0xffffffe0) >>> 0 === 0x91418340
        const isImplTable = (w & 0xffffffe0) >>> 0 === 0xf9521f40
        if (isCachedCells || isImplTable) {
          const kind = isCachedCells ? "literal_resolver" : "literal_inline_cell"
          const rb = w & 0x1f
          for (let q = p + 4; q + 4 <= Math.min(funcEnd, p + 20); q += 4) {
            const l = file.readUInt32LE(q)
            if ((l & 0x3fe00be0) >>> 0 === (0x38600800 | (rb << 5)) >>> 0) {
              const rm = (l >>> 16) & 0x1f
              if (rm < 31) return { reg: rm, kind }
            }
          }
          return { reg: -1, kind }
        }
        if (p - basePc <= 12 && w >>> 26 === 0b000101) {
          const target = p + ((w << 6) >> 6) * 4
          if (isSharedPc(target)) {
            basePc = target
            jumped = true
            break
          }
        }
      }
      if (!jumped) break
    }
    return null
  }

  for (const stub of calledStubs) {
    const winEnd = Math.min(funcEnd, stub + 24)
    let isAlloc = false
    for (let p = stub; p + 4 <= winEnd; p += 4) {
      const w = file.readUInt32LE(p)
      // LDR Xd, [X26, #0x23b8] => 0xf951df40 | rd
      if ((w & 0xffffffe0) >>> 0 === 0xf951df40) {
        isAlloc = true
        break
      }
    }
    if (isAlloc) {
      allocators.add(stub)
      continue
    }
    const info = inspectSharedStringResolver(stub)
    if (info !== null) {
      const byReg = stubRegImms.get(stub)
      const maxIndex = info.kind === "literal_resolver" ? stringCellCount : stringHeaderCount
      if (info.reg >= 0) {
        const stats = byReg?.get(info.reg)
        if (!stats || stats.max < maxIndex) {
          if (info.kind === "literal_resolver") stringResolvers.add(stub)
          stringResolverReg.set(stub, info)
        }
      } else if (byReg && byReg.size > 0) {
        const [domReg, domStats] = [...byReg.entries()].sort((a, b) => b[1].count - a[1].count)[0]
        if (domStats.max < maxIndex) {
          if (info.kind === "literal_resolver") stringResolvers.add(stub)
          stringResolverReg.set(stub, { reg: domReg, kind: info.kind })
        }
      }
    }
  }
  check(allocators.size > 0, "discovered ARM64 JSFinalObject allocator stubs")
  check(stringResolvers.size > 0, "discovered ARM64 string literal resolver stubs")

  const stringCellsOffset = 0x60000

  // Discover uncached identifier getter stubs in shared ranges:
  //   MOVZ W9, #low16 ; B <sharedHelper>
  //   MOVZ W9, #low16 ; MOVK W9, #high16, LSL #16 ; B <sharedHelper>
  // plus 1-3 instruction MOV / B thunks leading into them.
  const identStubs = new Map<number, number>()
  const directIdentTargets = new Map<number, number>()
  for (const [sLo, sHi] of sharedRanges) {
    for (let p = sLo; p + 8 <= sHi; p += 4) {
      const w0 = file.readUInt32LE(p)
      // MOVZ W9/X9, #imm16 (shift 0): 0x52800009 or 0xd2800009
      if ((w0 & 0x7fe0001f) !== 0x52800009) continue
      const low16 = (w0 >>> 5) & 0xffff
      const w1 = file.readUInt32LE(p + 4)
      if (w1 >>> 26 === 0b000101) {
        const jmpDst = p + 4 + ((w1 << 6) >> 6) * 4
        if (low16 > 0 && low16 < identCount && isSharedPc(jmpDst)) {
          identStubs.set(p, low16)
          directIdentTargets.set(p, low16)
        }
      } else if (p + 12 <= sHi && (w1 & 0x7fe0001f) === 0x72a00009) {
        const high16 = (w1 >>> 5) & 0xffff
        const id = low16 + high16 * 65536
        const w2 = file.readUInt32LE(p + 8)
        if (w2 >>> 26 === 0b000101) {
          const jmpDst = p + 8 + ((w2 << 6) >> 6) * 4
          if (id > 0 && id < identCount && isSharedPc(jmpDst)) {
            identStubs.set(p, id)
            directIdentTargets.set(p, id)
          }
        }
      }
    }
  }
  for (const stub of calledStubs) {
    if (identStubs.has(stub)) continue
    let cur = stub
    for (let steps = 0; steps < 3; steps++) {
      const targetId = directIdentTargets.get(cur)
      if (targetId !== undefined) {
        identStubs.set(stub, targetId)
        break
      }
      if (!isSharedPc(cur)) break
      const w = file.readUInt32LE(cur)
      // MOV Xd, Xm (ORR Xd, XZR, Xm) or MOV Wd, Wm
      if ((w & 0x7fe0ffe0) === 0x2a0003e0) {
        cur += 4
        continue
      }
      if (w >>> 26 === 0b000101) {
        cur = cur + ((w << 6) >> 6) * 4
        continue
      }
      break
    }
  }

  // Derive siteCacheBase dynamically from the dominant stub whose register immediate span matches numberOfSiteCaches * 2.
  const expectedSiteSpan = program.numberOfSiteCaches * 2
  let siteCacheBase = 0
  const allStubRegStats: { count: number; min: number; max: number }[] = []
  for (const byReg of stubRegImms.values()) {
    for (const stats of byReg.values()) allStubRegStats.push(stats)
  }
  allStubRegStats.sort((a, b) => b.count - a.count)
  for (const stats of allStubRegStats) {
    const span = stats.max - stats.min
    if (span > expectedSiteSpan * 0.7 && span <= expectedSiteSpan) {
      siteCacheBase = stats.min & ~0xfff
      break
    }
  }
  check(siteCacheBase > 0, "derived ARM64 siteCacheBase")

  const siteNames = new Map<number, string>()
  for (const { slot, id } of text.siteNames()) {
    const name = text.textAt(id)
    if (name) siteNames.set(siteCacheBase + slot * 2, name)
  }

  const watchedSiteKeys = new Map<number, string>()
  for (const [keyVal, name] of siteNames) {
    if (watchPredicate(name, "property_key")) watchedSiteKeys.set(keyVal, name)
  }
  const watchedIdentStubs = new Map<number, string>()
  for (const [stubAddr, identId] of identStubs) {
    const name = text.textAt(identId)
    if (name && watchPredicate(name, "ident_stub")) watchedIdentStubs.set(stubAddr, name)
  }
  const watchedLiterals = new Map<number, string>()
  for (let id = 0; id < stringCellCount; id++) {
    const s = decodeLiteral(id)
    if (s && (watchPredicate(s, "literal_resolver") || watchPredicate(s, "literal_cached_r13"))) {
      watchedLiterals.set(id, s)
    }
  }
  const watchedStringHeaders = new Map<number, string>()
  for (let id = 0; id < stringHeaderCount; id++) {
    const s = decodeStringHeader(id)
    if (s && watchPredicate(s, "literal_inline_cell")) {
      watchedStringHeaders.set(id, s)
    }
  }

  const maxCachedDisp = stringCellsOffset + stringCellCount * 4

  function scanBodyRefs(
    b: BodyInfo,
    onRef: (pc: number, kind: RefKind, textVal: string) => void,
    filtered: boolean,
  ): void {
    const rVal = new Float64Array(32)
    const rPc = new Int32Array(32).fill(-1)
    const inlineTablePc = new Int32Array(32).fill(-1)

    for (let pc = b.start; pc + 4 <= b.end; pc += 4) {
      const w = file.readUInt32LE(pc)
      const op6 = w >>> 26

      // 1. Direct BL call: ident_stub or stringResolver
      if (op6 === 0b100101) {
        const dst = resolveArm64BranchTarget(file, pc, w, codeStart, funcEnd)
        if (filtered) {
          const identName = watchedIdentStubs.get(dst)
          if (identName) onRef(pc, "ident_stub", identName)
        } else {
          const identId = identStubs.get(dst)
          if (identId !== undefined) {
            const name = text.textAt(identId)
            if (name) onRef(pc, "ident_stub", name)
          }
        }
        const resolverInfo = stringResolverReg.get(dst)
        if (resolverInfo !== undefined && rPc[resolverInfo.reg] >= Math.max(b.start, pc - 24)) {
          const id = rVal[resolverInfo.reg]
          const lit =
            resolverInfo.kind === "literal_inline_cell"
              ? filtered
                ? watchedStringHeaders.get(id)
                : decodeStringHeader(id)
              : filtered
                ? watchedLiterals.get(id)
                : decodeLiteral(id)
          if (lit && (!filtered || watchPredicate(lit, resolverInfo.kind))) {
            onRef(pc, resolverInfo.kind, lit)
          }
        }
        for (let r = 0; r <= 18; r++) {
          rPc[r] = -1
          inlineTablePc[r] = -1
        }
        continue
      }

      // 1b. Control-flow boundary (B, B.cond, CBZ/CBNZ, TBZ/TBNZ, BR/BLR/RET): invalidate tracked registers
      if (
        op6 === 0b000101 ||
        (w & 0xff000010) >>> 0 === 0x54000000 ||
        (w & 0x7e000000) >>> 0 === 0x34000000 ||
        (w & 0x7e000000) >>> 0 === 0x36000000 ||
        (w & 0xff9ffc1f) >>> 0 === 0xd61f0000
      ) {
        rPc.fill(-1)
        inlineTablePc.fill(-1)
        continue
      }

      // 2. Cached 32-bit StringCell load: ADD Xd, X26, #hi12, LSL #12 ; LDR Wt, [Xd, #lo12*4]
      if ((w & 0xffc003e0) >>> 0 === 0x91400340 && pc + 8 <= b.end) {
        const rd = w & 0x1f
        if (rd < 31) {
          rPc[rd] = -1
          inlineTablePc[rd] = -1
        }
        const w1 = file.readUInt32LE(pc + 4)
        if ((w1 & 0xffc003e0) >>> 0 === (0xb9400000 | (rd << 5)) >>> 0) {
          const disp = (((w >>> 10) & 0xfff) << 12) + ((w1 >>> 10) & 0xfff) * 4
          if (disp >= stringCellsOffset && disp < maxCachedDisp && (disp - stringCellsOffset) % 4 === 0) {
            const id = (disp - stringCellsOffset) / 4
            const lit = filtered ? watchedLiterals.get(id) : decodeLiteral(id)
            if (lit && (!filtered || watchPredicate(lit, "literal_cached_r13"))) {
              onRef(pc, "literal_cached_r13", lit)
            }
          }
        }
        continue
      }

      // 3. MOVZ Wd/Xd, #imm16, LSL #(hw*16) (optionally paired with MOVK at pc + 4)
      if ((w & 0x7f800000) === 0x52800000) {
        const rd = w & 0x1f
        if (rd < 31) {
          const is64 = w >>> 31 === 1
          const hw = (w >>> 21) & (is64 ? 3 : 1)
          const val = ((w >>> 5) & 0xffff) * 2 ** (hw * 16)
          rVal[rd] = val
          rPc[rd] = pc
          inlineTablePc[rd] = -1
          const nextIsMovk =
            pc + 8 <= b.end &&
            (file.readUInt32LE(pc + 4) & 0x7f800000) === 0x72800000 &&
            (file.readUInt32LE(pc + 4) & 0x1f) === rd
          if (!nextIsMovk) {
            const siteKey = filtered ? watchedSiteKeys.get(val) : siteNames.get(val)
            if (siteKey) onRef(pc, "property_key", siteKey)
          }
        }
        continue
      }

      // 3b. MOVK Wd/Xd, #imm16, LSL #(hw*16) completing preceding MOVZ/MOVK
      if ((w & 0x7f800000) === 0x72800000) {
        const rd = w & 0x1f
        if (rd < 31) {
          inlineTablePc[rd] = -1
          if (rPc[rd] >= 0) {
            const is64 = w >>> 31 === 1
            const hw = (w >>> 21) & (is64 ? 3 : 1)
            const shift = BigInt(hw * 16)
            const prev = BigInt(Math.trunc(rVal[rd])) & (is64 ? 0xffffffffffffffffn : 0xffffffffn)
            const next = (prev & ~(0xffffn << shift)) | (BigInt((w >>> 5) & 0xffff) << shift)
            if (next <= BigInt(Number.MAX_SAFE_INTEGER)) {
              const val = Number(next)
              rVal[rd] = val
              const siteKey = filtered ? watchedSiteKeys.get(val) : siteNames.get(val)
              if (siteKey) onRef(rPc[rd], "property_key", siteKey)
            } else {
              rPc[rd] = -1
            }
          }
        }
        continue
      }

      // 4a. Inline StringCells base table load: LDR X<rt>, [X26, #0x2438]
      if ((w & 0xffffffe0) >>> 0 === 0xf9521f40) {
        const rt = w & 0x1f
        if (rt < 31) {
          inlineTablePc[rt] = pc
          rPc[rt] = -1
        }
        continue
      }

      // 4b. Inline StringCells indexed 64-bit load: LDR Xt, [Xn, Xm, LSL #3] where Xn holds [X26, #0x2438]
      if ((w & 0xffe0fc00) >>> 0 === 0xf8607800) {
        const rt = w & 0x1f
        const rn = (w >>> 5) & 0x1f
        const rm = (w >>> 16) & 0x1f
        if (
          rn < 31 &&
          inlineTablePc[rn] >= Math.max(b.start, pc - 24) &&
          rm < 31 &&
          rPc[rm] >= Math.max(b.start, pc - 24)
        ) {
          const id = rVal[rm]
          const lit = filtered ? watchedStringHeaders.get(id) : decodeStringHeader(id)
          if (lit && (!filtered || watchPredicate(lit, "literal_inline_cell"))) {
            onRef(pc, "literal_inline_cell", lit)
          }
        }
        if (rt < 31) {
          rPc[rt] = -1
          inlineTablePc[rt] = -1
        }
        continue
      }

      // 5. Invalidate tracked destination registers on non-store instructions writing Rd/Rt (bits 4:0).
      const isStorePair = (w & 0x3bc00000) >>> 0 === 0x29000000 || (w & 0x3bc00000) >>> 0 === 0x28000000
      const isStoreSingle =
        ((w & 0x3b000000) >>> 0 === 0x39000000 || (w & 0x3a000000) >>> 0 === 0x38000000) && (w & 0x00c00000) === 0
      if (!isStorePair && !isStoreSingle) {
        const rd = w & 0x1f
        if (rd < 31) {
          rPc[rd] = -1
          inlineTablePc[rd] = -1
        }
      }
    }
  }

  // Pass 2: scan all user function bodies for watched references.
  const allIndexedRefs = new Map<number, SymbolRef[]>()
  for (let bi = 0; bi < header.counts.functions; bi++) {
    const b = image.body(bi)
    scanBodyRefs(
      b,
      (pc, kind, textVal) => {
        const list = allIndexedRefs.get(bi)
        const ref: SymbolRef = { pc, bodyIndex: bi, kind, text: textVal }
        if (list) list.push(ref)
        else allIndexedRefs.set(bi, [ref])
      },
      true,
    )
  }

  function bodyCalls(bodyIndex: number): CallEdge[] {
    const b = image.body(bodyIndex)
    const edges: CallEdge[] = []
    for (let pc = b.start; pc + 4 <= b.end; pc += 4) {
      const insn = file.readUInt32LE(pc)
      const op6 = insn >>> 26
      if (op6 !== 0b100101 && op6 !== 0b000101) continue
      const isCall = op6 === 0b100101
      const dst = resolveArm64BranchTarget(file, pc, insn, codeStart, funcEnd)
      if (isSharedPc(dst) || dst < codeStart || dst >= funcEnd) continue
      if (!isCall && dst >= b.start && dst < b.end) continue
      edges.push({
        pc,
        target: dst,
        callerIndex: b.index,
        callerFunctionId: b.functionId,
        kind: isCall ? "call" : "tail_jmp",
      })
    }
    return edges
  }

  function bodyRefs(bodyIndex: number): SymbolRef[] {
    const b = image.body(bodyIndex)
    const refs: SymbolRef[] = []
    scanBodyRefs(b, (pc, kind, textVal) => refs.push({ pc, bodyIndex, kind, text: textVal }), false)
    return refs
  }

  function bodyDirectCallCount(targetPc: number): number {
    const edges = incomingCalls.get(targetPc)
    if (!edges) return 0
    let count = 0
    for (const e of edges) if (e.kind === "call") count++
    return count
  }

  function findBodiesByMatcher(predicate: (value: string, kind: RefKind) => boolean): Map<number, SymbolRef[]> {
    const out = new Map<number, SymbolRef[]>()
    for (const [bi, refs] of allIndexedRefs) {
      const matched = refs.filter((r) => predicate(r.text, r.kind))
      if (matched.length > 0) out.set(bi, matched)
    }
    return out
  }

  return {
    container: "macho64-arm64",
    callSize: 4,
    file,
    image,
    codeStart,
    sharedEnd,
    funcEnd,
    isSharedPc,
    allocators,
    stringResolvers,
    identStubs,
    siteCacheBase,
    stringCellsOffset,
    siteNames,
    decodeLiteral,
    incomingCalls,
    bodyCalls,
    bodyRefs,
    bodyDirectCallCount,
    findBodiesByMatcher,
    allIndexedRefs,
  }
}

export function buildSeamIndex(
  file: Buffer,
  image: ParsedImage,
  watchPredicate: (text: string, kind: RefKind) => boolean,
): SeamIndex {
  if (image.header.container === "macho64-arm64") {
    return buildArm64SeamIndex(file, image, watchPredicate)
  }

  const { header, text, program } = image
  const codeStart = header.codeBase
  const sharedEnd = codeStart + header.code.sharedCodeSize
  const funcEnd = codeStart + header.code.functionsEnd
  const firstFuncStart = image.body(0).start
  const isSharedPc = (pc: number): boolean => pc >= codeStart && pc < sharedEnd
  const stringCellCount = program.numberOfStringCells
  const identCount = header.numbers.endOfIdentifiers
  const decodeLiteral = createLiteralDecoder(file, image, createStringHeaderDecoder(file, image))

  // Pass 1: discover called shared stubs, immediate ranges, and direct user calls/tail-jumps.
  const calledStubs = new Set<number>()
  const stubImms = new Map<number, { min: number; max: number; count: number }>()
  const incomingCalls = new Map<number, CallEdge[]>()
  let curCaller: BodyInfo | null = null

  function bodyAt(pc: number): BodyInfo | null {
    if (curCaller && pc >= curCaller.start && pc < curCaller.end) return curCaller
    const idx = image.locate(pc)
    if (idx === null) return null
    curCaller = image.body(idx)
    return curCaller
  }

  for (let pc = firstFuncStart; pc + 5 <= funcEnd; pc++) {
    const op = file[pc]
    if (op !== 0xe8 && op !== 0xe9) continue
    const dst = pc + 5 + file.readInt32LE(pc + 1)
    if (op === 0xe8 && dst >= codeStart && dst < sharedEnd) {
      calledStubs.add(dst)
      if (pc >= firstFuncStart + 5 && file[pc - 5] === 0xbf) {
        const imm = file.readUInt32LE(pc - 4)
        const prev = stubImms.get(dst)
        if (prev) {
          prev.count++
          if (imm < prev.min) prev.min = imm
          if (imm > prev.max) prev.max = imm
        } else {
          stubImms.set(dst, { min: imm, max: imm, count: 1 })
        }
      }
      continue
    }
    if (dst >= firstFuncStart && dst < funcEnd) {
      const caller = bodyAt(pc)
      if (!caller) continue
      // Ignore intra-body branches for E9; keep cross-body tail jumps and all E8 calls.
      if (op === 0xe9 && dst >= caller.start && dst < caller.end) continue
      const edge: CallEdge = {
        pc,
        target: dst,
        callerIndex: caller.index,
        callerFunctionId: caller.functionId,
        kind: op === 0xe8 ? "call" : "tail_jmp",
      }
      const list = incomingCalls.get(dst)
      if (list) list.push(edge)
      else incomingCalls.set(dst, [edge])
    }
  }

  // Classify shared stubs dynamically.
  const allocators = new Set<number>()
  const stringResolvers = new Set<number>()
  for (const stub of calledStubs) {
    const win = file.subarray(stub, Math.min(sharedEnd, stub + 64))
    const allocPos = win.indexOf(ALLOCATOR_SIG)
    if (allocPos >= 0 && allocPos <= 20) {
      allocators.add(stub)
      continue
    }
    if (win.includes(STRING_CELLS_SIG)) {
      const imm = stubImms.get(stub)
      if (!imm || imm.max < stringCellCount) stringResolvers.add(stub)
    }
  }
  check(allocators.size > 0, "discovered JSFinalObject allocator stubs")
  check(stringResolvers.size > 0, "discovered string literal resolver stubs")

  // Derive StringCells R13 offset from resolver stubs (0x60000 in BUNAOT01 format 6).
  const stringCellsOffset = 0x60000

  // Discover uncached identifier getter stubs: 41 ba <identId> e9 <sharedHelper>
  // plus short register-move/jmp thunks leading into them.
  const identStubs = new Map<number, number>()
  const directIdentTargets = new Map<number, number>()
  for (let p = codeStart; p + 11 <= sharedEnd; p++) {
    if (file[p] === 0x41 && file[p + 1] === 0xba && file[p + 6] === 0xe9) {
      const id = file.readUInt32LE(p + 2)
      const jmpDst = p + 11 + file.readInt32LE(p + 7)
      if (id > 0 && id < identCount && jmpDst >= codeStart && jmpDst < sharedEnd) {
        identStubs.set(p, id)
        directIdentTargets.set(p, id)
      }
    }
  }
  for (const stub of calledStubs) {
    if (identStubs.has(stub)) continue
    let cur = stub
    for (let steps = 0; steps < 3; steps++) {
      const targetId = directIdentTargets.get(cur)
      if (targetId !== undefined) {
        identStubs.set(stub, targetId)
        break
      }
      if (
        cur + 3 <= sharedEnd &&
        (file[cur] === 0x48 || file[cur] === 0x4c) &&
        file[cur + 1] === 0x89 &&
        (file[cur + 2] & 0xc0) === 0xc0
      ) {
        cur += 3
        continue
      }
      if (cur + 2 <= sharedEnd && file[cur] === 0xeb) {
        cur = cur + 2 + file.readInt8(cur + 1)
        continue
      }
      break
    }
  }

  // Derive siteCacheBase dynamically from the dominant site-cache stub whose
  // immediate span matches program.numberOfSiteCaches * 2.
  const expectedSiteSpan = program.numberOfSiteCaches * 2
  let siteCacheBase = 0
  for (const [, stats] of [...stubImms.entries()].sort((a, b) => b[1].count - a[1].count)) {
    const span = stats.max - stats.min
    if (span > expectedSiteSpan * 0.7 && span <= expectedSiteSpan) {
      siteCacheBase = stats.min & ~0xfff
      break
    }
  }
  check(siteCacheBase > 0, "derived siteCacheBase")

  const siteNames = new Map<number, string>()
  for (const { slot, id } of text.siteNames()) {
    const name = text.textAt(id)
    if (name) siteNames.set(siteCacheBase + slot * 2, name)
  }

  // Pre-filter watched site-cache keys, watched StringConstants IDs, and watched ident stub addresses
  // so Pass 2 is both exhaustive and fast (< 1.5s).
  const watchedSiteKeys = new Map<number, string>()
  for (const [keyVal, name] of siteNames) {
    if (watchPredicate(name, "property_key")) watchedSiteKeys.set(keyVal, name)
  }
  const watchedIdentStubs = new Map<number, string>()
  for (const [stubAddr, identId] of identStubs) {
    const name = text.textAt(identId)
    if (name && watchPredicate(name, "ident_stub")) watchedIdentStubs.set(stubAddr, name)
  }
  const watchedLiterals = new Map<number, string>()
  for (let id = 0; id < stringCellCount; id++) {
    const s = decodeLiteral(id)
    if (
      s &&
      (watchPredicate(s, "literal_resolver") ||
        watchPredicate(s, "literal_cached_r13") ||
        watchPredicate(s, "literal_inline_cell"))
    ) {
      watchedLiterals.set(id, s)
    }
  }

  // Pass 2: single scan over function code recording all watched references.
  const allIndexedRefs = new Map<number, SymbolRef[]>()
  curCaller = null

  function recordRef(pc: number, kind: RefKind, value: string) {
    const b = bodyAt(pc)
    if (!b) return
    const list = allIndexedRefs.get(b.index)
    const ref: SymbolRef = { pc, bodyIndex: b.index, kind, text: value }
    if (list) list.push(ref)
    else allIndexedRefs.set(b.index, [ref])
  }

  const maxCachedDisp = stringCellsOffset + stringCellCount * 4

  for (let pc = firstFuncStart; pc + 5 <= funcEnd; pc++) {
    const op = file[pc]

    // 1. Uncached identifier stub call: e8 <rel32> -> identStub
    if (op === 0xe8) {
      const dst = pc + 5 + file.readInt32LE(pc + 1)
      const identName = watchedIdentStubs.get(dst)
      if (identName) recordRef(pc, "ident_stub", identName)
      continue
    }

    // 2. Cached StringCell 32-bit load: 41/45 8b <modrm=0x85+reg> <disp32>(%r13)
    if ((op === 0x41 || op === 0x45) && pc + 7 <= funcEnd && file[pc + 1] === 0x8b && (file[pc + 2] & 0xc7) === 0x85) {
      const disp = file.readInt32LE(pc + 3)
      if (disp >= stringCellsOffset && disp < maxCachedDisp && (disp - stringCellsOffset) % 4 === 0) {
        const id = (disp - stringCellsOffset) / 4
        const lit = watchedLiterals.get(id)
        if (lit && watchPredicate(lit, "literal_cached_r13")) {
          recordRef(pc, "literal_cached_r13", lit)
        }
      }
      continue
    }

    // 3. Immediate load: b8..bf <imm32> (optionally preceded by 0x41 REX.B)
    if (op >= 0xb8 && op <= 0xbf) {
      const val = file.readUInt32LE(pc + 1)
      const siteKey = watchedSiteKeys.get(val)
      if (siteKey) {
        const startPc = pc > firstFuncStart && file[pc - 1] === 0x41 ? pc - 1 : pc
        recordRef(startPc, "property_key", siteKey)
        continue
      }
      const lit = watchedLiterals.get(val)
      if (!lit) continue

      // 3a. Followed by direct call to a discovered string resolver stub
      if (pc + 10 <= funcEnd && file[pc + 5] === 0xe8) {
        const dst = pc + 10 + file.readInt32LE(pc + 6)
        if (stringResolvers.has(dst) && watchPredicate(lit, "literal_resolver")) {
          const startPc = pc > firstFuncStart && file[pc - 1] === 0x41 ? pc - 1 : pc
          recordRef(startPc, "literal_resolver", lit)
          continue
        }
      }

      // 3b. Followed by inline StringCells indexed load: REX 8b <modrm=04+reg> <sib scale=8 (0xc0)>
      if (
        pc + 9 <= funcEnd &&
        (file[pc + 5] & 0xf0) === 0x40 &&
        file[pc + 6] === 0x8b &&
        (file[pc + 7] & 0xc7) === 0x04 &&
        (file[pc + 8] & 0xc0) === 0xc0 &&
        watchPredicate(lit, "literal_inline_cell")
      ) {
        const startPc = pc > firstFuncStart && file[pc - 1] === 0x41 ? pc - 1 : pc
        recordRef(startPc, "literal_inline_cell", lit)
      }
    }
  }

  function bodyCalls(bodyIndex: number): CallEdge[] {
    const b = image.body(bodyIndex)
    const edges: CallEdge[] = []
    for (let pc = b.start; pc + 5 <= b.end; pc++) {
      const op = file[pc]
      if (op !== 0xe8 && op !== 0xe9) continue
      const dst = pc + 5 + file.readInt32LE(pc + 1)
      if (dst < firstFuncStart || dst >= funcEnd) continue
      if (op === 0xe9 && dst >= b.start && dst < b.end) continue
      edges.push({
        pc,
        target: dst,
        callerIndex: b.index,
        callerFunctionId: b.functionId,
        kind: op === 0xe8 ? "call" : "tail_jmp",
      })
    }
    return edges
  }

  function bodyRefs(bodyIndex: number): SymbolRef[] {
    const b = image.body(bodyIndex)
    const refs: SymbolRef[] = []
    for (let pc = b.start; pc + 5 <= b.end; pc++) {
      const op = file[pc]
      if (op === 0xe8) {
        const dst = pc + 5 + file.readInt32LE(pc + 1)
        const identId = identStubs.get(dst)
        if (identId !== undefined) {
          const name = text.textAt(identId)
          if (name) refs.push({ pc, bodyIndex, kind: "ident_stub", text: name })
        }
        continue
      }
      if ((op === 0x41 || op === 0x45) && pc + 7 <= b.end && file[pc + 1] === 0x8b && (file[pc + 2] & 0xc7) === 0x85) {
        const disp = file.readInt32LE(pc + 3)
        if (disp >= stringCellsOffset && disp < maxCachedDisp && (disp - stringCellsOffset) % 4 === 0) {
          const lit = decodeLiteral((disp - stringCellsOffset) / 4)
          if (lit) refs.push({ pc, bodyIndex, kind: "literal_cached_r13", text: lit })
        }
        continue
      }
      if (op >= 0xb8 && op <= 0xbf) {
        const val = file.readUInt32LE(pc + 1)
        const startPc = pc > b.start && file[pc - 1] === 0x41 ? pc - 1 : pc
        const siteKey = siteNames.get(val)
        if (siteKey) {
          refs.push({ pc: startPc, bodyIndex, kind: "property_key", text: siteKey })
          continue
        }
        if (pc + 10 <= b.end && file[pc + 5] === 0xe8 && stringResolvers.has(pc + 10 + file.readInt32LE(pc + 6))) {
          const lit = decodeLiteral(val)
          if (lit) refs.push({ pc: startPc, bodyIndex, kind: "literal_resolver", text: lit })
          continue
        }
        if (
          pc + 9 <= b.end &&
          (file[pc + 5] & 0xf0) === 0x40 &&
          file[pc + 6] === 0x8b &&
          (file[pc + 7] & 0xc7) === 0x04 &&
          (file[pc + 8] & 0xc0) === 0xc0
        ) {
          const lit = decodeLiteral(val)
          if (lit) refs.push({ pc: startPc, bodyIndex, kind: "literal_inline_cell", text: lit })
        }
      }
    }
    return refs
  }

  function bodyDirectCallCount(targetPc: number): number {
    const edges = incomingCalls.get(targetPc)
    if (!edges) return 0
    let count = 0
    for (const e of edges) if (e.kind === "call") count++
    return count
  }

  function findBodiesByMatcher(predicate: (value: string, kind: RefKind) => boolean): Map<number, SymbolRef[]> {
    const out = new Map<number, SymbolRef[]>()
    for (const [bi, refs] of allIndexedRefs) {
      const matched = refs.filter((r) => predicate(r.text, r.kind))
      if (matched.length > 0) out.set(bi, matched)
    }
    return out
  }

  return {
    container: "elf64-x86_64",
    callSize: 5,
    file,
    image,
    codeStart,
    sharedEnd,
    funcEnd,
    isSharedPc,
    allocators,
    stringResolvers,
    identStubs,
    siteCacheBase,
    stringCellsOffset,
    siteNames,
    decodeLiteral,
    incomingCalls,
    bodyCalls,
    bodyRefs,
    bodyDirectCallCount,
    findBodiesByMatcher,
    allIndexedRefs,
  }
}
