import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { spawn } from "node:child_process"
import {
  closeSync,
  existsSync,
  linkSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import {
  buildDarwinTlsProbeBinary,
  buildLinuxSniStub,
  buildLinuxSslWriteStub,
  DEFAULT_TLS_PROBE_FD,
  encodeX64JmpRel32,
  formatLinuxBpftraceScript,
  instrumentLinuxX64TlsProbe,
  instrumentTlsProbeBinary,
  locateBoringSslAnchors,
  parseTlsProbeCapture,
  summarizeTlsCapture,
  X64_SNI_EPILOGUE,
  X64_SSL_WRITE_EPILOGUE,
} from "../debug/aot/tls-probe"
import { buildPatchedBlob } from "../patch/aot/blob"
import { writeU64 } from "../patch/aot/bytes"
import { elf64X64Backend, findElfBunSection, parseElf } from "../patch/aot/elf"
import { macho64Arm64Backend } from "../patch/aot/macho"
import { selectTargetEdits } from "../patch/aot/target"
import { stock as darwinStock, target as darwinTarget } from "../patch/aot-darwin"
import { stock as linuxStock, target as linuxTarget } from "../patch/aot-linux"

const ROOT = resolve(import.meta.dir, "../..")
const DARWIN_STOCK_PATH = resolve(ROOT, darwinStock)
const DARWIN_PATCHED_PATH = resolve(ROOT, "dist/aot/2.1.358/darwin-arm64/claude")
const LINUX_STOCK_PATH = resolve(ROOT, linuxStock)
const LINUX_PATCHED_PATH = resolve(ROOT, "dist/aot/2.1.358/linux-x64/claude")
const CAN_RUN_DARWIN =
  process.platform === "darwin" &&
  process.arch === "arm64" &&
  existsSync(DARWIN_STOCK_PATH) &&
  existsSync(DARWIN_PATCHED_PATH)
const CAN_RUN_LINUX =
  process.platform === "linux" &&
  process.arch === "x64" &&
  existsSync(LINUX_STOCK_PATH) &&
  existsSync(LINUX_PATCHED_PATH)

function makeFrame(magic: "SSLW" | "SSNI", sslPtr: bigint, payload: string | Buffer): Buffer {
  const data = typeof payload === "string" ? Buffer.from(payload, "utf8") : payload
  const head = Buffer.alloc(16)
  head.write(magic, 0, 4, "ascii")
  head.writeUInt32LE(data.length, 4)
  head.writeBigUInt64LE(sslPtr, 8)
  return Buffer.concat([head, data])
}

function runAsyncWithOptionalFd(
  cmd: string,
  args: string[],
  opts: { cwd?: string; env: Record<string, string>; fd?: number; capturePath?: string; timeoutMs?: number },
): Promise<{ exitCode: number | null; signal: string | null; stdout: string; stderr: string }> {
  return new Promise((resolveDone, rejectDone) => {
    let openFd: number | undefined
    const stdio: Array<"ignore" | "pipe" | number> = ["ignore", "pipe", "pipe"]
    if (opts.capturePath) {
      const targetFd = opts.fd ?? DEFAULT_TLS_PROBE_FD
      writeFileSync(opts.capturePath, Buffer.alloc(0))
      openFd = openSync(opts.capturePath, "a")
      while (stdio.length < targetFd) stdio.push("ignore")
      stdio.push(openFd)
    }
    const child = spawn(cmd, args, { cwd: opts.cwd, env: opts.env, stdio })
    let stdout = ""
    let stderr = ""
    child.stdout?.on("data", (chunk: Buffer) => {
      stdout += chunk.toString("utf8")
    })
    child.stderr?.on("data", (chunk: Buffer) => {
      stderr += chunk.toString("utf8")
    })
    const timer = setTimeout(() => {
      child.kill("SIGTERM")
    }, opts.timeoutMs ?? 25000)
    child.on("error", (err) => {
      clearTimeout(timer)
      if (openFd !== undefined) closeSync(openFd)
      rejectDone(err)
    })
    child.on("close", (code, signal) => {
      clearTimeout(timer)
      if (openFd !== undefined) closeSync(openFd)
      resolveDone({ exitCode: code, signal, stdout, stderr })
    })
  })
}

describe("BoringSSL TLS probe capture parser & summarizer", () => {
  test("correlates SSNI and SSLW frames, handles SSL* reuse, and redacts secrets by default", () => {
    const req1 =
      'POST /v1/messages HTTP/1.1\r\nHost: api.example.test\r\nx-api-key: sk-ant-secret-999\r\nAuthorization: Bearer topsecret\r\nContent-Length: 16\r\n\r\n{"hello":"world"}'
    const req2 = "PRI * HTTP/2.0\r\n\r\nSM\r\n\r\n\x00\x00\x00\x04\x00\x00\x00\x00\x00"
    const capture = Buffer.concat([
      makeFrame("SSNI", 0x1000n, "api.example.test"),
      makeFrame("SSLW", 0x1000n, req1.slice(0, 60)),
      makeFrame("SSLW", 0x1000n, req1.slice(60)),
      // Reuse same SSL* pointer for a second connection with a new SNI
      makeFrame("SSNI", 0x1000n, "h2.example.test"),
      makeFrame("SSLW", 0x1000n, req2),
    ])

    const records = parseTlsProbeCapture(capture)
    expect(records).toHaveLength(5)

    const summary = summarizeTlsCapture(records)
    expect(summary.sniRecords).toBe(2)
    expect(summary.writeRecords).toBe(3)
    expect(summary.distinctSnis).toEqual(["api.example.test", "h2.example.test"])
    expect(summary.connections).toHaveLength(2)

    const c0 = summary.connections[0]
    expect(c0.sni).toBe("api.example.test")
    expect(c0.protocol).toBe("http/1.x")
    expect(c0.requests).toHaveLength(1)
    expect(c0.requests[0].method).toBe("POST")
    expect(c0.requests[0].path).toBe("/v1/messages")
    expect(c0.requests[0].headers["x-api-key"]).toBe("<REDACTED>")
    expect(c0.requests[0].headers.Authorization).toBe("<REDACTED>")
    expect(c0.rawPreview).not.toContain("sk-ant-secret-999")
    expect(c0.rawPreview).not.toContain("topsecret")

    const c1 = summary.connections[1]
    expect(c1.sni).toBe("h2.example.test")
    expect(c1.protocol).toBe("http/2")
  })

  test("fails closed on corrupt magic or truncated frames", () => {
    expect(() => parseTlsProbeCapture(Buffer.from("NOPE000000000000", "ascii"))).toThrow(/Corrupt capture magic/)
    const truncated = makeFrame("SSLW", 0x2000n, "hello").subarray(0, 18)
    expect(() => parseTlsProbeCapture(truncated)).toThrow(/Truncated capture payload/)
  })

  test("refuses to write an instrumented audit binary into dist/aot/", () => {
    expect(() => buildDarwinTlsProbeBinary("/tmp/a", resolve(ROOT, "dist/aot/2.1.358/darwin-arm64/claude"))).toThrow(
      /dist\/aot/,
    )
    expect(() => instrumentLinuxX64TlsProbe("/tmp/a", resolve(ROOT, "dist/aot/2.1.358/linux-x64/claude"))).toThrow(
      /dist\/aot/,
    )
    expect(() => instrumentTlsProbeBinary("/tmp/a", resolve(ROOT, "dist/aot/2.1.358/linux-x64/claude"))).toThrow(
      /dist\/aot/,
    )
  })
})

function makeSyntheticLinuxProbeElf(
  options: { useInterSegmentZeroSlack?: boolean; corruptCave?: boolean } = {},
): Buffer {
  // Minimal valid ELF64 x86-64 image containing a PF_X PT_LOAD[0] with SSL_write + SNI anchors and a .bun PT_LOAD[1].
  const fileSize = 0x5000
  const buf = Buffer.alloc(fileSize, 0)
  // ELF64 header (ET_EXEC = 2, EM_X86_64 = 62)
  buf.write("\x7fELF", 0, "latin1")
  buf[4] = 2 // ELFCLASS64
  buf[5] = 1 // ELFDATA2LSB
  buf[6] = 1 // EV_CURRENT
  buf.writeUInt16LE(2, 16) // ET_EXEC
  buf.writeUInt16LE(0x3e, 18) // EM_X86_64
  buf.writeUInt32LE(1, 20)
  const phoff = 64
  const phentsize = 56
  const phnum = 2
  const shoff = 0x4800
  const shentsize = 64
  const shnum = 4
  writeU64(buf, 0x401000, 24) // e_entry
  writeU64(buf, phoff, 32)
  writeU64(buf, shoff, 40)
  buf.writeUInt16LE(64, 52)
  buf.writeUInt16LE(phentsize, 54)
  buf.writeUInt16LE(phnum, 56)
  buf.writeUInt16LE(shentsize, 58)
  buf.writeUInt16LE(shnum, 60)
  buf.writeUInt16LE(3, 62) // e_shstrndx

  // PT_LOAD[0] (PF_R | PF_X = 5) at fileOff 0x1000, vaddr 0x401000
  // When testing Strategy B (inter-segment 0x00 slack), end PT_LOAD[0] right after SNI epilogue (0x12a1 -> 0x12c0)
  // so in-segment tail padding is < 640B and Strategy B extends p_filesz/p_memsz into [0x12c0..0x2000).
  const textFilesz = options.useInterSegmentZeroSlack ? 0x2c0 : 0x1000
  buf.writeUInt32LE(1, phoff + 0) // PT_LOAD
  buf.writeUInt32LE(5, phoff + 4) // PF_R | PF_X
  writeU64(buf, 0x1000, phoff + 8)
  writeU64(buf, 0x401000, phoff + 16)
  writeU64(buf, 0x401000, phoff + 24)
  writeU64(buf, textFilesz, phoff + 32)
  writeU64(buf, textFilesz, phoff + 40)
  writeU64(buf, 0x1000, phoff + 48)

  // PT_LOAD[1] (PF_R | PF_W = 6) for .bun at fileOff 0x3000, vaddr 0x603000
  const ph1 = phoff + phentsize
  buf.writeUInt32LE(1, ph1 + 0)
  buf.writeUInt32LE(6, ph1 + 4)
  writeU64(buf, 0x3000, ph1 + 8)
  writeU64(buf, 0x603000, ph1 + 16)
  writeU64(buf, 0x603000, ph1 + 24)
  writeU64(buf, 0x400, ph1 + 32)
  writeU64(buf, 0x400, ph1 + 40)
  writeU64(buf, 0x1000, ph1 + 48)

  // Place ssl_lib.cc string at fileOff 0x1020 (va 0x401020)
  const strOff = 0x1020
  const strVa = 0x401020
  buf.write("../../vendor/boringssl/ssl/ssl_lib.cc\0", strOff, "ascii")

  const writeErrorBlock = (off: number, reason: number) => {
    buf[off] = 0xb9
    buf.writeUInt32LE(strVa, off + 1) // mov $strVa, %ecx
    buf.set([0xbf, 0x10, 0x00, 0x00, 0x00], off + 5) // mov $16, %edi
    buf[off + 10] = 0xba
    buf.writeUInt32LE(reason, off + 11) // mov $reason, %edx
  }

  // Synthetic SSL_write @ 0x1100
  buf.set([0x55, 0x48, 0x89, 0xe5, 0x49, 0x89, 0xf6, 0x48, 0x89, 0xfb], 0x1100)
  writeErrorBlock(0x1120, 66)
  buf.set([0x0f, 0x85, 0x40, 0x00, 0x00, 0x00], 0x1140)
  X64_SSL_WRITE_EPILOGUE.copy(buf, 0x1146)
  writeErrorBlock(0x1160, 215)
  writeErrorBlock(0x1180, 226)

  // Synthetic SSL_set_tlsext_host_name @ 0x1240
  buf.set([0x55, 0x48, 0x89, 0xe5, 0x48, 0x89, 0xfb], 0x1240)
  buf.set([0x49, 0x89, 0xc4, 0x49, 0xff, 0xc4], 0x1250)
  writeErrorBlock(0x1260, 213)
  buf.set([0x4c, 0x89, 0xbb, 0x90, 0x00, 0x00, 0x00], 0x1280)
  X64_SNI_EPILOGUE.copy(buf, 0x1290)

  if (!options.useInterSegmentZeroSlack) {
    // Fill in-segment tail [0x1400..0x2000) with LLD 0xf4 trap fill (or corrupt bytes when testing fail-closed).
    buf.fill(options.corruptCave ? 0xaa : 0xf4, 0x1400, 0x2000)
  } else if (options.corruptCave) {
    buf[0x1700] = 0x55
  }

  // .bun payload marker at 0x3000 + shstrtab at 0x4400
  buf.write("BUNAOT01", 0x3000, "ascii")
  const shstrOff = 0x4400
  const shstr = "\0.text\0.bun\0.shstrtab\0"
  buf.write(shstr, shstrOff, "ascii")

  const writeShdr = (
    idx: number,
    nameOff: number,
    type: number,
    flags: number,
    addr: number,
    offset: number,
    size: number,
  ) => {
    const base = shoff + idx * shentsize
    buf.writeUInt32LE(nameOff, base + 0)
    buf.writeUInt32LE(type, base + 4)
    writeU64(buf, flags, base + 8)
    writeU64(buf, addr, base + 16)
    writeU64(buf, offset, base + 24)
    writeU64(buf, size, base + 32)
    writeU64(buf, 16, base + 48)
  }
  writeShdr(1, 1, 1, 0x6, 0x401000, 0x1000, textFilesz) // .text (SHF_ALLOC | SHF_EXECINSTR)
  writeShdr(2, 7, 1, 0x3, 0x603000, 0x3000, 0x400) // .bun
  writeShdr(3, 12, 3, 0x0, 0, shstrOff, Buffer.byteLength(shstr)) // .shstrtab
  return buf
}

describe("BoringSSL static anchor auto-locator", () => {
  test.skipIf(!existsSync(DARWIN_STOCK_PATH))(
    "locates SSL_write, SSL_set_tlsext_host_name, cave, and secondary BoringSSL on Darwin arm64",
    () => {
      const anchors = locateBoringSslAnchors(readFileSync(DARWIN_STOCK_PATH))
      expect(anchors.format).toBe("macho64-arm64")
      expect(anchors.sslLibString.value).toContain("boringssl/ssl/ssl_lib.cc")
      expect(anchors.sslWrite.epilogueFileOff).toBeDefined()
      expect(anchors.sslSetTlsextHostName.epilogueFileOff).toBeDefined()
      expect(anchors.cave).not.toBeNull()
      expect(anchors.cave?.availableZeroBytes ?? 0).toBeGreaterThanOrEqual(512)
      expect(anchors.secondaryBoringSsls.length).toBeGreaterThanOrEqual(1)
    },
  )

  test.skipIf(!existsSync(LINUX_STOCK_PATH))(
    "locates SSL_write, SSL_set_tlsext_host_name, epilogues, PF_X cave, and emits bpftrace uprobe script on Linux x64",
    () => {
      const anchors = locateBoringSslAnchors(readFileSync(LINUX_STOCK_PATH))
      expect(anchors.format).toBe("elf64-x86_64")
      expect(anchors.sslLibString.value).toContain("boringssl/ssl/ssl_lib.cc")
      expect(anchors.sslWrite).toEqual({
        entryFileOff: 0x1c8e3c0,
        entryVa: "0x35e33c0",
        epilogueFileOff: 0x1c8e443,
        epilogueVa: "0x35e3443",
      })
      expect(anchors.sslSetTlsextHostName).toEqual({
        entryFileOff: 0x1c72af0,
        entryVa: "0x35c7af0",
        epilogueFileOff: 0x1c72bf9,
        epilogueVa: "0x35c7bf9",
      })
      expect(anchors.cave).toEqual({
        segmentName: "PT_LOAD[8]",
        fileOffset: 0x244ce00,
        va: "0x3da1e00",
        availableZeroBytes: 512,
        fillByte: 0xf4,
      })
      expect(anchors.secondaryBoringSsls.map((s) => s.string)).toEqual([
        "upstream-voiceclient/boringssl-0.20260929.0/ssl/ssl_lib.cc",
      ])
      const snippet = formatLinuxBpftraceScript(anchors, LINUX_STOCK_PATH)
      expect(snippet).toContain(`uprobe:${LINUX_STOCK_PATH}:0x${anchors.sslWrite.entryFileOff.toString(16)}`)
      expect(snippet).toContain(
        `uprobe:${LINUX_STOCK_PATH}:0x${anchors.sslSetTlsextHostName.entryFileOff.toString(16)}`,
      )
    },
  )
})

describe("Linux x64 ELF64 TLS probe binary instrumentation (cross-platform)", () => {
  test("encodes 5-byte jmp rel32 with optional NOP padding and fails closed on >32-bit displacement", () => {
    const jmp5 = encodeX64JmpRel32(0x35e3443n, 0x3da1e00n, 5)
    expect(jmp5.length).toBe(5)
    expect(jmp5[0]).toBe(0xe9)
    expect(0x35e3443 + 5 + jmp5.readInt32LE(1)).toBe(0x3da1e00)

    const jmp8 = encodeX64JmpRel32(0x1000n, 0x2000n, 8)
    expect(jmp8.length).toBe(8)
    expect(jmp8[0]).toBe(0xe9)
    expect(0x1000 + 5 + jmp8.readInt32LE(1)).toBe(0x2000)
    expect(jmp8.subarray(5)).toEqual(Buffer.from([0x90, 0x90, 0x90]))

    expect(() => encodeX64JmpRel32(0x1000n, 0x1000n + 0x80000005n, 5)).toThrow(/signed 32-bit range/)
    expect(() => encodeX64JmpRel32(0x90000000n, 0x0n, 5)).toThrow(/signed 32-bit range/)
    expect(() => encodeX64JmpRel32(0x1000n, 0x2000n, 4)).toThrow(/>= 5/)
  })

  test("extends PF_X PT_LOAD into verified 0x00 page-alignment slack without shifting .bun and fails closed on corrupt caves", () => {
    const tmp = mkdtempSync(join(tmpdir(), "linux-probe-synthetic-"))
    try {
      const slackIn = join(tmp, "slack-in.elf")
      const slackOut = join(tmp, "slack-out.elf")
      const raw = makeSyntheticLinuxProbeElf({ useInterSegmentZeroSlack: true })
      writeFileSync(slackIn, raw)

      const built = instrumentLinuxX64TlsProbe(slackIn, slackOut, { fd: 11 })
      expect(built.anchors.cave?.extendPhdrIndex).toBe(0)
      expect(built.fd).toBe(11)

      const outBytes = readFileSync(slackOut)
      expect(outBytes.length).toBe(raw.length)
      const outElf = parseElf(outBytes)
      const outBun = findElfBunSection(outElf)
      expect(outBun.offset).toBe(0x3000)
      expect(outBytes.subarray(0x3000, 0x3008).toString("ascii")).toBe("BUNAOT01")
      expect(outElf.segments[0]?.filesz).toBe(0x2c0 + built.caveBytes)
      expect(outElf.segments[0]?.memsz).toBe(0x2c0 + built.caveBytes)

      // Verify CLI --uprobe-script and build --instrument against the Linux ELF
      const uprobeCli = Bun.spawnSync(
        [process.execPath, "tools/debug/aot-tls-probe.ts", "inspect", slackIn, "--uprobe-script"],
        { cwd: ROOT },
      )
      expect(uprobeCli.exitCode, uprobeCli.stderr.toString("utf8")).toBe(0)
      expect(uprobeCli.stdout.toString("utf8")).toContain(`uprobe:${slackIn}:0x1100`)

      const cliOut = join(tmp, "slack-cli-out.elf")
      const buildCli = Bun.spawnSync(
        [process.execPath, "tools/debug/aot-tls-probe.ts", "build", slackIn, cliOut, "--fd", "11", "--instrument"],
        { cwd: ROOT },
      )
      expect(buildCli.exitCode, buildCli.stderr.toString("utf8")).toBe(0)
      expect(readFileSync(cliOut).equals(outBytes)).toBe(true)

      // Overwrite guards: same path, symlink, and hard-link aliases refused
      const symAlias = join(tmp, "sym-alias.elf")
      const hardAlias = join(tmp, "hard-alias.elf")
      symlinkSync(slackIn, symAlias)
      linkSync(slackIn, hardAlias)
      expect(() => instrumentLinuxX64TlsProbe(slackIn, slackIn)).toThrow(/Refusing to overwrite/)
      expect(() => instrumentLinuxX64TlsProbe(slackIn, symAlias)).toThrow(/Refusing to overwrite/)
      expect(() => instrumentLinuxX64TlsProbe(slackIn, hardAlias)).toThrow(/Refusing to overwrite/)

      // Corrupt cave bytes fail closed in both Strategy A and Strategy B
      const badTrapIn = join(tmp, "bad-trap.elf")
      writeFileSync(badTrapIn, makeSyntheticLinuxProbeElf({ useInterSegmentZeroSlack: false, corruptCave: true }))
      expect(() => instrumentLinuxX64TlsProbe(badTrapIn, join(tmp, "bad-trap-out.elf"))).toThrow(/executable cave/)

      const badSlackIn = join(tmp, "bad-slack.elf")
      writeFileSync(badSlackIn, makeSyntheticLinuxProbeElf({ useInterSegmentZeroSlack: true, corruptCave: true }))
      expect(() => instrumentLinuxX64TlsProbe(badSlackIn, join(tmp, "bad-slack-out.elf"))).toThrow(/executable cave/)
    } finally {
      rmSync(tmp, { recursive: true, force: true })
    }
  })

  test.skipIf(!existsSync(LINUX_STOCK_PATH))(
    "instruments pinned 2.1.358 Linux x64 ELF with exact ABI stubs, valid .bun trailer, and zero out-of-cave mutation",
    () => {
      const tmp = mkdtempSync(join(tmpdir(), "linux-probe-pinned-"))
      try {
        const stockBytes = readFileSync(LINUX_STOCK_PATH)
        const outAuto = join(tmp, "claude.auto.probe")

        expect(instrumentLinuxX64TlsProbe).toBeDefined()
        const built = instrumentTlsProbeBinary(LINUX_STOCK_PATH, outAuto, { fd: DEFAULT_TLS_PROBE_FD })

        const writeStub = buildLinuxSslWriteStub(DEFAULT_TLS_PROBE_FD)
        const sniStub = buildLinuxSniStub(DEFAULT_TLS_PROBE_FD)
        expect(writeStub.length).toBe(138)
        expect(sniStub.length).toBe(151)
        expect(built.caveBytes).toBe(writeStub.length + sniStub.length)
        expect(built.hooks).toEqual([
          {
            name: "SSL_write.epilogue",
            fileOffset: 0x1c8e443,
            va: "0x35e3443",
            targetVa: "0x3da1e00",
          },
          {
            name: "SSL_set_tlsext_host_name.epilogue",
            fileOffset: 0x1c72bf9,
            va: "0x35c7bf9",
            targetVa: "0x3da1e8a",
          },
        ])

        // x86-64 System V ABI checks on emitted stubs: red-zone shift (-128/+128), pushfq/popfq, SYS_writev=20, exact epilogue replay
        const redZoneEnter = Buffer.from([0x48, 0x8d, 0xa4, 0x24, 0x80, 0xff, 0xff, 0xff, 0x9c])
        const redZoneExit = Buffer.from([0x9d, 0x48, 0x8d, 0xa4, 0x24, 0x80, 0x00, 0x00, 0x00])
        const sysWritevSeq = Buffer.from([0xb8, 0x14, 0x00, 0x00, 0x00, 0x0f, 0x05])
        expect(writeStub.subarray(0, redZoneEnter.length)).toEqual(redZoneEnter)
        expect(writeStub.includes(Buffer.from("SSLW", "ascii"))).toBe(true)
        expect(writeStub.includes(sysWritevSeq)).toBe(true)
        expect(writeStub.subarray(writeStub.length - X64_SSL_WRITE_EPILOGUE.length)).toEqual(X64_SSL_WRITE_EPILOGUE)
        expect(
          writeStub.subarray(
            writeStub.length - X64_SSL_WRITE_EPILOGUE.length - redZoneExit.length,
            writeStub.length - X64_SSL_WRITE_EPILOGUE.length,
          ),
        ).toEqual(redZoneExit)

        expect(sniStub.subarray(0, redZoneEnter.length)).toEqual(redZoneEnter)
        expect(sniStub.includes(Buffer.from("SSNI", "ascii"))).toBe(true)
        expect(sniStub.includes(Buffer.from([0x4c, 0x89, 0xe0, 0x48, 0xff, 0xc8]))).toBe(true) // mov %r12,%rax; dec %rax
        expect(sniStub.includes(sysWritevSeq)).toBe(true)
        expect(sniStub.subarray(sniStub.length - X64_SNI_EPILOGUE.length)).toEqual(X64_SNI_EPILOGUE)
        expect(
          sniStub.subarray(
            sniStub.length - X64_SNI_EPILOGUE.length - redZoneExit.length,
            sniStub.length - X64_SNI_EPILOGUE.length,
          ),
        ).toEqual(redZoneExit)

        const outBytes = readFileSync(outAuto)
        expect(outBytes.length).toBe(stockBytes.length)

        // Validate ELF64 headers, PF_X PT_LOAD[8] cave bounds, and intact .bun blob
        const stockElf = parseElf(stockBytes)
        const outElf = parseElf(outBytes)
        expect(outElf.segments).toEqual(stockElf.segments)
        expect(outElf.sections).toEqual(stockElf.sections)
        const hostSeg = outElf.segments[8]
        expect(hostSeg?.type).toBe(1)
        expect((hostSeg?.flags ?? 0) & 1).toBe(1)
        const caveOff = built.anchors.cave?.fileOffset ?? -1
        expect(caveOff).toBeGreaterThanOrEqual(hostSeg?.offset ?? 0)
        expect(caveOff + built.caveBytes).toBeLessThanOrEqual((hostSeg?.offset ?? 0) + (hostSeg?.filesz ?? 0))
        const stockBun = findElfBunSection(stockElf)
        const outBun = findElfBunSection(outElf)
        expect(outBun).toEqual(stockBun)
        expect(caveOff + built.caveBytes).toBeLessThan(outBun.offset)
        expect(elf64X64Backend.extractBlob(outBytes, outBun).modules.length).toBeGreaterThan(0)

        // Validate exact 5-byte jmp rel32 encodings at both hook sites
        expect(outBytes[0x1c8e443]).toBe(0xe9)
        expect(0x35e3443 + 5 + outBytes.readInt32LE(0x1c8e443 + 1)).toBe(0x3da1e00)
        expect(outBytes[0x1c72bf9]).toBe(0xe9)
        expect(0x35c7bf9 + 5 + outBytes.readInt32LE(0x1c72bf9 + 1)).toBe(0x3da1e00 + writeStub.length)
        // Early-return target 0x35c7c01 (`pop %rbx ... retq`) in SSL_set_tlsext_host_name stays intact
        expect(outBytes.subarray(0x1c72bfe, 0x1c72bfe + 12)).toEqual(X64_SNI_EPILOGUE.subarray(5))

        // Prove ZERO bytes mutated anywhere outside the two 5-byte hook sites and the 289-byte cave
        const restored = Buffer.from(outBytes)
        stockBytes.subarray(0x1c8e443, 0x1c8e443 + 5).copy(restored, 0x1c8e443)
        stockBytes.subarray(0x1c72bf9, 0x1c72bf9 + 5).copy(restored, 0x1c72bf9)
        stockBytes.subarray(caveOff, caveOff + built.caveBytes).copy(restored, caveOff)
        expect(restored.equals(stockBytes)).toBe(true)
      } finally {
        rmSync(tmp, { recursive: true, force: true })
      }
    },
    30000,
  )
})

describe.skipIf(!CAN_RUN_DARWIN)("Darwin arm64 live SSL_write + SNI runtime probe", () => {
  let workDir = ""
  let claudeProbe = ""
  let bunConnectProbe = ""
  let certPath = ""
  let keyPath = ""
  let server: ReturnType<typeof Bun.serve> | null = null

  beforeAll(() => {
    workDir = mkdtempSync(join(tmpdir(), "aot-tls-probe-test-"))
    claudeProbe = join(workDir, "claude.tls-probe")
    const built = buildDarwinTlsProbeBinary(DARWIN_PATCHED_PATH, claudeProbe)
    expect(built.hooks).toHaveLength(2)

    // Generate temporary self-signed cert valid for localhost and 127.0.0.1
    keyPath = join(workDir, "server.key")
    certPath = join(workDir, "server.crt")
    const gen = Bun.spawnSync([
      "openssl",
      "req",
      "-x509",
      "-newkey",
      "ec",
      "-pkeyopt",
      "ec_paramgen_curve:prime256v1",
      "-keyout",
      keyPath,
      "-out",
      certPath,
      "-days",
      "1",
      "-nodes",
      "-subj",
      "/CN=localhost",
      "-addext",
      "subjectAltName=DNS:localhost,IP:127.0.0.1",
    ])
    expect(gen.exitCode, gen.stderr.toString("utf8")).toBe(0)

    // Build embedded Bun.connect({ tls }) variant with SNI + diagnostics_channel check
    const stockBytes = readFileSync(DARWIN_STOCK_PATH)
    const parsedMacho = macho64Arm64Backend.parse(stockBytes)
    const bunSection = macho64Arm64Backend.findBunSection(parsedMacho)
    const pristineBlob = macho64Arm64Backend.extractBlob(stockBytes, bunSection)
    const headerOnlyEdits = selectTargetEdits(darwinTarget, true)
    const preloadSrc = `
import { subscribe } from "node:diagnostics_channel";
let dcEvents = 0;
for (const ch of ["undici:request:create", "undici:client:beforeConnect", "http.client.request.start", "net.client.socket"]) {
  subscribe(ch, () => { dcEvents++; });
}
const port = Number(process.env.PROBE_TLS_PORT);
await new Promise((resolveDone, rejectDone) => {
  let received = "";
  Bun.connect({
    hostname: "127.0.0.1",
    port,
    tls: { servername: "audit-sni.local", rejectUnauthorized: false },
    socket: {
      open(socket) {
        socket.write("GET /bun-connect-sni-proof HTTP/1.1\\r\\nHost: audit-sni.local\\r\\nX-Probe: bypass-dc\\r\\nConnection: close\\r\\n\\r\\n");
      },
      data(_socket, data) {
        received += new TextDecoder().decode(data);
      },
      close() {
        process.stdout.write(JSON.stringify({ dcEvents, head: received.split("\\r\\n")[0] }) + "\\n");
        resolveDone();
      },
      error(_socket, err) {
        rejectDone(err);
      },
    },
  });
});
process.exit(0);
`
    const patchedBlob = buildPatchedBlob(
      pristineBlob,
      Buffer.from(preloadSrc, "utf8"),
      "/$bunfs/root/__tls_sni_bunconnect_probe.js",
      headerOnlyEdits,
      darwinTarget.aot.fileOffset,
      Buffer.from(darwinTarget.aot.magic, "ascii"),
    )
    const rewritten = macho64Arm64Backend.rewrite(stockBytes, parsedMacho, bunSection, patchedBlob.newBlob)
    const rawBunConnect = join(workDir, "claude.bunconnect.raw")
    writeFileSync(rawBunConnect, rewritten.out, { mode: 0o755 })
    bunConnectProbe = join(workDir, "claude.bunconnect.tls-probe")
    buildDarwinTlsProbeBinary(rawBunConnect, bunConnectProbe)

    server = Bun.serve({
      hostname: "127.0.0.1",
      port: 0,
      tls: { key: readFileSync(keyPath), cert: readFileSync(certPath) },
      async fetch(req) {
        const url = new URL(req.url)
        await req.text()
        if (url.pathname.startsWith("/v1/messages")) {
          const sse = [
            'event: message_start\ndata: {"type":"message_start","message":{"id":"msg_tls_1","type":"message","role":"assistant","content":[],"model":"claude-sonnet-4-6","stop_reason":null,"stop_sequence":null,"usage":{"input_tokens":10,"output_tokens":1}}}\n\n',
            'event: content_block_start\ndata: {"type":"content_block_start","index":0,"content_block":{"type":"text","text":""}}\n\n',
            'event: content_block_delta\ndata: {"type":"content_block_delta","index":0,"delta":{"type":"text_delta","text":"TLS_SNI_OK"}}\n\n',
            'event: content_block_stop\ndata: {"type":"content_block_stop","index":0}\n\n',
            'event: message_delta\ndata: {"type":"message_delta","delta":{"stop_reason":"end_turn","stop_sequence":null},"usage":{"output_tokens":3}}\n\n',
            'event: message_stop\ndata: {"type":"message_stop"}\n\n',
          ].join("")
          return new Response(sse, { status: 200, headers: { "content-type": "text/event-stream" } })
        }
        return new Response("ok-sni-proof", { status: 200, headers: { "content-type": "text/plain" } })
      },
    })
  }, 60000)

  afterAll(() => {
    server?.stop(true)
    if (workDir) rmSync(workDir, { recursive: true, force: true })
  })

  test("exits cleanly on real HTTPS traffic when FD 9 is not open (exercises both hooks with EBADF)", async () => {
    const cfgDir = join(workDir, "cfg-nofd")
    const projDir = join(workDir, "proj-nofd")
    mkdirSync(cfgDir, { recursive: true })
    mkdirSync(projDir, { recursive: true })
    const res = await runAsyncWithOptionalFd(
      claudeProbe,
      ["-p", "Reply TLS_SNI_OK", "--no-session-persistence", "--output-format", "text"],
      {
        cwd: projDir,
        env: {
          HOME: cfgDir,
          PATH: process.env.PATH || "/usr/bin:/bin",
          CLAUDE_CONFIG_DIR: cfgDir,
          ANTHROPIC_BASE_URL: `https://localhost:${server?.port}`,
          ANTHROPIC_API_KEY: "sk-ant-test-nofd-canary",
          NODE_EXTRA_CA_CERTS: certPath,
        },
        timeoutMs: 30000,
      },
    )
    expect(res.exitCode, res.stderr).toBe(0)
    expect(res.stdout).toContain("TLS_SNI_OK")
  }, 40000)

  test("captures correlated SNI ('localhost') and redacted /v1/messages plaintext on real patched claude over HTTPS", async () => {
    const cfgDir = join(workDir, "cfg")
    const projDir = join(workDir, "proj")
    mkdirSync(cfgDir, { recursive: true })
    mkdirSync(projDir, { recursive: true })
    const capturePath = join(workDir, "capture-claude.bin")

    const res = await runAsyncWithOptionalFd(
      claudeProbe,
      ["-p", "Reply TLS_SNI_OK", "--no-session-persistence", "--output-format", "text"],
      {
        cwd: projDir,
        env: {
          HOME: cfgDir,
          PATH: process.env.PATH || "/usr/bin:/bin",
          CLAUDE_CONFIG_DIR: cfgDir,
          ANTHROPIC_BASE_URL: `https://localhost:${server?.port}`,
          ANTHROPIC_API_KEY: "sk-ant-test-redaction-canary-777",
          NODE_EXTRA_CA_CERTS: certPath,
        },
        capturePath,
        timeoutMs: 30000,
      },
    )
    expect(res.exitCode, res.stderr).toBe(0)

    const records = parseTlsProbeCapture(readFileSync(capturePath))
    const summary = summarizeTlsCapture(records)
    expect(summary.distinctSnis).toContain("localhost")
    const localConn = summary.connections.find((c) => c.sni === "localhost")
    expect(localConn).toBeDefined()
    expect(localConn?.protocol).toBe("http/1.x")
    const msgReq = localConn?.requests.find((r) => r.method === "POST" && r.path.startsWith("/v1/messages"))
    expect(msgReq).toBeDefined()
    expect(msgReq?.headers["x-api-key"]).toBe("<REDACTED>")
    expect(localConn?.rawPreview).not.toContain("sk-ant-test-redaction-canary-777")
  }, 40000)

  test("captures custom SNI and plaintext for Bun.connect({ tls }) even when diagnostics_channel fires 0 events", async () => {
    const capturePath = join(workDir, "capture-bunconnect.bin")
    const res = await runAsyncWithOptionalFd(bunConnectProbe, ["--version"], {
      env: {
        PATH: process.env.PATH || "/usr/bin:/bin",
        PROBE_TLS_PORT: String(server?.port),
      },
      capturePath,
      timeoutMs: 15000,
    })
    expect(res.exitCode, res.stderr).toBe(0)
    const parsedOut = JSON.parse(res.stdout.trim()) as { dcEvents: number; head: string }
    expect(parsedOut.dcEvents).toBe(0)
    expect(parsedOut.head).toBe("HTTP/1.1 200 OK")

    const records = parseTlsProbeCapture(readFileSync(capturePath))
    const summary = summarizeTlsCapture(records)
    expect(summary.distinctSnis).toEqual(["audit-sni.local"])
    expect(summary.connections).toHaveLength(1)
    expect(summary.connections[0].sni).toBe("audit-sni.local")
    expect(summary.connections[0].requests[0]?.method).toBe("GET")
    expect(summary.connections[0].requests[0]?.path).toBe("/bun-connect-sni-proof")
  }, 30000)
})

describe.skipIf(!CAN_RUN_LINUX)("Linux x64 live SSL_write + SNI runtime probe", () => {
  let workDir = ""
  let claudeProbe = ""
  let bunConnectProbe = ""
  let certPath = ""
  let keyPath = ""
  let server: ReturnType<typeof Bun.serve> | null = null

  beforeAll(() => {
    workDir = mkdtempSync(join(tmpdir(), "aot-tls-probe-linux-test-"))
    claudeProbe = join(workDir, "claude.tls-probe")
    const built = instrumentLinuxX64TlsProbe(LINUX_PATCHED_PATH, claudeProbe)
    expect(built.hooks).toHaveLength(2)

    keyPath = join(workDir, "server.key")
    certPath = join(workDir, "server.crt")
    const gen = Bun.spawnSync([
      "openssl",
      "req",
      "-x509",
      "-newkey",
      "ec",
      "-pkeyopt",
      "ec_paramgen_curve:prime256v1",
      "-keyout",
      keyPath,
      "-out",
      certPath,
      "-days",
      "1",
      "-nodes",
      "-subj",
      "/CN=localhost",
      "-addext",
      "subjectAltName=DNS:localhost,IP:127.0.0.1",
    ])
    expect(gen.exitCode, gen.stderr.toString("utf8")).toBe(0)

    const stockBytes = readFileSync(LINUX_STOCK_PATH)
    const parsedElf = elf64X64Backend.parse(stockBytes)
    const bunSection = elf64X64Backend.findBunSection(parsedElf)
    const pristineBlob = elf64X64Backend.extractBlob(stockBytes, bunSection)
    const headerOnlyEdits = selectTargetEdits(linuxTarget, true)
    const preloadSrc = `
import { subscribe } from "node:diagnostics_channel";
let dcEvents = 0;
for (const ch of ["undici:request:create", "undici:client:beforeConnect", "http.client.request.start", "net.client.socket"]) {
  subscribe(ch, () => { dcEvents++; });
}
const port = Number(process.env.PROBE_TLS_PORT);
await new Promise((resolveDone, rejectDone) => {
  let received = "";
  Bun.connect({
    hostname: "127.0.0.1",
    port,
    tls: { servername: "audit-sni.local", rejectUnauthorized: false },
    socket: {
      open(socket) {
        socket.write("GET /bun-connect-sni-proof HTTP/1.1\\r\\nHost: audit-sni.local\\r\\nX-Probe: bypass-dc\\r\\nConnection: close\\r\\n\\r\\n");
      },
      data(_socket, data) {
        received += new TextDecoder().decode(data);
      },
      close() {
        process.stdout.write(JSON.stringify({ dcEvents, head: received.split("\\r\\n")[0] }) + "\\n");
        resolveDone();
      },
      error(_socket, err) {
        rejectDone(err);
      },
    },
  });
});
process.exit(0);
`
    const patchedBlob = buildPatchedBlob(
      pristineBlob,
      Buffer.from(preloadSrc, "utf8"),
      "/$bunfs/root/__tls_sni_bunconnect_probe.js",
      headerOnlyEdits,
      linuxTarget.aot.fileOffset,
      Buffer.from(linuxTarget.aot.magic, "ascii"),
    )
    const rewritten = elf64X64Backend.rewrite(stockBytes, parsedElf, bunSection, patchedBlob.newBlob)
    const rawBunConnect = join(workDir, "claude.bunconnect.raw")
    writeFileSync(rawBunConnect, rewritten.out, { mode: 0o755 })
    bunConnectProbe = join(workDir, "claude.bunconnect.tls-probe")
    instrumentLinuxX64TlsProbe(rawBunConnect, bunConnectProbe)

    server = Bun.serve({
      hostname: "127.0.0.1",
      port: 0,
      tls: { key: readFileSync(keyPath), cert: readFileSync(certPath) },
      async fetch(req) {
        const url = new URL(req.url)
        await req.text()
        if (url.pathname.startsWith("/v1/messages")) {
          const sse = [
            'event: message_start\ndata: {"type":"message_start","message":{"id":"msg_tls_1","type":"message","role":"assistant","content":[],"model":"claude-sonnet-4-6","stop_reason":null,"stop_sequence":null,"usage":{"input_tokens":10,"output_tokens":1}}}\n\n',
            'event: content_block_start\ndata: {"type":"content_block_start","index":0,"content_block":{"type":"text","text":""}}\n\n',
            'event: content_block_delta\ndata: {"type":"content_block_delta","index":0,"delta":{"type":"text_delta","text":"TLS_SNI_OK"}}\n\n',
            'event: content_block_stop\ndata: {"type":"content_block_stop","index":0}\n\n',
            'event: message_delta\ndata: {"type":"message_delta","delta":{"stop_reason":"end_turn","stop_sequence":null},"usage":{"output_tokens":3}}\n\n',
            'event: message_stop\ndata: {"type":"message_stop"}\n\n',
          ].join("")
          return new Response(sse, { status: 200, headers: { "content-type": "text/event-stream" } })
        }
        return new Response("ok-sni-proof", { status: 200, headers: { "content-type": "text/plain" } })
      },
    })
  }, 60000)

  afterAll(() => {
    server?.stop(true)
    if (workDir) rmSync(workDir, { recursive: true, force: true })
  })

  test("exits cleanly on real HTTPS traffic when FD 9 is not open (exercises both x86_64 hooks with EBADF)", async () => {
    const cfgDir = join(workDir, "cfg-nofd")
    const projDir = join(workDir, "proj-nofd")
    mkdirSync(cfgDir, { recursive: true })
    mkdirSync(projDir, { recursive: true })
    const res = await runAsyncWithOptionalFd(
      claudeProbe,
      ["-p", "Reply TLS_SNI_OK", "--no-session-persistence", "--output-format", "text"],
      {
        cwd: projDir,
        env: {
          HOME: cfgDir,
          PATH: process.env.PATH || "/usr/bin:/bin",
          CLAUDE_CONFIG_DIR: cfgDir,
          ANTHROPIC_BASE_URL: `https://localhost:${server?.port}`,
          ANTHROPIC_API_KEY: "sk-ant-test-nofd-canary",
          NODE_EXTRA_CA_CERTS: certPath,
          NO_PROXY: "127.0.0.1,localhost",
        },
        timeoutMs: 30000,
      },
    )
    expect(res.exitCode, res.stderr).toBe(0)
    expect(res.stdout).toContain("TLS_SNI_OK")
  }, 40000)

  test("captures correlated SNI ('localhost') and redacted /v1/messages plaintext on real patched Linux claude over HTTPS", async () => {
    const cfgDir = join(workDir, "cfg")
    const projDir = join(workDir, "proj")
    mkdirSync(cfgDir, { recursive: true })
    mkdirSync(projDir, { recursive: true })
    const capturePath = join(workDir, "capture-claude.bin")

    const res = await runAsyncWithOptionalFd(
      claudeProbe,
      ["-p", "Reply TLS_SNI_OK", "--no-session-persistence", "--output-format", "text"],
      {
        cwd: projDir,
        env: {
          HOME: cfgDir,
          PATH: process.env.PATH || "/usr/bin:/bin",
          CLAUDE_CONFIG_DIR: cfgDir,
          ANTHROPIC_BASE_URL: `https://localhost:${server?.port}`,
          ANTHROPIC_API_KEY: "sk-ant-test-redaction-canary-777",
          NODE_EXTRA_CA_CERTS: certPath,
          NO_PROXY: "127.0.0.1,localhost",
        },
        capturePath,
        timeoutMs: 30000,
      },
    )
    expect(res.exitCode, res.stderr).toBe(0)

    const records = parseTlsProbeCapture(readFileSync(capturePath))
    const summary = summarizeTlsCapture(records)
    expect(summary.distinctSnis).toContain("localhost")
    const localConn = summary.connections.find((c) => c.sni === "localhost")
    expect(localConn).toBeDefined()
    expect(localConn?.protocol).toBe("http/1.x")
    const msgReq = localConn?.requests.find((r) => r.method === "POST" && r.path.startsWith("/v1/messages"))
    expect(msgReq).toBeDefined()
    expect(msgReq?.headers["x-api-key"]).toBe("<REDACTED>")
    expect(localConn?.rawPreview).not.toContain("sk-ant-test-redaction-canary-777")
  }, 40000)

  test("captures custom SNI and plaintext for Bun.connect({ tls }) on Linux x64 even when diagnostics_channel fires 0 events", async () => {
    const capturePath = join(workDir, "capture-bunconnect.bin")
    const res = await runAsyncWithOptionalFd(bunConnectProbe, ["--version"], {
      env: {
        PATH: process.env.PATH || "/usr/bin:/bin",
        PROBE_TLS_PORT: String(server?.port),
      },
      capturePath,
      timeoutMs: 15000,
    })
    expect(res.exitCode, res.stderr).toBe(0)
    const parsedOut = JSON.parse(res.stdout.trim()) as { dcEvents: number; head: string }
    expect(parsedOut.dcEvents).toBe(0)
    expect(parsedOut.head).toBe("HTTP/1.1 200 OK")

    const records = parseTlsProbeCapture(readFileSync(capturePath))
    const summary = summarizeTlsCapture(records)
    expect(summary.distinctSnis).toEqual(["audit-sni.local"])
    expect(summary.connections).toHaveLength(1)
    expect(summary.connections[0].sni).toBe("audit-sni.local")
    expect(summary.connections[0].requests[0]?.method).toBe("GET")
    expect(summary.connections[0].requests[0]?.path).toBe("/bun-connect-sni-proof")
  }, 30000)
})
