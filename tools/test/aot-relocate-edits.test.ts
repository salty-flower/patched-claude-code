import { expect, test } from "bun:test"
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { parseReceiptEdits, relocateEdits, searchEditPatterns } from "../debug/aot/relocate"
import { formatRelocationSummary, parseRelocateCliArgs, runRelocateCli } from "../debug/aot-relocate-edits"
import { inputHash, stock } from "../patch/aot-linux"

const root = resolve(import.meta.dir, "../..")
const stockPath = resolve(root, stock)
const hasStock = await Bun.file(stockPath).exists()
const stockTest = test.skipIf(!hasStock)

test("parseRelocateCliArgs validates required options and max-matches bounds", () => {
  expect(parseRelocateCliArgs(["--help"])).toMatchObject({ help: true })
  expect(() => parseRelocateCliArgs([])).toThrow("--stock is required")
  expect(() => parseRelocateCliArgs(["--stock", "a.elf"])).toThrow("--edits is required")
  expect(() => parseRelocateCliArgs(["--stock", "a.elf", "--edits", "r.json"])).toThrow("--expected-sha256 is required")
  expect(() => parseRelocateCliArgs(["--stock", "a.elf", "--edits", "r.json", "--expected-sha256", "xyz"])).toThrow(
    "invalid expected SHA-256",
  )
  expect(() =>
    parseRelocateCliArgs([
      "--stock",
      "a.elf",
      "--edits",
      "r.json",
      "--expected-sha256",
      "a".repeat(64),
      "--max-matches",
      "0",
    ]),
  ).toThrow("--max-matches must be an integer 1..64")
  expect(() =>
    parseRelocateCliArgs([
      "--stock",
      "a.elf",
      "--edits",
      "r.json",
      "--expected-sha256",
      "a".repeat(64),
      "--max-matches",
      "65",
    ]),
  ).toThrow("--max-matches must be an integer 1..64")
  expect(() =>
    parseRelocateCliArgs([
      "--stock",
      "a.elf",
      "--edits",
      "r.json",
      "--expected-sha256",
      "a".repeat(64),
      "--max-matches",
      "1.5",
    ]),
  ).toThrow("--max-matches must be an integer 1..64")
  expect(() =>
    parseRelocateCliArgs(["--stock", "a.elf", "--edits", "r.json", "--expected-sha256", "a".repeat(64), "--bogus"]),
  ).toThrow("unknown option")
  expect(() =>
    parseRelocateCliArgs(["--stock", "a.elf", "--edits", "r.json", "--expected-sha256", "a".repeat(64), "extra"]),
  ).toThrow("unexpected positional argument")
  expect(
    parseRelocateCliArgs([
      "--stock",
      "a.elf",
      "--edits",
      "r.json",
      "--expected-sha256",
      "b".repeat(64),
      "--max-matches",
      "3",
      "--output",
      "out.json",
      "--summary",
    ]),
  ).toMatchObject({
    stockPath: "a.elf",
    editsPath: "r.json",
    expectedSha256: "b".repeat(64),
    maxMatches: 3,
    outputPath: "out.json",
    summary: true,
  })
})

test("searchEditPatterns finds unique, multiple, missing and shared patterns deterministically", () => {
  const file = Buffer.concat([
    Buffer.from("00deadbeef", "hex"),
    Buffer.from("aabbccddaabbccdd", "hex"),
    Buffer.from("11223344", "hex"),
  ])
  const result = searchEditPatterns(
    file,
    [
      { name: "z.missing", original: "ffffffff" },
      { name: "a.unique", original: "deadbeef", fileOffset: 1 },
      { name: "b.multiple", original: "aabbccdd" },
      { name: "c.shared1", original: "11223344" },
      { name: "d.shared2", original: "11223344" },
    ],
    8,
  )
  expect(result.summary).toEqual({ total: 5, unique: 3, multiple: 1, missing: 1, uniquePatterns: 4 })
  expect(result.edits.map((edit) => edit.name)).toEqual([
    "a.unique",
    "b.multiple",
    "c.shared1",
    "d.shared2",
    "z.missing",
  ])
  expect(result.edits[0]).toEqual({
    name: "a.unique",
    originalBytes: 4,
    previousFileOffset: "0x1",
    status: "unique",
    matchCount: 1,
    matches: ["0x1"],
    truncated: false,
  })
  expect(result.edits[1]).toEqual({
    name: "b.multiple",
    originalBytes: 4,
    previousFileOffset: null,
    status: "multiple",
    matchCount: 2,
    matches: ["0x5", "0x9"],
    truncated: false,
  })
  expect(result.edits[2]).toMatchObject({ name: "c.shared1", status: "unique", matches: ["0xd"] })
  expect(result.edits[4]).toMatchObject({ name: "z.missing", status: "missing", matchCount: 0, matches: [] })
  const limited = searchEditPatterns(file, [{ name: "b.multiple", original: "aabbccdd" }], 1)
  expect(limited.edits[0]).toEqual({
    name: "b.multiple",
    originalBytes: 4,
    previousFileOffset: null,
    status: "multiple",
    matchCount: null,
    matches: ["0x5"],
    truncated: true,
  })
  expect(() => searchEditPatterns(file, [{ name: "bad", original: "zz" }])).toThrow("invalid hex for bad")
})

test("parseReceiptEdits validates entries and rejects duplicate names", () => {
  const parsed = parseReceiptEdits({
    aotEdits: [
      { name: "one", fileOffset: 1, original: "aa", patched: "bb" },
      { name: "two", original: "cc" },
    ],
  })
  expect(parsed).toEqual([
    { name: "one", fileOffset: 1, original: "aa" },
    { name: "two", fileOffset: undefined, original: "cc" },
  ])
  expect(() => parseReceiptEdits({})).toThrow("aotEdits must be an array")
  expect(() =>
    parseReceiptEdits({
      aotEdits: [
        { name: "one", original: "aa" },
        { name: "one", original: "cc" },
      ],
    }),
  ).toThrow("duplicate receipt edit name: one")
  expect(() => parseReceiptEdits({ aotEdits: [{ name: "one", original: "aa", fileOffset: "x" }] })).toThrow(
    "receipt edit offset is invalid",
  )
})

stockTest("relocateEdits scans pinned edit bytes and formats a deterministic report", () => {
  const file = readFileSync(stockPath)
  const report = relocateEdits(
    file,
    [
      {
        name: "unique.trim_guard",
        fileOffset: 0xb01af3b,
        original: "4d8b8550eed6ff4c89442448498bbde0f2d6ff48897c2440",
      },
      { name: "multiple.short", original: "06" },
      { name: "missing.sentinel", original: "deadbeefcafebabe1337424299887766" },
    ],
    inputHash,
  )
  expect(report.schemaVersion).toBe(1)
  expect(report.tool).toBe("aot-relocate-edits")
  expect(report.input).toMatchObject({ sha256: inputHash, fileSize: file.length, formatVersion: 6 })
  expect(report.summary).toEqual({ total: 3, unique: 1, multiple: 1, missing: 1, uniquePatterns: 3 })
  expect(report.edits.find((edit) => edit.name === "unique.trim_guard")).toEqual({
    name: "unique.trim_guard",
    originalBytes: 24,
    previousFileOffset: "0xb01af3b",
    status: "unique",
    matchCount: 1,
    matches: ["0xb01af3b"],
    truncated: false,
  })
  expect(report.edits.find((edit) => edit.name === "multiple.short")).toMatchObject({
    status: "multiple",
    truncated: true,
  })
  expect(report.edits.find((edit) => edit.name === "missing.sentinel")).toMatchObject({
    status: "missing",
    matches: [],
  })
  expect(formatRelocationSummary(report)).toContain("matches: unique=1 multiple=1 missing=1 uniquePatterns=3")
  expect(() => relocateEdits(file, [{ name: "unique.trim_guard", original: "4d8b8550" }], "0".repeat(64))).toThrow(
    "stock SHA-256 mismatch",
  )
})

stockTest("runRelocateCli reads a receipt and writes JSON matching the summary", () => {
  const dir = mkdtempSync(join(tmpdir(), "aot-relocate-test-"))
  try {
    const receiptPath = join(dir, "receipt.json")
    const outputPath = join(dir, "relocate.json")
    writeFileSync(
      receiptPath,
      JSON.stringify({
        aotEdits: [
          {
            name: "unique.trim_guard",
            fileOffset: 0xb01af3b,
            original: "4d8b8550eed6ff4c89442448498bbde0f2d6ff48897c2440",
          },
        ],
      }),
    )
    const { report, reportJson } = runRelocateCli({
      help: false,
      stockPath,
      editsPath: receiptPath,
      expectedSha256: inputHash,
      outputPath,
      summary: true,
      maxMatches: 8,
    })
    expect(report.summary.unique).toBe(1)
    expect(readFileSync(outputPath, "utf8")).toBe(reportJson)
    expect(formatRelocationSummary(report)).toContain("edits=1")
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
