import { chmodSync, lstatSync, readFileSync, readlinkSync, realpathSync, statSync, writeFileSync } from "node:fs"
import { dirname, resolve, sep } from "node:path"
import { gunzipSync } from "node:zlib"
import { writeU64 } from "../../patch/aot/bytes"
import { type ElfImage, findElfBunSection, parseElf } from "../../patch/aot/elf"

export const DEFAULT_TLS_PROBE_FD = 9
const DARWIN_SYS_WRITEV = 121
const LINUX_X64_SYS_WRITEV = 20

const MAGIC_SSLW = "SSLW"
const MAGIC_SSNI = "SSNI"

const ERR_LIB_SSL = 16
const ERR_R_SHOULD_NOT_HAVE_BEEN_CALLED = 66
const SSL_R_SSL3_EXT_INVALID_SERVERNAME = 213
const SSL_R_PROTOCOL_IS_SHUTDOWN = 215
const SSL_R_UNINITIALIZED = 226

const AARCH64_CSEL_W0_W0_W8_LT = 0x1a88b000
const AARCH64_CMP_X21_0 = 0xf10002bf
const AARCH64_CSET_W0_NE = 0x1a9f07e0
const AARCH64_SSL_WRITE_EPILOGUE = [
  0xa9437bfd, // ldp x29, x30, [sp, #0x30]
  0xa9424ff4, // ldp x20, x19, [sp, #0x20]
  0xa94157f6, // ldp x22, x21, [sp, #0x10]
  0x910103ff, // add sp, sp, #0x40
  0xd65f03c0, // ret
] as const
const AARCH64_SNI_EPILOGUE = [
  0xa9427bfd, // ldp x29, x30, [sp, #0x20]
  0xa9414ff4, // ldp x20, x19, [sp, #0x10]
  0xa8c357f6, // ldp x22, x21, [sp], #0x30
  0xd65f03c0, // ret
] as const

// Displaced 5 bytes: `addq $0x18, %rsp` (48 83 c4 18) + `popq %rbx` (5b)
export const X64_SSL_WRITE_EPILOGUE = Buffer.from([
  0x48,
  0x83,
  0xc4,
  0x18, // addq $0x18, %rsp
  0x5b, // popq %rbx
  0x41,
  0x5c, // popq %r12
  0x41,
  0x5d, // popq %r13
  0x41,
  0x5e, // popq %r14
  0x41,
  0x5f, // popq %r15
  0x5d, // popq %rbp
  0xc3, // retq
])

// Displaced 5 bytes: `xorl %eax, %eax` (31 c0) + `testq %r15, %r15` (4d 85 ff)
export const X64_SNI_EPILOGUE = Buffer.from([
  0x31,
  0xc0, // xorl %eax, %eax
  0x4d,
  0x85,
  0xff, // testq %r15, %r15
  0x0f,
  0x95,
  0xc0, // setne %al
  0x5b, // popq %rbx
  0x41,
  0x5c, // popq %r12
  0x41,
  0x5e, // popq %r14
  0x41,
  0x5f, // popq %r15
  0x5d, // popq %rbp
  0xc3, // retq
])

const HTTP2_PREFACE = "PRI * HTTP/2.0\r\n\r\nSM\r\n\r\n"
const SENSITIVE_HEADER_RE = /^(?:x-api-key|authorization|proxy-authorization|cookie|set-cookie|x-auth-token)$/i

export type BinaryFormat = "macho64-arm64" | "elf64-x86_64"

export type SymbolAnchor = {
  entryFileOff: number
  entryVa: string
  epilogueFileOff?: number
  epilogueVa?: string
}

export type SecondaryBoringSsl = {
  fileOffset: number
  va: string | null
  string: string
}

export type CaveRegion = {
  segmentName: string
  fileOffset: number
  va: string
  availableZeroBytes: number
  fillByte?: number
  extendPhdrIndex?: number
}

export type BoringSslAuditInfo = {
  format: BinaryFormat
  sslLibString: {
    fileOffset: number
    va: string
    value: string
  }
  sslWrite: SymbolAnchor
  sslSetTlsextHostName: SymbolAnchor
  cave: CaveRegion | null
  secondaryBoringSsls: SecondaryBoringSsl[]
}

export type TlsProbeRecord = {
  index: number
  kind: "write" | "sni"
  sslPtr: string
  length: number
  payload: Buffer
}

export type CapturedHttpRequest = {
  method: string
  path: string
  version: string
  headers: Record<string, string>
  bodyBytes: number
  bodyText: string
  bodyPreview: string
}

export type TlsConnectionSummary = {
  connectionIndex: number
  sslPtr: string
  sni: string | null
  writeRecords: number
  totalBytes: number
  protocol: "http/1.x" | "http/2" | "opaque"
  requests: CapturedHttpRequest[]
  parseErrors: string[]
  unconsumedBytes: number
  rawPreview: string
}

export type TlsCaptureSummary = {
  totalRecords: number
  sniRecords: number
  writeRecords: number
  totalWriteBytes: number
  distinctSnis: string[]
  connections: TlsConnectionSummary[]
}

export type BuiltTlsProbe = {
  anchors: BoringSslAuditInfo
  fd: number
  caveBytes: number
  hooks: Array<{ name: string; fileOffset: number; va: string; targetVa: string }>
}

export type BuiltDarwinTlsProbe = BuiltTlsProbe
export type BuiltLinuxTlsProbe = BuiltTlsProbe

type SegmentRange = {
  name: string
  vmaddr: bigint
  fileoff: number
  filesize: number
  executable: boolean
}

function hexBigInt(value: bigint): string {
  return `0x${value.toString(16)}`
}

function parseMachoSegments(buf: Buffer): SegmentRange[] {
  const ncmds = buf.readUInt32LE(16)
  let off = 32
  const segs: SegmentRange[] = []
  for (let i = 0; i < ncmds; i++) {
    const cmd = buf.readUInt32LE(off)
    const cmdsize = buf.readUInt32LE(off + 4)
    if (cmd === 0x19) {
      const name = buf
        .subarray(off + 8, off + 24)
        .toString("utf8")
        .replace(/\0.*/, "")
      const vmaddr = buf.readBigUInt64LE(off + 24)
      const fileoff = Number(buf.readBigUInt64LE(off + 40))
      const filesize = Number(buf.readBigUInt64LE(off + 48))
      const initprot = buf.readUInt32LE(off + 60)
      segs.push({ name, vmaddr, fileoff, filesize, executable: (initprot & 4) !== 0 })
    }
    off += cmdsize
  }
  return segs
}

function parseElfSegments(buf: Buffer): SegmentRange[] {
  const phoff = Number(buf.readBigUInt64LE(32))
  const phentsize = buf.readUInt16LE(54)
  const phnum = buf.readUInt16LE(56)
  const segs: SegmentRange[] = []
  for (let i = 0; i < phnum; i++) {
    const o = phoff + i * phentsize
    const pType = buf.readUInt32LE(o)
    const pFlags = buf.readUInt32LE(o + 4)
    if (pType === 1) {
      segs.push({
        name: `PT_LOAD[${i}]`,
        vmaddr: buf.readBigUInt64LE(o + 16),
        fileoff: Number(buf.readBigUInt64LE(o + 8)),
        filesize: Number(buf.readBigUInt64LE(o + 32)),
        executable: (pFlags & 1) !== 0,
      })
    }
  }
  return segs
}

function fileOffToVa(segs: SegmentRange[], fileOffset: number): bigint | null {
  for (const s of segs) {
    if (fileOffset >= s.fileoff && fileOffset < s.fileoff + s.filesize) {
      return s.vmaddr + BigInt(fileOffset - s.fileoff)
    }
  }
  return null
}

function findSslLibStrings(
  buf: Buffer,
  segs: SegmentRange[],
): Array<{ fileOffset: number; va: bigint | null; value: string; segmentName: string | null }> {
  const needle = Buffer.from("ssl/ssl_lib.cc\0", "ascii")
  const hits: Array<{ fileOffset: number; va: bigint | null; value: string; segmentName: string | null }> = []
  let idx = buf.indexOf(needle, 0)
  while (idx !== -1) {
    let start = idx
    while (start > 0 && buf[start - 1] >= 0x20 && buf[start - 1] < 0x7f && idx - start < 120) {
      start--
    }
    const value = buf.subarray(start, idx + needle.length - 1).toString("utf8")
    if (value.includes("boringssl")) {
      const seg = segs.find((s) => start >= s.fileoff && start < s.fileoff + s.filesize) ?? null
      hits.push({
        fileOffset: start,
        va: fileOffToVa(segs, start),
        value,
        segmentName: seg?.name ?? null,
      })
    }
    idx = buf.indexOf(needle, idx + needle.length)
  }
  return hits
}

function locateDarwinBoringSsl(buf: Buffer): BoringSslAuditInfo {
  const segs = parseMachoSegments(buf)
  const strHits = findSslLibStrings(buf, segs)
  const primary = strHits.find((h) => h.segmentName?.startsWith("__TEXT") && h.va !== null)
  if (!primary || primary.va === null) {
    throw new Error("Could not locate primary BoringSSL ssl/ssl_lib.cc string in Mach-O __TEXT segments")
  }
  const secondaryBoringSsls: SecondaryBoringSsl[] = strHits
    .filter((h) => h.fileOffset !== primary.fileOffset)
    .map((h) => ({
      fileOffset: h.fileOffset,
      va: h.va !== null ? hexBigInt(h.va) : null,
      string: h.value,
    }))

  const targetPage = primary.va & ~0xfffn
  const targetOff = Number(primary.va & 0xfffn)
  const execSegs = segs.filter((s) => s.executable && s.name.startsWith("__TEXT"))

  type Xref = { seg: SegmentRange; fileOffset: number; va: bigint; regs: Record<number, number> }
  const xrefs: Xref[] = []
  for (const s of execSegs) {
    for (let fo = s.fileoff; fo + 4 <= s.fileoff + s.filesize; fo += 4) {
      const insn = buf.readUInt32LE(fo)
      if ((insn & 0x9f000000) >>> 0 !== 0x90000000) continue
      const rd = insn & 0x1f
      const immlo = (insn >>> 29) & 0x3
      const immhi = (insn >>> 5) & 0x7ffff
      let imm21 = (immhi << 2) | immlo
      if (imm21 & 0x100000) imm21 -= 0x200000
      const pcVa = s.vmaddr + BigInt(fo - s.fileoff)
      const page = (pcVa & ~0xfffn) + (BigInt(imm21) << 12n)
      if (page !== targetPage) continue
      for (let k = 1; k <= 8 && fo + k * 4 < s.fileoff + s.filesize; k++) {
        const next = buf.readUInt32LE(fo + k * 4)
        if ((next & 0xffc00000) >>> 0 === 0x91000000 && ((next >>> 5) & 0x1f) === rd) {
          if (((next >>> 10) & 0xfff) === targetOff) {
            const regs: Record<number, number> = {}
            for (let d = -24; d <= 24; d += 4) {
              const p = fo + d
              if (p < s.fileoff || p + 4 > s.fileoff + s.filesize) continue
              const w = buf.readUInt32LE(p)
              if ((w & 0xffe00000) >>> 0 === 0x52800000) {
                regs[w & 0x1f] = (w >>> 5) & 0xffff
              }
            }
            xrefs.push({ seg: s, fileOffset: fo, va: pcVa, regs })
            break
          }
        }
      }
    }
  }

  // Locate SSL_write via its unique triple of ssl_lib.cc errors (66, 215, 226)
  const writeMatches = xrefs.filter((r) => {
    if (r.regs[0] !== ERR_LIB_SSL || r.regs[2] !== ERR_R_SHOULD_NOT_HAVE_BEEN_CALLED) return false
    const has215 = xrefs.some(
      (o) =>
        o.seg === r.seg &&
        o.fileOffset > r.fileOffset &&
        o.fileOffset - r.fileOffset < 320 &&
        o.regs[0] === ERR_LIB_SSL &&
        o.regs[2] === SSL_R_PROTOCOL_IS_SHUTDOWN,
    )
    const has226 = xrefs.some(
      (o) =>
        o.seg === r.seg &&
        o.fileOffset > r.fileOffset &&
        o.fileOffset - r.fileOffset < 320 &&
        o.regs[0] === ERR_LIB_SSL &&
        o.regs[2] === SSL_R_UNINITIALIZED,
    )
    return has215 && has226
  })
  if (writeMatches.length !== 1) {
    throw new Error(`Expected exactly 1 BoringSSL SSL_write anchor in Mach-O binary, found ${writeMatches.length}`)
  }
  const write66 = writeMatches[0]

  let writeEntryOff = -1
  for (let fo = write66.fileOffset; fo >= Math.max(write66.seg.fileoff, write66.fileOffset - 160); fo -= 4) {
    // sub sp, sp, #0x40 followed by stp x22, x21, [sp, #0x10]
    if (buf.readUInt32LE(fo) === 0xd10103ff && buf.readUInt32LE(fo + 4) === 0xa90157f6) {
      writeEntryOff = fo
      break
    }
  }
  if (writeEntryOff < 0) {
    throw new Error("Could not locate SSL_write prologue before error anchor")
  }

  let writeEpilogueOff = -1
  for (
    let fo = write66.fileOffset;
    fo + 24 <= Math.min(write66.seg.fileoff + write66.seg.filesize, write66.fileOffset + 380);
    fo += 4
  ) {
    if (
      buf.readUInt32LE(fo) === AARCH64_CSEL_W0_W0_W8_LT &&
      AARCH64_SSL_WRITE_EPILOGUE.every((expected, idx) => buf.readUInt32LE(fo + 4 + idx * 4) === expected)
    ) {
      writeEpilogueOff = fo + 4
      break
    }
  }
  if (writeEpilogueOff < 0) {
    throw new Error("Could not locate SSL_write return-merge epilogue")
  }

  // Locate SSL_set_tlsext_host_name via unique SSL_R_SSL3_EXT_INVALID_SERVERNAME (213)
  const sniXrefs = xrefs.filter((r) => r.regs[0] === ERR_LIB_SSL && r.regs[2] === SSL_R_SSL3_EXT_INVALID_SERVERNAME)
  if (sniXrefs.length !== 1) {
    throw new Error(`Expected exactly 1 SSL_set_tlsext_host_name anchor, found ${sniXrefs.length}`)
  }
  const sniRef = sniXrefs[0]

  let sniEntryOff = -1
  for (let fo = sniRef.fileOffset; fo >= Math.max(sniRef.seg.fileoff, sniRef.fileOffset - 160); fo -= 4) {
    // stp x22, x21, [sp, #-0x30]! followed by stp x20, x19, [sp, #0x10]
    if (buf.readUInt32LE(fo) === 0xa9bd57f6 && buf.readUInt32LE(fo + 4) === 0xa9014ff4) {
      sniEntryOff = fo
      break
    }
  }
  if (sniEntryOff < 0) {
    throw new Error("Could not locate SSL_set_tlsext_host_name prologue")
  }

  let sniEpilogueOff = -1
  for (
    let fo = sniRef.fileOffset;
    fo + 24 <= Math.min(sniRef.seg.fileoff + sniRef.seg.filesize, sniRef.fileOffset + 320);
    fo += 4
  ) {
    if (
      buf.readUInt32LE(fo) === AARCH64_CMP_X21_0 &&
      buf.readUInt32LE(fo + 4) === AARCH64_CSET_W0_NE &&
      AARCH64_SNI_EPILOGUE.every((expected, idx) => buf.readUInt32LE(fo + 8 + idx * 4) === expected)
    ) {
      sniEpilogueOff = fo + 8
      break
    }
  }
  if (sniEpilogueOff < 0) {
    throw new Error("Could not locate SSL_set_tlsext_host_name success epilogue")
  }

  // Locate zero-filled trailing cave in the executable segment hosting SSL_write
  const caveSeg = write66.seg
  const segEnd = caveSeg.fileoff + caveSeg.filesize
  let zeroTail = 0
  for (let p = segEnd - 1; p >= caveSeg.fileoff && zeroTail < 0x10000 && buf[p] === 0; p--) {
    zeroTail++
  }
  let cave: CaveRegion | null = null
  if (zeroTail >= 512) {
    const caveFileOff = (segEnd - 512) & ~0xff
    const availableZeroBytes = segEnd - caveFileOff
    const caveVa = caveSeg.vmaddr + BigInt(caveFileOff - caveSeg.fileoff)
    cave = {
      segmentName: caveSeg.name,
      fileOffset: caveFileOff,
      va: hexBigInt(caveVa),
      availableZeroBytes,
    }
  }

  const writeEntryVa = write66.seg.vmaddr + BigInt(writeEntryOff - write66.seg.fileoff)
  const writeEpilogueVa = write66.seg.vmaddr + BigInt(writeEpilogueOff - write66.seg.fileoff)
  const sniEntryVa = sniRef.seg.vmaddr + BigInt(sniEntryOff - sniRef.seg.fileoff)
  const sniEpilogueVa = sniRef.seg.vmaddr + BigInt(sniEpilogueOff - sniRef.seg.fileoff)

  return {
    format: "macho64-arm64",
    sslLibString: {
      fileOffset: primary.fileOffset,
      va: hexBigInt(primary.va),
      value: primary.value,
    },
    sslWrite: {
      entryFileOff: writeEntryOff,
      entryVa: hexBigInt(writeEntryVa),
      epilogueFileOff: writeEpilogueOff,
      epilogueVa: hexBigInt(writeEpilogueVa),
    },
    sslSetTlsextHostName: {
      entryFileOff: sniEntryOff,
      entryVa: hexBigInt(sniEntryVa),
      epilogueFileOff: sniEpilogueOff,
      epilogueVa: hexBigInt(sniEpilogueVa),
    },
    cave,
    secondaryBoringSsls,
  }
}

function locateLinuxBoringSsl(buf: Buffer): BoringSslAuditInfo {
  const segs = parseElfSegments(buf)
  const strHits = findSslLibStrings(buf, segs)
  const primary = strHits.find((h) => h.va !== null)
  if (!primary || primary.va === null) {
    throw new Error("Could not locate BoringSSL ssl/ssl_lib.cc string in ELF binary")
  }
  const secondaryBoringSsls: SecondaryBoringSsl[] = strHits
    .filter((h) => h.fileOffset !== primary.fileOffset)
    .map((h) => ({
      fileOffset: h.fileOffset,
      va: h.va !== null ? hexBigInt(h.va) : null,
      string: h.value,
    }))

  const execSegs = segs.filter((s) => s.executable)
  const immNeedle = Buffer.alloc(4)
  immNeedle.writeUInt32LE(Number(primary.va & 0xffffffffn), 0)

  type LinuxRef = { seg: SegmentRange; fileOffset: number; va: bigint; reason: number | null }
  const refs: LinuxRef[] = []

  const readReasonNear = (s: SegmentRange, refOff: number): number | null => {
    const start = refOff
    const end = Math.min(s.fileoff + s.filesize, refOff + 28)
    // Look forward within this error block for `mov $0x10, %edi` (bf 10 00 00 00) and `mov $reason, %edx` (ba <imm32>)
    const win = buf.subarray(start, end)
    const libIdx = win.indexOf(Buffer.from([0xbf, 0x10, 0x00, 0x00, 0x00]))
    if (libIdx === -1) return null
    for (let i = libIdx + 5; i + 5 <= win.length; i++) {
      if (win[i] === 0xba) {
        const reason = win.readUInt32LE(i + 1)
        if (reason > 0 && reason < 1024) return reason
      }
    }
    return null
  }

  for (const s of execSegs) {
    // Non-PIE imm32: mov $strVa, %ecx (b9 <imm32>)
    let pos = buf.indexOf(immNeedle, s.fileoff)
    while (pos !== -1 && pos < s.fileoff + s.filesize) {
      if (pos > s.fileoff && buf[pos - 1] === 0xb9) {
        refs.push({
          seg: s,
          fileOffset: pos - 1,
          va: s.vmaddr + BigInt(pos - 1 - s.fileoff),
          reason: readReasonNear(s, pos - 1),
        })
      }
      pos = buf.indexOf(immNeedle, pos + 4)
    }
  }

  const findPrologueBack = (s: SegmentRange, fromOff: number, maxBack = 200): number => {
    // Standard x86-64 frame prologue: push %rbp; mov %rsp, %rbp (55 48 89 e5)
    for (let fo = fromOff; fo >= Math.max(s.fileoff, fromOff - maxBack); fo--) {
      if (buf[fo] === 0x55 && buf[fo + 1] === 0x48 && buf[fo + 2] === 0x89 && buf[fo + 3] === 0xe5) {
        return fo
      }
    }
    return -1
  }

  const writeMatches = refs.filter((r) => {
    if (r.reason !== ERR_R_SHOULD_NOT_HAVE_BEEN_CALLED) return false
    const has215 = refs.some(
      (o) =>
        o.seg === r.seg &&
        o.fileOffset > r.fileOffset &&
        o.fileOffset - r.fileOffset < 360 &&
        o.reason === SSL_R_PROTOCOL_IS_SHUTDOWN,
    )
    const has226 = refs.some(
      (o) =>
        o.seg === r.seg &&
        o.fileOffset > r.fileOffset &&
        o.fileOffset - r.fileOffset < 360 &&
        o.reason === SSL_R_UNINITIALIZED,
    )
    return has215 && has226
  })
  if (writeMatches.length !== 1) {
    throw new Error(`Expected exactly 1 BoringSSL SSL_write anchor in ELF binary, found ${writeMatches.length}`)
  }
  const write66 = writeMatches[0]
  const writeEntryOff = findPrologueBack(write66.seg, write66.fileOffset)
  if (writeEntryOff < 0) {
    throw new Error("Could not locate x86-64 SSL_write prologue")
  }
  const writePrologueWin = buf.subarray(
    writeEntryOff,
    Math.min(write66.seg.fileoff + write66.seg.filesize, writeEntryOff + 36),
  )
  // Prove `buf` (%rsi -> %r14: 49 89 f6) and `ssl` (%rdi -> %rbx: 48 89 fb) live in %r14/%rbx at the epilogue.
  if (
    !writePrologueWin.includes(Buffer.from([0x49, 0x89, 0xf6])) ||
    !writePrologueWin.includes(Buffer.from([0x48, 0x89, 0xfb]))
  ) {
    throw new Error("x86-64 SSL_write prologue did not preserve (%rdi -> %rbx, %rsi -> %r14) register contract")
  }

  const writeSearchEnd = Math.min(write66.seg.fileoff + write66.seg.filesize, write66.fileOffset + 360)
  let writeEpilogueOff = -1
  for (let fo = writeEntryOff + 16; fo + X64_SSL_WRITE_EPILOGUE.length <= writeSearchEnd; fo++) {
    // Preceded by stack-canary check `jne __stack_chk_fail` (0f 85 <rel32>)
    if (
      fo >= writeEntryOff + 6 &&
      buf[fo - 6] === 0x0f &&
      buf[fo - 5] === 0x85 &&
      buf.subarray(fo, fo + X64_SSL_WRITE_EPILOGUE.length).equals(X64_SSL_WRITE_EPILOGUE)
    ) {
      writeEpilogueOff = fo
      break
    }
  }
  if (writeEpilogueOff < 0) {
    throw new Error("Could not locate x86-64 SSL_write return-merge epilogue")
  }

  const sniRefs = refs.filter((r) => r.reason === SSL_R_SSL3_EXT_INVALID_SERVERNAME)
  if (sniRefs.length !== 1) {
    throw new Error(`Expected exactly 1 Linux SSL_set_tlsext_host_name anchor, found ${sniRefs.length}`)
  }
  const sniRef = sniRefs[0]
  const sniEntryOff = findPrologueBack(sniRef.seg, sniRef.fileOffset)
  if (sniEntryOff < 0) {
    throw new Error("Could not locate x86-64 SSL_set_tlsext_host_name prologue")
  }

  const sniSearchEnd = Math.min(sniRef.seg.fileoff + sniRef.seg.filesize, sniRef.fileOffset + 320)
  let sniEpilogueOff = -1
  for (let fo = sniRef.fileOffset; fo + X64_SNI_EPILOGUE.length <= sniSearchEnd; fo++) {
    if (buf.subarray(fo, fo + X64_SNI_EPILOGUE.length).equals(X64_SNI_EPILOGUE)) {
      sniEpilogueOff = fo
      break
    }
  }
  if (sniEpilogueOff < 0) {
    throw new Error("Could not locate x86-64 SSL_set_tlsext_host_name success epilogue")
  }
  const sniBodyWin = buf.subarray(sniEntryOff, sniEpilogueOff)
  // Prove `ssl` (%rdi -> %rbx: 48 89 fb), `strlen` + 1 (%rax -> %r12; inc %r12: 49 89 c4 ... 49 ff c4),
  // and `copied_hostname` (%r15 -> 0x90(%rbx): 4c 89 bb 90 00 00 00) hold at sniEpilogueOff.
  if (
    !sniBodyWin.subarray(0, 24).includes(Buffer.from([0x48, 0x89, 0xfb])) ||
    !sniBodyWin.includes(Buffer.from([0x49, 0x89, 0xc4])) ||
    !sniBodyWin.includes(Buffer.from([0x49, 0xff, 0xc4])) ||
    !sniBodyWin.includes(Buffer.from([0x4c, 0x89, 0xbb, 0x90, 0x00, 0x00, 0x00]))
  ) {
    throw new Error(
      "x86-64 SSL_set_tlsext_host_name body did not match (%rbx=ssl, %r15=host, %r12=len+1) register contract",
    )
  }

  const writeEntryVa = write66.seg.vmaddr + BigInt(writeEntryOff - write66.seg.fileoff)
  const writeEpilogueVa = write66.seg.vmaddr + BigInt(writeEpilogueOff - write66.seg.fileoff)
  const sniEntryVa = sniRef.seg.vmaddr + BigInt(sniEntryOff - sniRef.seg.fileoff)
  const sniEpilogueVa = sniRef.seg.vmaddr + BigInt(sniEpilogueOff - sniRef.seg.fileoff)
  const cave = locateLinuxExecutableCave(buf, write66.seg.fileoff, [writeEpilogueVa, sniEpilogueVa])

  return {
    format: "elf64-x86_64",
    sslLibString: {
      fileOffset: primary.fileOffset,
      va: hexBigInt(primary.va),
      value: primary.value,
    },
    sslWrite: {
      entryFileOff: writeEntryOff,
      entryVa: hexBigInt(writeEntryVa),
      epilogueFileOff: writeEpilogueOff,
      epilogueVa: hexBigInt(writeEpilogueVa),
    },
    sslSetTlsextHostName: {
      entryFileOff: sniEntryOff,
      entryVa: hexBigInt(sniEntryVa),
      epilogueFileOff: sniEpilogueOff,
      epilogueVa: hexBigInt(sniEpilogueVa),
    },
    cave,
    secondaryBoringSsls,
  }
}

function isWithinRel32Range(fromHookVa: bigint, targetVa: bigint): boolean {
  const disp = targetVa - (fromHookVa + 5n)
  return disp >= -0x80000000n && disp <= 0x7fffffffn
}

function rangesOverlap(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart < bEnd && bStart < aEnd
}

function hasSymbolOverlapInCave(buf: Buffer, elf: ElfImage, caveVaStart: number, caveVaEnd: number): boolean {
  for (const secName of [".symtab", ".dynsym"]) {
    const symSec = elf.sections.find((s) => s.name === secName)
    if (!symSec || symSec.size < 24) continue
    const count = Math.floor(symSec.size / 24)
    for (let i = 0; i < count; i++) {
      const o = symSec.offset + i * 24
      const val = Number(buf.readBigUInt64LE(o + 8))
      const sz = Number(buf.readBigUInt64LE(o + 16))
      if (val === 0) continue
      const end = sz > 0 ? val + sz : val + 1
      if (rangesOverlap(val, end, caveVaStart, caveVaEnd)) return true
    }
  }
  return false
}

function locateLinuxExecutableCave(buf: Buffer, preferredSegFileOff: number, hookVas: bigint[]): CaveRegion | null {
  let elf: ElfImage
  try {
    elf = parseElf(buf)
  } catch {
    return null
  }
  const bunSec = elf.sections.find((s) => s.name === ".bun") ?? null
  const phEnd = elf.phoff + elf.phnum * elf.phentsize
  const shEnd = elf.shoff + elf.shnum * elf.shentsize
  const SHT_NOBITS = 8
  const SHF_EXECINSTR = 0x4

  const candidates = elf.segments
    .filter(
      (seg) =>
        seg.type === 1 &&
        (seg.flags & 1) !== 0 &&
        seg.filesz > 0 &&
        seg.filesz <= seg.memsz &&
        (bunSec === null || seg.offset + seg.filesz <= bunSec.offset),
    )
    .sort((a, b) => {
      const aPref = a.offset === preferredSegFileOff ? 0 : 1
      const bPref = b.offset === preferredSegFileOff ? 0 : 1
      return aPref - bPref || a.index - b.index
    })

  // Strategy A: zero-header-mutation cave inside an already-mapped PF_X PT_LOAD tail filled with
  // uniform linker trap/zero padding (0x00 zero fill, 0xf4 LLD HLT page fill, or 0xcc INT3 fill).
  // Require >= 640 uniform bytes and claim only the last <= 512 bytes aligned to 256B so at least
  // 128 bytes of untouched padding separate the last instruction in .text from the cave.
  const ALLOWED_TRAP_FILLS = new Set([0x00, 0xf4, 0xcc])
  for (const seg of candidates) {
    const segEnd = seg.offset + seg.filesz
    if (segEnd <= seg.offset) continue
    const lastByte = buf[segEnd - 1]
    if (!ALLOWED_TRAP_FILLS.has(lastByte)) continue
    let uniformTail = 0
    for (let p = segEnd - 1; p >= seg.offset && uniformTail < 0x10000 && buf[p] === lastByte; p--) {
      uniformTail++
    }
    if (uniformTail < 640) continue
    const caveFileOff = (segEnd - 512) & ~0xff
    const availableBytes = segEnd - caveFileOff
    if (caveFileOff < seg.offset || availableBytes < 512 || segEnd - uniformTail > caveFileOff - 128) continue

    if (
      rangesOverlap(caveFileOff, segEnd, 0, 64) ||
      rangesOverlap(caveFileOff, segEnd, elf.phoff, phEnd) ||
      rangesOverlap(caveFileOff, segEnd, elf.shoff, shEnd)
    ) {
      continue
    }
    const badSecOverlap = elf.sections.some((sec) => {
      if (sec.type === SHT_NOBITS || sec.size === 0) return false
      if (!rangesOverlap(caveFileOff, segEnd, sec.offset, sec.offset + sec.size)) return false
      return sec.name === ".bun" || (sec.flags & SHF_EXECINSTR) === 0
    })
    if (badSecOverlap) continue

    const caveVaNum = seg.vaddr + (caveFileOff - seg.offset)
    const caveVaEndNum = seg.vaddr + seg.filesz
    if (hasSymbolOverlapInCave(buf, elf, caveVaNum, caveVaEndNum)) continue

    const caveVa = BigInt(caveVaNum)
    if (!hookVas.every((hVa) => isWithinRel32Range(hVa, caveVa) && isWithinRel32Range(hVa, caveVa + 512n))) {
      continue
    }
    return {
      segmentName: `PT_LOAD[${seg.index}]`,
      fileOffset: caveFileOff,
      va: hexBigInt(caveVa),
      availableZeroBytes: availableBytes,
      fillByte: lastByte,
    }
  }

  // Strategy B: zero-shift page-alignment 0x00 slack immediately following a non-.bun PF_X PT_LOAD
  // segment, extending only that segment's p_filesz and p_memsz within verified unallocated zero bytes.
  for (const seg of candidates) {
    if (seg.filesz !== seg.memsz) continue
    const segFileEnd = seg.offset + seg.filesz
    const segVaEnd = seg.vaddr + seg.memsz
    const pageSize = Math.max(0x1000, seg.align || 0x1000)

    let nextFileBound = buf.length
    if (bunSec && bunSec.offset >= segFileEnd) nextFileBound = Math.min(nextFileBound, bunSec.offset)
    if (elf.phoff >= segFileEnd) nextFileBound = Math.min(nextFileBound, elf.phoff)
    if (elf.shoff >= segFileEnd) nextFileBound = Math.min(nextFileBound, elf.shoff)
    for (const other of elf.segments) {
      if (other.index === seg.index || other.filesz === 0) continue
      if (other.offset < segFileEnd && other.offset + other.filesz > segFileEnd) {
        nextFileBound = segFileEnd
        break
      }
      if (other.offset >= segFileEnd) nextFileBound = Math.min(nextFileBound, other.offset)
    }
    for (const sec of elf.sections) {
      if (sec.type === SHT_NOBITS || sec.size === 0) continue
      if (sec.offset < segFileEnd && sec.offset + sec.size > segFileEnd) {
        nextFileBound = segFileEnd
        break
      }
      if (sec.offset >= segFileEnd) nextFileBound = Math.min(nextFileBound, sec.offset)
    }

    const pageVaCeil = Math.ceil(segVaEnd / pageSize) * pageSize
    let nextVaBound = pageVaCeil
    for (const other of elf.segments) {
      if (other.index === seg.index || other.memsz === 0) continue
      if (other.vaddr < segVaEnd && other.vaddr + other.memsz > segVaEnd) {
        nextVaBound = segVaEnd
        break
      }
      if (other.vaddr >= segVaEnd) nextVaBound = Math.min(nextVaBound, other.vaddr)
    }
    for (const sec of elf.sections) {
      if (sec.addr === 0 || sec.size === 0) continue
      if (sec.addr < segVaEnd && sec.addr + sec.size > segVaEnd) {
        nextVaBound = segVaEnd
        break
      }
      if (sec.addr >= segVaEnd) nextVaBound = Math.min(nextVaBound, sec.addr)
    }

    const maxExtend = Math.min(nextFileBound - segFileEnd, nextVaBound - segVaEnd)
    if (maxExtend < 512) continue
    const caveFileOff = (segFileEnd + 15) & ~0xf
    const alignPad = caveFileOff - segFileEnd
    const availableZeroBytes = maxExtend - alignPad
    if (availableZeroBytes < 512) continue

    const slackSlice = buf.subarray(segFileEnd, segFileEnd + maxExtend)
    if (!slackSlice.equals(Buffer.alloc(maxExtend))) continue

    const caveVa = BigInt(segVaEnd + alignPad)
    if (
      !hookVas.every(
        (hVa) => isWithinRel32Range(hVa, caveVa) && isWithinRel32Range(hVa, caveVa + BigInt(availableZeroBytes)),
      )
    ) {
      continue
    }
    return {
      segmentName: `PT_LOAD[${seg.index}]`,
      fileOffset: caveFileOff,
      va: hexBigInt(caveVa),
      availableZeroBytes,
      fillByte: 0x00,
      extendPhdrIndex: seg.index,
    }
  }

  return null
}

export function locateBoringSslAnchors(buf: Buffer): BoringSslAuditInfo {
  if (buf.length < 64) {
    throw new Error("Input file too small to be a Mach-O or ELF executable")
  }
  if (buf.readUInt32LE(0) === 0xfeedfacf && buf.readUInt32LE(4) === 0x0100000c) {
    return locateDarwinBoringSsl(buf)
  }
  if (
    buf[0] === 0x7f &&
    buf[1] === 0x45 &&
    buf[2] === 0x4c &&
    buf[3] === 0x46 &&
    buf[4] === 2 &&
    buf.readUInt16LE(18) === 62
  ) {
    return locateLinuxBoringSsl(buf)
  }
  throw new Error("Unsupported executable format (expected macho64-arm64 or elf64-x86_64)")
}

function encodeB(pcVa: bigint, targetVa: bigint): number {
  const deltaBytes = Number(targetVa - pcVa)
  if (deltaBytes % 4 !== 0) throw new Error(`Unaligned AArch64 B delta: ${deltaBytes}`)
  const words = deltaBytes >> 2
  if (words < -(1 << 25) || words >= 1 << 25) {
    throw new Error(`AArch64 B target out of +-128MB range: ${deltaBytes} bytes`)
  }
  return (0x14000000 | (words & 0x03ffffff)) >>> 0
}

function encodeBCond(offsetWords: number, cond: number): number {
  return (0x54000000 | ((offsetWords & 0x7ffff) << 5) | (cond & 0xf)) >>> 0
}

function encodeCbz(is64: boolean, reg: number, offsetWords: number): number {
  const base = is64 ? 0xb4000000 : 0x34000000
  return (base | ((offsetWords & 0x7ffff) << 5) | (reg & 0x1f)) >>> 0
}

function buildSslWriteStub(fd: number): Buffer {
  const w: number[] = []
  // Entry: w0 = bytes_written (<= 0 means WANT_WRITE/error), x19 = SSL*, x20 = buf
  w.push(0x7100001f) // cmp w0, #0
  const bLeIdx = w.length
  w.push(0) // b.le done
  w.push(0xd100c3ff) // sub sp, sp, #48
  w.push((0x52800000 | (0x5353 << 5) | 10) >>> 0) // movz w10, #0x5353 ("SS")
  w.push((0x72a00000 | (0x574c << 5) | 10) >>> 0) // movk w10, #0x574c, lsl #16 ("LW")
  w.push(0xb90023ea) // str w10, [sp, #32]
  w.push(0xb90027e0) // str w0,  [sp, #36]
  w.push(0xf90017f3) // str x19, [sp, #40]
  w.push(0x910083ea) // add x10, sp, #32
  w.push((0xd2800000 | (16 << 5) | 11) >>> 0) // movz x11, #16
  w.push((0xa9000000 | (0 << 15) | (11 << 10) | (31 << 5) | 10) >>> 0) // stp x10, x11, [sp, #0]
  w.push(0x2a0003eb) // mov w11, w0 (zero-extended into x11)
  w.push((0xa9000000 | (2 << 15) | (11 << 10) | (31 << 5) | 20) >>> 0) // stp x20, x11, [sp, #16]
  w.push((0xd2800000 | (fd << 5) | 0) >>> 0) // movz x0, #fd
  w.push(0x910003e1) // mov x1, sp
  w.push((0xd2800000 | (2 << 5) | 2) >>> 0) // movz x2, #2
  w.push((0xd2800000 | (DARWIN_SYS_WRITEV << 5) | 16) >>> 0) // movz x16, #121 (SYS_writev)
  w.push(0xd4001001) // svc #0x80
  w.push(0xb94027e0) // ldr w0, [sp, #36] (restore exact bytes_written)
  w.push(0x9100c3ff) // add sp, sp, #48
  const doneIdx = w.length
  for (const insn of AARCH64_SSL_WRITE_EPILOGUE) w.push(insn)
  w[bLeIdx] = encodeBCond(doneIdx - bLeIdx, 0xd)

  const out = Buffer.alloc(w.length * 4)
  for (let i = 0; i < w.length; i++) out.writeUInt32LE(w[i] >>> 0, i * 4)
  return out
}

function buildSniStub(fd: number): Buffer {
  const w: number[] = []
  // Entry: w0 = 1 if x21 != NULL else 0, x19 = SSL*, x21 = copied hostname, x22 = strlen(hostname)
  const cbzPtrIdx = w.length
  w.push(0) // cbz x21, done
  const cbzLenIdx = w.length
  w.push(0) // cbz w22, done
  w.push(0xd100c3ff) // sub sp, sp, #48
  w.push((0x52800000 | (0x5353 << 5) | 10) >>> 0) // movz w10, #0x5353 ("SS")
  w.push((0x72a00000 | (0x494e << 5) | 10) >>> 0) // movk w10, #0x494e, lsl #16 ("NI")
  w.push(0xb90023ea) // str w10, [sp, #32]
  w.push((0xb9000000 | ((36 >> 2) << 10) | (31 << 5) | 22) >>> 0) // str w22, [sp, #36]
  w.push(0xf90017f3) // str x19, [sp, #40]
  w.push(0x910083ea) // add x10, sp, #32
  w.push((0xd2800000 | (16 << 5) | 11) >>> 0) // movz x11, #16
  w.push((0xa9000000 | (0 << 15) | (11 << 10) | (31 << 5) | 10) >>> 0) // stp x10, x11, [sp, #0]
  w.push((0x2a0003e0 | (22 << 16) | 11) >>> 0) // mov w11, w22 (zero-extended into x11)
  w.push((0xa9000000 | (2 << 15) | (11 << 10) | (31 << 5) | 21) >>> 0) // stp x21, x11, [sp, #16]
  w.push((0xd2800000 | (fd << 5) | 0) >>> 0) // movz x0, #fd
  w.push(0x910003e1) // mov x1, sp
  w.push((0xd2800000 | (2 << 5) | 2) >>> 0) // movz x2, #2
  w.push((0xd2800000 | (DARWIN_SYS_WRITEV << 5) | 16) >>> 0) // movz x16, #121 (SYS_writev)
  w.push(0xd4001001) // svc #0x80
  w.push((0x52800000 | (1 << 5) | 0) >>> 0) // movz w0, #1 (restore return value 1)
  w.push(0x9100c3ff) // add sp, sp, #48
  const doneIdx = w.length
  for (const insn of AARCH64_SNI_EPILOGUE) w.push(insn)
  w[cbzPtrIdx] = encodeCbz(true, 21, doneIdx - cbzPtrIdx)
  w[cbzLenIdx] = encodeCbz(false, 22, doneIdx - cbzLenIdx)

  const out = Buffer.alloc(w.length * 4)
  for (let i = 0; i < w.length; i++) out.writeUInt32LE(w[i] >>> 0, i * 4)
  return out
}

export function encodeX64JmpRel32(pcVa: bigint, targetVa: bigint, displacedBytes = 5): Buffer {
  if (!Number.isInteger(displacedBytes) || displacedBytes < 5) {
    throw new Error(`x86-64 jmp rel32 requires >= 5 displaced bytes, got ${displacedBytes}`)
  }
  const disp = targetVa - (pcVa + 5n)
  if (disp < -0x80000000n || disp > 0x7fffffffn) {
    throw new Error(`x86-64 jmp rel32 displacement out of signed 32-bit range: ${disp.toString()} bytes`)
  }
  const out = Buffer.alloc(displacedBytes, 0x90) // pad any trailing displaced bytes with 0x90 NOP
  out[0] = 0xe9
  out.writeInt32LE(Number(disp), 1)
  return out
}

function pushU32LE(bytes: number[], value: number): void {
  bytes.push(value & 0xff, (value >>> 8) & 0xff, (value >>> 16) & 0xff, (value >>> 24) & 0xff)
}

export function buildLinuxSslWriteStub(fd: number): Buffer {
  const b: number[] = []
  // Entry at SSL_write return-merge epilogue:
  //   %eax = bytes_written (<= 0 on WANT_WRITE/error), %rbx = SSL*, %r14 = const void *buf
  // Respect 128-byte System V red zone before any stack push and preserve RFLAGS.
  b.push(0x48, 0x8d, 0xa4, 0x24, 0x80, 0xff, 0xff, 0xff) // leaq -128(%rsp), %rsp
  b.push(0x9c) // pushfq
  b.push(0x85, 0xc0) // testl %eax, %eax
  b.push(0x7e) // jle .Ldone
  const jleDispIdx = b.length
  b.push(0x00)

  // Save all caller-saved / syscall-clobbered GPRs (%rax, %rcx, %rdx, %rsi, %rdi, %r8..%r11)
  b.push(0x50, 0x51, 0x52, 0x56, 0x57)
  b.push(0x41, 0x50, 0x41, 0x51, 0x41, 0x52, 0x41, 0x53)

  // Allocate 48B: iovec[2] at 0..31(%rsp) + 16B SSLW header at 32..47(%rsp)
  b.push(0x48, 0x83, 0xec, 0x30) // subq $48, %rsp
  b.push(0xc7, 0x44, 0x24, 0x20, 0x53, 0x53, 0x4c, 0x57) // movl $0x574c5353, 32(%rsp) ("SSLW")
  b.push(0x89, 0x44, 0x24, 0x24) // movl %eax, 36(%rsp)
  b.push(0x48, 0x89, 0x5c, 0x24, 0x28) // movq %rbx, 40(%rsp)

  // iov[0] = { base: %rsp + 32, len: 16 }
  b.push(0x48, 0x8d, 0x4c, 0x24, 0x20) // leaq 32(%rsp), %rcx
  b.push(0x48, 0x89, 0x0c, 0x24) // movq %rcx, (%rsp)
  b.push(0x48, 0xc7, 0x44, 0x24, 0x08, 0x10, 0x00, 0x00, 0x00) // movq $16, 8(%rsp)

  // iov[1] = { base: %r14 (buf), len: (uint32_t)%eax }
  b.push(0x89, 0xc0) // movl %eax, %eax (zero-extend to 64-bit %rax)
  b.push(0x4c, 0x89, 0x74, 0x24, 0x10) // movq %r14, 16(%rsp)
  b.push(0x48, 0x89, 0x44, 0x24, 0x18) // movq %rax, 24(%rsp)

  // Linux x86_64 SYS_writev (__NR_writev = 20): syscall(%rax=20, %rdi=fd, %rsi=%rsp, %rdx=2)
  b.push(0xbf)
  pushU32LE(b, fd) // movl $fd, %edi
  b.push(0x48, 0x89, 0xe6) // movq %rsp, %rsi
  b.push(0xba, 0x02, 0x00, 0x00, 0x00) // movl $2, %edx
  b.push(0xb8)
  pushU32LE(b, LINUX_X64_SYS_WRITEV) // movl $20, %eax
  b.push(0x0f, 0x05) // syscall (clobbers %rax, %rcx, %r11)

  // Free stack buffer and restore volatile GPRs (restoring exact %eax return value)
  b.push(0x48, 0x83, 0xc4, 0x30) // addq $48, %rsp
  b.push(0x41, 0x5b, 0x41, 0x5a, 0x41, 0x59, 0x41, 0x58)
  b.push(0x5f, 0x5e, 0x5a, 0x59, 0x58)

  const doneIdx = b.length
  const skipBytes = doneIdx - (jleDispIdx + 1)
  if (skipBytes < 0 || skipBytes > 127) {
    throw new Error(`Unexpected x86-64 SSL_write stub rel8 branch offset: ${skipBytes}`)
  }
  b[jleDispIdx] = skipBytes

  // Restore RFLAGS + red-zone pointer (leaq preserves RFLAGS) and replay exact epilogue
  b.push(0x9d) // popfq
  b.push(0x48, 0x8d, 0xa4, 0x24, 0x80, 0x00, 0x00, 0x00) // leaq 128(%rsp), %rsp
  b.push(...X64_SSL_WRITE_EPILOGUE)
  return Buffer.from(b)
}

export function buildLinuxSniStub(fd: number): Buffer {
  const b: number[] = []
  // Entry at SSL_set_tlsext_host_name success epilogue:
  //   %rbx = SSL*, %r15 = copied_hostname (or NULL on OOM), %r12 = strlen(hostname) + 1
  b.push(0x48, 0x8d, 0xa4, 0x24, 0x80, 0xff, 0xff, 0xff) // leaq -128(%rsp), %rsp
  b.push(0x9c) // pushfq
  b.push(0x4d, 0x85, 0xff) // testq %r15, %r15
  b.push(0x74) // je .Ldone
  const jeNullIdx = b.length
  b.push(0x00)
  b.push(0x49, 0x83, 0xfc, 0x01) // cmpq $1, %r12
  b.push(0x76) // jbe .Ldone
  const jbeEmptyIdx = b.length
  b.push(0x00)

  // Save all caller-saved / syscall-clobbered GPRs (%rax, %rcx, %rdx, %rsi, %rdi, %r8..%r11)
  b.push(0x50, 0x51, 0x52, 0x56, 0x57)
  b.push(0x41, 0x50, 0x41, 0x51, 0x41, 0x52, 0x41, 0x53)

  // Compute exact hostname length without trailing NUL: %rax = %r12 - 1
  b.push(0x4c, 0x89, 0xe0) // movq %r12, %rax
  b.push(0x48, 0xff, 0xc8) // decq %rax

  // Allocate 48B: iovec[2] at 0..31(%rsp) + 16B SSNI header at 32..47(%rsp)
  b.push(0x48, 0x83, 0xec, 0x30) // subq $48, %rsp
  b.push(0xc7, 0x44, 0x24, 0x20, 0x53, 0x53, 0x4e, 0x49) // movl $0x494e5353, 32(%rsp) ("SSNI")
  b.push(0x89, 0x44, 0x24, 0x24) // movl %eax, 36(%rsp)
  b.push(0x48, 0x89, 0x5c, 0x24, 0x28) // movq %rbx, 40(%rsp)

  // iov[0] = { base: %rsp + 32, len: 16 }
  b.push(0x48, 0x8d, 0x4c, 0x24, 0x20) // leaq 32(%rsp), %rcx
  b.push(0x48, 0x89, 0x0c, 0x24) // movq %rcx, (%rsp)
  b.push(0x48, 0xc7, 0x44, 0x24, 0x08, 0x10, 0x00, 0x00, 0x00) // movq $16, 8(%rsp)

  // iov[1] = { base: %r15 (copied_hostname), len: %rax (strlen) }
  b.push(0x4c, 0x89, 0x7c, 0x24, 0x10) // movq %r15, 16(%rsp)
  b.push(0x48, 0x89, 0x44, 0x24, 0x18) // movq %rax, 24(%rsp)

  // Linux x86_64 SYS_writev (__NR_writev = 20)
  b.push(0xbf)
  pushU32LE(b, fd) // movl $fd, %edi
  b.push(0x48, 0x89, 0xe6) // movq %rsp, %rsi
  b.push(0xba, 0x02, 0x00, 0x00, 0x00) // movl $2, %edx
  b.push(0xb8)
  pushU32LE(b, LINUX_X64_SYS_WRITEV) // movl $20, %eax
  b.push(0x0f, 0x05) // syscall

  // Free stack buffer and restore volatile GPRs
  b.push(0x48, 0x83, 0xc4, 0x30) // addq $48, %rsp
  b.push(0x41, 0x5b, 0x41, 0x5a, 0x41, 0x59, 0x41, 0x58)
  b.push(0x5f, 0x5e, 0x5a, 0x59, 0x58)

  const doneIdx = b.length
  const skipNull = doneIdx - (jeNullIdx + 1)
  const skipEmpty = doneIdx - (jbeEmptyIdx + 1)
  if (skipNull < 0 || skipNull > 127 || skipEmpty < 0 || skipEmpty > 127) {
    throw new Error(`Unexpected x86-64 SNI stub rel8 branch offset: ${skipNull}, ${skipEmpty}`)
  }
  b[jeNullIdx] = skipNull
  b[jbeEmptyIdx] = skipEmpty

  // Restore RFLAGS + red-zone pointer and replay displaced `xor %eax,%eax; test %r15,%r15` + epilogue
  b.push(0x9d) // popfq
  b.push(0x48, 0x8d, 0xa4, 0x24, 0x80, 0x00, 0x00, 0x00) // leaq 128(%rsp), %rsp
  b.push(...X64_SNI_EPILOGUE)
  return Buffer.from(b)
}

export function canonicalTargetPath(filePath: string): string {
  let cur = resolve(filePath)
  for (let hops = 0; hops < 40; hops++) {
    // Let the OS resolve existing paths (including nested symlinks + `..`) directly first.
    try {
      return realpathSync(cur)
    } catch {
      // Fall through to dangling-symlink / non-existent-target resolution.
    }
    // Walk up from cur until we find either an existing directory or a dangling symlink component.
    const segments: string[] = []
    let probe = cur
    let resolvedSymlink = false
    while (true) {
      let lst: ReturnType<typeof lstatSync> | null = null
      try {
        lst = lstatSync(probe)
      } catch {
        lst = null
      }
      if (lst?.isSymbolicLink()) {
        // Resolve the symlink's parent via the OS before resolving a relative link target (handles `..` inside symlinked dirs).
        const parentReal = realpathSync(dirname(probe))
        const linkTarget = readlinkSync(probe)
        cur = resolve(parentReal, linkTarget, ...segments)
        resolvedSymlink = true
        break
      }
      if (lst) {
        return resolve(realpathSync(probe), ...segments)
      }
      const parent = dirname(probe)
      if (parent === probe) return resolve(cur)
      segments.unshift(probe.slice(parent.length + (parent.endsWith(sep) ? 0 : 1)))
      probe = parent
    }
    if (!resolvedSymlink) return cur
  }
  throw new Error(`Exceeded symlink resolution limit for ${filePath}`)
}

export function assertSafeAuditOutputPath(outputPath: string, protectedPaths: string[] = []): string {
  const canonOut = canonicalTargetPath(outputPath)
  let outStat: ReturnType<typeof statSync> | null = null
  try {
    outStat = statSync(canonOut)
  } catch {
    outStat = null
  }
  for (const p of protectedPaths) {
    const canonProtected = canonicalTargetPath(p)
    if (canonOut === canonProtected) {
      throw new Error(`Refusing to overwrite protected path ${p} via ${outputPath}`)
    }
    if (outStat) {
      try {
        const protStat = statSync(canonProtected)
        if (outStat.dev === protStat.dev && outStat.ino === protStat.ino) {
          throw new Error(`Refusing to overwrite hard-linked protected path ${p} via ${outputPath}`)
        }
      } catch (err) {
        if (err instanceof Error && err.message.startsWith("Refusing to overwrite")) throw err
      }
    }
  }
  if (canonOut.includes(`${sep}dist${sep}aot${sep}`) || canonOut.endsWith(`${sep}dist${sep}aot`)) {
    throw new Error(`Refusing to write an audit file inside dist/aot/: ${canonOut}`)
  }
  return canonOut
}

export function buildDarwinTlsProbeBinary(
  inputPath: string,
  outputPath: string,
  options: { fd?: number; skipCodesign?: boolean } = {},
): BuiltDarwinTlsProbe {
  const fd = options.fd ?? DEFAULT_TLS_PROBE_FD
  if (!Number.isInteger(fd) || fd < 3 || fd > 64) {
    throw new Error(`Invalid audit FD ${fd}; expected integer in 3..64`)
  }
  const absIn = canonicalTargetPath(inputPath)
  const absOut = assertSafeAuditOutputPath(outputPath, [absIn])

  const bytes = Buffer.from(readFileSync(absIn))
  const anchors = locateBoringSslAnchors(bytes)
  if (anchors.format !== "macho64-arm64") {
    throw new Error(`Darwin Mach-O probe builder only supports macho64-arm64 (got ${anchors.format})`)
  }
  if (!anchors.cave || anchors.sslWrite.epilogueFileOff === undefined || anchors.sslWrite.epilogueVa === undefined) {
    throw new Error("Missing Darwin SSL_write epilogue or executable zero-padding cave")
  }
  if (
    anchors.sslSetTlsextHostName.epilogueFileOff === undefined ||
    anchors.sslSetTlsextHostName.epilogueVa === undefined
  ) {
    throw new Error("Missing Darwin SSL_set_tlsext_host_name epilogue")
  }

  const writeStub = buildSslWriteStub(fd)
  const sniStub = buildSniStub(fd)
  const combinedCave = Buffer.concat([writeStub, sniStub])
  if (combinedCave.length > anchors.cave.availableZeroBytes) {
    throw new Error(`Combined stub (${combinedCave.length}B) exceeds cave (${anchors.cave.availableZeroBytes}B)`)
  }

  const caveFileOff = anchors.cave.fileOffset
  const caveSlice = bytes.subarray(caveFileOff, caveFileOff + combinedCave.length)
  if (!caveSlice.equals(Buffer.alloc(combinedCave.length))) {
    throw new Error(`Cave at 0x${caveFileOff.toString(16)} is not strictly zero-filled`)
  }

  const writeCaveVa = BigInt(anchors.cave.va)
  const sniCaveVa = writeCaveVa + BigInt(writeStub.length)

  const writeHookVa = BigInt(anchors.sslWrite.epilogueVa)
  const sniHookVa = BigInt(anchors.sslSetTlsextHostName.epilogueVa)

  bytes.writeUInt32LE(encodeB(writeHookVa, writeCaveVa), anchors.sslWrite.epilogueFileOff)
  bytes.writeUInt32LE(encodeB(sniHookVa, sniCaveVa), anchors.sslSetTlsextHostName.epilogueFileOff)
  combinedCave.copy(bytes, caveFileOff)

  writeFileSync(absOut, bytes)
  chmodSync(absOut, 0o755)

  if (!options.skipCodesign) {
    const sign = Bun.spawnSync(["codesign", "-f", "-s", "-", absOut])
    if (sign.exitCode !== 0) {
      throw new Error(`codesign failed: ${sign.stderr.toString("utf8")}`)
    }
  }

  return {
    anchors,
    fd,
    caveBytes: combinedCave.length,
    hooks: [
      {
        name: "SSL_write.epilogue",
        fileOffset: anchors.sslWrite.epilogueFileOff,
        va: anchors.sslWrite.epilogueVa,
        targetVa: hexBigInt(writeCaveVa),
      },
      {
        name: "SSL_set_tlsext_host_name.epilogue",
        fileOffset: anchors.sslSetTlsextHostName.epilogueFileOff,
        va: anchors.sslSetTlsextHostName.epilogueVa,
        targetVa: hexBigInt(sniCaveVa),
      },
    ],
  }
}

export const instrumentDarwinArm64TlsProbe = buildDarwinTlsProbeBinary

export function buildLinuxTlsProbeBinary(
  inputPath: string,
  outputPath: string,
  options: { fd?: number } = {},
): BuiltLinuxTlsProbe {
  const fd = options.fd ?? DEFAULT_TLS_PROBE_FD
  if (!Number.isInteger(fd) || fd < 3 || fd > 64) {
    throw new Error(`Invalid audit FD ${fd}; expected integer in 3..64`)
  }
  const absIn = canonicalTargetPath(inputPath)
  const absOut = assertSafeAuditOutputPath(outputPath, [absIn])

  const bytes = Buffer.from(readFileSync(absIn))
  const elf = parseElf(bytes)
  const bunSection = elf.sections.some((s) => s.name === ".bun") ? findElfBunSection(elf) : null
  const anchors = locateBoringSslAnchors(bytes)
  if (anchors.format !== "elf64-x86_64") {
    throw new Error(`Linux ELF64 probe builder only supports elf64-x86_64 (got ${anchors.format})`)
  }
  if (!anchors.cave || anchors.sslWrite.epilogueFileOff === undefined || anchors.sslWrite.epilogueVa === undefined) {
    throw new Error("Missing Linux x86-64 SSL_write epilogue or verified PF_X executable cave")
  }
  if (
    anchors.sslSetTlsextHostName.epilogueFileOff === undefined ||
    anchors.sslSetTlsextHostName.epilogueVa === undefined
  ) {
    throw new Error("Missing Linux x86-64 SSL_set_tlsext_host_name epilogue")
  }

  const writeStub = buildLinuxSslWriteStub(fd)
  const sniStub = buildLinuxSniStub(fd)
  const combinedCave = Buffer.concat([writeStub, sniStub])
  if (combinedCave.length > anchors.cave.availableZeroBytes) {
    throw new Error(`Combined stub (${combinedCave.length}B) exceeds cave (${anchors.cave.availableZeroBytes}B)`)
  }

  const caveFileOff = anchors.cave.fileOffset
  const expectedFill = anchors.cave.fillByte ?? 0x00
  const caveSlice = bytes.subarray(caveFileOff, caveFileOff + combinedCave.length)
  if (!caveSlice.equals(Buffer.alloc(combinedCave.length, expectedFill))) {
    throw new Error(
      `Cave at 0x${caveFileOff.toString(16)} is not uniformly filled with 0x${expectedFill.toString(16).padStart(2, "0")}`,
    )
  }

  const writeHookOff = anchors.sslWrite.epilogueFileOff
  const sniHookOff = anchors.sslSetTlsextHostName.epilogueFileOff
  if (
    bunSection &&
    (rangesOverlap(
      caveFileOff,
      caveFileOff + combinedCave.length,
      bunSection.offset,
      bunSection.offset + bunSection.size,
    ) ||
      rangesOverlap(writeHookOff, writeHookOff + 5, bunSection.offset, bunSection.offset + bunSection.size) ||
      rangesOverlap(sniHookOff, sniHookOff + 5, bunSection.offset, bunSection.offset + bunSection.size))
  ) {
    throw new Error("Refusing to place TLS probe cave or hook inside ELF .bun section")
  }

  if (!bytes.subarray(writeHookOff, writeHookOff + X64_SSL_WRITE_EPILOGUE.length).equals(X64_SSL_WRITE_EPILOGUE)) {
    throw new Error("Unexpected bytes at Linux SSL_write epilogue hook site")
  }
  if (!bytes.subarray(sniHookOff, sniHookOff + X64_SNI_EPILOGUE.length).equals(X64_SNI_EPILOGUE)) {
    throw new Error("Unexpected bytes at Linux SSL_set_tlsext_host_name epilogue hook site")
  }

  if (anchors.cave.extendPhdrIndex !== undefined) {
    const seg = elf.segments[anchors.cave.extendPhdrIndex]
    if (!seg || seg.type !== 1 || (seg.flags & 1) === 0) {
      throw new Error(`Invalid extendable PT_LOAD index ${anchors.cave.extendPhdrIndex}`)
    }
    const newEnd = caveFileOff + combinedCave.length
    const growBy = newEnd - (seg.offset + seg.filesz)
    if (growBy < 0) {
      throw new Error(`Invalid negative PT_LOAD growth (${growBy}B)`)
    }
    const phBase = elf.phoff + seg.index * elf.phentsize
    writeU64(bytes, seg.filesz + growBy, phBase + 32)
    writeU64(bytes, seg.memsz + growBy, phBase + 40)
  }

  const writeCaveVa = BigInt(anchors.cave.va)
  const sniCaveVa = writeCaveVa + BigInt(writeStub.length)
  const writeHookVa = BigInt(anchors.sslWrite.epilogueVa)
  const sniHookVa = BigInt(anchors.sslSetTlsextHostName.epilogueVa)

  // Both displaced instruction pairs (`add $0x18,%rsp; pop %rbx` and `xor %eax,%eax; test %r15,%r15`) are 5 bytes.
  encodeX64JmpRel32(writeHookVa, writeCaveVa, 5).copy(bytes, writeHookOff)
  encodeX64JmpRel32(sniHookVa, sniCaveVa, 5).copy(bytes, sniHookOff)
  combinedCave.copy(bytes, caveFileOff)

  // Re-parse the output ELF64 image to fail closed on any malformed header or segment invariant.
  const outElf = parseElf(bytes)
  if (bunSection) {
    const outBun = findElfBunSection(outElf)
    if (outBun.offset !== bunSection.offset || outBun.size !== bunSection.size) {
      throw new Error("ELF .bun section offset or size changed unexpectedly during probe instrumentation")
    }
  }

  writeFileSync(absOut, bytes)
  chmodSync(absOut, 0o755)

  return {
    anchors,
    fd,
    caveBytes: combinedCave.length,
    hooks: [
      {
        name: "SSL_write.epilogue",
        fileOffset: writeHookOff,
        va: anchors.sslWrite.epilogueVa,
        targetVa: hexBigInt(writeCaveVa),
      },
      {
        name: "SSL_set_tlsext_host_name.epilogue",
        fileOffset: sniHookOff,
        va: anchors.sslSetTlsextHostName.epilogueVa,
        targetVa: hexBigInt(sniCaveVa),
      },
    ],
  }
}

export const instrumentLinuxX64TlsProbe = buildLinuxTlsProbeBinary

export function buildTlsProbeBinary(
  inputPath: string,
  outputPath: string,
  options: { fd?: number; skipCodesign?: boolean } = {},
): BuiltTlsProbe {
  const absIn = canonicalTargetPath(inputPath)
  // Validate output path safety before inspecting input so invalid output paths fail closed consistently.
  assertSafeAuditOutputPath(outputPath, [absIn])
  const head = readFileSync(absIn)
  if (head.length >= 8 && head.readUInt32LE(0) === 0xfeedfacf && head.readUInt32LE(4) === 0x0100000c) {
    return buildDarwinTlsProbeBinary(inputPath, outputPath, options)
  }
  if (
    head.length >= 20 &&
    head[0] === 0x7f &&
    head[1] === 0x45 &&
    head[2] === 0x4c &&
    head[3] === 0x46 &&
    head[4] === 2 &&
    head.readUInt16LE(18) === 62
  ) {
    return buildLinuxTlsProbeBinary(inputPath, outputPath, { fd: options.fd })
  }
  throw new Error(
    "Unsupported executable format for TLS probe instrumentation (expected macho64-arm64 or elf64-x86_64)",
  )
}

export const instrumentTlsProbeBinary = buildTlsProbeBinary

export function parseTlsProbeCapture(buf: Buffer): TlsProbeRecord[] {
  const records: TlsProbeRecord[] = []
  let pos = 0
  let index = 0
  while (pos + 16 <= buf.length) {
    const magic = buf.subarray(pos, pos + 4).toString("ascii")
    let kind: "write" | "sni"
    if (magic === MAGIC_SSLW) kind = "write"
    else if (magic === MAGIC_SSNI) kind = "sni"
    else throw new Error(`Corrupt capture magic at offset ${pos}: ${JSON.stringify(magic)}`)
    const length = buf.readUInt32LE(pos + 4)
    const sslPtr = hexBigInt(buf.readBigUInt64LE(pos + 8))
    pos += 16
    if (pos + length > buf.length) {
      throw new Error(`Truncated capture payload at offset ${pos}: expected ${length}B, got ${buf.length - pos}B`)
    }
    const payload = Buffer.from(buf.subarray(pos, pos + length))
    pos += length
    records.push({ index: index++, kind, sslPtr, length, payload })
  }
  if (pos !== buf.length) {
    throw new Error(`Trailing ${buf.length - pos} incomplete header bytes in capture`)
  }
  return records
}

function decodeChunkedBody(
  stream: Buffer,
  startOffset: number,
): { ok: true; body: Buffer; nextOffset: number } | { ok: false; error: string } {
  const chunks: Buffer[] = []
  let pos = startOffset
  while (pos < stream.length) {
    const lineEnd = stream.indexOf("\r\n", pos, "latin1")
    if (lineEnd === -1) return { ok: false, error: `unterminated chunk size line at offset ${pos}` }
    const sizeHex = stream.subarray(pos, lineEnd).toString("latin1").split(";")[0]?.trim() ?? ""
    if (!/^[0-9a-fA-F]+$/.test(sizeHex)) {
      return { ok: false, error: `invalid chunk size syntax at offset ${pos}` }
    }
    const chunkSize = Number.parseInt(sizeHex, 16)
    pos = lineEnd + 2
    if (chunkSize === 0) {
      if (pos + 2 <= stream.length && stream.subarray(pos, pos + 2).toString("latin1") === "\r\n") {
        return { ok: true, body: Buffer.concat(chunks), nextOffset: pos + 2 }
      }
      return { ok: false, error: `unsupported non-empty or unterminated chunk trailers at offset ${pos}` }
    }
    if (pos + chunkSize + 2 > stream.length) {
      return { ok: false, error: `truncated chunk payload of ${chunkSize}B at offset ${pos}` }
    }
    chunks.push(stream.subarray(pos, pos + chunkSize))
    pos += chunkSize
    if (stream.subarray(pos, pos + 2).toString("latin1") !== "\r\n") {
      return { ok: false, error: `missing CRLF delimiter after ${chunkSize}B chunk at offset ${pos}` }
    }
    pos += 2
  }
  return { ok: false, error: `unexpected EOF before zero-length terminating chunk at offset ${pos}` }
}

function parseHttp1Requests(
  stream: Buffer,
  redactSecrets: boolean,
): { requests: CapturedHttpRequest[]; parseErrors: string[]; unconsumedBytes: number } {
  const requests: CapturedHttpRequest[] = []
  const parseErrors: string[] = []
  const reqLineRe = /^(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\s+(\S+)\s+(HTTP\/1\.[01])$/
  let offset = 0

  while (offset < stream.length) {
    const headerEnd = stream.indexOf("\r\n\r\n", offset, "latin1")
    if (headerEnd === -1) {
      parseErrors.push(`unterminated HTTP/1.x header block at byte offset ${offset}`)
      break
    }
    const headText = stream.subarray(offset, headerEnd).toString("latin1")
    const lines = headText.split("\r\n")
    const match = reqLineRe.exec(lines[0] ?? "")
    if (!match) {
      parseErrors.push(`unrecognized HTTP/1.x request line at byte offset ${offset}`)
      break
    }

    const headers: Record<string, string> = {}
    let contentLength: number | null = null
    let isChunked = false
    let contentEncoding = ""
    let headerMalformed = false
    for (const line of lines.slice(1)) {
      const colon = line.indexOf(":")
      if (colon <= 0) {
        parseErrors.push(`malformed HTTP header line at byte offset ${offset}`)
        headerMalformed = true
        break
      }
      const key = line.slice(0, colon).trim()
      const rawVal = line.slice(colon + 1).trim()
      const lower = key.toLowerCase()
      if (lower === "content-length") {
        if (!/^\d+$/.test(rawVal)) {
          parseErrors.push(`invalid Content-Length header at byte offset ${offset}`)
          headerMalformed = true
          break
        }
        const parsed = Number.parseInt(rawVal, 10)
        if (contentLength !== null && contentLength !== parsed) {
          parseErrors.push(
            `conflicting Content-Length headers (${contentLength} vs ${parsed}) at byte offset ${offset}`,
          )
          headerMalformed = true
          break
        }
        contentLength = parsed
      } else if (lower === "transfer-encoding") {
        if (rawVal.toLowerCase() === "chunked") {
          isChunked = true
        } else {
          parseErrors.push(`unsupported Transfer-Encoding header at byte offset ${offset}`)
          headerMalformed = true
          break
        }
      } else if (lower === "content-encoding") {
        contentEncoding = rawVal.toLowerCase()
      }
      headers[key] = redactSecrets && SENSITIVE_HEADER_RE.test(lower) ? "<REDACTED>" : rawVal
    }
    if (headerMalformed) break
    if (isChunked && contentLength !== null) {
      parseErrors.push(`conflicting Transfer-Encoding and Content-Length headers at byte offset ${offset}`)
      break
    }

    const bodyStart = headerEnd + 4
    let rawBodyBuf: Buffer
    let nextOffset: number
    if (isChunked) {
      const decoded = decodeChunkedBody(stream, bodyStart)
      if (!decoded.ok) {
        parseErrors.push(`chunked body parse failed for ${match[1]} request at byte offset ${offset}: ${decoded.error}`)
        break
      }
      rawBodyBuf = decoded.body
      nextOffset = decoded.nextOffset
    } else if (contentLength !== null) {
      if (bodyStart + contentLength > stream.length) {
        parseErrors.push(
          `truncated Content-Length body for ${match[1]} request at byte offset ${offset}: expected ${contentLength}B, available ${stream.length - bodyStart}B`,
        )
        break
      }
      rawBodyBuf = stream.subarray(bodyStart, bodyStart + contentLength)
      nextOffset = bodyStart + contentLength
    } else {
      rawBodyBuf = Buffer.alloc(0)
      nextOffset = bodyStart
    }

    let decodedBodyBuf = rawBodyBuf
    if (contentEncoding === "gzip" && rawBodyBuf.length > 0) {
      try {
        decodedBodyBuf = gunzipSync(rawBodyBuf)
      } catch {
        parseErrors.push(`gzip body decompression failed for ${match[1]} request at byte offset ${bodyStart}`)
        break
      }
    } else if (contentEncoding && contentEncoding !== "identity" && rawBodyBuf.length > 0) {
      parseErrors.push(`unsupported Content-Encoding for ${match[1]} request at byte offset ${offset}`)
      break
    }

    let bodyText = decodedBodyBuf.toString("utf8")
    if (redactSecrets) {
      bodyText = bodyText.replace(/sk-ant-[A-Za-z0-9_-]+/g, "<REDACTED_KEY>")
    }
    const bodyPreview = bodyText.slice(0, 400)
    requests.push({
      method: match[1],
      path: match[2],
      version: match[3],
      headers,
      bodyBytes: rawBodyBuf.length,
      bodyText,
      bodyPreview,
    })

    if (nextOffset <= offset) break
    offset = nextOffset
  }

  return {
    requests,
    parseErrors,
    unconsumedBytes: Math.max(0, stream.length - offset),
  }
}

export function summarizeTlsCapture(
  records: TlsProbeRecord[],
  options: { redactSecrets?: boolean } = {},
): TlsCaptureSummary {
  const redactSecrets = options.redactSecrets ?? true
  type MutableConn = {
    connectionIndex: number
    sslPtr: string
    sni: string | null
    chunks: Buffer[]
  }

  const allConns: MutableConn[] = []
  const activeByPtr = new Map<string, MutableConn>()

  for (const rec of records) {
    if (rec.kind === "sni") {
      // Never overwrite an earlier SNI on the same SSL*: every SSNI observation starts a distinct
      // connection entry so a failed external SNI before pointer reuse can never disappear.
      const conn: MutableConn = {
        connectionIndex: allConns.length,
        sslPtr: rec.sslPtr,
        sni: rec.payload.toString("utf8"),
        chunks: [],
      }
      allConns.push(conn)
      activeByPtr.set(rec.sslPtr, conn)
    } else {
      let conn = activeByPtr.get(rec.sslPtr)
      if (!conn) {
        conn = {
          connectionIndex: allConns.length,
          sslPtr: rec.sslPtr,
          sni: null,
          chunks: [],
        }
        allConns.push(conn)
        activeByPtr.set(rec.sslPtr, conn)
      }
      conn.chunks.push(rec.payload)
    }
  }

  const connections: TlsConnectionSummary[] = allConns.map((conn) => {
    const merged = Buffer.concat(conn.chunks)
    const headLatin = merged.subarray(0, 64).toString("latin1")
    let protocol: "http/1.x" | "http/2" | "opaque" = "opaque"
    let requests: CapturedHttpRequest[] = []
    let parseErrors: string[] = []
    let unconsumedBytes = 0
    if (merged.length > 0) {
      if (headLatin.startsWith(HTTP2_PREFACE)) {
        protocol = "http/2"
      } else {
        const parsed = parseHttp1Requests(merged, redactSecrets)
        requests = parsed.requests
        parseErrors = parsed.parseErrors
        unconsumedBytes = parsed.unconsumedBytes
        if (requests.length > 0) protocol = "http/1.x"
      }
    }
    let rawPreview = merged.subarray(0, 240).toString("utf8")
    if (redactSecrets) {
      rawPreview = rawPreview
        .replace(
          /^(x-api-key|authorization|proxy-authorization|cookie|set-cookie|x-auth-token):\s*.+$/gim,
          "$1: <REDACTED>",
        )
        .replace(/sk-ant-[A-Za-z0-9_-]+/g, "<REDACTED_KEY>")
    }
    return {
      connectionIndex: conn.connectionIndex,
      sslPtr: conn.sslPtr,
      sni: conn.sni,
      writeRecords: conn.chunks.length,
      totalBytes: merged.length,
      protocol,
      requests,
      parseErrors,
      unconsumedBytes,
      rawPreview,
    }
  })

  const distinctSnis = [...new Set(connections.map((c) => c.sni).filter((s): s is string => s !== null))]
  const sniRecords = records.filter((r) => r.kind === "sni").length
  const writeRecords = records.filter((r) => r.kind === "write").length
  const totalWriteBytes = records.filter((r) => r.kind === "write").reduce((acc, r) => acc + r.length, 0)

  return {
    totalRecords: records.length,
    sniRecords,
    writeRecords,
    totalWriteBytes,
    distinctSnis,
    connections,
  }
}

export function formatLinuxBpftraceScript(anchors: BoringSslAuditInfo, binaryPath: string): string {
  if (anchors.format !== "elf64-x86_64") {
    throw new Error("bpftrace snippet requires an elf64-x86_64 binary")
  }
  const writeOff = `0x${anchors.sslWrite.entryFileOff.toString(16)}`
  const sniOff = `0x${anchors.sslSetTlsextHostName.entryFileOff.toString(16)}`
  return [
    `# Zero-modification Linux uprobe audit for ${binaryPath}`,
    `# SSL_write @ ${anchors.sslWrite.entryVa} (file offset ${writeOff})`,
    `# SSL_set_tlsext_host_name @ ${anchors.sslSetTlsextHostName.entryVa} (file offset ${sniOff})`,
    `sudo bpftrace -e '`,
    `uprobe:${binaryPath}:${sniOff} { @sni[arg0] = str(arg1); printf("SSNI ssl=%p host=%s\\n", arg0, str(arg1)); }`,
    `uprobe:${binaryPath}:${writeOff} { @wssl[tid] = arg0; @wbuf[tid] = arg1; }`,
    `uretprobe:${binaryPath}:${writeOff} /@wbuf[tid] && retval > 0/ {`,
    `  $ssl = @wssl[tid];`,
    `  printf("SSLW ssl=%p sni=%s len=%d head=%r\\n", $ssl, @sni[$ssl], retval, buf(@wbuf[tid], retval < 128 ? retval : 128));`,
    `  delete(@wssl[tid]); delete(@wbuf[tid]);`,
    `}'`,
  ].join("\n")
}
