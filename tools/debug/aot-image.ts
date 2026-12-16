// Read-only report on the pinned ELF. Never load its code.
import { stock } from "../patch/aot-linux"
import { parseImage } from "./aot/image"
import { check, flags } from "./aot/streams"

const targets = [0x9586390, 0x95863ba]
const hex = (pc: number) => `0x${pc.toString(16)}`
type Image = ReturnType<typeof parseImage>
type Body = ReturnType<Image["body"]>

function bounds(b: Body) {
  return {
    index: b.index,
    functionId: b.functionId,
    start: hex(b.start),
    end: hex(b.end),
    sideOffset: hex(b.sideOffset),
    flags: b.bits,
  }
}

// Mirror the preceding Plain fallback in Image::callSiteAt separately.
// It does not imply an instruction boundary or identify the callee.
function attribution(b: Body, pc: number) {
  const offset = pc - b.start
  if (b.prologue.some((p) => p.call + 5 === offset)) return { match: "prologue" }
  const exact = b.sites.filter((s) => s.returnOffset === offset)
  if (exact.length) return { match: "exact", sites: exact }
  const prior = b.sites.filter((s) => s.returnOffset < offset).at(-1)
  return prior?.kind === "Plain" ? { match: "preceding", sites: [prior] } : { match: "none" }
}

export function report(file: Buffer) {
  const sha256 = new Bun.CryptoHasher("sha256").update(file).digest("hex")
  check(sha256 === "4e4eea994ca6eb684ac161b897e1871aa286d900b57cd7a0a813c96cdc394fb9", "stock SHA-256")
  const image = parseImage(file)
  const { header, program, text } = image
  const targetBodies = targets.map((pc) => {
    const index = image.locate(pc)
    check(index !== null, "recorder location")
    const b = image.body(index)
    check(b.start === pc, "recorder start")
    return b
  })
  const ids = new Set(targetBodies.map((b) => b.functionId))
  const contains = (pc: number) => targetBodies.some((b) => pc >= b.start && pc < b.end)
  const totals = {
    sites: 0,
    withoutCode: 0,
    inlineFrames: 0,
    namedBodies: 0,
    siteNames: 0,
    closureEntries: 0,
    inlinedStrings: text.inlined.length,
    codedStrings: text.coded.length,
    markedSlots: header.runtimeEntries.length,
  }
  const byFlag = flags.map(() => 0)
  const related = []
  for (let i = 0; i < header.counts.functions; i++) {
    const b = image.body(i)
    totals.sites += b.sites.length
    totals.withoutCode += b.withoutCode
    totals.inlineFrames += b.inline.length
    if (b.name) totals.namedBodies++
    for (let j = 0; j < flags.length; j++) if (b.bits & (1 << j)) byFlag[j]++
    const inline = b.inline.filter((f) => ids.has(f.functionId))
    const constructed = b.constructed.filter((f) => ids.has(f.functionId))
    if (ids.has(b.functionId) || inline.length || constructed.length)
      related.push({ ...bounds(b), inline, constructed })
  }
  for (const _ of text.siteNames()) totals.siteNames++
  // Exercise even the string ranges that no surviving function name references.
  const numbers = header.numbers
  for (let i = 0; i < numbers.endOfIdentifiers + numbers.numberOfStringWords; i++) text.textAt(i)
  for (let i = 0; i < numbers.numberOfPlacedConstants; i++) text.placed(i)
  const closures = []
  for (const row of image.closures()) {
    totals.closureEntries++
    if (contains(row.entry) || ids.has(row.functionId)) closures.push(row)
  }
  let methodEntries = 0
  const methods = []
  for (const row of image.methods()) {
    methodEntries++
    if (contains(row.entry)) methods.push(row)
  }
  const calls: ({ target: string; pc: string } & ReturnType<typeof bounds> & ReturnType<typeof attribution>)[] = []
  const interior = []
  const trailing = []
  const limit = header.codeBase + header.code.functionsEnd
  // A RIP-relative memory operand may be followed by an immediate.
  // Report displacement candidates only. No inference of instruction shape.
  for (let p = header.codeBase; p + 4 <= header.codeBase + header.executableSize; p++) {
    const relative = p + 4 + file.readInt32LE(p)
    if (relative < targets[0] - 8 || relative >= targets[1]) continue
    for (const target of targets) {
      const extra = target - relative
      if (extra === 1 || extra === 2 || extra === 4 || extra === 8)
        trailing.push({ field: hex(p), extra, target: hex(target) })
    }
  }
  for (let pc = header.codeBase; pc + 5 <= limit; pc++) {
    if (file[pc] !== 0xe8) continue
    const target = pc + 5 + file.readInt32LE(pc + 1)
    if (!contains(target)) continue
    const index = image.locate(pc)
    if (!targets.includes(target)) {
      interior.push({ pc: hex(pc), target: hex(target), index })
      continue
    }
    check(index !== null && image.locate(pc + 4) === index, "direct call bounds")
    const b = image.body(index)
    calls.push({ target: hex(target), pc: hex(pc), ...bounds(b), ...attribution(b, pc + 5) })
  }
  const coverage = targets.map((t) => {
    const rows = calls.filter((r) => r.target === hex(t))
    return {
      target: hex(t),
      calls: rows.length,
      callers: new Set(rows.map((r) => r.index)).size,
      exact: rows.filter((r) => r.match === "exact").length,
      preceding: rows.filter((r) => r.match === "preceding").length,
    }
  })
  return {
    sha256,
    header,
    program,
    implementedBuiltins: image.implementedBuiltins,
    unknown: ["host binding names", "computed destinations", "source lines"],
    totals: { ...totals, methodEntries, runtimeModuleRuns: image.runtimeModules?.length },
    byFlag: Object.fromEntries(flags.map((f, i) => [f, byFlag[i]])),
    first: bounds(image.body(0)),
    last: bounds(image.body(header.counts.functions - 1)),
    shared: image.shared,
    related,
    closures,
    methods,
    coverage,
    interior,
    trailing,
    calls,
  }
}

if (import.meta.main) console.log(JSON.stringify(report(Buffer.from(await Bun.file(stock).arrayBuffer())), null, 2))
