#!/usr/bin/env bun
// Read two fixed ELF snapshots as data. Never execute or modify either input.
// The optional reference census is specific to the pinned stock Linux x64 image.
import { strict as assert } from "node:assert"
import { resolve } from "node:path"

const stock = {
  file: "2.1.347/platform-merge/linux-x64/claude",
  digest: "4e4eea994ca6eb684ac161b897e1871aa286d900b57cd7a0a813c96cdc394fb9",
  data: 5011888,
  bindings: 5258160,
}
const dec12 = {
  file: "bun-loader/candidates/1.4.5-canary.20261212.1.elf",
  digest: "3d5bd9126b4b613826a76f7b18778846f6fd510944ece9afe7aaaa14d967147f",
  data: 13325168,
  bindings: 13561752,
}

type Row = { name: string; shape: string }
type Entry = { holder: number; name: string; first: number; count: number }

async function inspect(input: typeof stock) {
  const elf = Buffer.from(await Bun.file(resolve(import.meta.dir, "../../staging", input.file)).arrayBuffer())
  assert.equal(new Bun.CryptoHasher("sha256").update(elf).digest("hex"), input.digest, input.file)
  const u16 = (p: number) => elf.readUInt16LE(p)
  const u32 = (p: number) => elf.readUInt32LE(p)
  const word = (p: number) => Number(elf.readBigUInt64LE(p))
  const segments = Array.from({ length: u16(56) }, (_, i) => word(32) + i * u16(54)).filter((p) => u32(p) === 1)
  function dereference(p: number) {
    const v = word(p)
    const segment = segments.find((s) => v >= word(s + 16) && v - word(s + 16) < word(s + 32))
    assert(segment !== undefined, "Unmapped metadata pointer")
    return word(segment + 8) + v - word(segment + 16)
  }

  // WebKit d7aecd3f AOTBuiltinTable.h. Text, symbol and registered symbol pools.
  const names = [0, 1, 2].flatMap((i) => {
    const pool = dereference(input.data + 128 + 8 * i)
    const count = u32(pool)
    const at = (j: number) => pool + 8 + count * 4 + u32(pool + 4 + 4 * j)
    return Array.from({ length: count }, (_, j) => {
      assert.equal(elf[at(j + 1) - 1], 0)
      return elf.toString("utf8", at(j), at(j + 1) - 1)
    })
  })
  const entries: Entry[] = []
  const overloads: string[] = []
  function path(id: number): string {
    const parts: string[] = []
    while (true) {
      const entry = entries[id]
      assert(entry && parts.length < entries.length)
      parts.unshift(entry.name)
      if (entry.holder === 0 || entry.holder === 65535) return parts.join(".")
      id = entry.holder
    }
  }
  const start = dereference(input.data)
  for (let i = 0; i < word(input.data + 8); i++) {
    const p = start + 40 * i
    const name = names[u16(p + 18)]
    assert(name !== undefined)
    entries.push({ holder: u16(p + 16), name, first: u16(p + 30), count: u16(p + 32) })
  }
  for (const [i, entry] of entries.entries()) {
    for (let j = 0; j < entry.count; j++) {
      assert.equal(overloads[entry.first + j], undefined)
      overloads[entry.first + j] = `${path(i)}/${j}`
    }
  }
  assert.equal(overloads.filter(Boolean).length, word(input.data + 24))

  // Five spans in AOTBuiltinTableBindings.h, separated by a class lookup callback.
  function rows(field: number, stride: number, decode: (p: number, id: number) => Row) {
    const p = input.bindings + 8 * field
    const base = dereference(p)
    let previous = -1
    return Array.from({ length: word(p + 8) }, (_, i) => {
      const pos = base + i * stride
      const id = field === 9 ? u16(pos) : u32(pos)
      assert(id > previous)
      previous = id
      const row = decode(pos, id)
      assert(row.name)
      return row
    })
  }
  const classes = rows(0, 32, (p) => {
    if (!word(p + 8)) return { name: "(unnamed)", shape: "" }
    const text = dereference(dereference(p + 8))
    const end = elf.indexOf(0, text)
    assert(end > text && end - text < 256)
    return { name: elf.toString("utf8", text, end), shape: "" }
  })
  const getters = rows(3, 8, (p, id) => ({ name: overloads[id], shape: String(u32(p + 4)) }))
  const direct = rows(5, 32, (p, id) => {
    assert(elf[p + 22] <= 6 && elf[p + 23] <= 1)
    return { name: overloads[id], shape: elf.subarray(p + 16, p + 26).toString("hex") }
  })
  const native = rows(7, 40, (p, id) => {
    const label = word(p + 24) ? elf.toString("utf8", dereference(p + 24), dereference(p + 24) + word(p + 32) - 1) : ""
    return { name: path(id), shape: JSON.stringify([label, u32(p + 16)]) }
  })
  const numbers = rows(9, 4, (p, id) => ({ name: path(id), shape: String(u16(p + 2)) }))
  const sites = input === stock && Bun.argv.includes("--references") ? countStockCalls(elf, direct) : undefined
  return { entries, classes, getters, direct, native, numbers, sites }
}

// Only the format-6 CallDirectFunction dispatchers in this exact artifact.
// See docs/records/2026-12-16-aot-direct-calls.md for the independent decoding controls.
function countStockCalls(elf: Buffer, direct: Row[]) {
  const image = elf.subarray(85762048)
  assert.equal(image.toString("ascii", 0, 8), "BUNAOT01")
  assert.equal(image.readUInt32LE(72), 6)
  const start = Number(image.readBigUInt64LE(40))
  const code = image.subarray(start, start + image.readUInt32LE(344))
  assert.equal(code.length, 145666419)
  const tableLoad = Buffer.from("498b85b03200004a8b0410", "hex")
  const loads: number[] = []
  for (let offset = code.indexOf(tableLoad); offset !== -1; offset = code.indexOf(tableLoad, offset + 1)) {
    loads.push(offset)
  }
  // The host-frame form saves the frame before it loads the table.
  assert.equal(loads.length, 3)
  const entries = new Set([loads[0], loads[1], loads[2] - 52])
  const relTarget = (at: number) => at + 5 + code.readInt32LE(at + 1)
  // One argument shuffle forwards to the first dispatcher without changing the selector.
  const forward = 1662487
  assert.equal(code.subarray(forward, forward + 7).toString("hex"), "4889fe4889c7e9")
  assert.equal(relTarget(forward + 6), loads[0])
  const counts = new Map<string, number>()
  let forwarded = 0
  for (let at = 6; at + 5 <= code.length; at++) {
    if (code[at] !== 0xe8 && code[at] !== 0xe9) continue
    const destination = relTarget(at)
    if (destination !== forward && !entries.has(destination)) continue
    if (at === forward + 6) continue
    assert.equal(code[at], 0xe8, "Unclassified jump to a direct-function dispatcher")
    assert.equal(code.readUInt16LE(at - 6), 0xba41, "Missing adjacent constant selector")
    // WebKit AOTRuntimeCallEmitter::fillRequestOfDirectFunction, Linux x64.
    const slot = (code.readUInt32LE(at - 4) - 8) / 32
    assert(Number.isInteger(slot) && slot >= 0 && slot < direct.length)
    const name = direct[slot].name
    counts.set(name, (counts.get(name) ?? 0) + 1)
    if (destination === forward) forwarded++
  }
  return { counts, forwarded }
}

function referenceReport(publicRows: Row[], stockRows: Row[], sites: ReturnType<typeof countStockCalls>) {
  const positions = new Map(publicRows.map((row, index) => [row.name, index]))
  const rows = stockRows.flatMap(({ name }, index) => {
    const count = sites.counts.get(name)
    if (!count) return []
    const other = positions.get(name)
    return [
      { name, sites: count, placement: other === undefined ? "stock-only" : index === other ? "same" : "shifted" },
    ]
  })
  const shifted = rows.filter((row) => row.placement === "shifted")
  return {
    scope: "static Linux x64 CallDirectFunction sites only",
    totalSites: rows.reduce((sum, row) => sum + row.sites, 0),
    forwardedSites: sites.forwarded,
    referencedBindings: rows.length,
    shiftedSites: shifted.reduce((sum, row) => sum + row.sites, 0),
    shiftedBindings: shifted.length,
    rows,
  }
}

function compare(a: Row[], b: Row[]) {
  const before = new Map(a.map((r, i) => [r.name, { ...r, i }]))
  const after = new Set(b.map((r) => r.name))
  assert.equal(before.size, a.length)
  assert.equal(after.size, b.length)
  const added = b.filter((r) => !before.has(r.name)).map((r) => r.name)
  const removed = a.filter((r) => !after.has(r.name)).map((r) => r.name)
  const common = b.flatMap((r, i) => {
    const prev = before.get(r.name)
    return prev ? [{ name: r.name, shift: i - prev.i, changed: prev.shape !== r.shape }] : []
  })
  const shifted = common.filter((r) => r.shift !== 0)
  const gpu = added.filter((name) => /^(GPU|WGSLLanguageFeatures)/.test(name))
  return {
    public: a.length,
    stock: b.length,
    added: added.length,
    graphics: gpu.length,
    other: added.filter((name) => !gpu.includes(name)),
    removed,
    common: common.length,
    changedFields: common.filter((r) => r.changed).map((r) => r.name),
    shifted: shifted.length,
    firstShifted: shifted[0]?.name,
    ...(Bun.argv.includes("--details") ? { addedNames: added, shiftedRows: shifted } : {}),
  }
}

const reference = await inspect(dec12)
const target = await inspect(stock)
// Optional independent oracle from the public canary's aotBuiltinEntries() API.
const dump = Bun.argv.find((arg) => arg.startsWith("--public-dump="))
if (dump) {
  const payload = await Bun.file(dump.slice("--public-dump=".length)).json()
  assert(Array.isArray(payload?.entries), "Expected a public Bun aotBuiltinEntries() dump")
  const { entries } = payload
  assert.equal(entries.length, reference.entries.length)
  let nextOverload = 0
  for (const [i, row] of reference.entries.entries()) {
    const api = entries[i]
    assert.equal(api.id, i)
    assert.equal(row.name, api.name)
    assert.equal(row.holder === 65535 ? null : entries[row.holder].token, api.holder)
    assert.equal(row.count, api.overloads.length)
    if (row.count) assert.equal(row.first, nextOverload)
    nextOverload += row.count
  }
}
function named(rows: Row[]) {
  return rows.filter((r) => r.name !== "(unnamed)")
}
const publicClasses = named(reference.classes)
const stockClasses = named(target.classes)
const addedClasses = stockClasses.filter((r) => !publicClasses.some((c) => r.name === c.name)).map((r) => r.name)
assert.deepEqual(
  stockClasses.filter((r) => !addedClasses.includes(r.name)),
  publicClasses,
)
console.log(
  JSON.stringify(
    {
      publicDumpChecked: Boolean(dump),
      entries: { public: reference.entries.length, stock: target.entries.length },
      classes: {
        public: reference.classes.length,
        stock: target.classes.length,
        addedClasses,
        unnamedPublic: reference.classes.length - publicClasses.length,
        unnamedStock: target.classes.length - stockClasses.length,
      },
      getters: compare(reference.getters, target.getters),
      direct: compare(reference.direct, target.direct),
      references: target.sites && referenceReport(reference.direct, target.direct, target.sites),
      native: compare(reference.native, target.native),
      hostNumbers: compare(reference.numbers, target.numbers),
    },
    null,
    2,
  ),
)
