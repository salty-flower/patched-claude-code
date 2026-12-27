import { expect, test } from "bun:test"
import { mkdtempSync, rmSync } from "node:fs"
import { resolve } from "node:path"
import historical from "../../aot/targets/2.1.347/linux-x64.json"
import baseline from "../../docs/records/2026-12-26-aot-seam-baseline-2.1.358-linux-x64.json"
import { parseHeader, parseImage } from "../debug/aot/image"
import { report } from "../debug/aot-image"

const root = resolve(import.meta.dir, "../..")
const fixture = Bun.file(resolve(root, "staging", baseline.version, "platform-merge", baseline.platform, "claude"))
const canary = resolve(root, "staging/bun-loader/check/dec12-bun")
const stockTest = test.skipIf(!(await fixture.exists()))

stockTest(
  "stock format 6 maps the independently observed recorder calls",
  async () => {
    const result = report(Buffer.from(await fixture.arrayBuffer()))
    expect(result.header).toMatchObject({
      formatVersion: 6,
      base: 0x51e0000,
      codeBase: 0x8d94000,
      counts: { functions: 326311, maxRegExpOutputSize: 150 },
      options: { omitsFunctionSource: 1 },
    })
    expect(Object.keys(result.header.sections)).toHaveLength(28)
    expect(result.totals).toMatchObject({ markedSlots: 522, sites: 3863150, inlineFrames: 405596 })
    expect(result.related.map((b) => [b.index, b.functionId, b.start, b.end])).toEqual([
      [15275, 41323, "0x994b9a6", "0x994b9d0"],
      [15276, 504811, "0x994b9d0", "0x994c07e"],
    ])
    expect(result.coverage).toEqual([
      { target: "0x994b9a6", calls: 49, callers: 45, exact: 49, preceding: 0 },
      { target: "0x994b9d0", calls: 5, callers: 4, exact: 1, preceding: 4 },
    ])
    expect(result.calls.filter((c) => c.match === "preceding").map((c) => c.pc)).toEqual([
      "0x994b9be",
      "0xa4430f5",
      "0xa443dae",
      "0xcf0ddbd",
    ])
    expect(result.closures).toEqual([])
    expect(result.methods).toEqual([])
  },
  30000,
)

stockTest(
  "reject damaged ELF, header, program directory, grouped starts and prefix streams",
  async () => {
    const file = Buffer.from(await fixture.arrayBuffer())
    const { base, sections, counts } = parseHeader(file)
    expect(() => parseHeader(file.subarray(0, sections.SideTables.fileOffset))).toThrow()
    for (const [offset, error] of [
      [0, "magic"],
      [8, "stamp"],
      [16, "identity"],
      [32, "size"],
      [56, "mapping"],
      [72, "format"],
      [112, "Functions"],
      [124, "FunctionStarts"],
      [336, "counts"],
      [344, "code ranges"],
    ] as const) {
      const original = file.readUInt32LE(base + offset)
      file.writeUInt32LE(0xffffffff, base + offset)
      expect(() => parseHeader(file)).toThrow(error)
      file.writeUInt32LE(original, base + offset)
    }
    for (const [offset, error] of [
      [sections.ProgramTables.fileOffset + 68, "types"],
      [sections.FunctionStarts.fileOffset + 4 * Math.ceil((counts.functions + 1) / 2), "wide start"],
      [sections.SideTables.fileOffset, "prefix directory"],
    ] as const) {
      const original = file.readUInt32LE(offset)
      file.writeUInt32LE(0xffffffff, offset)
      expect(() => parseImage(file)).toThrow(error)
      file.writeUInt32LE(original, offset)
    }
  },
  15000,
)

test.skipIf(!(await Bun.file(canary).exists()) || process.platform !== "linux" || process.arch !== "x64")(
  "December 12 compiler emits a module and recursive countdown with a self-call",
  async () => {
    const compiler = await Bun.file(canary).arrayBuffer()
    expect(new Bun.CryptoHasher("sha256").update(compiler).digest("hex")).toBe(
      "3d5bd9126b4b613826a76f7b18778846f6fd510944ece9afe7aaaa14d967147f",
    )
    const cwd = mkdtempSync(resolve(root, "staging/aot-image-"))
    try {
      await Bun.write(
        resolve(cwd, "oracle.js"),
        "function countdown(n) { if (n <= 0) return 0; console.log(n); return 1 + countdown(n - 1) }\nconsole.log(countdown(Number(process.argv[2])))\n",
      )
      const compiled = Bun.spawnSync([canary, "compile", "--outfile", "oracle", "oracle.js"], { cwd })
      expect(compiled.exitCode, compiled.stderr.toString()).toBe(0)
      const file = Buffer.from(await Bun.file(resolve(cwd, "oracle")).arrayBuffer())
      expect(() => parseImage(file)).toThrow("identity")
      const image = parseImage(file, "canary")
      expect(image.header.counts.functions).toBe(2)
      const module = image.body(0),
        fn = image.body(1)
      expect(fn.name).toBe("countdown")
      expect(module.end).toBe(fn.start)
      expect(image.locate(module.start - 1)).toBeNull()
      expect(image.locate(fn.start)).toBe(1)
      expect(image.locate(fn.end)).toBeNull()
      expect(fn.inline).toEqual([{ functionId: fn.functionId, parent: 0, tail: false, construct: false, site: 1 }])
      // Independently read the E8 instructions identified by objdump in the
      // module and recursive body. Neither offset comes from the site stream.
      function target(start: number, delta: number) {
        const pc = start + delta
        expect(file[pc]).toBe(0xe8)
        return pc + 5 + file.readInt32LE(pc + 1)
      }
      expect(target(module.start, 138)).toBe(fn.start)
      expect(target(fn.start, 244)).toBe(fn.start)
      expect(module.sites.map((s) => s.returnOffset)).toEqual([62, 95, 123, 143, 187])
      expect(fn.sites.map((s) => [s.returnOffset, s.inlineFrame])).toEqual([
        [118, 0],
        [227, 1],
        [249, 1],
      ])
      expect(fn.prologue).toEqual([{ call: 276, resume: 32 }])
      // The module has a closure entry. Both calls to countdown are direct.
      expect([...image.closures()].map((c) => c.entry)).toEqual([module.start])
      const stream = image.header.sections.SideTables.fileOffset + fn.sideOffset
      file.fill(0xff, stream, stream + 3)
      expect(() => parseImage(file, "canary").body(1)).toThrow()
    } finally {
      rmSync(cwd, { recursive: true, force: true })
    }
  },
  15000,
)

stockTest(
  "analytics sample and pending allocations agree with exact stock call sites",
  async () => {
    const result = report(Buffer.from(await fixture.arrayBuffer()), true)
    expect(result.coverage).toEqual([
      { target: "0x9129a4c", calls: 3620, callers: 2303, exact: 3620, preceding: 0 },
      { target: "0x9129b24", calls: 176, callers: 107, exact: 176, preceding: 0 },
    ])
    const queue = result.calls.filter((c) => c.pending)
    expect(queue.filter((c) => c.siteFunctionId === 6710 && c.pending?.flag === 6)).toHaveLength(175)
    expect(queue.filter((c) => c.sites?.[0].inlineFrame === 0).map((c) => c.pc)).toEqual(["0x9129ade", "0x932d66f"])
    expect(queue.find((c) => c.pending?.flag === 7)).toMatchObject({
      functionId: 501319,
      pc: "0x932d66f",
      pending: { call: "0x932d653" },
    })
    // Keep a per-call regression fingerprint for the entire synchronous wrapper,
    // including the owning inline frame and the physical caller bounds.
    const rows = result.calls
      .filter((c) => c.target === "0x9129a4c")
      .map((c) => [c.pc, c.index, c.functionId, c.siteFunctionId, c.start, c.end])
    expect(new Bun.CryptoHasher("sha256").update(JSON.stringify(rows)).digest("hex")).toBe(
      "a9191e7fa4aa1a6bdb75b654180ca6f42d3c62edfa8a035410092a2e458a127c",
    )
    expect(rows[2400]).toEqual(["0xf0d3a58", 215311, 521629, 6727, "0xf0d258e", "0xf0d405c"])
  },
  30000,
)

const oldFixture = Bun.file(resolve(root, historical.stock.path))
test.skipIf(!(await oldFixture.exists()))(
  "2.1.347 archived analytics sample and pending allocations agree with exact stock call sites",
  async () => {
    const result = report(Buffer.from(await oldFixture.arrayBuffer()), true)
    expect(result.coverage).toEqual([
      { target: "0x8e68732", calls: 3580, callers: 2271, exact: 3580, preceding: 0 },
      { target: "0x8e6880a", calls: 181, callers: 104, exact: 181, preceding: 0 },
    ])
    const queue = result.calls.filter((c) => c.pending)
    expect(queue.filter((c) => c.siteFunctionId === 6538 && c.pending?.flag === 6)).toHaveLength(180)
    expect(queue.filter((c) => c.sites?.[0].inlineFrame === 0).map((c) => c.pc)).toEqual(["0x8e687c4", "0x8f5ce49"])
    expect(queue.find((c) => c.pending?.flag === 7)).toMatchObject({
      functionId: 473386,
      pc: "0x8f5ce49",
      pending: { call: "0x8f5ce2d" },
    })
    const calls = new Map(result.calls.map((c) => [c.pc, c]))
    const rows = (await Bun.file(resolve(root, "docs/records/2026-12-17-aot-analytics.tsv")).text())
      .trim()
      .split("\n")
      .slice(1)
    expect(new Set(rows.map((row) => row.split("\t")[0])).size).toBe(52)
    for (const row of rows) {
      const [pc, , , call, index, id, owner, start, end] = row.split("\t")
      expect(Number.parseInt(pc, 16)).toBe(Number.parseInt(call, 16) + 5)
      expect(calls.get(`0x${call}`)).toMatchObject({
        target: "0x8e68732",
        match: "exact",
        index: Number(index),
        functionId: Number(id),
        siteFunctionId: Number(owner),
        start: `0x${start}`,
        end: `0x${end}`,
      })
    }
  },
  30000,
)
