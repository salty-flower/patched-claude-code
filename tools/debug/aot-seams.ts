// Candidate references only. Check instruction boundaries with objdump from the body start.
import { stock } from "../patch/aot-linux"
import { parseImage } from "./aot/image"
import { check } from "./aot/streams"

const [pattern, owner] = Bun.argv.slice(2)
check(!!pattern, "usage: aot-seams.ts <reference regex> [FunctionID regex]")
const match = new RegExp(pattern, "i")
const filter = new RegExp(owner ?? ".*")
const file = Buffer.from(await Bun.file(stock).arrayBuffer())
check(
  new Bun.CryptoHasher("sha256").update(file).digest("hex") ===
    "4e4eea994ca6eb684ac161b897e1871aa286d900b57cd7a0a813c96cdc394fb9",
  "stock SHA-256",
)
const image = parseImage(file)
const { header, text } = image
const hex = (pc: number) => pc.toString(16)
const names = new Map<number, string>()
// Inferred R13 displacement base. Extended identifiers occupy three slots.
for (const { slot, id } of text.siteNames()) {
  const name = text.textAt(id)
  if (name) names.set(0x13e4000 + slot * 2, name)
}
// Short strings and the two observed StringImpl tags from aot-census.ts.
function literal(id: number) {
  if (id < header.numbers.numberOfPlacedConstants) return text.placed(id)
  if (id > 0x2b000) return
  const word = file.readUInt32LE(header.sections.StringConstants.fileOffset + 4 * id)
  if ([0x10, 0x16].includes(word >>> 24)) {
    const index = word & 0x3ffff
    if (index < header.numbers.endOfStringHeaders) {
      const impl = header.sections.StringHeaders.fileOffset + 24 * index
      const start = file.readUInt32LE(impl + 8) - 0x542c000
      const size = file.readUInt32LE(impl + 4)
      const section = header.sections.Text
      if (size <= 127 && start >= section.fileOffset && start + size <= section.fileOffset + section.size)
        return file.toString("utf8", start, start + size)
    }
  }
}
const resolvers = new Set([
  0x89f948e, 0x89f94bb, 0x89f94f8, 0x89f9535, 0x89f9572, 0x89f95af, 0x89f95ec, 0x89f9629, 0x89f9666, 0x89f9699,
  0x89f96d6,
])
const first = image.body(0).start
const end = header.codeBase + header.code.functionsEnd
let body: ReturnType<typeof image.body> | undefined
for (let pc = first; pc + 5 <= end; pc++) {
  const op = file[pc]
  const load = op === 0x8b && (file[pc + 1] & 0xc7) === 0x85 && [0x49, 0x4d].includes(file[pc - 1])
  if (!load && op !== 0xe8 && (op < 0xb8 || op > 0xbf)) continue
  const value = file.readUInt32LE(pc + 1)
  let label: string | undefined
  if (load) {
    const disp = file.readInt32LE(pc + 2)
    if (disp < 0) label = `r13-${hex(-disp)}`
  } else if (op === 0xe8) {
    const target = pc + 5 + (value | 0)
    if (target >= first && target < end) label = `call ${hex(target)}`
  } else if (names.has(value)) label = `key ${names.get(value)}`
  else if (file[pc + 5] === 0xe8 && resolvers.has(pc + 10 + file.readInt32LE(pc + 6))) {
    const s = literal(value)
    if (s) label = `literal ${JSON.stringify(s)}`
  }
  if (!label || !match.test(label)) continue
  if (!body || pc >= body.end) {
    const index = image.locate(pc)
    if (index === null) continue
    body = image.body(index)
  }
  // Include the common REX.B prefix. A preceding byte can also belong to another instruction.
  const start = pc > body.start && (load || (op !== 0xe8 && file[pc - 1] === 0x41)) ? pc - 1 : pc
  if (filter.test(String(body.functionId)))
    console.log(body.functionId, hex(body.start), hex(body.end), hex(start), label)
}
