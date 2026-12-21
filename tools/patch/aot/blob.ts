import { check, readU64, writeU64 } from "./bytes"
import type { AotEdit } from "./target"

export const TRAILER = Buffer.from("\n---- Bun! ----\n", "ascii")
export const OFFSETS_SIZE = 32
export const RECORD = 52
export const ALIGN = 128

export const FLAG_SOURCE_TEXT_CONTIGUOUS = 1 << 4
export const FLAG_HAS_SOURCE_HASHES = 1 << 5
export const FLAG_AOT = 1 << 14

export const DEFAULT_AOT_MAGIC = Buffer.from("BUNAOT01", "ascii")
export const AOT_PAGE_OFFSET = 0x3ff8
export const AOT_HEADER_MIN = 0x100
export const AOT_OFF_STRING_IMPLS = 0xf8
export const AOT_OFF_OPTIONS = 0x5d
export const STRING_HEADERS_BYTES_FIXED = 24
export const STRING_HEADERS_BYTES_POSITIONAL = 8

export type Pair = { off: number; len: number }

export type BlobModule = {
  index: number
  pairs: Pair[]
  name: Pair
  contents: Pair
  flagsBytes: Buffer
  loader: number
}

export type BunBlob = {
  data: Buffer
  modules: BlobModule[]
  tableOff: number
  tableLen: number
  tableEnd: number
  entryPointId: number
  argvOff: number
  argvLen: number
  flags: number
  offsetsAt: number
}

export type PatchedBlobResult = {
  newBlob: Buffer
  aotOff: number
  edits: AotEdit[]
  nameOff: number
  srcOff: number
  newArgv: Buffer
  newArgvOff: number
  newTableOff: number
  newTableLen: number
  newFlags: number
}

export function unwrapSection(section: Buffer): Buffer {
  check(section.length >= 8, ".bun section too small")
  const size = readU64(section, 0)
  check(8 + size <= section.length, ".bun size prefix runs past section")
  return section.subarray(8, 8 + size)
}

export function wrapSection(blob: Buffer): Buffer {
  const out = Buffer.alloc(8 + blob.length)
  writeU64(out, blob.length, 0)
  blob.copy(out, 8)
  return out
}

export function parseBlob(data: Buffer): BunBlob {
  check(data.length >= OFFSETS_SIZE + TRAILER.length, "blob too small")
  check(data.subarray(data.length - TRAILER.length).equals(TRAILER), "missing Bun trailer")

  const offsetsAt = data.length - TRAILER.length - OFFSETS_SIZE
  const byteCount = readU64(data, offsetsAt)
  const tableOff = data.readUInt32LE(offsetsAt + 8)
  const tableLen = data.readUInt32LE(offsetsAt + 12)
  const entryPointId = data.readUInt32LE(offsetsAt + 16)
  const argvOff = data.readUInt32LE(offsetsAt + 20)
  const argvLen = data.readUInt32LE(offsetsAt + 24)
  const flags = data.readUInt32LE(offsetsAt + 28)

  check(byteCount === offsetsAt, `blob byteCount ${byteCount} != offsetsAt ${offsetsAt}`)
  check(tableLen > 0 && tableLen % RECORD === 0, "module table length is not a whole number of records")
  check(tableOff + tableLen <= offsetsAt, "module table runs past offsets struct")
  check(argvOff + argvLen <= offsetsAt, "compileExecArgv runs past offsets struct")

  const modules: BlobModule[] = []
  for (let index = 0; index < tableLen / RECORD; index++) {
    const base = tableOff + index * RECORD
    const pairs: Pair[] = []
    for (let pairIndex = 0; pairIndex < 6; pairIndex++) {
      const off = data.readUInt32LE(base + pairIndex * 8)
      const len = data.readUInt32LE(base + pairIndex * 8 + 4)
      if (len > 0) {
        check(off + len <= tableOff, `module ${index} payload ${pairIndex} overlaps module table`)
      }
      pairs.push({ off, len })
    }
    const flagsBytes = Buffer.from(data.subarray(base + RECORD - 4, base + RECORD))
    modules.push({
      index,
      pairs,
      name: pairs[0],
      contents: pairs[1],
      flagsBytes,
      loader: flagsBytes[1],
    })
  }

  check(modules.length > 0, "blob has no modules")
  check(entryPointId < modules.length, "entry point id is out of range")
  if (flags & FLAG_HAS_SOURCE_HASHES) {
    check(tableOff + tableLen + 4 * modules.length <= offsetsAt, "source-hash record out of range")
  }

  return {
    data,
    modules,
    tableOff,
    tableLen,
    tableEnd: tableOff + tableLen,
    entryPointId,
    argvOff,
    argvLen,
    flags,
    offsetsAt,
  }
}

export function findAotOffset(blob: BunBlob, magic: Buffer = DEFAULT_AOT_MAGIC): number | null {
  const end = blob.tableOff
  if (
    AOT_PAGE_OFFSET + AOT_HEADER_MIN <= end &&
    blob.data.subarray(AOT_PAGE_OFFSET, AOT_PAGE_OFFSET + magic.length).equals(magic)
  ) {
    return AOT_PAGE_OFFSET
  }
  if (!(blob.flags & FLAG_AOT)) return null
  const found = blob.data.subarray(0, end).indexOf(magic)
  if (found === -1 || found + AOT_HEADER_MIN > end) return null
  return found
}

export function validateAotHeader(blob: BunBlob, aotOff: number, magic: Buffer = DEFAULT_AOT_MAGIC): void {
  const data = blob.data
  check(aotOff + AOT_HEADER_MIN <= blob.tableOff, "BUNAOT01 header truncated")
  check(data.subarray(aotOff, aotOff + magic.length).equals(magic), "bad BUNAOT01 magic")
  const imageForm = data[aotOff + AOT_OFF_OPTIONS]
  check(imageForm === 0 || imageForm === 1, `unsupported AOT image form ${String(imageForm)}`)
  const stringHeaderEntrySize = imageForm === 1 ? STRING_HEADERS_BYTES_POSITIONAL : STRING_HEADERS_BYTES_FIXED
  const implsRel = data.readUInt32LE(aotOff + AOT_OFF_STRING_IMPLS)
  const implsLen = data.readUInt32LE(aotOff + AOT_OFF_STRING_IMPLS + 4)
  check(
    implsRel > 0 && implsLen > 0 && implsLen % stringHeaderEntrySize === 0,
    `invalid AOT string table shape for imageForm ${imageForm} (entry size ${stringHeaderEntrySize})`,
  )
  check(aotOff + implsRel + implsLen <= blob.tableOff, "AOT string table out of range")
}

export function buildPatchedBlob(
  blob: BunBlob,
  source: Buffer,
  preloadName: string,
  edits: AotEdit[],
  aotFileOffset: number,
  magic: Buffer = DEFAULT_AOT_MAGIC,
): PatchedBlobResult {
  const aotOff = findAotOffset(blob, magic)
  check(aotOff !== null, "expected BUNAOT01 AOT header")
  validateAotHeader(blob, aotOff, magic)

  for (const module of blob.modules) {
    const name = blob.data.subarray(module.name.off, module.name.off + module.name.len).toString("ascii")
    check(name !== preloadName, "duplicate preload module")
  }

  const argvBytes = blob.data.subarray(blob.argvOff, blob.argvOff + blob.argvLen)
  const preloadFlag = Buffer.from(`--preload=${preloadName}`, "ascii")
  const argvTokens = argvBytes.toString("ascii").split(/\s+/).filter(Boolean)
  check(!argvTokens.some((token) => /^--preload(?:=|$)/.test(token)), "unexpected existing preload")
  const newArgv =
    argvBytes.length > 0 ? Buffer.concat([argvBytes, Buffer.from(" ", "ascii"), preloadFlag]) : preloadFlag

  const arena = Buffer.from(blob.data.subarray(0, blob.tableOff))
  for (const edit of edits) {
    const offset = aotOff + edit.fileOffset - aotFileOffset
    const before = Buffer.from(edit.original, "hex")
    const after = Buffer.from(edit.patched, "hex")
    check(
      before.length === after.length && arena.subarray(offset, offset + before.length).equals(before),
      `unexpected AOT bytes for ${edit.name}`,
    )
    after.copy(arena, offset)
  }

  const parts: Buffer[] = []
  let outLen = 0
  const append = (part: Buffer) => {
    parts.push(part)
    outLen += part.length
  }

  append(arena)

  const nameBytes = Buffer.from(preloadName, "ascii")
  const nameOff = outLen
  append(Buffer.concat([nameBytes, Buffer.from([0])]))

  const srcOff = outLen
  append(Buffer.concat([source, Buffer.from([0])]))

  const newArgvOff = outLen
  append(Buffer.concat([newArgv, Buffer.from([0])]))

  const pad = (((blob.tableOff - outLen) % ALIGN) + ALIGN) % ALIGN
  append(Buffer.alloc(pad))
  const newTableOff = outLen
  check(newTableOff % ALIGN === blob.tableOff % ALIGN, "new module table changed 128-byte phase")

  append(blob.data.subarray(blob.tableOff, blob.tableEnd))

  const entryBase = blob.tableOff + blob.entryPointId * RECORD
  const entryFlags = blob.data.subarray(entryBase + RECORD - 4, entryBase + RECORD)

  const record = Buffer.alloc(RECORD)
  record.writeUInt32LE(nameOff, 0)
  record.writeUInt32LE(nameBytes.length, 4)
  record.writeUInt32LE(srcOff, 8)
  record.writeUInt32LE(source.length, 12)
  // sourcemap, bytecode, moduleInfo, bytecodeOriginPath remain (0, 0)
  entryFlags.copy(record, RECORD - 4)
  append(record)

  const newTableLen = blob.tableLen + RECORD

  const tail = blob.data.subarray(blob.tableEnd, blob.offsetsAt)
  if (blob.flags & FLAG_HAS_SOURCE_HASHES) {
    const hashEnd = 4 * blob.modules.length
    check(tail.length >= hashEnd, "tail shorter than source-hash array")
    append(tail.subarray(0, hashEnd))
    append(Buffer.alloc(4)) // zero hash = compute on demand
    append(tail.subarray(hashEnd))
  } else {
    append(tail)
  }

  const newOffsetsAt = outLen
  const offsets = Buffer.alloc(OFFSETS_SIZE)
  writeU64(offsets, newOffsetsAt, 0)
  offsets.writeUInt32LE(newTableOff, 8)
  offsets.writeUInt32LE(newTableLen, 12)
  offsets.writeUInt32LE(blob.entryPointId, 16)
  offsets.writeUInt32LE(newArgvOff, 20)
  offsets.writeUInt32LE(newArgv.length, 24)
  offsets.writeUInt32LE((blob.flags & ~FLAG_SOURCE_TEXT_CONTIGUOUS) >>> 0, 28)
  append(offsets)
  append(TRAILER)

  return {
    newBlob: Buffer.concat(parts),
    aotOff,
    edits,
    nameOff,
    srcOff,
    newArgv,
    newArgvOff,
    newTableOff,
    newTableLen,
    newFlags: (blob.flags & ~FLAG_SOURCE_TEXT_CONTIGUOUS) >>> 0,
  }
}

export function verifyPatchedBlob(params: {
  originalBinary: Buffer
  outBinary: Buffer
  bunSectionOffset: number
  blobPrefixSize: number
  pristineBlob: BunBlob
  outBlob: BunBlob
  expected: PatchedBlobResult
  aotFileOffset: number
  preloadName: string
  source: Buffer
}): void {
  const {
    originalBinary,
    outBinary,
    bunSectionOffset,
    blobPrefixSize,
    pristineBlob,
    outBlob,
    expected,
    aotFileOffset,
    preloadName,
    source,
  } = params

  // Compare absolute container ranges independently of the builder's arena coordinates.
  check(bunSectionOffset + blobPrefixSize + expected.aotOff === aotFileOffset, "unexpected AOT mapping")
  const expectedArena = Buffer.from(pristineBlob.data.subarray(0, pristineBlob.tableOff))
  const seenEditNames = new Set<string>()
  const editRanges: { start: number; end: number; name: string }[] = []
  for (const { name, fileOffset, original, patched } of expected.edits) {
    check(!seenEditNames.has(name), `duplicate AOT edit name: ${name}`)
    seenEditNames.add(name)
    check(
      original.length > 0 && original.length % 2 === 0 && original.length === patched.length,
      `bad hex length for ${name}`,
    )
    const end = fileOffset + original.length / 2
    check(originalBinary.toString("hex", fileOffset, end) === original, `wrong stock bytes for ${name}`)
    check(outBinary.toString("hex", fileOffset, end) === patched, `wrong patched bytes for ${name}`)
    editRanges.push({ start: fileOffset, end, name })
    expectedArena.write(patched, fileOffset - bunSectionOffset - blobPrefixSize, "hex")
  }
  editRanges.sort((a, b) => a.start - b.start)
  for (let i = 1; i < editRanges.length; i++) {
    check(
      editRanges[i].start >= editRanges[i - 1].end,
      `overlapping AOT edits: ${editRanges[i - 1].name} and ${editRanges[i].name}`,
    )
  }
  check(
    outBlob.data.subarray(0, pristineBlob.tableOff).equals(expectedArena),
    "pristine arena changed beyond reviewed AOT edits",
  )

  check(outBlob.modules.length === pristineBlob.modules.length + 1, "module count mismatch")
  check(
    outBlob.data
      .subarray(outBlob.tableOff, outBlob.tableOff + pristineBlob.tableLen)
      .equals(pristineBlob.data.subarray(pristineBlob.tableOff, pristineBlob.tableEnd)),
    "pristine module table changed",
  )

  const added = outBlob.modules[outBlob.modules.length - 1]
  check(
    outBlob.data.subarray(added.name.off, added.name.off + added.name.len).toString("ascii") === preloadName,
    "preload module name mismatch",
  )
  check(
    outBlob.data.subarray(added.contents.off, added.contents.off + added.contents.len).equals(source),
    "preload module source mismatch",
  )
  check(
    added.pairs[2].len === 0 && added.pairs[3].len === 0 && added.pairs[4].len === 0 && added.pairs[5].len === 0,
    "preload module has unexpected extra payloads",
  )
  const entryFlags = pristineBlob.modules[pristineBlob.entryPointId].flagsBytes
  check(added.flagsBytes.equals(entryFlags), "preload record flags differ from entry flags")
  check(added.loader === 1, "preload loader is not JS")

  const oldTail = pristineBlob.data.subarray(pristineBlob.tableEnd, pristineBlob.offsetsAt)
  const expectedTail = Buffer.concat([
    oldTail.subarray(0, 4 * pristineBlob.modules.length),
    Buffer.alloc(4),
    oldTail.subarray(4 * pristineBlob.modules.length),
  ])
  check(
    outBlob.data.subarray(outBlob.tableEnd, outBlob.offsetsAt).equals(expectedTail),
    "tail differs beyond inserted zero source hash",
  )

  check(outBlob.flags === expected.newFlags, "flags mismatch")
  check((outBlob.flags & FLAG_SOURCE_TEXT_CONTIGUOUS) === 0, "contiguity flag not cleared")
  check(outBlob.entryPointId === pristineBlob.entryPointId, "entry point changed")
  const outArgv = outBlob.data.subarray(outBlob.argvOff, outBlob.argvOff + outBlob.argvLen)
  check(outArgv.equals(expected.newArgv), "compileExecArgv mismatch")
  check(outArgv.toString("ascii").endsWith(` --preload=${preloadName}`), "preload flag not appended")
}
