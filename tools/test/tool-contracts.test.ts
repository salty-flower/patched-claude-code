import { expect, test } from "bun:test"
import { extractStandalone } from "../lib/extract-bun-standalone"
import { captureChecked } from "../lib/process"
import { parseStageManifest } from "../lib/stage-manifest"
import { DEFAULT_TARGET_VERSION, parseTargetSource, targetVersion } from "../lib/target"
import { normalizeTuiOutput, shellEnvironment, shellQuote } from "./helpers/pty"

test("active target coordinates share one default and validate source names", () => {
  expect(targetVersion({})).toBe(DEFAULT_TARGET_VERSION)
  expect(targetVersion({ TARGET_VERSION: "2.1.217" })).toBe("2.1.217")
  expect(parseTargetSource("canonical")).toBe("canonical")
  expect(parseTargetSource("direct")).toBe("direct")
  expect(() => parseTargetSource("mirror")).toThrow("expected one of: canonical, npm, direct")
})

test("standalone extraction requires source even when the module table is valid", () => {
  const name = Buffer.from("/$bunfs/root/cli")
  const source = Buffer.from("main()")
  const payload = Buffer.concat([Buffer.from("BUNAOT01"), name, source])
  const record = Buffer.alloc(52)
  record.writeUInt32LE(8, 0)
  record.writeUInt32LE(name.length, 4)
  record.writeUInt32LE(payload.length - source.length, 8)
  record[49] = 1
  const offsets = Buffer.alloc(32)
  offsets.writeBigUInt64LE(BigInt(payload.length + record.length))
  offsets.writeUInt32LE(payload.length, 8)
  offsets.writeUInt32LE(record.length, 12)
  const binary = () => Buffer.concat([payload, record, offsets, Buffer.from("\n---- Bun! ----\n")])

  expect(() => extractStandalone(binary())).toThrow("no JavaScript entrypoint source (BUNAOT01)")
  record.writeUInt32LE(source.length, 12)
  expect(extractStandalone(binary()).files[0].contents).toEqual(source)
})

test("standalone extraction rejects BUNAOT01 payloads with empty secondary JavaScript modules", () => {
  const entryName = Buffer.from("/$bunfs/root/cli")
  const workerName = Buffer.from("/$bunfs/root/hooks-worker.js")
  const entrySource = Buffer.from("import './hooks-worker.js'\n")
  const workerSource = Buffer.from("export const ok = 1\n")

  const makeBinary = (aotHeader: string, workerLen: number) => {
    const magic = Buffer.from(aotHeader)
    const payload = Buffer.concat([magic, entryName, workerName, entrySource, workerSource])
    const entryOff = magic.length
    const workerNameOff = entryOff + entryName.length
    const entrySrcOff = workerNameOff + workerName.length
    const workerSrcOff = entrySrcOff + entrySource.length

    const entryRec = Buffer.alloc(52)
    entryRec.writeUInt32LE(entryOff, 0)
    entryRec.writeUInt32LE(entryName.length, 4)
    entryRec.writeUInt32LE(entrySrcOff, 8)
    entryRec.writeUInt32LE(entrySource.length, 12)
    entryRec[49] = 1

    const workerRec = Buffer.alloc(52)
    workerRec.writeUInt32LE(workerNameOff, 0)
    workerRec.writeUInt32LE(workerName.length, 4)
    workerRec.writeUInt32LE(workerSrcOff, 8)
    workerRec.writeUInt32LE(workerLen, 12)
    workerRec[49] = 1

    const records = Buffer.concat([entryRec, workerRec])
    const offsets = Buffer.alloc(32)
    offsets.writeBigUInt64LE(BigInt(payload.length + records.length), 0)
    offsets.writeUInt32LE(payload.length, 8)
    offsets.writeUInt32LE(records.length, 12)
    offsets.writeUInt32LE(0, 16)
    return Buffer.concat([payload, records, offsets, Buffer.from("\n---- Bun! ----\n")])
  }

  expect(() => extractStandalone(makeBinary("BUNAOT01", 0))).toThrow(
    "/$bunfs/root/hooks-worker.js has no JavaScript module source (BUNAOT01): 1/2 loader=1 JavaScript modules empty",
  )
  expect(extractStandalone(makeBinary("BUNAOT01", workerSource.length)).files).toHaveLength(2)
  expect(extractStandalone(makeBinary("NO_AOT__", 0)).files).toHaveLength(2)
})

test("stage manifest decoder validates cross-process fields", () => {
  expect(
    parseStageManifest({
      version: "2.1.218",
      channel: "canonical",
      source: "canonical-platform-merge",
      canonical: {
        cliPath: "/repo/staging/2.1.218/canonical/cli.js",
        reportPath: "/repo/staging/2.1.218/canonical/platform-merge-report.json",
        bytes: 42,
        sha256: "abc",
        mergePolicy: "canonical-platform-merge-v1",
      },
      platforms: [
        {
          platform: "darwin-arm64",
          binaryUrl: "https://example.invalid/claude",
          binarySha256: "binary",
          entrypointSha256: "entrypoint",
          entrypointBytes: 42,
        },
      ],
    }),
  ).toMatchObject({
    version: "2.1.218",
    channel: "canonical",
    source: "canonical-platform-merge",
  })

  expect(() => parseStageManifest({ channel: "mirror" })).toThrow("unsupported target source")
  expect(() =>
    parseStageManifest({
      canonical: {
        cliPath: "cli.js",
        reportPath: "report.json",
        bytes: "42",
        sha256: "abc",
        mergePolicy: "test",
      },
    }),
  ).toThrow("stage-manifest.json.canonical.bytes must be a finite number")
})

test("checked process runner preserves argv boundaries and explicit environment", () => {
  expect(
    captureChecked(
      [
        process.execPath,
        "-e",
        "process.stdout.write(process.argv[1] + ':' + process.env.PATCHED_CC_TEST_VALUE)",
        "a b",
      ],
      { env: { PATCHED_CC_TEST_VALUE: "ok" } },
    ),
  ).toBe("a b:ok")
  expect(() => captureChecked([process.execPath, "-e", "process.exit(7)"])).toThrow("command failed (7)")
})

test("PTY helpers quote shell values and normalize rendered output", () => {
  expect(shellQuote("it's ready")).toBe("'it'\\''s ready'")
  expect(shellEnvironment({ FIRST: "a b", SECOND: "c" })).toBe("FIRST='a b' SECOND='c'")
  expect(normalizeTuiOutput("\u001b[31mred\u001b[0m\nnext")).toBe(" red next")
})
