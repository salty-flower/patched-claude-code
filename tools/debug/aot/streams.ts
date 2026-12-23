// WebKit d7aecd3f, AOTPrefixCode.h. Tables are little endian, streams MSB first.
export function check(ok: unknown, field: string): asserts ok {
  if (!ok) throw new Error(`invalid AOT ${field}`)
}

export function slice(bytes: Buffer, start: number, size: number) {
  check(start >= 0 && size >= 0 && start + size <= bytes.length, "byte range")
  return bytes.subarray(start, start + size)
}

export function codes(bytes: Buffer, count: number) {
  const place = (i: number) => bytes.readUInt32LE(i * 4)
  const end = place(count) >>> 6
  check(end <= bytes.length && place(0) >>> 6 === 4 * (count + 1), "prefix directory")
  const tables = Array.from({ length: count }, (_, i) => {
    const start = place(i) >>> 6
    const bits = 64 - (place(i) & 63)
    const limit = place(i + 1) >>> 6
    const long = start + 2 * 2 ** bits
    check(bits <= 10 && long <= limit && limit <= end, "prefix table")
    return { start, bits, long, limit }
  })
  function reader(start: number, limit: number) {
    check(start >= end && start <= limit && limit <= bytes.length, "stream range")
    let bit = start * 8
    function next(key: number) {
      const { start, bits, long, limit: tableEnd } = tables[key]
      const pos = Math.floor(bit / 8)
      check(pos < limit, "prefix stream")
      const look =
        (((bytes[pos] << 16) |
          ((pos + 1 < limit ? bytes[pos + 1] : 255) << 8) |
          (pos + 2 < limit ? bytes[pos + 2] : 255)) >>>
          (9 - (bit % 8))) &
        32767
      const short = bytes.readUInt16LE(start + 2 * (look >>> (15 - bits)))
      let length = short >>> 8
      let value = short & 255
      if (!length) {
        check(long + 19 <= tableEnd, "long prefix")
        let first = bytes.readUInt16LE(long)
        let cursor = long + 19 + bytes.readUInt16LE(long + 2)
        for (let n = bits + 1; n <= 15; n++) {
          const index = (look >>> (15 - n)) - first
          const count = bytes[long + 3 + n]
          check(cursor + count <= tableEnd, "long prefix symbols")
          if (index >= 0 && index < count) {
            length = n
            value = bytes[cursor + index]
            break
          }
          cursor += count
          first = (first + count) * 2
        }
      } else check(length <= bits, "short prefix")
      bit += length
      check(length && bit <= limit * 8, "prefix stream")
      return value
    }
    function integer(first: number, more = 37) {
      return varint(
        () => next(first),
        () => next(more),
      )
    }
    function align() {
      bit = Math.ceil(bit / 8) * 8
      return bit / 8
    }
    function finish() {
      check(align() === limit, "stream extent")
    }
    return { next, integer, align, finish }
  }
  return { reader, end }
}

function varint(first: () => number, more = first) {
  let byte = first()
  let value = byte & 127
  for (let scale = 128; byte & 128; scale *= 128) {
    check(scale <= 2 ** 49, "varint length")
    byte = more()
    value += (byte & 127) * scale
  }
  check(Number.isSafeInteger(value), "varint overflow")
  return value
}

// AOTCodedTexts.cpp uses front coding in groups of eight.
const context = Array.from({ length: 256 }, (_, b) => {
  if (b >= 97 && b <= 122) return b - 97
  if (b >= 65 && b <= 90) return 26
  if (b >= 48 && b <= 57) return 27
  const i = "\0.()_$ \"'[]".indexOf(String.fromCharCode(b))
  return i < 0 ? 39 : 28 + i
})
export function texts(bytes: Buffer, count: number) {
  if (!count) return []
  const book = codes(bytes, 41)
  const groups = Math.ceil(count / 8)
  const base = book.end + 4 * groups
  check(base <= bytes.length, "text index")
  const offset = (g: number) => base + bytes.readUInt32LE(book.end + 4 * g)
  const result: string[] = []
  for (let g = 0; g < groups; g++) {
    const r = book.reader(offset(g), g + 1 < groups ? offset(g + 1) : bytes.length)
    const text: number[] = []
    for (let i = 0; i < 8 && result.length < count; i++) {
      if (i) {
        const prefix = r.next(40)
        check(prefix <= text.length, "shared text prefix")
        text.length = prefix
      }
      for (;;) {
        const b = r.next(context[text.at(-1) ?? 0])
        if (!b) break
        text.push(b)
      }
      const raw = Buffer.from(text).toString("latin1").replaceAll("\xc0\x80", "\0")
      result.push(Buffer.from(raw, "latin1").toString("utf8"))
    }
  }
  return result
}

// SideTableByte ordinals from AOTSideTableCodes.h. AOTCallSiteTable.cpp
// stores details before distances, restarting both contexts every 64 sites.
const kinds = [
  "Plain",
  "Construct",
  "TailCall",
  "TailConstruct",
  "FirstRead",
  "InsideBuiltin",
  "InsideCallee",
  "InsideBuiltinCallee",
  "ConstructInsideBuiltin",
  "ConstructInsideBuiltinCallee",
  "AwaitedCall",
]
export const flags = [
  "HasInlineFrames",
  "HasHandlers",
  "HasFrameMaps",
  "HasCallSites",
  "HasPositions",
  "SpillsArgumentRegisters",
  "unknown",
  "HasConstructedCallees",
]
export function sideTables(
  bytes: Buffer,
  offsets: Uint32Array,
  frames: number,
  mapWords: number,
  programFunctions: number,
  callSize = 5,
) {
  const book = codes(bytes, 38)
  const unique = Array.from(new Set(offsets)).sort((a, b) => a - b)
  check(unique[0] === book.end && unique[unique.length - 1] < bytes.length - 8, "side table offsets")
  const ends = new Map(unique.map((p, i) => [p, unique[i + 1] ?? bytes.length - 8]))
  return (offset: number, size: number) => {
    const end = ends.get(offset)
    check(end !== undefined, "side table offset")
    const r = book.reader(offset, end)
    const bits = r.next(0)
    check(!(bits & 64), "unknown side table layout")
    const changes = r.integer(1)
    const frameChanges: number[] = []
    let consumed = 0,
      change = 0
    const changeByte = () => {
      check(consumed < changes, "frame change size")
      return r.next(consumed++ ? 3 : 2)
    }
    while (consumed < changes) {
      change += varint(changeByte)
      check(change <= size, "frame change offset")
      frameChanges.push(change)
    }
    const frame = changes ? r.integer(4) : null
    check(frame === null || frame < frames, "frame")
    const map = bits & 4 ? { first: r.integer(5, 6), count: r.integer(7) } : null
    check(!map || map.first + map.count <= mapWords, "frame map")
    const constructed: { site: number; functionId: number }[] = []
    if (bits & 128) {
      let left = r.integer(37)
      const read = () => {
        check(left-- > 0, "constructed callee")
        return r.next(13)
      }
      let site = 0
      while (left) {
        site += varint(read)
        const functionId = varint(read)
        check(functionId < programFunctions, "constructed function")
        constructed.push({ site, functionId })
      }
    }
    const head = bits & 8 ? r.integer(14, 15) : 0
    const count = Math.floor(head / 4)
    const prologue: { call: number; resume: number }[] = []
    if (head & 2)
      for (let n = r.integer(16); n; n--) {
        const call = r.integer(17, 18),
          resume = r.integer(19)
        check(call + callSize <= size && resume <= size, "prologue")
        prologue.push({ call, resume })
      }
    const withoutCode = bits & 8 ? r.integer(20) : 0
    const inlineCount = head & 1 ? r.integer(21) : 0
    check(inlineCount <= withoutCode && withoutCode + count < 2 ** 23, "site count")
    let pos = r.align()
    const part = () => {
      const length = varint(() => {
        check(pos < end, "part length")
        return bytes[pos++]
      })
      const start = pos
      pos += length
      check(pos <= end, "side table part")
      return book.reader(start, pos)
    }
    if (bits & 2) part()
    const inline: {
      parent: number
      tail: boolean
      construct: boolean
      functionId: number
      builtin?: number
      site: number
    }[] = []
    if (head & 1) {
      const parents = part(),
        functions = part()
      for (let i = 1; i <= inlineCount; i++) {
        const row = parents.integer(22)
        const parent = Math.floor(row / 4)
        check(parent < i, "inline parent")
        const functionId = functions.integer(23, 24)
        check(functionId <= 0xffffffff, "inline function")
        inline.push({
          parent,
          tail: !!(row & 1),
          construct: !!(row & 2),
          functionId,
          builtin: functionId >= programFunctions ? functionId - programFunctions : undefined,
          site: withoutCode - inlineCount + i,
        })
      }
      parents.finish()
      functions.finish()
    }
    const first = pos + 12 * Math.max(0, Math.ceil(count / 64) - 1)
    const stream = book.reader(first, end)
    let pc = 0,
      active = 0
    const sites: {
      site: number
      returnOffset: number
      inlineFrame: number
      kind: string
      builtin?: number
      firstReadColumnDelta?: number
    }[] = []
    for (let i = 0; i < count; i += 64) {
      if (i) {
        check(
          bytes.readUInt32LE(pos) === pc &&
            bytes.readUInt32LE(pos + 4) === stream.align() - first &&
            bytes.readUInt32LE(pos + 8) === active,
          "site checkpoint",
        )
        pos += 12
      }
      const length = Math.min(count - i, 64)
      const details = new Map<number, { kind: number; frame: number; builtin?: number }>()
      let index = -1,
        afterInline = false
      for (let n = stream.integer(25); n; n--) {
        index += 1 + stream.integer(26)
        const word: number = afterInline ? stream.integer(29, 30) : stream.integer(27, 28)
        afterInline = word > 15
        const kind = word & 15
        check(index < length && kind < kinds.length, "site details")
        const builtin = [5, 7, 8, 9].includes(kind) ? stream.integer(31, 32) : undefined
        details.set(index, { kind, frame: Math.floor(word / 16), builtin })
      }
      for (let j = 0; j < length; j++) {
        pc += details.has(j - 1) ? stream.integer(35, 36) : stream.integer(33, 34)
        const detail = details.get(j)
        let firstReadColumnDelta: number | undefined
        if (detail) {
          if (detail.kind !== 4) active = detail.frame
          else if (detail.frame & 1) firstReadColumnDelta = detail.frame >>> 1
          else active = detail.frame >>> 1
        }
        check(pc <= size && active <= inlineCount, "site offset or inline frame")
        sites.push({
          site: withoutCode + i + j + 1,
          returnOffset: pc,
          inlineFrame: active,
          kind: kinds[detail?.kind ?? 0],
          builtin: detail?.builtin,
          firstReadColumnDelta,
        })
      }
    }
    stream.finish()
    return { bits, frame, frameChanges, map, constructed, prologue, withoutCode, inline, sites }
  }
}
