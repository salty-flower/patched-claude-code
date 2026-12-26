// Fixed-address Linux x64 ELF and positional Darwin arm64 Mach-O images.
// WebKit d7aecd3f AOTImageFormat.h, AOTFunctionTable.cpp and AOTImage.cpp.
// Body extents are container file offsets; return and prologue offsets are
// relative to the start of the body.
import { programTables, strings } from "./program"
import { check, codes, sideTables, slice } from "./streams"

const widths = {
  Functions: 4,
  FunctionStarts: 4,
  CodeGranules: 4,
  InnerEntries: 8,
  Frames: 8,
  FrameMaps: 4,
  ClosureWords: 8,
  Positions: 1,
  FaultSites: 1,
  SideTables: 1,
  SharedCodeCopies: 4,
  Strings: 4,
  LongStrings: 4,
  Text: 1,
  Identifiers: 1,
  StringConstants: 4,
  NamesOfSites: 2,
  StringHeaders: 24,
  RegExps: 32,
  RegExpHashes: 8,
  RegExpDetails: 1,
  WebAssemblyDirectory: 1,
  ProgramTables: 1,
  StubAddresses: 16,
  StubReturnSites: 8,
  MethodTable: 4,
  SlotHandlers: 4,
  InlinedStrings: 1,
}
type Section = keyof typeof widths
const profiles: Record<"stock" | "canary", readonly string[]> = {
  stock: ["315caa03dca54455c2673b2090b4698d0a4651bcd73953c8", "6cd88c39b6674efb31865afb636c8a2af7bd9361e50d9d6f"],
  canary: ["a675ed240917d3963c456c7dc451b15c8ce003c32dc8a69a"],
}
const darwinProfiles: Partial<Record<keyof typeof profiles, readonly string[]>> = {
  stock: ["204362efda89ac154c4c44e955553144a1056b1d47073dcb", "22fe0a99f35516ad4c4c44dd55553144a118e67828894243"],
}
const flagNames = [
  "IsObfuscated",
  "AdmitsUnknownJavaScript",
  "LoadsModulesByName",
  "AllowsLibrarySource",
  "ShowsWaysBetweenModuleObjects",
  "LoadsCodeOutsideImage",
  "IsBuiltWithLibrary",
  "ShowsEntriesOfRequireCache",
  "RunsEntryPointsAgain",
  "LetsGlobalObjectGo",
  "SetsMainModulePath",
  "HasReloadableModules",
  "RefusesOriginalsBesideMocks",
  "RecordsOrder",
]

function wide(buf: Buffer, p: number) {
  const n = Number(buf.readBigUInt64LE(p))
  check(Number.isSafeInteger(n), "64-bit value")
  return n
}

type ImageContainer = "elf64-x86_64" | "macho64-arm64"

function loads(file: Buffer): {
  container: ImageContainer
  segments: { offset: number; address: number; size: number; flags: number }[]
} {
  if (file.length >= 32 && file.readUInt32LE(0) === 0xfeedfacf) {
    check(file.readUInt32LE(4) === 0x0100000c && file.readUInt32LE(12) === 2, "Mach-O 64 arm64")
    const ncmds = file.readUInt32LE(16),
      sizeofcmds = file.readUInt32LE(20)
    check(ncmds > 0 && 32 + sizeofcmds <= file.length, "Mach-O load commands")
    const segments = []
    let pos = 32
    for (let i = 0; i < ncmds; i++) {
      const head = slice(file, pos, 8)
      const cmd = head.readUInt32LE(0),
        cmdsize = head.readUInt32LE(4)
      check(cmdsize >= 8 && cmdsize % 8 === 0 && pos + cmdsize <= 32 + sizeofcmds, "Mach-O command")
      if (cmd === 0x19) {
        const seg = slice(file, pos, 72)
        const address = wide(seg, 24),
          vmsize = wide(seg, 32),
          offset = wide(seg, 40),
          size = wide(seg, 48),
          initprot = seg.readInt32LE(60)
        check(size <= vmsize && offset + size <= file.length, "Mach-O segment")
        if (size > 0) {
          const flags = (initprot & 1 ? 4 : 0) | (initprot & 2 ? 2 : 0) | (initprot & 4 ? 1 : 0)
          segments.push({ offset, address, size, flags })
        }
      }
      pos += cmdsize
    }
    check(pos === 32 + sizeofcmds, "Mach-O command extent")
    return { container: "macho64-arm64", segments }
  }
  check(
    file.length >= 64 &&
      file.toString("hex", 0, 7) === "7f454c46020101" &&
      file.readUInt16LE(18) === 62 &&
      file.readUInt16LE(54) === 56,
    "ELF64 x86-64",
  )
  const segments = []
  const ph = wide(file, 32)
  for (let i = 0; i < file.readUInt16LE(56); i++) {
    const p = slice(file, ph + 56 * i, 56)
    if (p.readUInt32LE(0) !== 1) continue
    const offset = wide(p, 8),
      address = wide(p, 16),
      size = wide(p, 32)
    check(size <= wide(p, 40) && offset + size <= file.length, "ELF segment")
    segments.push({ offset, address, size, flags: p.readUInt32LE(4) })
  }
  return { container: "elf64-x86_64", segments }
}

export type ImageProfile = keyof typeof profiles | "any"

export function parseHeader(file: Buffer, profile: ImageProfile = "stock") {
  const { container, segments } = loads(file)
  const candidates = segments
    .map((s) => s.offset + 0x4000)
    .filter((p) => file.toString("latin1", p, p + 8) === "BUNAOT01")
  check(candidates.length === 1, "image magic")
  const base = candidates[0]
  const h = slice(file, base, 584)
  const u = (p: number) => h.readUInt32LE(p)
  const stamp = h.toString("hex", 8, 16),
    identity = h.toString("hex", 16, 32)
  const expectedProfiles =
    container === "macho64-arm64"
      ? profile === "any"
        ? undefined
        : darwinProfiles[profile]
      : profile === "any"
        ? undefined
        : profiles[profile]
  check(profile === "any" || expectedProfiles?.includes(stamp + identity), "stamp or identity")
  const size = wide(h, 32),
    codeOffset = wide(h, 40),
    codeSize = wide(h, 48),
    address = wide(h, 56),
    executableSize = wide(h, 64),
    formatVersion = u(72),
    sizeOfCodeOfStart = u(76)
  const expectedArch = container === "macho64-arm64" ? 0 : 1
  const expectedForm = container === "macho64-arm64" ? 1 : 0
  const expectedFeatures = container === "macho64-arm64" ? 63 : 31
  const stringHeaderWidth = expectedForm === 1 ? 8 : 24
  check(
    formatVersion === 6 &&
      wide(h, 80) === expectedFeatures &&
      h[90] === expectedArch &&
      h[91] === 1 &&
      h[93] === expectedForm &&
      (expectedForm === 0 || address === 0) &&
      h[95] === 0 &&
      u(108) === 0 &&
      [h[88], h[89], h[94]].every((v) => v <= 1),
    "format or options",
  )
  check(
    base + size <= file.length &&
      size === Math.ceil((codeOffset + codeSize) / 16384) * 16384 &&
      codeOffset % 16384 === 0 &&
      executableSize % 16384 === 0 &&
      executableSize <= codeSize &&
      codeSize <= 0xffffffff,
    "image size",
  )
  const codeBase = base + codeOffset
  const baseSegment = segments.find((s) => s.offset <= base && base < s.offset + s.size)
  const mappedAddress =
    expectedForm === 1 ? (baseSegment ? baseSegment.address + (base - baseSegment.offset) : -1) : address
  for (const [start, end, flags] of [
    [base, codeBase, 4],
    [codeBase, codeBase + executableSize, 5],
    [codeBase + executableSize, base + size, 4],
  ]) {
    if (start !== end)
      check(
        mappedAddress >= 0 &&
          segments.some(
            (s) =>
              s.flags === flags &&
              s.offset <= start &&
              s.offset + s.size >= end &&
              s.address - s.offset === mappedAddress - base,
          ),
        "segment mapping",
      )
  }
  const sections = {} as Record<Section, { offset: number; size: number; fileOffset: number }>
  let last = 584
  for (const [i, name] of (Object.keys(widths) as Section[]).entries()) {
    const offset = u(112 + i * 8),
      length = u(116 + i * 8),
      width = name === "StringHeaders" ? stringHeaderWidth : widths[name]
    check(offset % 16 === 0 && offset >= last && offset + length <= codeOffset && length % width === 0, name)
    last = offset + length
    sections[name] = { offset, size: length, fileOffset: base + offset }
  }
  const counts = { functions: u(336), maxRegExpOutputSize: u(340) }
  const code = {
    functionsEnd: u(344),
    codeGranuleShift: u(348),
    sharedCodeSize: u(352),
    webAssemblyCodeOffset: u(356),
    webAssemblyCodeSize: u(360),
    ffiCodeOffset: u(364),
    ffiCodeSize: u(368),
    regExpCodeOffset: u(372),
    constantsOffset: u(376),
    constantsSize: u(380),
  }
  const c = code
  check(
    sizeOfCodeOfStart <= c.functionsEnd &&
      c.codeGranuleShift < 32 &&
      c.functionsEnd <= c.webAssemblyCodeOffset &&
      c.webAssemblyCodeOffset + c.webAssemblyCodeSize <= c.ffiCodeOffset &&
      c.ffiCodeOffset + c.ffiCodeSize <= c.regExpCodeOffset &&
      c.regExpCodeOffset <= executableSize &&
      (!c.ffiCodeSize || c.ffiCodeOffset % 16384 === 0) &&
      c.constantsOffset + c.constantsSize <= codeSize &&
      (c.constantsOffset >= executableSize ||
        (!c.ffiCodeSize &&
          c.ffiCodeOffset <= c.constantsOffset &&
          c.constantsOffset + c.constantsSize <= executableSize &&
          c.regExpCodeOffset === executableSize)),
    "code ranges",
  )
  const numbers = {
    lastShape: u(556),
    endOfClosureNumbers: u(560),
    endOfIdentifiers: u(564),
    endOfStringHeaders: u(568),
    numberOfStringWords: u(572),
    numberOfCodedTexts: u(576),
    numberOfPlacedConstants: u(580),
  }
  const options = {
    targetFeatures: wide(h, 80),
    validates: h[88],
    omitsFunctionSource: h[89],
    architecture: h[90],
    referenceWidth: h[91],
    admittedCode: h[92],
    imageForm: h[93],
    verifiesFastPathAnswers: h[94],
  }
  const heap = { sizeClassProgression: h.readDoubleLE(96), markedBlockCageShift: u(104) }
  const runtimeEntries = Array.from({ length: 651 }, (_, i) => i).filter(
    (i) => u(388 + 4 * Math.floor(i / 32)) & (1 << (i % 32)),
  )
  const singleReturnSites = Array.from({ length: 20 }, (_, i) => u(472 + 4 * i))
  const numberOfStubsFoundByKey = u(552)
  check(
    singleReturnSites.every((n) => n <= c.sharedCodeSize) &&
      numberOfStubsFoundByKey <= sections.StubAddresses.size / 16,
    "stubs",
  )
  check(
    counts.functions > 0 &&
      counts.functions <= 2 ** 24 &&
      sections.Functions.size >= 12 &&
      file.readUInt32LE(sections.Functions.fileOffset + 8) === counts.functions &&
      numbers.endOfIdentifiers <= numbers.endOfStringHeaders &&
      numbers.endOfStringHeaders <= sections.StringHeaders.size / stringHeaderWidth,
    "counts",
  )
  return {
    container,
    base,
    stamp,
    identity,
    size,
    codeOffset,
    codeBase,
    codeSize,
    address,
    executableSize,
    formatVersion,
    sizeOfCodeOfStart,
    options,
    heap,
    sections,
    counts,
    code,
    flags: u(384),
    enabled: flagNames.filter((_, i) => u(384) & (1 << i)),
    unknownFlags: u(384) & ~16383,
    runtimeEntries,
    singleReturnSites,
    numberOfStubsFoundByKey,
    numbers,
  }
}

function boundaries(bytes: Buffer, count: number, end: number) {
  const groups = 4 * Math.ceil((count + 1) / 2)
  let wide = Math.ceil((count + 1) / 32)
  check(groups + 4 * wide <= bytes.length, "start groups")
  const starts = new Uint32Array(count + 1)
  for (let i = 0; i <= count; i++) {
    const base = bytes.readUInt32LE(groups + 4 * Math.floor(i / 32))
    const index = base & 0x7fffffff
    if (base >>> 31 && !(i % 32)) {
      check(index === wide && groups + 4 * (wide + 32) <= bytes.length, "wide start list")
      wide += 32
    }
    const start = base >>> 31 ? bytes.readUInt32LE(groups + 4 * (index + (i % 32))) : base + bytes.readUInt16LE(2 * i)
    check(i === count ? start === 0xffffffff : start < end && (!i || start > starts[i - 1]), "function start")
    starts[i] = start
  }
  check(groups + 4 * wide === bytes.length, "start extent")
  starts[count] = end
  return starts
}

function functions(bytes: Buffer, count: number, limit: number) {
  const whole = bytes.readUInt32LE(0) === 0xffffffff
  const places = whole ? 0 : bytes.readUInt32LE(0),
    numbers = bytes.readUInt32LE(4)
  const groups = 12 + 4 * (whole ? count : Math.ceil(count / 2))
  const list = groups + 12 * Math.ceil(count / 32),
    ids = list + 4 * places
  check(ids + 4 * Math.ceil((numbers * 3) / 4) === bytes.length, "function table")
  const offsets = new Uint32Array(count),
    roots = new Uint32Array(count)
  let next = 0
  for (let i = 0; i < count; i++) {
    const g = groups + 12 * Math.floor(i / 32),
      mask = bytes.readUInt32LE(g)
    if (!(i % 32)) check(!(mask & 1) && bytes.readUInt32LE(g + 4) === next, "number group")
    const id = mask & (1 << (i % 32)) ? roots[i - 1] + 1 : bytes.readUIntLE(ids + 3 * next++, 3)
    check(id < limit && next <= numbers, "function ID")
    roots[i] = id
    if (whole) offsets[i] = bytes.readUInt32LE(12 + 4 * i)
    else {
      const step = bytes.readUInt16LE(12 + 2 * i)
      check(step < 32768 || step - 32768 < places, "listed place")
      const p = step < 32768 ? bytes.readUInt32LE(g + 8) + step : bytes.readUInt32LE(list + 4 * (step - 32768))
      check(p <= 0xffffffff, "side offset")
      offsets[i] = p
    }
  }
  check(next === numbers, "listed IDs")
  return { offsets, roots }
}

export function parseImage(file: Buffer, profile: ImageProfile = "stock") {
  const header = parseHeader(file, profile)
  const { codeBase, sections, counts, code, numbers } = header
  const data = {} as Record<Section, Buffer>
  for (const k of Object.keys(sections) as Section[]) data[k] = slice(file, sections[k].fileOffset, sections[k].size)
  const program = programTables(
    data.ProgramTables,
    codeBase + code.constantsOffset - sections.ProgramTables.fileOffset,
    code.constantsSize,
  )
  const p = program.header
  check(
    p.end - p.omittedWordCount === data.ClosureWords.length / 8 &&
      p.end - p.first === numbers.endOfClosureNumbers &&
      p.numberOfSiteCaches === data.NamesOfSites.length / 2 &&
      p.numberOfStringCells + numbers.numberOfPlacedConstants === data.StringConstants.length / 4 &&
      numbers.numberOfPlacedConstants <= p.numberOfStringCells &&
      p.sizeOfMethodTable <= data.MethodTable.length &&
      (!p.sizeOfMethodTable || sections.MethodTable.offset % 16384 === 0) &&
      data.Identifiers.length >= numbers.endOfIdentifiers &&
      (data.Identifiers.length - 4 * Math.ceil(numbers.endOfIdentifiers / 4)) % 8 === 0,
    "instance counts",
  )
  const text = strings(data, header.address + sections.Text.offset, numbers, header.options.imageForm)
  const starts = boundaries(data.FunctionStarts, counts.functions, code.functionsEnd)
  const { offsets, roots } = functions(data.Functions, counts.functions, p.ranges.functionRecordNumbers.count)
  const shared = Array.from({ length: data.SharedCodeCopies.length / 4 }, (_, i) =>
    data.SharedCodeCopies.readUInt32LE(i * 4),
  )
  let previous = 0
  for (const start of shared) {
    check(start >= previous && start + code.sharedCodeSize <= code.functionsEnd, "shared code")
    previous = start + code.sharedCodeSize
  }
  const decode = sideTables(
    data.SideTables,
    offsets,
    data.Frames.length / 8,
    data.FrameMaps.length / 4,
    p.ranges.functionRecordNumbers.count,
    header.container === "macho64-arm64" ? 4 : 5,
  )
  const granule = 2 ** code.codeGranuleShift
  const entries = Math.ceil(code.functionsEnd / granule)
  check(data.CodeGranules.length === 4 * (entries + 1), "granule count")
  for (let i = 0, j = 0; i <= entries; i++) {
    while (j < counts.functions && starts[j + 1] <= i * granule) j++
    check(data.CodeGranules.readUInt32LE(i * 4) === Math.floor(j / 32), "code granule")
  }
  function locate(fileOffset: number) {
    check(Number.isSafeInteger(fileOffset), "file offset")
    const pc = fileOffset - codeBase
    if (pc < starts[0] || pc >= code.functionsEnd || shared.some((s) => pc >= s && pc < s + code.sharedCodeSize))
      return null
    let lo = 0,
      hi = counts.functions
    while (hi - lo > 1) {
      const mid = (lo + hi) >>> 1
      if (starts[mid] <= pc) lo = mid
      else hi = mid
    }
    return lo
  }
  function body(index: number) {
    check(Number.isInteger(index) && index >= 0 && index < counts.functions, "body index")
    const relStart = starts[index]
    let relEnd = starts[index + 1]
    for (const s of shared) {
      if (s >= relStart && s < relEnd) {
        relEnd = s
        break
      }
    }
    const start = codeBase + relStart,
      end = codeBase + relEnd,
      functionId = roots[index]
    const sideOffset = offsets[index]
    const nameId = program.nameId(functionId)
    return {
      index,
      functionId,
      start,
      end,
      nameId,
      name: nameId === null ? null : text.textAt(nameId),
      sideOffset,
      ...decode(sideOffset, end - start),
    }
  }
  function* closures() {
    for (let i = 0; i < data.ClosureWords.length; i += 8) {
      const offset = data.ClosureWords.readUInt32LE(i),
        high = data.ClosureWords.readUInt32LE(i + 4)
      if (!high && !offset) continue
      check(high & 0x40000000 && offset && offset < code.functionsEnd, "closure word")
      yield {
        functionId: p.omittedWordCount + i / 8,
        closure: high & 0x3fffff,
        entry: codeBase + offset,
        callable: !(high >>> 31),
      }
    }
  }
  function* methods() {
    for (let i = 0; i < data.MethodTable.length; i += 4) {
      const offset = data.MethodTable.readUInt32LE(i)
      if (!offset) continue
      check(offset < code.functionsEnd, "method entry")
      yield { slot: i / 4, entry: codeBase + offset }
    }
  }
  // Obfuscated builds replace the source position stream with runtime module runs.
  let runtimeModules = null
  let positionGroups = null
  if (header.flags & 1) {
    check(data.Positions.length % 8 === 0, "module runs")
    runtimeModules = Array.from({ length: data.Positions.length / 8 }, (_, i) => {
      const firstFunction = data.Positions.readUInt32LE(i * 8),
        module = data.Positions.readUInt32LE(i * 8 + 4)
      check(
        firstFunction <= counts.functions && (module === 0xffffffff || module < p.ranges.modules.count),
        "runtime module",
      )
      return { firstFunction, module: module === 0xffffffff ? null : module }
    })
  } else {
    const index = codes(data.Positions, 21).end
    const groups = Math.ceil(counts.functions / 16)
    const first = index + 4 * groups
    check(first <= data.Positions.length, "position index")
    positionGroups = Array.from({ length: groups }, (_, i) => {
      const start = first + data.Positions.readUInt32LE(index + i * 4)
      check(start < data.Positions.length, "position group")
      return sections.Positions.fileOffset + start
    })
  }
  return {
    header,
    program: p,
    implementedBuiltins: program.implementedBuiltins,
    text,
    shared,
    body,
    locate,
    closures,
    methods,
    runtimeModules,
    positionGroups,
  }
}
