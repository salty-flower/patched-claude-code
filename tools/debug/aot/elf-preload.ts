// Read-only inspector for the ELF64 .bun section or Mach-O 64 arm64 __BUN*
// segments, Bun standalone trailer, compileExecArgv, module table, and
// BUNAOT01 preload header flags.
import { findMachoBunArena, parseMacho } from "../../patch/aot/macho"
import { check, slice } from "./streams"

const TRAILER = Buffer.from("\n---- Bun! ----\n", "ascii")
const OFFSETS_SIZE = 32
const MODULE_RECORD_SIZE = 52
const PT_LOAD = 1
const PT_BUN_AOT = 0x6fb00002
const FLAG_AOT = 1 << 14

const hex = (n: number) => `0x${n.toString(16)}`

function readU64(buf: Buffer, offset: number, label: string): number {
  check(offset >= 0 && offset + 8 <= buf.length, label)
  const value = Number(buf.readBigUInt64LE(offset))
  check(Number.isSafeInteger(value), label)
  return value
}

export type HostPreloadReport = {
  bunSection: {
    fileOffset: string
    size: number
    virtualAddress: string
    payloadOffset: string
    payloadSize: number
  }
  owningLoadSegments: number
  bunAotSegments: number
  aotHeader: {
    fileOffset: string
    noCompileFunctionSourceOffset: string
    noCompileFunctionSourceByte: string
    compileInspectorOffset: string
    compileInspectorByte: string
  }
  standalone: {
    trailerFileOffset: string
    offsetsFileOffset: string
    moduleTableFileOffset: string
    moduleTableLength: number
    moduleCount: number
    entryPointId: number
    flags: number
    hasAotFlag: boolean
    compileExecArgvFileOffset: string
    compileExecArgvLength: number
    compileExecArgv: string
    hasExistingPreload: boolean
  }
}

export function inspectHostPreload(file: Buffer, aotImageBase: number): HostPreloadReport {
  let bun: { offset: number; size: number; addr: number }
  let owningLoadSegments = 0
  let bunAotSegments = 0

  if (file.length >= 32 && file.readUInt32LE(0) === 0xfeedfacf) {
    const macho = parseMacho(file)
    const arena = findMachoBunArena(macho)
    bun = { offset: arena.offset, size: arena.size, addr: arena.vmaddr }
    owningLoadSegments = 3
    bunAotSegments = 1
  } else {
    check(
      file.length >= 64 &&
        file.toString("hex", 0, 7) === "7f454c46020101" &&
        file.readUInt16LE(18) === 62 &&
        file.readUInt16LE(54) === 56 &&
        file.readUInt16LE(58) === 64,
      "ELF64 x86-64 header",
    )

    const phoff = readU64(file, 32, "ELF phoff")
    const shoff = readU64(file, 40, "ELF shoff")
    const phnum = file.readUInt16LE(56)
    const shnum = file.readUInt16LE(60)
    const shstrndx = file.readUInt16LE(62)
    check(shnum > 0 && shstrndx < shnum, "ELF section header table")
    check(shoff + shnum * 64 <= file.length && phoff + phnum * 56 <= file.length, "ELF header tables")

    const shstrBase = shoff + shstrndx * 64
    const shstrOff = readU64(file, shstrBase + 24, "shstrtab offset")
    const shstrSize = readU64(file, shstrBase + 32, "shstrtab size")
    const shstrtab = slice(file, shstrOff, shstrSize)

    const bunSections: { offset: number; size: number; addr: number }[] = []
    for (let i = 0; i < shnum; i++) {
      const base = shoff + i * 64
      const nameOff = file.readUInt32LE(base)
      check(nameOff < shstrtab.length, "section name offset")
      const end = shstrtab.indexOf(0, nameOff)
      const name = shstrtab.toString("ascii", nameOff, end >= 0 ? end : shstrtab.length)
      if (name === ".bun") {
        const addr = readU64(file, base + 16, ".bun addr")
        const offset = readU64(file, base + 24, ".bun offset")
        const size = readU64(file, base + 32, ".bun size")
        check(offset + size <= file.length && size > 8, ".bun bounds")
        bunSections.push({ offset, size, addr })
      }
    }
    check(bunSections.length === 1, "unique .bun section")
    bun = bunSections[0]
    const bunEnd = bun.offset + bun.size
    const bunVirtEnd = bun.addr + bun.size

    for (let i = 0; i < phnum; i++) {
      const base = phoff + i * 56
      const type = file.readUInt32LE(base)
      const offset = readU64(file, base + 8, "segment offset")
      const vaddr = readU64(file, base + 16, "segment vaddr")
      const filesz = readU64(file, base + 32, "segment filesz")
      const memsz = readU64(file, base + 40, "segment memsz")
      if (
        type === PT_LOAD &&
        filesz > 0 &&
        offset < bunEnd &&
        bunEnd <= offset + filesz &&
        vaddr < bunVirtEnd &&
        bunVirtEnd <= vaddr + memsz &&
        (offset <= bun.offset || (bun.offset <= offset && offset < bunEnd && bun.addr <= vaddr && vaddr < bunVirtEnd))
      ) {
        owningLoadSegments++
      }
      if (
        type === PT_BUN_AOT &&
        offset === bun.offset &&
        bunEnd <= offset + filesz &&
        vaddr === bun.addr &&
        bunVirtEnd <= vaddr + memsz
      ) {
        bunAotSegments++
      }
    }
    check(owningLoadSegments === 1, "PT_LOAD owning .bun tail")
    check(bunAotSegments === 1, "PT_BUN_AOT mapping")
  }

  const payloadSize = readU64(file, bun.offset, ".bun length prefix")
  check(payloadSize > TRAILER.length + OFFSETS_SIZE && 8 + payloadSize <= bun.size, ".bun payload length")
  const payloadOffset = bun.offset + 8
  const blob = slice(file, payloadOffset, payloadSize)

  const trailerRel = blob.length - TRAILER.length
  check(blob.subarray(trailerRel).equals(TRAILER), "Bun standalone trailer")
  const offsetsRel = trailerRel - OFFSETS_SIZE
  const offsets = blob.subarray(offsetsRel, trailerRel)
  const byteCount = readU64(offsets, 0, "standalone byteCount")
  check(byteCount === blob.length - TRAILER.length - OFFSETS_SIZE, "standalone byteCount")
  const tableOff = offsets.readUInt32LE(8)
  const tableLen = offsets.readUInt32LE(12)
  const entryPointId = offsets.readUInt32LE(16)
  const argvOff = offsets.readUInt32LE(20)
  const argvLen = offsets.readUInt32LE(24)
  const flags = offsets.readUInt32LE(28)

  check(tableLen > 0 && tableLen % MODULE_RECORD_SIZE === 0, "standalone module table size")
  check(tableOff + tableLen <= offsetsRel, "standalone module table bounds")
  const moduleCount = tableLen / MODULE_RECORD_SIZE
  check(entryPointId < moduleCount, "standalone entryPointId")
  check(argvOff + argvLen <= offsetsRel, "standalone compileExecArgv bounds")
  check((flags & FLAG_AOT) !== 0, "standalone AOT flag")

  const compileExecArgv = blob.subarray(argvOff, argvOff + argvLen).toString("utf8")
  const hasExistingPreload = /(?:^|\s)--preload(?:=|\s|$)/.test(compileExecArgv)

  check(aotImageBase >= payloadOffset && aotImageBase + 0x60 <= payloadOffset + payloadSize, "BUNAOT01 inside .bun")
  const noCompileFunctionSourceOffset = aotImageBase + 0x59
  const compileInspectorOffset = aotImageBase + 0x5c

  return {
    bunSection: {
      fileOffset: hex(bun.offset),
      size: bun.size,
      virtualAddress: hex(bun.addr),
      payloadOffset: hex(payloadOffset),
      payloadSize,
    },
    owningLoadSegments,
    bunAotSegments,
    aotHeader: {
      fileOffset: hex(aotImageBase),
      noCompileFunctionSourceOffset: hex(noCompileFunctionSourceOffset),
      noCompileFunctionSourceByte: file.toString(
        "hex",
        noCompileFunctionSourceOffset,
        noCompileFunctionSourceOffset + 1,
      ),
      compileInspectorOffset: hex(compileInspectorOffset),
      compileInspectorByte: file.toString("hex", compileInspectorOffset, compileInspectorOffset + 1),
    },
    standalone: {
      trailerFileOffset: hex(payloadOffset + trailerRel),
      offsetsFileOffset: hex(payloadOffset + offsetsRel),
      moduleTableFileOffset: hex(payloadOffset + tableOff),
      moduleTableLength: tableLen,
      moduleCount,
      entryPointId,
      flags,
      hasAotFlag: (flags & FLAG_AOT) !== 0,
      compileExecArgvFileOffset: hex(payloadOffset + argvOff),
      compileExecArgvLength: argvLen,
      compileExecArgv,
      hasExistingPreload,
    },
  }
}
