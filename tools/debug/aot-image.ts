// Read-only report on the pinned ELF. Never load its code.
import { stock } from "../patch/aot-linux"
import { parseImage } from "./aot/image"
import { check, flags } from "./aot/streams"

const profiles = {
  "4e4eea994ca6eb684ac161b897e1871aa286d900b57cd7a0a813c96cdc394fb9": {
    recorder: [0x9586390, 0x95863ba],
    analytics: [0x8e68732, 0x8e6880a],
    pendingAllocation: Buffer.from("bfb9070000e8", "hex"),
    allocators: [0x89e4184, 0x89dce72],
  },
  b4867406bbf4053e627d466a46dde08b509962e4f0cd240deefc08ed440617d5: {
    recorder: [0x994b9a6, 0x994b9d0],
    analytics: [0x9129a4c, 0x9129b24],
    pendingAllocation: Buffer.from("bfba070000e8", "hex"),
    allocators: [0x8da61c3, 0x8d9eeb1],
  },
}
type Profile = (typeof profiles)[keyof typeof profiles]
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

// The pending record has name, metadata and a tagged boolean at +0x28.
// Check the allocation and final field store independently of frame attribution.
function pendingRecord(file: Buffer, pc: number, profile: Profile) {
  const offset = file.subarray(pc - 68, pc).lastIndexOf(profile.pendingAllocation)
  check(offset >= 0, "pending record allocation")
  const call = pc - 68 + offset + 5
  const allocator = call + 5 + file.readInt32LE(call + 1)
  check(profile.allocators.includes(allocator), "pending allocator")
  check(file.toString("hex", pc - 11, pc - 7) === "48c74628", "pending flag store")
  const flag = file.readUInt32LE(pc - 7)
  check(flag === 6 || flag === 7, "pending flag")
  return { call: hex(call), allocator: hex(allocator), flag }
}

export function report(file: Buffer, analytics = false) {
  const sha256 = new Bun.CryptoHasher("sha256").update(file).digest("hex")
  const profile = profiles[sha256 as keyof typeof profiles]
  check(profile, "stock SHA-256")
  const targets = analytics ? profile.analytics : profile.recorder
  const image = parseImage(file)
  const { header, program, text } = image
  const targetBodies = targets.map((pc) => {
    const index = image.locate(pc)
    check(index !== null, "target location")
    const b = image.body(index)
    check(b.start === pc, "target start")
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
  type Call = ReturnType<typeof bounds> &
    ReturnType<typeof attribution> & {
      target: string
      pc: string
      siteFunctionId?: number
      pending?: ReturnType<typeof pendingRecord>
    }
  const calls: Call[] = []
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
    const site = attribution(b, pc + 5)
    const frame = site.sites?.[0]?.inlineFrame
    calls.push({
      target: hex(target),
      pc: hex(pc),
      ...bounds(b),
      ...site,
      siteFunctionId: frame === undefined ? undefined : frame ? b.inline[frame - 1].functionId : b.functionId,
      pending: target === profile.analytics[1] ? pendingRecord(file, pc, profile) : undefined,
    })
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

if (import.meta.main)
  console.log(
    JSON.stringify(report(Buffer.from(await Bun.file(stock).arrayBuffer()), Bun.argv.includes("--analytics")), null, 2),
  )
