import { describe, expect, test } from "bun:test"
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { parseHeader, parseImage } from "../debug/aot/image"
import {
  AOT_OFF_OPTIONS,
  AOT_OFF_STRING_IMPLS,
  AOT_PAGE_OFFSET,
  buildPatchedBlob,
  FLAG_AOT,
  FLAG_HAS_SOURCE_HASHES,
  OFFSETS_SIZE,
  RECORD,
  TRAILER,
  wrapSection,
} from "../patch/aot/blob"
import { sha256, writeU64 } from "../patch/aot/bytes"
import { runAotTarget } from "../patch/aot/engine"
import {
  buildAdhocCodeSignature,
  extractInfoPlistIdentifier,
  findMachoBunArena,
  macho64Arm64Backend,
  parseMacho,
  rewriteMacho,
  verifyMachoOutput,
} from "../patch/aot/macho"
import { deriveAotAdmissionFromReceipt } from "../patch/aot-admission"
import { stock as darwinStockRel, target as darwinTarget } from "../patch/aot-darwin"

const root = resolve(import.meta.dir, "../..")
const darwinStockPath = resolve(root, darwinStockRel)
const hasDarwinStock = await Bun.file(darwinStockPath).exists()
const darwinStockTest = test.skipIf(!hasDarwinStock)
const darwinHostStockTest = test.skipIf(!hasDarwinStock || process.platform !== "darwin" || process.arch !== "arm64")

const PAGE = 0x4000

function writeFixedAscii(buf: Buffer, offset: number, maxLen: number, text: string): void {
  buf.fill(0, offset, offset + maxLen)
  buf.write(text.slice(0, maxLen), offset, "ascii")
}

function buildSyntheticBunBlob(extraPaddingBytes = 1024): { blobBytes: Buffer; aotRelOff: number } {
  // Layout inside blob: [0..0x3ff8) prefix, [0x3ff8..0x3ff8+0x300) BUNAOT01 header + 8B positional StringHeaders,
  // followed by one entry module + argv + 128-byte aligned module table + Offsets + TRAILER.
  const aotRelOff = AOT_PAGE_OFFSET
  const aotArena = Buffer.alloc(aotRelOff + 0x300 + extraPaddingBytes)
  aotArena.write("BUNAOT01", aotRelOff, "ascii")
  aotArena[aotRelOff + 0x59] = 1 // no_compile_function_source
  aotArena[aotRelOff + 0x5c] = 0 // compile_inspector
  aotArena[aotRelOff + AOT_OFF_OPTIONS] = 1 // imageForm = 1 (positional 8-byte string headers)
  aotArena.writeUInt32LE(0x200, aotRelOff + AOT_OFF_STRING_IMPLS)
  aotArena.writeUInt32LE(16, aotRelOff + AOT_OFF_STRING_IMPLS + 4)

  const modName = Buffer.from("/$bunfs/root/cli\0", "ascii")
  const modSrc = Buffer.from("console.log('ok')\0", "ascii")
  const argv = Buffer.from("--no-env-options", "ascii")
  const argvNul = Buffer.from([0])

  const preTableLen = aotArena.length + modName.length + modSrc.length + argv.length + argvNul.length
  const padTo128 = (128 - (preTableLen % 128)) % 128
  const tableOff = preTableLen + padTo128

  const nameOff = aotArena.length
  const srcOff = nameOff + modName.length
  const argvOff = srcOff + modSrc.length

  const record = Buffer.alloc(RECORD)
  record.writeUInt32LE(nameOff, 0)
  record.writeUInt32LE(modName.length - 1, 4)
  record.writeUInt32LE(srcOff, 8)
  record.writeUInt32LE(modSrc.length - 1, 12)
  record[RECORD - 3] = 1

  const sourceHash = Buffer.from([0x11, 0x22, 0x33, 0x44])
  const offsetsAt = tableOff + RECORD + sourceHash.length
  const offsets = Buffer.alloc(OFFSETS_SIZE)
  writeU64(offsets, offsetsAt, 0)
  offsets.writeUInt32LE(tableOff, 8)
  offsets.writeUInt32LE(RECORD, 12)
  offsets.writeUInt32LE(0, 16)
  offsets.writeUInt32LE(argvOff, 20)
  offsets.writeUInt32LE(argv.length, 24)
  offsets.writeUInt32LE(FLAG_AOT | FLAG_HAS_SOURCE_HASHES, 28)

  const blobBytes = Buffer.concat([
    aotArena,
    modName,
    modSrc,
    argv,
    argvNul,
    Buffer.alloc(padTo128),
    record,
    sourceHash,
    offsets,
    TRAILER,
  ])
  return { blobBytes, aotRelOff }
}

function buildSyntheticMachoArm64(options: { withInfoPlist?: boolean } = {}): {
  binary: Buffer
  aotFileOffset: number
  bunCodeFileOff: number
} {
  const withInfoPlist = options.withInfoPlist ?? true
  const { blobBytes, aotRelOff } = buildSyntheticBunBlob(PAGE + 512)
  const wrapped = wrapSection(blobBytes)

  // Three contiguous 16KB-aligned segments (__BUN, __BUN_CODE, __BUN_DATA) covering wrapped.
  const bunSize = PAGE
  const bunCodeSize = PAGE
  const rem = Math.max(1, wrapped.length - bunSize - bunCodeSize)
  const bunDataSize = Math.ceil(rem / PAGE) * PAGE
  const arenaSize = bunSize + bunCodeSize + bunDataSize

  const textFileOff = 0
  const textSize = PAGE
  const bunFileOff = textSize
  const bunCodeFileOff = bunFileOff + bunSize
  const bunDataFileOff = bunCodeFileOff + bunCodeSize
  const linkeditFileOff = bunFileOff + arenaSize

  const baseVm = 0x100000000
  const plistBytes = Buffer.from(
    '<?xml version="1.0" encoding="UTF-8"?><plist version="1.0"><dict><key>CFBundleIdentifier</key><string>com.example.synthetic-claude</string></dict></plist>',
    "utf8",
  )
  const plistOff = 2048

  // Pre-signature __LINKEDIT payload: chained fixups (32B), exports trie (16B), symtab (16B), strtab (16B), function starts (16B)
  const fixupsOff = linkeditFileOff
  const fixupsSize = 32
  const exportsOff = fixupsOff + fixupsSize
  const exportsSize = 16
  const symtabOff = exportsOff + exportsSize
  const symtabSize = 16
  const strtabOff = symtabOff + symtabSize
  const strtabSize = 16
  const funcStartsOff = strtabOff + strtabSize
  const funcStartsSize = 16
  const codeSigOff = funcStartsOff + funcStartsSize // 96 bytes into __LINKEDIT (divisible by 16)

  const ident = withInfoPlist ? "com.example.synthetic-claude" : "claude"
  const nCodeSlots = Math.ceil(codeSigOff / PAGE)
  const sbTotalLen = 36 + (88 + ident.length + 1 + (2 + nCodeSlots) * 32) + 12 + 8
  const codeSigSize = Math.ceil(sbTotalLen / 16) * 16
  const linkeditFileSize = codeSigOff + codeSigSize - linkeditFileOff
  const linkeditVmSize = Math.ceil(linkeditFileSize / PAGE) * PAGE

  // Load commands:
  // 1. __PAGEZERO (72)
  // 2. __TEXT with __info_plist + __text (72 + 160 = 232)
  // 3. __BUN with __bun_data (152)
  // 4. __BUN_CODE with __bun_code (152)
  // 5. __BUN_DATA with __bun_data (152)
  // 6. __LINKEDIT (72)
  // 7. LC_DYLD_CHAINED_FIXUPS (16)
  // 8. LC_DYLD_EXPORTS_TRIE (16)
  // 9. LC_SYMTAB (24)
  // 10. LC_DYSYMTAB (80)
  // 11. LC_MAIN (24)
  // 12. LC_UUID (24)
  // 13. LC_FUNCTION_STARTS (16)
  // 14. LC_CODE_SIGNATURE (16)
  const cmds: Buffer[] = []

  function pushSeg(
    name: string,
    vmaddr: number,
    vmsize: number,
    fileoff: number,
    filesize: number,
    maxprot: number,
    initprot: number,
    sects: Array<{ sectname: string; segname: string; addr: number; size: number; offset: number; flags: number }>,
  ) {
    const cmd = Buffer.alloc(72 + sects.length * 80)
    cmd.writeUInt32LE(0x19, 0)
    cmd.writeUInt32LE(cmd.length, 4)
    writeFixedAscii(cmd, 8, 16, name)
    writeU64(cmd, vmaddr, 24)
    writeU64(cmd, vmsize, 32)
    writeU64(cmd, fileoff, 40)
    writeU64(cmd, filesize, 48)
    cmd.writeInt32LE(maxprot, 56)
    cmd.writeInt32LE(initprot, 60)
    cmd.writeUInt32LE(sects.length, 64)
    for (let i = 0; i < sects.length; i++) {
      const s = sects[i]
      const sb = 72 + i * 80
      writeFixedAscii(cmd, sb, 16, s.sectname)
      writeFixedAscii(cmd, sb + 16, 16, s.segname)
      writeU64(cmd, s.addr, sb + 32)
      writeU64(cmd, s.size, sb + 40)
      cmd.writeUInt32LE(s.offset, sb + 48)
      cmd.writeUInt32LE(14, sb + 52)
      cmd.writeUInt32LE(s.flags, sb + 64)
    }
    cmds.push(cmd)
  }

  pushSeg("__PAGEZERO", 0, baseVm, 0, 0, 0, 0, [])
  pushSeg(
    "__TEXT",
    baseVm,
    textSize,
    textFileOff,
    textSize,
    5,
    5,
    withInfoPlist
      ? [
          {
            sectname: "__info_plist",
            segname: "__TEXT",
            addr: baseVm + plistOff,
            size: plistBytes.length,
            offset: plistOff,
            flags: 0,
          },
          {
            sectname: "__text",
            segname: "__TEXT",
            addr: baseVm + 3072,
            size: 16,
            offset: 3072,
            flags: 0x80000400,
          },
        ]
      : [
          {
            sectname: "__text",
            segname: "__TEXT",
            addr: baseVm + 3072,
            size: 16,
            offset: 3072,
            flags: 0x80000400,
          },
        ],
  )
  pushSeg("__BUN", baseVm + bunFileOff, bunSize, bunFileOff, bunSize, 1, 1, [
    {
      sectname: "__bun_data",
      segname: "__BUN",
      addr: baseVm + bunFileOff,
      size: bunSize,
      offset: bunFileOff,
      flags: 0,
    },
  ])
  pushSeg("__BUN_CODE", baseVm + bunCodeFileOff, bunCodeSize, bunCodeFileOff, bunCodeSize, 5, 5, [
    {
      sectname: "__bun_code",
      segname: "__BUN_CODE",
      addr: baseVm + bunCodeFileOff,
      size: bunCodeSize,
      offset: bunCodeFileOff,
      flags: 0x80000400,
    },
  ])
  pushSeg("__BUN_DATA", baseVm + bunDataFileOff, bunDataSize, bunDataFileOff, bunDataSize, 1, 1, [
    {
      sectname: "__bun_data",
      segname: "__BUN_DATA",
      addr: baseVm + bunDataFileOff,
      size: wrapped.length - bunSize - bunCodeSize,
      offset: bunDataFileOff,
      flags: 0,
    },
  ])
  pushSeg("__LINKEDIT", baseVm + linkeditFileOff, linkeditVmSize, linkeditFileOff, linkeditFileSize, 1, 1, [])

  function pushLinkeditData(cmdId: number, off: number, size: number) {
    const b = Buffer.alloc(16)
    b.writeUInt32LE(cmdId, 0)
    b.writeUInt32LE(16, 4)
    b.writeUInt32LE(off, 8)
    b.writeUInt32LE(size, 12)
    cmds.push(b)
  }

  pushLinkeditData(0x80000034, fixupsOff, fixupsSize)
  pushLinkeditData(0x80000033, exportsOff, exportsSize)

  const symtab = Buffer.alloc(24)
  symtab.writeUInt32LE(0x02, 0)
  symtab.writeUInt32LE(24, 4)
  symtab.writeUInt32LE(symtabOff, 8)
  symtab.writeUInt32LE(1, 12)
  symtab.writeUInt32LE(strtabOff, 16)
  symtab.writeUInt32LE(strtabSize, 20)
  cmds.push(symtab)

  const dysym = Buffer.alloc(80)
  dysym.writeUInt32LE(0x0b, 0)
  dysym.writeUInt32LE(80, 4)
  cmds.push(dysym)

  const mainCmd = Buffer.alloc(24)
  mainCmd.writeUInt32LE(0x80000028, 0)
  mainCmd.writeUInt32LE(24, 4)
  writeU64(mainCmd, 3072, 8)
  cmds.push(mainCmd)

  const uuidCmd = Buffer.alloc(24)
  uuidCmd.writeUInt32LE(0x1b, 0)
  uuidCmd.writeUInt32LE(24, 4)
  uuidCmd.fill(0x42, 8, 24)
  cmds.push(uuidCmd)

  pushLinkeditData(0x26, funcStartsOff, funcStartsSize)
  pushLinkeditData(0x1d, codeSigOff, codeSigSize)

  const cmdsBuf = Buffer.concat(cmds)
  const unsigned = Buffer.alloc(codeSigOff)
  unsigned.writeUInt32LE(0xfeedfacf, 0)
  unsigned.writeUInt32LE(0x0100000c, 4)
  unsigned.writeUInt32LE(0, 8)
  unsigned.writeUInt32LE(2, 12)
  unsigned.writeUInt32LE(cmds.length, 16)
  unsigned.writeUInt32LE(cmdsBuf.length, 20)
  unsigned.writeUInt32LE(0x00200085, 24)
  cmdsBuf.copy(unsigned, 32)
  if (withInfoPlist) plistBytes.copy(unsigned, plistOff)
  // Minimal arm64 `mov w0, #0; ret` at __text (3072)
  unsigned.writeUInt32LE(0x52800000, 3072)
  unsigned.writeUInt32LE(0xd65f03c0, 3076)
  wrapped.copy(unsigned, bunFileOff)
  // Seed an instruction pair inside __BUN_CODE so in-place code edits are exercised too
  unsigned.writeUInt32LE(0xd503201f, bunCodeFileOff + 64) // nop
  unsigned.writeUInt32LE(0xd65f03c0, bunCodeFileOff + 68) // ret
  // Sentinel bytes in pre-signature __LINKEDIT so shift integrity is verifiable
  unsigned.fill(0xaa, fixupsOff, codeSigOff)

  const sig = buildAdhocCodeSignature({
    unsignedPrefix: unsigned,
    textFileOff,
    textFileSize: textSize,
    infoPlist: withInfoPlist ? { offset: plistOff, size: plistBytes.length } : null,
    identifier: ident,
  })
  return {
    binary: Buffer.concat([unsigned, sig]),
    aotFileOffset: bunFileOff + 8 + aotRelOff,
    bunCodeFileOff,
  }
}

describe("Mach-O 64 arm64 AOT container backend", () => {
  test("rewrites and verifies synthetic Mach-O binaries for both in-page (delta=0) and multi-page (__LINKEDIT shift) preloads", () => {
    const { binary, aotFileOffset } = buildSyntheticMachoArm64()
    const parsed = parseMacho(binary)
    const arena = findMachoBunArena(parsed)
    expect(extractInfoPlistIdentifier(binary, arena.infoPlist)).toBe("com.example.synthetic-claude")

    const blob = macho64Arm64Backend.extractBlob(binary, arena)
    const edits = [
      { name: "no_compile_function_source", fileOffset: aotFileOffset + 0x59, original: "01", patched: "00" },
      { name: "compile_inspector", fileOffset: aotFileOffset + 0x5c, original: "00", patched: "01" },
    ]

    for (const [label, sourceText, expectedMinDelta] of [
      ["in-page", 'process.stderr.write("ok\\n");\n', 0],
      ["grown-page", `// ${"x".repeat(24000)}\nprocess.stderr.write("grown\\n");\n`, PAGE],
    ] as const) {
      const source = Buffer.from(sourceText, "utf8")
      const preloadName = `/$bunfs/root/__test_${label}.js`
      const expected = buildPatchedBlob(blob, source, preloadName, edits, aotFileOffset)
      const first = rewriteMacho(binary, parsed, arena, expected.newBlob)
      const second = rewriteMacho(binary, parsed, arena, expected.newBlob)

      expect(first.delta).toBeGreaterThanOrEqual(expectedMinDelta)
      expect(first.delta % PAGE).toBe(0)
      expect(first.out.equals(second.out)).toBe(true)

      verifyMachoOutput({
        originalBinary: binary,
        originalParsed: parsed,
        bunSection: arena,
        pristineBlob: blob,
        expected,
        rewritten: first,
        aotFileOffset,
        preloadName,
        source,
      })

      if (process.platform === "darwin") {
        const tempDir = mkdtempSync(join(tmpdir(), `aot-macho-${label}-`))
        try {
          const tempBin = join(tempDir, "synthetic")
          writeFileSync(tempBin, first.out, { mode: 0o755 })
          const cs = Bun.spawnSync(["/usr/bin/codesign", "--verify", "--strict", tempBin], {
            stdout: "pipe",
            stderr: "pipe",
          })
          expect(cs.exitCode, cs.stderr.toString()).toBe(0)
        } finally {
          rmSync(tempDir, { recursive: true, force: true })
        }
      }

      // Tampering with pre-__BUN bytes, __LINKEDIT payload, or ad-hoc signature must fail closed.
      const tamperedHeader = Buffer.from(first.out)
      tamperedHeader[3072] ^= 0xff
      expect(() =>
        verifyMachoOutput({
          originalBinary: binary,
          originalParsed: parsed,
          bunSection: arena,
          pristineBlob: blob,
          expected,
          rewritten: { ...first, out: tamperedHeader },
          aotFileOffset,
          preloadName,
          source,
        }),
      ).toThrow(/bytes before __BUN/)

      const tamperedLinkedit = Buffer.from(first.out)
      tamperedLinkedit[first.newCodeSigOff - 8] ^= 0xff
      expect(() =>
        verifyMachoOutput({
          originalBinary: binary,
          originalParsed: parsed,
          bunSection: arena,
          pristineBlob: blob,
          expected,
          rewritten: { ...first, out: tamperedLinkedit },
          aotFileOffset,
          preloadName,
          source,
        }),
      ).toThrow(/__LINKEDIT payload/)

      const tamperedSig = Buffer.from(first.out)
      tamperedSig[tamperedSig.length - 16] ^= 0xff
      expect(() =>
        verifyMachoOutput({
          originalBinary: binary,
          originalParsed: parsed,
          bunSection: arena,
          pristineBlob: blob,
          expected,
          rewritten: { ...first, out: tamperedSig },
          aotFileOffset,
          preloadName,
          source,
        }),
      ).toThrow(/code signature drift/)
    }
  })

  test("rejects malformed Mach-O headers, non-arm64 CPUs, unknown load commands, and broken __BUN contiguity", () => {
    const { binary } = buildSyntheticMachoArm64()

    const badMagic = Buffer.from(binary)
    badMagic.writeUInt32LE(0xfeedface, 0)
    expect(() => parseMacho(badMagic)).toThrow(/not Mach-O 64/)

    const badCpu = Buffer.from(binary)
    badCpu.writeUInt32LE(0x01000007, 4) // x86_64
    expect(() => parseMacho(badCpu)).toThrow(/not Mach-O arm64/)

    const badType = Buffer.from(binary)
    badType.writeUInt32LE(6, 12) // MH_DYLIB
    expect(() => parseMacho(badType)).toThrow(/not an executable Mach-O/)

    // Replace LC_UUID (cmd 0x1b) with an unknown load command 0x7f7f
    const unknownCmd = Buffer.from(binary)
    let pos = 32
    const ncmds = unknownCmd.readUInt32LE(16)
    for (let i = 0; i < ncmds; i++) {
      if (unknownCmd.readUInt32LE(pos) === 0x1b) {
        unknownCmd.writeUInt32LE(0x7f7f, pos)
        break
      }
      pos += unknownCmd.readUInt32LE(pos + 4)
    }
    expect(() => parseMacho(unknownCmd)).toThrow(/unsupported Mach-O load command/)

    // Break __BUN / __BUN_CODE contiguity
    const nonContig = Buffer.from(binary)
    const parsed = parseMacho(nonContig)
    const bunCodeSeg = parsed.segments.find((s) => s.name === "__BUN_CODE")
    if (!bunCodeSeg) throw new Error("missing __BUN_CODE")
    writeU64(nonContig, bunCodeSeg.vmaddr + PAGE, bunCodeSeg.cmdOffset + 24)
    expect(() => findMachoBunArena(parseMacho(nonContig))).toThrow(/not contiguous/)
  })

  test("signs no-__info_plist Mach-O with in-place __BUN_CODE edits + trailer growth and rejects __LINKEDIT range overrun", () => {
    const { binary, aotFileOffset, bunCodeFileOff } = buildSyntheticMachoArm64({ withInfoPlist: false })
    const parsed = parseMacho(binary)
    const arena = findMachoBunArena(parsed)
    expect(arena.infoPlist).toBeNull()
    expect(extractInfoPlistIdentifier(binary, arena.infoPlist)).toBe("claude")

    const blob = macho64Arm64Backend.extractBlob(binary, arena)
    const codeEditOffset = bunCodeFileOff + 64
    const edits = [
      { name: "no_compile_function_source", fileOffset: aotFileOffset + 0x59, original: "01", patched: "00" },
      {
        name: "bun_code_return_undefined",
        fileOffset: codeEditOffset,
        original: "1f2003d5c0035fd6",
        patched: "400180d2c0035fd6",
      },
    ]
    const source = Buffer.from(`// ${"z".repeat(24000)}\nprocess.stderr.write("code+grown\\n");\n`, "utf8")
    const preloadName = "/$bunfs/root/__test_no_plist_code_edit.js"
    const expected = buildPatchedBlob(blob, source, preloadName, edits, aotFileOffset)
    const rewritten = rewriteMacho(binary, parsed, arena, expected.newBlob)
    expect(rewritten.delta).toBeGreaterThanOrEqual(PAGE)

    verifyMachoOutput({
      originalBinary: binary,
      originalParsed: parsed,
      bunSection: arena,
      pristineBlob: blob,
      expected,
      rewritten,
      aotFileOffset,
      preloadName,
      source,
    })

    // Flipping 1 byte inside the edited __BUN_CODE page must fail both verifyMachoOutput and macOS codesign --strict.
    const tamperedCode = Buffer.from(rewritten.out)
    tamperedCode[codeEditOffset] ^= 0x20
    expect(() =>
      verifyMachoOutput({
        originalBinary: binary,
        originalParsed: parsed,
        bunSection: arena,
        pristineBlob: blob,
        expected,
        rewritten: { ...rewritten, out: tamperedCode },
        aotFileOffset,
        preloadName,
        source,
      }),
    ).toThrow()

    if (process.platform === "darwin") {
      const tempDir = mkdtempSync(join(tmpdir(), "aot-macho-no-plist-"))
      try {
        const cleanBin = join(tempDir, "clean")
        writeFileSync(cleanBin, rewritten.out, { mode: 0o755 })
        const csOk = Bun.spawnSync(["/usr/bin/codesign", "--verify", "--strict", cleanBin], {
          stdout: "pipe",
          stderr: "pipe",
        })
        expect(csOk.exitCode, csOk.stderr.toString()).toBe(0)

        const dirtyBin = join(tempDir, "dirty")
        writeFileSync(dirtyBin, tamperedCode, { mode: 0o755 })
        const csBad = Bun.spawnSync(["/usr/bin/codesign", "--verify", "--strict", dirtyBin], {
          stdout: "pipe",
          stderr: "pipe",
        })
        expect(csBad.exitCode).not.toBe(0)
      } finally {
        rmSync(tempDir, { recursive: true, force: true })
      }
    }

    // Overrunning a pre-signature __LINKEDIT table past LC_CODE_SIGNATURE.dataoff must fail closed in rewriteMacho.
    const overrun = Buffer.from(binary)
    let pos = 32
    const ncmds = overrun.readUInt32LE(16)
    for (let i = 0; i < ncmds; i++) {
      if (overrun.readUInt32LE(pos) === 0x26) {
        // LC_FUNCTION_STARTS sits right before LC_CODE_SIGNATURE (size 16 -> inflate to 32 so offset + size > codeSigOff)
        overrun.writeUInt32LE(32, pos + 12)
        break
      }
      pos += overrun.readUInt32LE(pos + 4)
    }
    const overrunParsed = parseMacho(overrun)
    const overrunArena = findMachoBunArena(overrunParsed)
    expect(() => rewriteMacho(overrun, overrunParsed, overrunArena, expected.newBlob)).toThrow(
      /linkedit table range outside pre-signature __LINKEDIT/,
    )
  })

  darwinStockTest(
    "pinned 2.1.358 darwin-arm64 Mach-O parses all 327,278 functions and 8-byte positional string tables",
    () => {
      const file = readFileSync(darwinStockPath)
      expect(sha256(file)).toBe(darwinTarget.stock.sha256)
      const image = parseImage(file)
      expect(image.header.container).toBe("macho64-arm64")
      expect(image.header.formatVersion).toBe(6)
      expect(image.header.base).toBe(0x3e54000)
      expect(image.header.codeBase).toBe(0x7714000)
      expect(image.header.options).toMatchObject({
        architecture: 0,
        imageForm: 1,
        omitsFunctionSource: 1,
        targetFeatures: 63,
      })
      expect(image.header.counts.functions).toBe(327278)
      expect(image.text.textAt(1)).toBe("operator")
      expect(image.text.textAt(2)).toBe("createKeywordTypeNode")
      // Exercise positional LongStrings entry 0 (StringHeaders index 95571 has w0 === 0, w1 !== 0)
      expect(image.text.textAt(95571)).toContain("Tool call result not in this copy")

      const mutated = Buffer.from(file.subarray(0, image.header.base + 1024))
      mutated.writeUInt32LE(0xffffffff, image.header.base + 72)
      expect(() => parseHeader(mutated)).toThrow()
    },
    30000,
  )

  darwinHostStockTest(
    "pinned 2.1.358 darwin-arm64 probe, build, verify, and macOS codesign --strict succeed with releaseEligible false",
    async () => {
      const tempDir = mkdtempSync(join(tmpdir(), "aot-darwin-target-"))
      try {
        const isolatedTarget = {
          ...structuredClone(darwinTarget),
          output: {
            ...darwinTarget.output,
            directory: join(tempDir, "out"),
          },
        }
        const probeRes = await runAotTarget({ target: isolatedTarget, mode: "probe", input: darwinStockPath })
        expect(probeRes.hash).toBe(darwinTarget.probe.sha256)
        expect(probeRes.probeOutput).toBe(`${darwinTarget.probe.marker}\n2.1.358 (Claude Code)`)

        const csProbe = Bun.spawnSync(["/usr/bin/codesign", "--verify", "--strict", probeRes.output], {
          stdout: "pipe",
          stderr: "pipe",
        })
        expect(csProbe.exitCode, csProbe.stderr.toString()).toBe(0)

        const buildRes = await runAotTarget({ target: isolatedTarget, mode: "build", input: darwinStockPath })
        const verifyRes = await runAotTarget({ target: isolatedTarget, mode: "verify", input: darwinStockPath })
        expect(verifyRes.hash).toBe(buildRes.hash)

        const csBuild = Bun.spawnSync(["/usr/bin/codesign", "--verify", "--strict", buildRes.output], {
          stdout: "pipe",
          stderr: "pipe",
        })
        expect(csBuild.exitCode, csBuild.stderr.toString()).toBe(0)

        const versionRun = Bun.spawnSync([buildRes.output, "--version"], {
          env: { HOME: tempDir, PATH: process.env.PATH },
          stdout: "pipe",
          stderr: "pipe",
        })
        expect(versionRun.exitCode, versionRun.stderr.toString()).toBe(0)
        expect(versionRun.stdout.toString().trim()).toBe("2.1.358 (Claude Code)")

        const receiptPath = join(isolatedTarget.output.directory, "receipt.json")
        const receipt = JSON.parse(readFileSync(receiptPath, "utf8")) as {
          platform: string
          releaseEligible: boolean
        }
        const liveReport = deriveAotAdmissionFromReceipt(receiptPath, { root })
        expect(receipt.platform).toBe("darwin-arm64")
        expect(receipt.releaseEligible).toBe(liveReport.releaseEligible)
      } finally {
        rmSync(tempDir, { recursive: true, force: true })
      }
    },
    60000,
  )
})
