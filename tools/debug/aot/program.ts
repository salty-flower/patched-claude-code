import { check, slice, texts } from "./streams"

// ProgramTableIndex order and record widths in bytes (AOTProgramTables.h,
// AOTFunctionData.h, AOTOperationData.h and AOTModuleData.h, d7aecd3f).
const widths = {
  types: 4,
  typeSites: 16,
  layouts: 4,
  classes: 4,
  layoutSets: 16,
  allocationRows: 6,
  allocationForms: 10,
  constructedAllocations: 6,
  shapeSetBits: 8,
  propertyRuns: 4,
  fieldTable: 4,
  fieldRecordIndices: 2,
  classMemberRows: 4,
  classAccessors: 8,
  methodTableDependents: 12,
  classGuardCounts: 8,
  namesOfClassGuards: 4,
  classesBelowWithGuardsOfNames: 8,
  assignedMembers: 28,
  closurePropertyNames: 8,
  addedPrototypeNames: 8,
  fieldGetters: 12,
  returnedCaptures: 8,
  keyedLookups: 8,
  parsedRecordNames: 4,
  parsedRecordStarts: 4,
  parsedRecordShapes: 3,
  functionNames: 3,
  functionNameGroups: 4,
  functionRecordNumbers: 1,
  functionRecords: 4,
  unsharedFunctionRecords: 8,
  sourceFunctions: 4,
  implementedBuiltins: 8,
  closureFactNumbers: 2,
  closureFacts: 4,
  functionsWithLargeCounts: 7,
  closureCells: 4,
  namedCaptures: 1,
  functionSources: 16,
  quotedSourceGroups: 16,
  quotedSourceRows: 1,
  quotedSourceText: 1,
  constructors: 8,
  constructEntrypoints: 8,
  staticsLayout: 4,
  staticsRuns: 16,
  staticsRoots: 8,
  staticsNarrowRoots: 8,
  staticsClearedEachCollection: 8,
  variablesWithViewMirror: 8,
  functionVariables: 8,
  namedVariables: 1,
  identifiersByHash: 4,
  identifiersOfEngineSymbols: 4,
  keyCellIdentifiers: 4,
  bigIntConstants: 4,
  data: 8,
  requests: 4,
  builtinCells: 4,
  eagerBuiltinCells: 4,
  constantAndUnlockedBuiltinMembers: 4,
  namesTakenForAbsent: 4,
  lockedAbsentNames: 8,
  globalBindings: 4,
  entryPoints: 4,
  modules: 40,
  moduleDirectories: 6,
  moduleDisplayPaths: 6,
  moduleRequests: 3,
  linkRequests: 2,
  evaluationRequests: 2,
  groupsLoadedWithGroups: 2,
  entryPointLinkPlan: 4,
  moduleExports: 8,
  indirectExports: 8,
  syntheticExports: 8,
  requiredNames: 8,
  exportStatements: 12,
  ambiguousExports: 8,
  sourceStamps: 12,
  moduleFailures: 12,
  namesOfStatements: 8,
  starsAsWritten: 12,
  writersOfExports: 12,
  modulesByPath: 2,
  modulesByHashOfPath: 4,
  firstModulesByHashOfPath: 2,
  directoriesOfModulesByPath: 4,
  modulesOfUncompiledCode: 8,
  modulesRejectingUncompiledCode: 4,
  modulesWithReadOnlyBuiltins: 4,
  importedModuleAliases: 4,
  modulesThatDependOnMoreThanSource: 4,
  asyncFunctionsWithoutAwait: 4,
  functionsImportingOwnOriginal: 4,
  requestedOriginals: 8,
  importsOfHeldFiles: 8,
  compiledRuntimeModules: 8,
  stateOfLibraryModules: 12,
  compiledRuntimeFunctions: 12,
  moduleStarts: 4,
  moduleStartSteps: 4,
}
type Table = keyof typeof widths
type Range = { offset: number; count: number; width: number }
export function programTables(bytes: Buffer, constants: number, constantsSize: number) {
  const u = (i: number) => bytes.readUInt32LE(i)
  check(u(0) === 0x44505943, "program magic")
  const ranges = {} as Record<Table, Range>
  const keys = Object.keys(widths) as Table[]
  const directorySize = 68 + keys.length * 8
  for (const [i, key] of keys.entries()) {
    const offset = u(68 + i * 8),
      count = u(72 + i * 8),
      width = widths[key]
    // The builder may move shapeSetBits into the code constants.
    const external = key === "shapeSetBits" && offset === constants && count * width <= constantsSize
    check(external || (offset >= directorySize && offset + count * width <= bytes.length), key)
    ranges[key] = { offset, count, width }
  }
  const header = {
    magic: u(0),
    flags: u(4),
    sizeOfStatics: u(8),
    numberOfStringCells: u(12),
    numberOfGlobalBindings: u(16),
    numberOfSiteCaches: u(20),
    sizeOfMethodTable: u(24),
    numberOfShapes: u(28),
    firstEnvironmentShape: u(32),
    numberOfLayoutIndices: u(36),
    numberOfFieldTableRows: u(40),
    numberOfFieldTableColumns: u(44),
    numberOfClosureCells: u(48),
    shiftOfTypeNumbers: u(52),
    first: u(56),
    end: u(60),
    omittedWordCount: u(64),
    ranges,
  }
  check(
    header.omittedWordCount <= header.first &&
      header.first <= header.end &&
      header.end <= ranges.functionRecordNumbers.count &&
      ranges.globalBindings.count === header.numberOfGlobalBindings,
    "program counts",
  )
  function table(key: Table) {
    const { offset, count, width } = ranges[key]
    return slice(bytes, offset, count * width)
  }
  const sources = table("sourceFunctions"),
    groups = table("functionNameGroups"),
    names = table("functionNames")
  // AscendingNumberTable uses either a list or unary deltas within a group.
  function source(id: number) {
    if (!sources.length || id < header.first) return id
    const index = id - header.first
    const group = Math.floor(index / 32) * 8,
      entry = index % 32
    const place = sources.readUInt32LE(group + 4)
    if (place >>> 31) return sources.readUInt32LE(4 * ((place & 0x7fffffff) + entry))
    let value = sources.readUInt32LE(group)
    for (let bit = place, left = entry; left; bit++) {
      check(bit - place < 512 + entry, "source function span")
      if (sources.readUInt8(Math.floor(bit / 8)) & (1 << (bit % 8))) left--
      else value++
    }
    return value + (entry ? 1 : 0)
  }
  function nameId(id: number) {
    const n = source(id),
      group = Math.floor(n / 32) * 8
    const mask = groups.readUInt32LE(group)
    if (!(mask & (1 << (n % 32)))) return null
    let index = groups.readUInt32LE(group + 4)
    for (let i = 0; i < n % 32; i++) index += (mask >>> i) & 1
    return names.readUIntLE(3 * index, 3)
  }
  const builtins = table("implementedBuiltins")
  const implementedBuiltins = Array.from({ length: builtins.length / 8 }, (_, i) => ({
    functionId: builtins.readUInt32LE(i * 8),
    builtin: builtins.readUInt32LE(i * 8 + 4),
  }))
  return { header, nameId, implementedBuiltins }
}

export function strings(
  data: {
    Strings: Buffer
    LongStrings: Buffer
    Text: Buffer
    StringHeaders: Buffer
    InlinedStrings: Buffer
    NamesOfSites: Buffer
    StringConstants: Buffer
  },
  address: number,
  n: {
    endOfIdentifiers: number
    numberOfStringWords: number
    numberOfCodedTexts: number
    numberOfPlacedConstants: number
  },
  imageForm = 0,
) {
  const { Strings, LongStrings, Text, StringHeaders, InlinedStrings, NamesOfSites, StringConstants } = data
  check(imageForm === 0 || imageForm === 1, "image form")
  check(n.numberOfStringWords * 4 <= Strings.length, "string words")
  const coded = texts(Strings.subarray(4 * n.numberOfStringWords), n.numberOfCodedTexts)
  const inlined = InlinedStrings.length ? texts(InlinedStrings.subarray(4), InlinedStrings.readUInt32LE(0)) : []
  function textAt(id: number) {
    check(Number.isSafeInteger(id) && id >= 0, "string ID")
    if (!id) return null
    const index = id - n.endOfIdentifiers
    if (index >= n.numberOfStringWords) {
      check(index - n.numberOfStringWords < coded.length, "coded string")
      return coded[index - n.numberOfStringWords]
    }
    const word = index < 0 ? id : Strings.readUInt32LE(index * 4)
    if (!word) return null
    const number = word & 0xffffff
    if (word >>> 31) {
      if (word & 0x20000000) return placed(number)
      check(number < coded.length, "coded word")
      return coded[number]
    }
    let offset: number, length: number, wide: boolean
    if (word & 0x8000000) {
      const p = 4 * number,
        v = LongStrings.readUInt32LE(p)
      offset = v & 255 ? v >>> 8 : LongStrings.readUInt32LE(p + 4)
      length = v & 255 ? v & 255 : LongStrings.readUInt32LE(p + 8)
      wide = !!(word & 0x1000000)
    } else if (imageForm === 1) {
      const p = 8 * number
      const w0 = StringHeaders.readUInt32LE(p),
        w1 = StringHeaders.readUInt32LE(p + 4)
      if (!w1) {
        check(w0 === 0, "positional string header")
        return null
      }
      wide = Boolean(w1 & 0x01000000)
      if (w0 & 255) {
        offset = w0 >>> 8
        length = w0 & 255
      } else {
        const lp = 4 * (w0 >>> 8)
        check(LongStrings.readUInt32LE(lp) === 0, "positional long string")
        offset = LongStrings.readUInt32LE(lp + 4)
        length = LongStrings.readUInt32LE(lp + 8)
      }
      if (!length) return null
    } else {
      const p = 24 * number
      length = StringHeaders.readUInt32LE(p + 4)
      if (!length) return null
      offset = Number(StringHeaders.readBigUInt64LE(p + 8)) - address
      wide = !(StringHeaders.readUInt32LE(p + 16) & 4)
    }
    return slice(Text, offset, length * (wide ? 2 : 1)).toString(wide ? "utf16le" : "latin1")
  }
  function placed(index: number) {
    check(Number.isSafeInteger(index) && index >= 0 && index < n.numberOfPlacedConstants, "placed constant")
    const word = StringConstants.readUInt32LE(4 * index)
    return slice(Text, word >>> 7, word & 127).toString("latin1")
  }
  function* siteNames() {
    for (let p = 0; p < NamesOfSites.length; p += 2) {
      const slot = p / 2
      let id = NamesOfSites.readUInt16LE(p)
      if (id === 65535) {
        id = NamesOfSites.readUInt32LE(p + 2)
        p += 4
      }
      check(id < n.endOfIdentifiers, "cache name")
      if (id) yield { slot, id }
    }
  }
  return { textAt, placed, siteNames, coded, inlined }
}
