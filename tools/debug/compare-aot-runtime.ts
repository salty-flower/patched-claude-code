#!/usr/bin/env bun
// Read-only Linux x64 comparison. Fixed inputs because the order of JSC facts changes between builds.
import { strict as assert } from "node:assert"
import { resolve } from "node:path"

const staging = resolve(import.meta.dir, "../../staging")
const fixtures = [
  ["2.1.347/platform-merge/linux-x64/claude", "4e4eea994ca6eb684ac161b897e1871aa286d900b57cd7a0a813c96cdc394fb9"],
  [
    "bun-loader/candidates/1.4.5-canary.20261212.1.elf",
    "3d5bd9126b4b613826a76f7b18778846f6fd510944ece9afe7aaaa14d967147f",
  ],
  ["bun-loader/bun-linux-x64/bun", "809bd9cedab5ea8efcc4f854e548a2a539b6bb2be600a9ce88f190fc2c534135"],
] as const

function section(elf: Buffer, name: string) {
  const offset = Number(elf.readBigUInt64LE(40))
  const stride = elf.readUInt16LE(58)
  const count = elf.readUInt16LE(60)
  const strings = Number(elf.readBigUInt64LE(offset + stride * elf.readUInt16LE(62) + 24))
  for (let i = 0; i < count; i++) {
    const header = offset + i * stride
    const key = strings + elf.readUInt32LE(header)
    if (elf.toString("ascii", key, elf.indexOf(0, key)) !== name) continue
    const start = Number(elf.readBigUInt64LE(header + 24))
    const length = Number(elf.readBigUInt64LE(header + 32))
    assert(start + length <= elf.length)
    return elf.subarray(start, start + length)
  }
  throw Error(`Missing ${name}`)
}

function modules(data: Buffer) {
  assert.equal(data.toString("ascii", 0, 8), "BUNBLTNS")
  assert.equal(data.readUInt32LE(8), 2)
  const entries = new Map<string, string>()
  const base = data.readUInt32LE(32)
  function span(field: number) {
    const begin = base + data.readUInt32LE(field)
    const end = begin + data.readUInt32LE(field + 4)
    assert(end <= data.length)
    return data.subarray(begin, end)
  }
  for (let i = 0; i < data.readUInt32LE(16); i++) {
    const record = data.readUInt32LE(20) + 24 * i
    const name = span(record).toString()
    assert(!entries.has(name))
    entries.set(name, new Bun.CryptoHasher("sha256").update(span(record + 16)).digest("hex"))
  }
  return entries
}

async function inspect([path, expected]: (typeof fixtures)[number]) {
  const elf = Buffer.from(await Bun.file(resolve(staging, path)).arrayBuffer())
  assert.equal(new Bun.CryptoHasher("sha256").update(elf).digest("hex"), expected, path)
  const description = section(elf, ".bun_aot")
  const records = new Map<string, Buffer>()
  for (let pos = 0; pos < description.length; ) {
    const size = description.readUInt32LE(pos + 8)
    assert(size >= 12 && pos + size <= description.length)
    records.set(description.toString("ascii", pos, pos + 8), description.subarray(pos, pos + size))
    pos += Math.ceil(size / 8) * 8
  }
  const runtime = records.get("BUNAOTRT")
  const host = records.get("BUNAOTHO")
  const bindings = records.get("BUNAOTTB")
  assert(runtime && host && bindings)
  const format = runtime.readUInt32LE(28)
  const facts = Array.from({ length: runtime.readUInt32LE(12) }, (_, i) => runtime.readUInt32LE(32 + i * 4))
  assert.equal(runtime.length, 32 + facts.length * 4)
  // The Dec 16 fact list adds ENABLE(BRANCH_TARGET_IDENTIFICATION) before these layouts.
  const extra = format === 8 ? 1 : 0
  const builtins = section(elf, ".bun_builtins")
  const names = modules(builtins)
  const features = section(elf, ".bun_features")
  assert.equal(features.length, 536)
  assert.equal(features.toString("ascii", 0, 8), "BUNFEAT\0")
  const summary = {
    revision: host.toString("ascii", 16, 56),
    trimmed: features.readUInt32LE(8) !== 0,
    toolsRemoved: features[24 + 128] !== 0,
    format,
    facts: facts.length,
    slots: facts[2],
    operations: facts[3],
    entryNameHash: facts[4].toString(16),
    moduleStartFrameBytes: facts[44 + extra],
    instanceBytes: facts[49 + extra],
    nativeBindingsHash: bindings.readUInt32LE(20).toString(16),
    builtinModules: names.size,
  }
  let markedSlots: number | undefined
  if (path === fixtures[0][0]) {
    // WebKit d7aecd3f, AOTImageFormat.h. The format-6 bitmap follows ImageHeader::flags.
    const graph = section(elf, ".bun")
    const image = graph.subarray(16384)
    assert.equal(image.toString("ascii", 0, 8), "BUNAOT01")
    assert.equal(image.readUInt32LE(72), 6)
    assert.equal(facts[11], 584)
    const bits = image.subarray(388, 388 + 4 * Math.ceil(summary.slots / 32))
    markedSlots = 0
    for (let i = 0; i < bits.length * 8; i++) {
      if (bits[i >> 3] & (1 << (i % 8))) {
        assert(i < summary.slots)
        markedSlots++
      }
    }
  }
  return { summary: { ...summary, markedSlots }, facts, names }
}

const stock = await inspect(fixtures[0])
const near = await inspect(fixtures[1])
const recent = await inspect(fixtures[2])
// Compare the raw vectors. Only the public build supplies a name for the extra value.
assert.equal(stock.facts.length + 1, near.facts.length)
assert.deepEqual(stock.facts.slice(2, 445), near.facts.slice(2, 445))
assert.deepEqual(stock.facts.slice(445), near.facts.slice(446))
assert.deepEqual([...stock.names.keys()].sort(), [...near.names.keys()].sort())
const changed = [...stock.names.keys()].filter((name) => stock.names.get(name) !== near.names.get(name))
console.log(
  JSON.stringify(
    {
      stock: stock.summary,
      dec12: near.summary,
      dec16: recent.summary,
      dec12Comparison: {
        changedModules: changed,
        schemaMatches: stock.facts.slice(0, 2).every((v, i) => v === near.facts[i]),
        matchingValuesAfterAlignment: stock.facts.length - 2,
      },
    },
    null,
    2,
  ),
)
