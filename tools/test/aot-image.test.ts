import { expect, test } from "bun:test"
import { mkdtempSync, rmSync } from "node:fs"
import { resolve } from "node:path"
import { parseHeader, parseImage } from "../debug/aot/image"
import { report } from "../debug/aot-image"
import { stock } from "../patch/aot-linux"

const root = resolve(import.meta.dir, "../..")
const fixture = Bun.file(resolve(root, stock))
const canary = resolve(root, "staging/bun-loader/check/dec12-bun")
const stockTest = test.skipIf(!(await fixture.exists()))

stockTest(
  "stock format 6 maps the independently observed recorder calls",
  async () => {
    const result = report(Buffer.from(await fixture.arrayBuffer()))
    expect(result.header).toMatchObject({
      formatVersion: 6,
      base: 0x51ca000,
      codeBase: 0x89d2000,
      counts: { functions: 308127, maxRegExpOutputSize: 150 },
      options: { omitsFunctionSource: 1 },
    })
    expect(Object.keys(result.header.sections)).toHaveLength(28)
    expect(result.totals).toMatchObject({ markedSlots: 515, sites: 3648792, inlineFrames: 382881 })
    expect(result.related.map((b) => [b.index, b.functionId, b.start, b.end])).toEqual([
      [15603, 39251, "0x9586390", "0x95863ba"],
      [15604, 476744, "0x95863ba", "0x9586a70"],
    ])
    expect(result.coverage).toEqual([
      { target: "0x9586390", calls: 49, callers: 44, exact: 49, preceding: 0 },
      { target: "0x95863ba", calls: 5, callers: 4, exact: 1, preceding: 4 },
    ])
    expect(result.calls.filter((c) => c.match === "preceding").map((c) => c.pc)).toEqual([
      "0x95863a8",
      "0x9e6822c",
      "0x9e68f01",
      "0xc71de3e",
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
    const { base, sections } = parseHeader(file)
    expect(() => parseHeader(file.subarray(0, 0x120ea000))).toThrow()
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
      [sections.FunctionStarts.fileOffset + 4 * Math.ceil(308128 / 2), "wide start"],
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
