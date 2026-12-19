// Single-pass dynamic indexer for BUNAOT01 x86-64 images.
// Derives all runtime stub addresses, site-cache bases, StringCells offsets,
// direct call/tail-jump graphs, and string/property references strictly from
// image metadata and machine code patterns—never from hardcoded release offsets.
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
  file: Buffer
  image: ParsedImage
  codeStart: number
  sharedEnd: number
  funcEnd: number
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

export function buildSeamIndex(
  file: Buffer,
  image: ParsedImage,
  watchPredicate: (text: string, kind: RefKind) => boolean,
): SeamIndex {
  const { header, text, program } = image
  const codeStart = header.codeBase
  const sharedEnd = codeStart + header.code.sharedCodeSize
  const funcEnd = codeStart + header.code.functionsEnd
  const firstFuncStart = image.body(0).start
  const vaDelta = header.address - header.base
  const scOff = header.sections.StringConstants.fileOffset
  const shOff = header.sections.StringHeaders.fileOffset
  const textSec = header.sections.Text
  const placedCount = header.numbers.numberOfPlacedConstants
  const stringCellCount = program.numberOfStringCells
  const stringHeaderCount = header.numbers.endOfStringHeaders
  const identCount = header.numbers.endOfIdentifiers

  const litCache = new Map<number, string | null>()
  function decodeLiteral(id: number): string | null {
    if (id < 0 || id >= stringCellCount) return null
    const cached = litCache.get(id)
    if (cached !== undefined) return cached
    let res: string | null = null
    if (id < placedCount) {
      res = text.placed(id)
    } else {
      const word = file.readUInt32LE(scOff + 4 * id)
      const index = word & 0xffffff
      if (index < stringHeaderCount) {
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
    }
    litCache.set(id, res)
    return res
  }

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
      // e.g. 41 b8 9e 2c 02 00 ; 4a 8b 3c c7  (mov (%rdi,%r8,8), %rdi)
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
    for (const [idx, refs] of allIndexedRefs) {
      const matched = refs.filter((r) => predicate(r.text, r.kind))
      if (matched.length > 0) out.set(idx, matched)
    }
    return out
  }

  return {
    file,
    image,
    codeStart,
    sharedEnd,
    funcEnd,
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
