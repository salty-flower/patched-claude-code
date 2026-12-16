// Read-only Linux x64 audit. File offsets are valid only for this pinned stock image.
import { readFileSync } from "node:fs"
import { stock } from "../patch/aot-linux"

const code = 0x89d2000
const end = 0x120ea000
const wrapper = 0x9586390
const body = 0x95863ba
// Include the separate async pending producer and upstream recorder helpers.
const targets = [
  wrapper,
  body,
  0x8e68732,
  0x8e6880a,
  0x8f5cde2,
  0x8efba84,
  0x8fa9814,
  0x9587938,
  0xbc1526c,
  0xc71d36e,
  0xcf57a2a,
]
const hex = (n: number) => n.toString(16)

// The native resolver at 0x89f90cb indexes a table of packed short strings
// followed by tagged StringImpl indices. Ignore non-string or unfamiliar forms.
function literal(image: Buffer, id: number) {
  if (id > 0x2b000) return
  const word = image.readUInt32LE(0x6c38bb0 + 4 * id)
  let start = 0x5df12d0 + (word >>> 7)
  let size = word & 127
  if (id >= 0x1e933) {
    if (![0x10, 0x16].includes(word >>> 24)) return
    const impl = 0x6fc7c40 + (word & 0x3ffff) * 24
    if (impl >= 0x737c468) return
    start = image.readUInt32LE(impl + 8) - 0x542c000
    size = image.readUInt32LE(impl + 4)
  }
  if (size > 127 || start < 0x51ca000 || start + size > 0x6fc7c40) return
  const name = image.toString("utf8", start, start + size)
  if (/^[a-z][a-z0-9_]+$/.test(name)) return name
}

function nearbyLiteral(image: Buffer, call: number) {
  for (let i = call - 10; i >= call - 40; i--) {
    if (image[i] < 0xb8 || image[i] > 0xbf || image[i + 5] !== 0xe8) continue
    const resolver = i + 10 + image.readInt32LE(i + 6)
    if (resolver >= 0x89f948e && resolver <= 0x89f95af) return literal(image, image.readUInt32LE(i + 1))
  }
}

export function census() {
  const image = readFileSync(stock)
  if (
    new Bun.CryptoHasher("sha256").update(image).digest("hex") !==
    "4e4eea994ca6eb684ac161b897e1871aa286d900b57cd7a0a813c96cdc394fb9"
  )
    throw new Error("stock SHA-256 mismatch")
  const refs: { target: number; offset: number; kind: string; bytes: string; literal?: string }[] = []
  function record(target: number, offset: number, kind: string, length: number) {
    refs.push({
      target,
      offset,
      kind,
      bytes: image.toString("hex", offset, offset + length),
      literal: kind === "call" ? nearbyLiteral(image, offset) : undefined,
    })
  }
  // Scan every byte, including unaligned fields and RIP-relative data references.
  for (let i = 1; i <= image.length - 4; i++) {
    const target = i + 4 + image.readInt32LE(i)
    if (
      target !== wrapper &&
      target !== body &&
      (image[i - 1] !== 0xe8 || i < code || i >= end || !targets.includes(target))
    )
      continue
    if (image[i - 1] === 0xe8) record(target, i - 1, "call", 5)
    else record(target, i, "rel32", 4)
  }
  for (const target of [wrapper, body]) {
    for (let i = target - 129; i <= target + 126; i++) {
      const op = image[i]
      if (
        (op === 0xeb || (op >= 0x70 && op <= 0x7f) || (op >= 0xe0 && op <= 0xe3)) &&
        i + 2 + image.readInt8(i + 1) === target
      )
        record(target, i, "rel8", 2)
    }
    for (const base of [0, 0x51ca000, code]) {
      const key = Buffer.alloc(4)
      key.writeUInt32LE(target - base)
      for (let i = image.indexOf(key); i >= 0; i = image.indexOf(key, i + 1)) record(target, i, `word+${hex(base)}`, 4)
    }
  }
  return refs
}

if (import.meta.main) {
  const refs = census()
  console.log("target\toffset\tkind\tbytes\tnearby_literal")
  for (const r of refs) console.log([hex(r.target), hex(r.offset), r.kind, r.bytes, r.literal ?? "-"].join("\t"))
}
