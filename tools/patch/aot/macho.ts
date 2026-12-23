import { createHash } from "node:crypto"
import { type BunBlob, type PatchedBlobResult, parseBlob, unwrapSection, verifyPatchedBlob, wrapSection } from "./blob"
import { check, fail, readU64, writeU64 } from "./bytes"
import type { ContainerBackend, ContainerRewriteResult } from "./elf"

const MH_MAGIC_64 = 0xfeedfacf
const CPU_TYPE_ARM64 = 0x0100000c
const MH_EXECUTE = 2
const MACH_HEADER_64_SIZE = 32
const MACH_PAGE_SIZE = 0x4000
const CODE_SIGN_PAGE_SHIFT = 14
const CODE_SIGN_PAGE_SIZE = 1 << CODE_SIGN_PAGE_SHIFT

const VM_PROT_READ = 0x1
const VM_PROT_EXECUTE = 0x4

const LC_SYMTAB = 0x02
const LC_DYSYMTAB = 0x0b
const LC_LOAD_DYLIB = 0x0c
const LC_ID_DYLIB = 0x0d
const LC_LOAD_DYLINKER = 0x0e
const LC_ID_DYLINKER = 0x0f
const LC_SEGMENT_64 = 0x19
const LC_UUID = 0x1b
const LC_CODE_SIGNATURE = 0x1d
const LC_SEGMENT_SPLIT_INFO = 0x1e
const LC_DYLD_INFO = 0x22
const LC_VERSION_MIN_MACOSX = 0x24
const LC_FUNCTION_STARTS = 0x26
const LC_DATA_IN_CODE = 0x29
const LC_SOURCE_VERSION = 0x2a
const LC_DYLIB_CODE_SIGN_DRS = 0x2b
const LC_LINKER_OPTIMIZATION_HINT = 0x2e
const LC_BUILD_VERSION = 0x32
const LC_LOAD_WEAK_DYLIB = 0x80000018
const LC_RPATH = 0x8000001c
const LC_REEXPORT_DYLIB = 0x8000001f
const LC_DYLD_INFO_ONLY = 0x80000022
const LC_MAIN = 0x80000028
const LC_DYLD_EXPORTS_TRIE = 0x80000033
const LC_DYLD_CHAINED_FIXUPS = 0x80000034

const LINKEDIT_DATA_CMDS = new Set([
  LC_CODE_SIGNATURE,
  LC_SEGMENT_SPLIT_INFO,
  LC_FUNCTION_STARTS,
  LC_DATA_IN_CODE,
  LC_DYLIB_CODE_SIGN_DRS,
  LC_LINKER_OPTIMIZATION_HINT,
  LC_DYLD_EXPORTS_TRIE,
  LC_DYLD_CHAINED_FIXUPS,
])

const NON_LINKEDIT_CMDS = new Set([
  LC_LOAD_DYLIB,
  LC_ID_DYLIB,
  LC_LOAD_DYLINKER,
  LC_ID_DYLINKER,
  LC_UUID,
  LC_VERSION_MIN_MACOSX,
  LC_SOURCE_VERSION,
  LC_BUILD_VERSION,
  LC_LOAD_WEAK_DYLIB,
  LC_RPATH,
  LC_REEXPORT_DYLIB,
])

const CSMAGIC_REQUIREMENTS = 0xfade0c01
const CSMAGIC_CODEDIRECTORY = 0xfade0c02
const CSMAGIC_EMBEDDED_SIGNATURE = 0xfade0cc0
const CSMAGIC_BLOBWRAPPER = 0xfade0b01
const CS_SUPPORTSEXECSEG = 0x20400
const CS_ADHOC = 0x2
const CS_HASHTYPE_SHA256 = 2
const CS_EXECSEG_MAIN_BINARY = 1n

export type MachoSection = {
  index: number
  cmdOffset: number
  sectname: string
  segname: string
  addr: number
  size: number
  offset: number
  align: number
  reloff: number
  nreloc: number
  flags: number
}

export type MachoSegment = {
  index: number
  cmdOffset: number
  name: string
  vmaddr: number
  vmsize: number
  fileoff: number
  filesize: number
  maxprot: number
  initprot: number
  nsects: number
  flags: number
  sections: MachoSection[]
}

export type MachoCodeSignatureCmd = {
  cmdOffset: number
  dataoff: number
  datasize: number
}

export type MachoLinkeditRange = {
  fieldPos: number
  size: number
}

export type MachoImage = {
  cputype: number
  cpusubtype: number
  filetype: number
  ncmds: number
  sizeofcmds: number
  flags: number
  headerEnd: number
  segments: MachoSegment[]
  linkeditOffsetFields: number[]
  linkeditRanges: MachoLinkeditRange[]
  mainEntryOff: number | null
  codeSignature: MachoCodeSignatureCmd
}

export type MachoBunArena = {
  offset: number
  size: number
  vmaddr: number
  vmsize: number
  bun: MachoSegment
  bunCode: MachoSegment
  bunData: MachoSegment
  linkedit: MachoSegment
  text: MachoSegment
  infoPlist: MachoSection | null
}

export type MachoRewriteResult = ContainerRewriteResult & {
  newBunDataSectionSize: number
  newCodeSigOff: number
  newCodeSigSize: number
  newLinkeditFileSize: number
  newLinkeditVmSize: number
  identifier: string
}

function readFixedAscii(buf: Buffer, offset: number, maxLen: number): string {
  const raw = buf.subarray(offset, offset + maxLen)
  const nul = raw.indexOf(0)
  return raw.subarray(0, nul === -1 ? maxLen : nul).toString("ascii")
}

function sha256Digest(bytes: Buffer): Buffer {
  return createHash("sha256").update(bytes).digest()
}

export function extractInfoPlistIdentifier(binary: Buffer, infoPlist: MachoSection | null): string {
  if (!infoPlist || infoPlist.size === 0) return "claude"
  check(infoPlist.offset + infoPlist.size <= binary.length, "__info_plist section out of file")
  const xml = binary.subarray(infoPlist.offset, infoPlist.offset + infoPlist.size).toString("utf8")
  const match = xml.match(/<key>\s*CFBundleIdentifier\s*<\/key>\s*<string>([^<\s]+)<\/string>/)
  return match?.[1] ?? "claude"
}

export function buildAdhocCodeSignature(params: {
  unsignedPrefix: Buffer
  textFileOff: number
  textFileSize: number
  infoPlist: { offset: number; size: number } | null
  identifier: string
}): Buffer {
  const { unsignedPrefix, textFileOff, textFileSize, infoPlist, identifier } = params
  const codeLimit = unsignedPrefix.length
  check(codeLimit > 0 && codeLimit % 16 === 0, "LC_CODE_SIGNATURE dataoff must be positive and 16-byte aligned")
  check(identifier.length > 0 && !identifier.includes("\0"), "invalid code-signature identifier")

  const identBytes = Buffer.from(`${identifier}\0`, "utf8")
  const reqBlob = Buffer.alloc(12)
  reqBlob.writeUInt32BE(CSMAGIC_REQUIREMENTS, 0)
  reqBlob.writeUInt32BE(12, 4)
  reqBlob.writeUInt32BE(0, 8)

  const cmsBlob = Buffer.alloc(8)
  cmsBlob.writeUInt32BE(CSMAGIC_BLOBWRAPPER, 0)
  cmsBlob.writeUInt32BE(8, 4)

  const hasInfoPlist = infoPlist !== null && infoPlist.size > 0
  // Slot -2 is always CSSLOT_REQUIREMENTS (matching type 2 in SuperBlob);
  // slot -1 is CSSLOT_INFOSLOT (SHA-256 of __info_plist, or 32 zero bytes when absent).
  const nSpecialSlots = 2
  const nCodeSlots = Math.ceil(codeLimit / CODE_SIGN_PAGE_SIZE)
  const identOffset = 88
  const hashOffset = identOffset + identBytes.length + nSpecialSlots * 32
  const cdLen = hashOffset + nCodeSlots * 32

  const cd = Buffer.alloc(cdLen)
  cd.writeUInt32BE(CSMAGIC_CODEDIRECTORY, 0)
  cd.writeUInt32BE(cdLen, 4)
  cd.writeUInt32BE(CS_SUPPORTSEXECSEG, 8)
  cd.writeUInt32BE(CS_ADHOC, 12)
  cd.writeUInt32BE(hashOffset, 16)
  cd.writeUInt32BE(identOffset, 20)
  cd.writeUInt32BE(nSpecialSlots, 24)
  cd.writeUInt32BE(nCodeSlots, 28)
  cd.writeUInt32BE(codeLimit, 32)
  cd[36] = 32
  cd[37] = CS_HASHTYPE_SHA256
  cd[38] = 0
  cd[39] = CODE_SIGN_PAGE_SHIFT
  cd.writeBigUInt64BE(BigInt(textFileOff), 64)
  cd.writeBigUInt64BE(BigInt(textFileSize), 72)
  cd.writeBigUInt64BE(CS_EXECSEG_MAIN_BINARY, 80)
  identBytes.copy(cd, identOffset)

  sha256Digest(reqBlob).copy(cd, hashOffset - 64)
  if (hasInfoPlist && infoPlist) {
    check(infoPlist.offset + infoPlist.size <= codeLimit, "__info_plist runs past codeLimit")
    sha256Digest(unsignedPrefix.subarray(infoPlist.offset, infoPlist.offset + infoPlist.size)).copy(cd, hashOffset - 32)
  }

  for (let slot = 0; slot < nCodeSlots; slot++) {
    const start = slot * CODE_SIGN_PAGE_SIZE
    const end = Math.min(start + CODE_SIGN_PAGE_SIZE, codeLimit)
    sha256Digest(unsignedPrefix.subarray(start, end)).copy(cd, hashOffset + slot * 32)
  }

  const sbHeaderLen = 12 + 3 * 8
  const sbTotalLen = sbHeaderLen + cd.length + reqBlob.length + cmsBlob.length
  const paddedLen = Math.ceil(sbTotalLen / 16) * 16
  const sb = Buffer.alloc(paddedLen)
  sb.writeUInt32BE(CSMAGIC_EMBEDDED_SIGNATURE, 0)
  sb.writeUInt32BE(sbTotalLen, 4)
  sb.writeUInt32BE(3, 8)
  sb.writeUInt32BE(0, 12)
  sb.writeUInt32BE(sbHeaderLen, 16)
  sb.writeUInt32BE(2, 20)
  sb.writeUInt32BE(sbHeaderLen + cd.length, 24)
  sb.writeUInt32BE(0x10000, 28)
  sb.writeUInt32BE(sbHeaderLen + cd.length + reqBlob.length, 32)
  cd.copy(sb, sbHeaderLen)
  reqBlob.copy(sb, sbHeaderLen + cd.length)
  cmsBlob.copy(sb, sbHeaderLen + cd.length + reqBlob.length)
  return sb
}

export function parseMacho(buf: Buffer): MachoImage {
  check(buf.length >= MACH_HEADER_64_SIZE, "file too small for Mach-O 64 header")
  check(buf.readUInt32LE(0) === MH_MAGIC_64, "not Mach-O 64 little-endian")
  const cputype = buf.readUInt32LE(4)
  check(cputype === CPU_TYPE_ARM64, "not Mach-O arm64")
  const cpusubtype = buf.readUInt32LE(8)
  const filetype = buf.readUInt32LE(12)
  check(filetype === MH_EXECUTE, "not an executable Mach-O")
  const ncmds = buf.readUInt32LE(16)
  const sizeofcmds = buf.readUInt32LE(20)
  const flags = buf.readUInt32LE(24)
  const headerEnd = MACH_HEADER_64_SIZE + sizeofcmds
  check(ncmds > 0 && sizeofcmds > 0 && headerEnd <= buf.length, "invalid Mach-O load command table")

  const segments: MachoSegment[] = []
  const linkeditOffsetFields: number[] = []
  const linkeditRanges: MachoLinkeditRange[] = []
  let mainEntryOff: number | null = null
  let codeSignature: MachoCodeSignatureCmd | null = null

  let pos = MACH_HEADER_64_SIZE
  for (let i = 0; i < ncmds; i++) {
    check(pos + 8 <= headerEnd, `load command ${i} header truncated`)
    const cmd = buf.readUInt32LE(pos)
    const cmdsize = buf.readUInt32LE(pos + 4)
    check(cmdsize >= 8 && cmdsize % 8 === 0 && pos + cmdsize <= headerEnd, `invalid size for load command ${i}`)

    if (cmd === LC_SEGMENT_64) {
      check(cmdsize >= 72, `LC_SEGMENT_64 ${i} too small`)
      const name = readFixedAscii(buf, pos + 8, 16)
      const vmaddr = readU64(buf, pos + 24)
      const vmsize = readU64(buf, pos + 32)
      const fileoff = readU64(buf, pos + 40)
      const filesize = readU64(buf, pos + 48)
      const maxprot = buf.readInt32LE(pos + 56)
      const initprot = buf.readInt32LE(pos + 60)
      const nsects = buf.readUInt32LE(pos + 64)
      const segFlags = buf.readUInt32LE(pos + 68)
      check(cmdsize === 72 + nsects * 80, `LC_SEGMENT_64 ${name} section table size mismatch`)
      check(filesize <= vmsize, `LC_SEGMENT_64 ${name} filesize exceeds vmsize`)
      if (filesize > 0) {
        check(fileoff + filesize <= buf.length, `LC_SEGMENT_64 ${name} runs past end of file`)
      }

      const sections: MachoSection[] = []
      for (let s = 0; s < nsects; s++) {
        const sb = pos + 72 + s * 80
        const sect: MachoSection = {
          index: s,
          cmdOffset: sb,
          sectname: readFixedAscii(buf, sb, 16),
          segname: readFixedAscii(buf, sb + 16, 16),
          addr: readU64(buf, sb + 32),
          size: readU64(buf, sb + 40),
          offset: buf.readUInt32LE(sb + 48),
          align: buf.readUInt32LE(sb + 52),
          reloff: buf.readUInt32LE(sb + 56),
          nreloc: buf.readUInt32LE(sb + 60),
          flags: buf.readUInt32LE(sb + 64),
        }
        check(sect.nreloc === 0 && sect.reloff === 0, `unexpected relocations in section ${sect.sectname}`)
        sections.push(sect)
      }

      segments.push({
        index: segments.length,
        cmdOffset: pos,
        name,
        vmaddr,
        vmsize,
        fileoff,
        filesize,
        maxprot,
        initprot,
        nsects,
        flags: segFlags,
        sections,
      })
    } else if (LINKEDIT_DATA_CMDS.has(cmd)) {
      check(cmdsize === 16, `linkedit_data_command 0x${cmd.toString(16)} invalid size`)
      const dataoff = buf.readUInt32LE(pos + 8)
      const datasize = buf.readUInt32LE(pos + 12)
      check(dataoff + datasize <= buf.length, `linkedit_data_command 0x${cmd.toString(16)} out of file`)
      if (dataoff > 0) {
        linkeditOffsetFields.push(pos + 8)
        linkeditRanges.push({ fieldPos: pos + 8, size: datasize })
      } else {
        check(datasize === 0, `linkedit_data_command 0x${cmd.toString(16)} non-zero size with zero offset`)
      }
      if (cmd === LC_CODE_SIGNATURE) {
        check(codeSignature === null, "duplicate LC_CODE_SIGNATURE command")
        codeSignature = { cmdOffset: pos, dataoff, datasize }
      }
    } else if (cmd === LC_SYMTAB) {
      check(cmdsize === 24, "LC_SYMTAB invalid size")
      const symoff = buf.readUInt32LE(pos + 8)
      const nsyms = buf.readUInt32LE(pos + 12)
      const stroff = buf.readUInt32LE(pos + 16)
      const strsize = buf.readUInt32LE(pos + 20)
      const symBytes = nsyms * 16
      check(symoff + symBytes <= buf.length, "LC_SYMTAB symbol table out of file")
      check(stroff + strsize <= buf.length, "LC_SYMTAB string table out of file")
      if (symoff > 0) {
        linkeditOffsetFields.push(pos + 8)
        linkeditRanges.push({ fieldPos: pos + 8, size: symBytes })
      } else {
        check(nsyms === 0, "LC_SYMTAB non-zero nsyms with zero symoff")
      }
      if (stroff > 0) {
        linkeditOffsetFields.push(pos + 16)
        linkeditRanges.push({ fieldPos: pos + 16, size: strsize })
      } else {
        check(strsize === 0, "LC_SYMTAB non-zero strsize with zero stroff")
      }
    } else if (cmd === LC_DYSYMTAB) {
      check(cmdsize === 80, "LC_DYSYMTAB invalid size")
      for (const [fieldOff, elemSize] of [
        [32, 8],
        [40, 52],
        [48, 4],
        [56, 4],
        [64, 8],
        [72, 8],
      ] as const) {
        const tableOff = buf.readUInt32LE(pos + fieldOff)
        const tableCount = buf.readUInt32LE(pos + fieldOff + 4)
        const byteSize = tableCount * elemSize
        if (tableOff > 0) {
          check(tableOff + byteSize <= buf.length, "LC_DYSYMTAB range out of file")
          linkeditOffsetFields.push(pos + fieldOff)
          linkeditRanges.push({ fieldPos: pos + fieldOff, size: byteSize })
        } else {
          check(tableCount === 0, "LC_DYSYMTAB non-zero count with zero offset")
        }
      }
    } else if (cmd === LC_DYLD_INFO || cmd === LC_DYLD_INFO_ONLY) {
      check(cmdsize === 48, "LC_DYLD_INFO invalid size")
      for (const fieldOff of [8, 16, 24, 32, 40]) {
        const infoOff = buf.readUInt32LE(pos + fieldOff)
        const infoSize = buf.readUInt32LE(pos + fieldOff + 4)
        if (infoOff > 0) {
          check(infoOff + infoSize <= buf.length, "LC_DYLD_INFO range out of file")
          linkeditOffsetFields.push(pos + fieldOff)
          linkeditRanges.push({ fieldPos: pos + fieldOff, size: infoSize })
        } else {
          check(infoSize === 0, "LC_DYLD_INFO non-zero size with zero offset")
        }
      }
    } else if (cmd === LC_MAIN) {
      check(cmdsize === 24, "LC_MAIN invalid size")
      mainEntryOff = readU64(buf, pos + 8)
    } else if (!NON_LINKEDIT_CMDS.has(cmd)) {
      fail(`unsupported Mach-O load command 0x${cmd.toString(16)}`)
    }

    pos += cmdsize
  }

  check(pos === headerEnd, "Mach-O load command table did not end at sizeofcmds")
  check(codeSignature !== null, "missing LC_CODE_SIGNATURE in Mach-O executable")

  return {
    cputype,
    cpusubtype,
    filetype,
    ncmds,
    sizeofcmds,
    flags,
    headerEnd,
    segments,
    linkeditOffsetFields,
    linkeditRanges,
    mainEntryOff,
    codeSignature,
  }
}

function findUniqueSegment(macho: MachoImage, name: string): MachoSegment {
  const matches = macho.segments.filter((s) => s.name === name)
  check(matches.length === 1, `expected exactly one ${name} segment, found ${matches.length}`)
  return matches[0]
}

export function findMachoBunArena(macho: MachoImage): MachoBunArena {
  const text = findUniqueSegment(macho, "__TEXT")
  const bun = findUniqueSegment(macho, "__BUN")
  const bunCode = findUniqueSegment(macho, "__BUN_CODE")
  const bunData = findUniqueSegment(macho, "__BUN_DATA")
  const linkedit = findUniqueSegment(macho, "__LINKEDIT")

  check(text.fileoff === 0 && text.filesize > 0, "__TEXT must start at file offset 0")
  check(macho.headerEnd <= text.filesize && macho.headerEnd <= bun.fileoff, "Mach-O headers overlap __BUN")
  if (macho.mainEntryOff !== null) {
    check(macho.mainEntryOff < bun.fileoff, "LC_MAIN entryoff points into or after __BUN")
  }

  for (const seg of [bun, bunCode, bunData, linkedit]) {
    check((seg.filesize > 0 && seg.filesize === seg.vmsize) || seg.name === "__LINKEDIT", `${seg.name} size mismatch`)
    check(seg.fileoff % MACH_PAGE_SIZE === 0 && seg.vmaddr % MACH_PAGE_SIZE === 0, `${seg.name} not 16KB page aligned`)
  }
  check(
    bun.filesize % MACH_PAGE_SIZE === 0 &&
      bunCode.filesize % MACH_PAGE_SIZE === 0 &&
      bunData.filesize % MACH_PAGE_SIZE === 0,
    "__BUN* segment filesizes must be 16KB page multiples",
  )

  check(bun.initprot === VM_PROT_READ, "expected __BUN initprot R--")
  check(bunCode.initprot === (VM_PROT_READ | VM_PROT_EXECUTE), "expected __BUN_CODE initprot R-X")
  check(bunData.initprot === VM_PROT_READ, "expected __BUN_DATA initprot R--")

  check(bun.sections.length === 1 && bun.sections[0].sectname === "__bun_data", "expected single __BUN,__bun_data")
  check(
    bunCode.sections.length === 1 && bunCode.sections[0].sectname === "__bun_code",
    "expected single __BUN_CODE,__bun_code",
  )
  check(
    bunData.sections.length === 1 && bunData.sections[0].sectname === "__bun_data",
    "expected single __BUN_DATA,__bun_data",
  )

  check(
    bun.fileoff + bun.filesize === bunCode.fileoff && bun.vmaddr + bun.vmsize === bunCode.vmaddr,
    "__BUN and __BUN_CODE are not contiguous",
  )
  check(
    bunCode.fileoff + bunCode.filesize === bunData.fileoff && bunCode.vmaddr + bunCode.vmsize === bunData.vmaddr,
    "__BUN_CODE and __BUN_DATA are not contiguous",
  )
  check(
    bunData.fileoff + bunData.filesize === linkedit.fileoff && bunData.vmaddr + bunData.vmsize === linkedit.vmaddr,
    "__BUN_DATA and __LINKEDIT are not contiguous",
  )

  const arenaStart = bun.fileoff
  const arenaEnd = linkedit.fileoff
  for (const seg of macho.segments) {
    if (seg === bun || seg === bunCode || seg === bunData || seg === linkedit) continue
    if (seg.filesize === 0) continue
    check(seg.fileoff + seg.filesize <= arenaStart, `segment ${seg.name} overlaps or follows __BUN* arena`)
    check(seg.vmaddr + seg.vmsize <= bun.vmaddr, `segment ${seg.name} virtual range overlaps or follows __BUN* arena`)
  }

  check(
    macho.codeSignature.dataoff >= linkedit.fileoff &&
      macho.codeSignature.dataoff % 16 === 0 &&
      macho.codeSignature.dataoff + macho.codeSignature.datasize === linkedit.fileoff + linkedit.filesize,
    "LC_CODE_SIGNATURE must occupy the 16-byte-aligned tail of __LINKEDIT",
  )

  const infoPlist = text.sections.find((s) => s.sectname === "__info_plist") ?? null
  return {
    offset: arenaStart,
    size: arenaEnd - arenaStart,
    vmaddr: bun.vmaddr,
    vmsize: linkedit.vmaddr - bun.vmaddr,
    bun,
    bunCode,
    bunData,
    linkedit,
    text,
    infoPlist,
  }
}

export function rewriteMacho(
  original: Buffer,
  macho: MachoImage,
  arena: MachoBunArena,
  newBlob: Buffer,
): MachoRewriteResult {
  const wrapped = wrapSection(newBlob)
  const fixedPrefixSize = arena.bun.filesize + arena.bunCode.filesize
  const oldWrappedSize = fixedPrefixSize + arena.bunData.sections[0].size
  check(wrapped.length > oldWrappedSize, "new Mach-O Bun payload did not grow")
  check(wrapped.length > fixedPrefixSize, "new Mach-O Bun payload truncated before __BUN_DATA")

  const newArenaSize = Math.ceil(wrapped.length / MACH_PAGE_SIZE) * MACH_PAGE_SIZE
  const delta = newArenaSize - arena.size
  check(delta >= 0 && delta % MACH_PAGE_SIZE === 0, "invalid Mach-O __BUN_DATA page delta")

  const oldCodeSigOff = macho.codeSignature.dataoff
  check(oldCodeSigOff >= arena.offset + arena.size, "LC_CODE_SIGNATURE precedes __LINKEDIT")
  for (const range of macho.linkeditRanges) {
    if (range.fieldPos === macho.codeSignature.cmdOffset + 8) continue
    const off = original.readUInt32LE(range.fieldPos)
    check(
      off >= arena.offset + arena.size && off + range.size <= oldCodeSigOff,
      "linkedit table range outside pre-signature __LINKEDIT",
    )
  }
  check(linkeditTailEqualsFileEnd(original, arena.linkedit), "__LINKEDIT does not end at EOF")

  const newBunDataFileSize = arena.bunData.filesize + delta
  const newBunDataVmSize = arena.bunData.vmsize + delta
  const newBunDataSectionSize = wrapped.length - fixedPrefixSize
  const newLinkeditFileOff = arena.linkedit.fileoff + delta
  const newLinkeditVmAddr = arena.linkedit.vmaddr + delta
  const newCodeSigOff = oldCodeSigOff + delta
  check(newCodeSigOff <= 0xffffffff, "shifted LC_CODE_SIGNATURE offset overflows u32")

  const paddedArena = Buffer.alloc(newArenaSize)
  wrapped.copy(paddedArena, 0)

  const preSigLinkedit = original.subarray(arena.offset + arena.size, oldCodeSigOff)
  const unsignedPrefix = Buffer.concat([original.subarray(0, arena.offset), paddedArena, preSigLinkedit])
  check(unsignedPrefix.length === newCodeSigOff, "unsigned prefix size mismatch")

  // Calculate deterministic ad-hoc signature dimensions before hashing page 0.
  const identifier = extractInfoPlistIdentifier(original, arena.infoPlist)
  const identLen = Buffer.byteLength(identifier, "utf8") + 1
  const nSpecialSlots = 2
  const nCodeSlots = Math.ceil(newCodeSigOff / CODE_SIGN_PAGE_SIZE)
  const cdLen = 88 + identLen + (nSpecialSlots + nCodeSlots) * 32
  const sbTotalLen = 36 + cdLen + 12 + 8
  const newCodeSigSize = Math.ceil(sbTotalLen / 16) * 16
  const newLinkeditFileSize = newCodeSigOff + newCodeSigSize - newLinkeditFileOff
  const newLinkeditVmSize = Math.ceil(newLinkeditFileSize / MACH_PAGE_SIZE) * MACH_PAGE_SIZE

  writeU64(unsignedPrefix, newBunDataVmSize, arena.bunData.cmdOffset + 32)
  writeU64(unsignedPrefix, newBunDataFileSize, arena.bunData.cmdOffset + 48)
  writeU64(unsignedPrefix, newBunDataSectionSize, arena.bunData.sections[0].cmdOffset + 40)

  writeU64(unsignedPrefix, newLinkeditVmAddr, arena.linkedit.cmdOffset + 24)
  writeU64(unsignedPrefix, newLinkeditVmSize, arena.linkedit.cmdOffset + 32)
  writeU64(unsignedPrefix, newLinkeditFileOff, arena.linkedit.cmdOffset + 40)
  writeU64(unsignedPrefix, newLinkeditFileSize, arena.linkedit.cmdOffset + 48)

  for (const fieldPos of macho.linkeditOffsetFields) {
    const oldOff = unsignedPrefix.readUInt32LE(fieldPos)
    unsignedPrefix.writeUInt32LE(oldOff + delta, fieldPos)
  }
  unsignedPrefix.writeUInt32LE(newCodeSigSize, macho.codeSignature.cmdOffset + 12)

  const signature = buildAdhocCodeSignature({
    unsignedPrefix,
    textFileOff: arena.text.fileoff,
    textFileSize: arena.text.filesize,
    infoPlist: arena.infoPlist ? { offset: arena.infoPlist.offset, size: arena.infoPlist.size } : null,
    identifier,
  })
  check(signature.length === newCodeSigSize, "code signature padded size mismatch")

  const out = Buffer.concat([unsignedPrefix, signature])
  return {
    out,
    delta,
    newSize: newArenaSize,
    newBunDataSectionSize,
    newCodeSigOff,
    newCodeSigSize,
    newLinkeditFileSize,
    newLinkeditVmSize,
    identifier,
  }
}

function linkeditTailEqualsFileEnd(buf: Buffer, linkedit: MachoSegment): boolean {
  return linkedit.fileoff + linkedit.filesize === buf.length
}

export function verifyMachoOutput(params: {
  originalBinary: Buffer
  originalParsed: MachoImage
  bunSection: MachoBunArena
  pristineBlob: BunBlob
  expected: PatchedBlobResult
  rewritten: MachoRewriteResult
  aotFileOffset: number
  preloadName: string
  source: Buffer
}): void {
  const { originalBinary, originalParsed, bunSection: arena, pristineBlob, expected, rewritten } = params
  const out = rewritten.out
  const outMacho = parseMacho(out)
  const outArena = findMachoBunArena(outMacho)

  check(outArena.offset === arena.offset, "Mach-O __BUN offset changed")
  check(outArena.vmaddr === arena.vmaddr, "Mach-O __BUN vmaddr changed")
  check(outArena.size === rewritten.newSize, "Mach-O __BUN* arena size mismatch")
  check(
    outArena.bun.fileoff === arena.bun.fileoff &&
      outArena.bun.filesize === arena.bun.filesize &&
      outArena.bunCode.fileoff === arena.bunCode.fileoff &&
      outArena.bunCode.filesize === arena.bunCode.filesize,
    "__BUN or __BUN_CODE geometry changed",
  )

  const outArenaBytes = out.subarray(outArena.offset, outArena.offset + outArena.size)
  const outBlob = parseBlob(unwrapSection(outArenaBytes))

  verifyPatchedBlob({
    originalBinary,
    outBinary: out,
    bunSectionOffset: outArena.offset,
    blobPrefixSize: 8,
    pristineBlob,
    outBlob,
    expected,
    aotFileOffset: params.aotFileOffset,
    preloadName: params.preloadName,
    source: params.source,
  })

  const wrappedSize = 8 + expected.newBlob.length
  check(
    outArena.bunData.sections[0].size === wrappedSize - arena.bun.filesize - arena.bunCode.filesize,
    "__BUN_DATA,__bun_data section size mismatch",
  )
  check(
    outArenaBytes.subarray(wrappedSize).every((byte) => byte === 0),
    "non-zero byte in __BUN_DATA page alignment padding",
  )

  // Every byte before __BUN must equal stock except the exact load-command fields updated for __BUN_DATA/__LINKEDIT.
  const expectedPrefix = Buffer.from(originalBinary.subarray(0, arena.offset))
  writeU64(expectedPrefix, arena.bunData.vmsize + rewritten.delta, arena.bunData.cmdOffset + 32)
  writeU64(expectedPrefix, arena.bunData.filesize + rewritten.delta, arena.bunData.cmdOffset + 48)
  writeU64(expectedPrefix, rewritten.newBunDataSectionSize, arena.bunData.sections[0].cmdOffset + 40)
  writeU64(expectedPrefix, arena.linkedit.vmaddr + rewritten.delta, arena.linkedit.cmdOffset + 24)
  writeU64(expectedPrefix, rewritten.newLinkeditVmSize, arena.linkedit.cmdOffset + 32)
  writeU64(expectedPrefix, arena.linkedit.fileoff + rewritten.delta, arena.linkedit.cmdOffset + 40)
  writeU64(expectedPrefix, rewritten.newLinkeditFileSize, arena.linkedit.cmdOffset + 48)
  for (const fieldPos of originalParsed.linkeditOffsetFields) {
    const oldOff = expectedPrefix.readUInt32LE(fieldPos)
    expectedPrefix.writeUInt32LE(oldOff + rewritten.delta, fieldPos)
  }
  expectedPrefix.writeUInt32LE(rewritten.newCodeSigSize, originalParsed.codeSignature.cmdOffset + 12)
  check(
    out.subarray(0, arena.offset).equals(expectedPrefix),
    "bytes before __BUN changed beyond expected Mach-O load commands",
  )

  // Every __LINKEDIT byte prior to LC_CODE_SIGNATURE (chained fixups, exports trie, symtab, function starts) is unchanged.
  const oldLinkeditStart = arena.offset + arena.size
  const oldCodeSigOff = originalParsed.codeSignature.dataoff
  const newLinkeditStart = outArena.offset + outArena.size
  check(outMacho.codeSignature.dataoff === rewritten.newCodeSigOff, "LC_CODE_SIGNATURE dataoff mismatch")
  check(outMacho.codeSignature.datasize === rewritten.newCodeSigSize, "LC_CODE_SIGNATURE datasize mismatch")
  check(
    out
      .subarray(newLinkeditStart, rewritten.newCodeSigOff)
      .equals(originalBinary.subarray(oldLinkeditStart, oldCodeSigOff)),
    "__LINKEDIT payload before LC_CODE_SIGNATURE changed",
  )

  // Recompute the deterministic ad-hoc SuperBlob independently and require byte-for-byte equality.
  const expectedSig = buildAdhocCodeSignature({
    unsignedPrefix: out.subarray(0, rewritten.newCodeSigOff),
    textFileOff: outArena.text.fileoff,
    textFileSize: outArena.text.filesize,
    infoPlist: outArena.infoPlist ? { offset: outArena.infoPlist.offset, size: outArena.infoPlist.size } : null,
    identifier: extractInfoPlistIdentifier(out, outArena.infoPlist),
  })
  check(out.subarray(rewritten.newCodeSigOff).equals(expectedSig), "embedded ad-hoc code signature drift")
}

export const macho64Arm64Backend: ContainerBackend<MachoImage, MachoBunArena, MachoRewriteResult> = {
  format: "macho64-arm64",
  parse: parseMacho,
  findBunSection: findMachoBunArena,
  extractBlob: (binary, arena) => parseBlob(unwrapSection(binary.subarray(arena.offset, arena.offset + arena.size))),
  rewrite: rewriteMacho,
  verify: verifyMachoOutput,
}
