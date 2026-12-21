import { type BunBlob, type PatchedBlobResult, parseBlob, unwrapSection, verifyPatchedBlob, wrapSection } from "./blob"
import { check, fail, readU64, writeU64 } from "./bytes"
import type { ContainerFormat } from "./target"

const SHT_NOBITS = 8
const SHF_ALLOC = 0x2
const PT_LOAD = 1
const PT_BUN_AOT = 0x6fb00002

export type ElfSection = {
  index: number
  name: string
  type: number
  flags: number
  addr: number
  offset: number
  size: number
  align: number
}

export type ElfSegment = {
  index: number
  type: number
  flags: number
  offset: number
  vaddr: number
  paddr: number
  filesz: number
  memsz: number
  align: number
}

export type ElfImage = {
  phoff: number
  shoff: number
  phentsize: number
  phnum: number
  shentsize: number
  shnum: number
  sections: ElfSection[]
  segments: ElfSegment[]
}

export type ContainerRewriteResult = {
  out: Buffer
  delta: number
  newSize: number
}

export type ElfRewriteResult = ContainerRewriteResult & {
  shiftedSections: ElfSection[]
  grownSegments: ElfSegment[]
}

export type ContainerBackend<
  TParsed = unknown,
  TSection = unknown,
  TRewritten extends ContainerRewriteResult = ContainerRewriteResult,
> = {
  readonly format: ContainerFormat
  parse(binary: Buffer): TParsed
  findBunSection(parsed: TParsed): TSection
  extractBlob(binary: Buffer, section: TSection): BunBlob
  rewrite(original: Buffer, parsed: TParsed, section: TSection, newBlob: Buffer): TRewritten
  verify(params: {
    originalBinary: Buffer
    originalParsed: TParsed
    bunSection: TSection
    pristineBlob: BunBlob
    expected: PatchedBlobResult
    rewritten: TRewritten
    aotFileOffset: number
    preloadName: string
    source: Buffer
  }): void
}

function hasFilePayload(s: ElfSection): boolean {
  return s.type !== SHT_NOBITS && s.size > 0
}

function isAlloc(s: ElfSection): boolean {
  return (s.flags & SHF_ALLOC) !== 0
}

export function parseElf(buf: Buffer): ElfImage {
  check(buf.length >= 64, "file too small for ELF64 header")
  check(buf.subarray(0, 4).equals(Buffer.from([0x7f, 0x45, 0x4c, 0x46])), "not ELF")
  check(buf[4] === 2, "not ELF64")
  check(buf[5] === 1, "not little-endian ELF")
  check(buf.readUInt16LE(16) === 2, "not an executable ELF")
  check(buf.readUInt16LE(18) === 0x3e, "not x86-64")

  const phoff = readU64(buf, 32)
  const shoff = readU64(buf, 40)
  const phentsize = buf.readUInt16LE(54)
  const phnum = buf.readUInt16LE(56)
  const shentsize = buf.readUInt16LE(58)
  const shnum = buf.readUInt16LE(60)
  const shstrndx = buf.readUInt16LE(62)

  check(shnum > 0 && shstrndx < shnum, "invalid section header count/index")
  check(shentsize >= 64 && phoff + phnum * phentsize <= buf.length, "invalid program header table")
  check(shoff + shnum * shentsize <= buf.length, "section header table out of file")

  const shstrBase = shoff + shstrndx * shentsize
  const strOff = readU64(buf, shstrBase + 24)
  const strSize = readU64(buf, shstrBase + 32)
  check(strOff + strSize <= buf.length, "section name string table out of file")
  const strtab = buf.subarray(strOff, strOff + strSize)

  const sections: ElfSection[] = []
  for (let index = 0; index < shnum; index++) {
    const base = shoff + index * shentsize
    const nameOff = buf.readUInt32LE(base)
    check(nameOff < strtab.length, `section ${index} has out-of-range name offset`)
    let nameEnd = strtab.indexOf(0, nameOff)
    if (nameEnd === -1) nameEnd = strtab.length
    const name = strtab.subarray(nameOff, nameEnd).toString("utf8")
    const section: ElfSection = {
      index,
      name,
      type: buf.readUInt32LE(base + 4),
      flags: readU64(buf, base + 8),
      addr: readU64(buf, base + 16),
      offset: readU64(buf, base + 24),
      size: readU64(buf, base + 32),
      align: readU64(buf, base + 48),
    }
    if (hasFilePayload(section)) {
      check(section.offset + section.size <= buf.length, `section ${name || index} out of file`)
    }
    sections.push(section)
  }

  const segments: ElfSegment[] = []
  for (let index = 0; index < phnum; index++) {
    const base = phoff + index * phentsize
    const segment: ElfSegment = {
      index,
      type: buf.readUInt32LE(base),
      flags: buf.readUInt32LE(base + 4),
      offset: readU64(buf, base + 8),
      vaddr: readU64(buf, base + 16),
      paddr: readU64(buf, base + 24),
      filesz: readU64(buf, base + 32),
      memsz: readU64(buf, base + 40),
      align: readU64(buf, base + 48),
    }
    if (segment.filesz > 0) {
      check(segment.offset + segment.filesz <= buf.length, `segment ${index} out of file`)
    }
    segments.push(segment)
  }

  return { phoff, shoff, phentsize, phnum, shentsize, shnum, sections, segments }
}

export function findElfBunSection(elf: ElfImage): ElfSection {
  const sections = elf.sections.filter((s) => s.name === ".bun")
  check(sections.length === 1, "expected exactly one .bun section")
  return sections[0]
}

export function rewriteElf(original: Buffer, elf: ElfImage, bun: ElfSection, newSection: Buffer): ElfRewriteResult {
  const start = bun.offset
  const end = start + bun.size
  const virtEnd = bun.addr + bun.size

  const shiftedSections = elf.sections.filter((s) => s.index !== bun.index && hasFilePayload(s) && s.offset >= end)

  const loads = elf.segments.filter(
    (seg) =>
      seg.type === PT_LOAD &&
      seg.filesz > 0 &&
      seg.offset < end &&
      end <= seg.offset + seg.filesz &&
      seg.vaddr < virtEnd &&
      virtEnd <= seg.vaddr + seg.memsz &&
      (seg.offset <= bun.offset ||
        (bun.offset <= seg.offset && seg.offset < end && bun.addr <= seg.vaddr && seg.vaddr < virtEnd)),
  )
  check(loads.length === 1, `expected exactly one PT_LOAD owning .bun tail, found ${loads.length}`)
  const grownSegments = [loads[0]]
  for (const seg of elf.segments) {
    if (
      seg.type === PT_BUN_AOT &&
      seg.offset === bun.offset &&
      end <= seg.offset + seg.filesz &&
      seg.vaddr === bun.addr &&
      virtEnd <= seg.vaddr + seg.memsz
    ) {
      grownSegments.push(seg)
    }
  }

  check(grownSegments.length === 2, "expected exactly one PT_BUN_AOT mapping")
  const deltaRaw = newSection.length - bun.size
  check(deltaRaw > 0, "new .bun section did not grow")

  const overlapping = elf.sections.filter(
    (s) => s.index !== bun.index && hasFilePayload(s) && bun.offset < s.offset && s.offset < end,
  )
  check(overlapping.length === 0, "another section payload starts inside .bun")

  const shiftedAlloc = shiftedSections.filter(isAlloc)
  const trailingNobitsAlloc = elf.sections.filter(
    (s) => s.index !== bun.index && isAlloc(s) && s.type === SHT_NOBITS && s.size > 0 && s.addr >= virtEnd,
  )
  check(shiftedAlloc.length === 0 && trailingNobitsAlloc.length === 0, "allocated sections follow .bun")

  const shEnd = elf.shoff + elf.shentsize * elf.shnum
  check(!(elf.shoff < end && end < shEnd), "section header table overlaps .bun tail")
  const phEnd = elf.phoff + elf.phentsize * elf.phnum
  check(!(elf.phoff < end && end < phEnd), "program header table overlaps .bun tail")

  const grownIndices = new Set(grownSegments.map((s) => s.index))
  const unrelatedSpanning = elf.segments.filter(
    (seg) => !grownIndices.has(seg.index) && seg.filesz > 0 && seg.offset < end && end < seg.offset + seg.filesz,
  )
  check(unrelatedSpanning.length === 0, "unrelated segment spans .bun tail")

  let step = 1
  for (const s of shiftedSections) step = Math.max(step, s.align || 1)
  for (const seg of elf.segments) {
    if (seg.filesz > 0 && seg.offset >= end) step = Math.max(step, seg.align || 1)
  }
  const delta = Math.ceil(deltaRaw / step) * step

  for (const seg of elf.segments) {
    if (
      seg.type === PT_LOAD &&
      seg.filesz > 0 &&
      seg.offset >= end &&
      seg.align > 0 &&
      (seg.offset + delta) % seg.align !== seg.vaddr % seg.align
    ) {
      fail(`shifting LOAD segment ${seg.index} would break alignment`)
    }
  }

  const newSize = bun.size + delta
  check(newSection.length <= newSize, "new section exceeds aligned size")
  const body = Buffer.alloc(newSize)
  newSection.copy(body, 0)
  const out = Buffer.concat([original.subarray(0, start), body, original.subarray(end)])

  const newPhOff = elf.phoff >= end ? elf.phoff + delta : elf.phoff
  const newShOff = elf.shoff >= end ? elf.shoff + delta : elf.shoff
  writeU64(out, newPhOff, 32)
  writeU64(out, newShOff, 40)

  for (const s of elf.sections) {
    const base = newShOff + s.index * elf.shentsize
    if (s.index === bun.index) {
      writeU64(out, newSize, base + 32)
    } else if (delta > 0 && hasFilePayload(s) && s.offset >= end) {
      writeU64(out, s.offset + delta, base + 24)
    }
  }

  for (const seg of elf.segments) {
    const base = newPhOff + seg.index * elf.phentsize
    if (delta > 0 && grownIndices.has(seg.index)) {
      const newFilesz = seg.filesz + delta
      check(seg.offset + newFilesz <= out.length, "grown segment runs past end of file")
      writeU64(out, newFilesz, base + 32)
      writeU64(out, seg.memsz + delta, base + 40)
    } else if (delta > 0 && seg.filesz > 0 && seg.offset >= end) {
      writeU64(out, seg.offset + delta, base + 8)
    }
  }

  return {
    out,
    delta,
    newSize,
    shiftedSections,
    grownSegments,
  }
}

export function verifyElfOutput(params: {
  originalBinary: Buffer
  originalParsed: ElfImage
  bunSection: ElfSection
  pristineBlob: BunBlob
  expected: PatchedBlobResult
  rewritten: ElfRewriteResult
  aotFileOffset: number
  preloadName: string
  source: Buffer
}): void {
  const { originalBinary, originalParsed: originalElf, bunSection: bun, pristineBlob, expected, rewritten } = params
  const out = rewritten.out
  const outElf = parseElf(out)
  const outBunMatches = outElf.sections.filter((s) => s.name === ".bun")
  check(outBunMatches.length === 1, "output does not have a unique .bun section")
  const outBun = outBunMatches[0]

  check(outBun.offset === bun.offset, ".bun file offset changed")
  check(outBun.addr === bun.addr, ".bun virtual address changed")
  check(outBun.size === rewritten.newSize, ".bun size mismatch")
  const outSectionBytes = out.subarray(outBun.offset, outBun.offset + outBun.size)
  const outBlob = parseBlob(unwrapSection(outSectionBytes))

  verifyPatchedBlob({
    originalBinary,
    outBinary: out,
    bunSectionOffset: outBun.offset,
    blobPrefixSize: 8,
    pristineBlob,
    outBlob,
    expected,
    aotFileOffset: params.aotFileOffset,
    preloadName: params.preloadName,
    source: params.source,
  })

  // Reconstruct the only expected header changes and prove every byte outside
  // the grown .bun section is either identical (shifted metadata) or edits the
  // specific ELF header / program header / section header fields.
  const oldEnd = bun.offset + bun.size
  const newEnd = bun.offset + rewritten.newSize
  const grownIndices = new Set(rewritten.grownSegments.map((s) => s.index))
  const newPhOff = outElf.phoff
  const newShOff = outElf.shoff

  const expectedPrefix = Buffer.from(originalBinary.subarray(0, bun.offset))
  writeU64(expectedPrefix, newPhOff, 32)
  writeU64(expectedPrefix, newShOff, 40)
  for (const oldSeg of originalElf.segments) {
    const base = newPhOff + oldSeg.index * originalElf.phentsize
    if (grownIndices.has(oldSeg.index)) {
      writeU64(expectedPrefix, oldSeg.filesz + rewritten.delta, base + 32)
      writeU64(expectedPrefix, oldSeg.memsz + rewritten.delta, base + 40)
    } else if (oldSeg.filesz > 0 && oldSeg.offset >= oldEnd) {
      writeU64(expectedPrefix, oldSeg.offset + rewritten.delta, base + 8)
    }
  }
  check(
    out.subarray(0, bun.offset).equals(expectedPrefix),
    "bytes before .bun changed beyond expected ELF/program headers",
  )

  const expectedSuffix = Buffer.from(originalBinary.subarray(oldEnd))
  for (const oldSec of originalElf.sections) {
    const base = originalElf.shoff + oldSec.index * originalElf.shentsize - oldEnd
    if (oldSec.index === bun.index) {
      writeU64(expectedSuffix, rewritten.newSize, base + 32)
    } else if (hasFilePayload(oldSec) && oldSec.offset >= oldEnd) {
      writeU64(expectedSuffix, oldSec.offset + rewritten.delta, base + 24)
    }
  }
  check(
    out.subarray(newEnd).equals(expectedSuffix),
    "bytes after .bun changed beyond shifted metadata and expected section-header edits",
  )

  // Every original section keeps its contents; only .bun grows and trailing metadata shifts.
  // (.note.bun overlaps the ELF program header table, already checked above.)
  const oldPhEnd = originalElf.phoff + originalElf.phentsize * originalElf.phnum
  const newPhEnd = outElf.phoff + outElf.phentsize * outElf.phnum
  check(outElf.shnum === originalElf.shnum, "section count changed")
  for (const oldSec of originalElf.sections) {
    const newSec = outElf.sections[oldSec.index]
    check(newSec.name === oldSec.name, `section ${oldSec.index} name changed`)
    check(
      newSec.type === oldSec.type &&
        newSec.flags === oldSec.flags &&
        newSec.addr === oldSec.addr &&
        newSec.align === oldSec.align,
      `section ${oldSec.name || oldSec.index} metadata changed`,
    )
    if (oldSec.index === bun.index) {
      check(newSec.offset === oldSec.offset, ".bun offset changed in section table")
      check(newSec.size === rewritten.newSize, ".bun size changed in section table")
    } else if (hasFilePayload(oldSec) && oldSec.offset >= oldEnd) {
      check(newSec.offset === oldSec.offset + rewritten.delta, `section ${oldSec.name} offset not shifted by delta`)
      check(newSec.size === oldSec.size, `section ${oldSec.name} size changed`)
      check(
        out
          .subarray(newSec.offset, newSec.offset + newSec.size)
          .equals(originalBinary.subarray(oldSec.offset, oldSec.offset + oldSec.size)),
        `shifted section ${oldSec.name} contents changed`,
      )
    } else {
      check(newSec.offset === oldSec.offset, `section ${oldSec.name || oldSec.index} offset changed unexpectedly`)
      check(newSec.size === oldSec.size, `section ${oldSec.name || oldSec.index} size changed unexpectedly`)
      const overlapsOldPh = oldSec.offset < oldPhEnd && oldSec.offset + oldSec.size > originalElf.phoff
      const overlapsNewPh = newSec.offset < newPhEnd && newSec.offset + newSec.size > outElf.phoff
      if (hasFilePayload(oldSec) && !overlapsOldPh && !overlapsNewPh) {
        check(
          out
            .subarray(newSec.offset, newSec.offset + newSec.size)
            .equals(originalBinary.subarray(oldSec.offset, oldSec.offset + oldSec.size)),
          `section ${oldSec.name || oldSec.index} contents changed`,
        )
      }
    }
  }

  // Program headers: only the owning LOAD and PT_BUN_AOT grow; pinned AOT
  // rodata/RX segments stay at their original offsets and virtual addresses.
  check(outElf.phnum === originalElf.phnum, "program header count changed")
  check(outElf.phoff === originalElf.phoff, "program header table moved unexpectedly")
  for (const oldSeg of originalElf.segments) {
    const newSeg = outElf.segments[oldSeg.index]
    check(
      newSeg.type === oldSeg.type &&
        newSeg.flags === oldSeg.flags &&
        newSeg.vaddr === oldSeg.vaddr &&
        newSeg.paddr === oldSeg.paddr &&
        newSeg.align === oldSeg.align,
      `segment ${oldSeg.index} metadata changed`,
    )
    if (grownIndices.has(oldSeg.index)) {
      check(newSeg.offset === oldSeg.offset, `grown segment ${oldSeg.index} offset changed`)
      check(newSeg.filesz === oldSeg.filesz + rewritten.delta, `grown segment ${oldSeg.index} filesz mismatch`)
      check(newSeg.memsz === oldSeg.memsz + rewritten.delta, `grown segment ${oldSeg.index} memsz mismatch`)
    } else if (oldSeg.filesz > 0 && oldSeg.offset >= bun.offset + bun.size) {
      check(newSeg.offset === oldSeg.offset + rewritten.delta, `shifted segment ${oldSeg.index} offset mismatch`)
      check(
        newSeg.filesz === oldSeg.filesz && newSeg.memsz === oldSeg.memsz,
        `shifted segment ${oldSeg.index} size changed`,
      )
    } else {
      check(
        newSeg.offset === oldSeg.offset && newSeg.filesz === oldSeg.filesz && newSeg.memsz === oldSeg.memsz,
        `segment ${oldSeg.index} changed unexpectedly`,
      )
    }
  }
}

export const elf64X64Backend: ContainerBackend<ElfImage, ElfSection, ElfRewriteResult> = {
  format: "elf64-x86_64",
  parse: parseElf,
  findBunSection: findElfBunSection,
  extractBlob(binary, section) {
    return parseBlob(unwrapSection(binary.subarray(section.offset, section.offset + section.size)))
  },
  rewrite(original, parsed, section, newBlob) {
    return rewriteElf(original, parsed, section, wrapSection(newBlob))
  },
  verify: verifyElfOutput,
}
