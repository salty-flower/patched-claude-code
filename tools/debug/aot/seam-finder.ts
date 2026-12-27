// Deterministic read-only privacy seam locator for BUNAOT01 Linux x64 ELFs.
// Rediscovers Tier-2 structural choke points and Tier-1 sensitive telemetry
// surfaces strictly from image metadata, string/property tables, disassembly
// byte signatures, and call graphs—never by hardcoding release offsets.
import darwin358 from "../../../docs/records/2026-12-26-aot-seam-baseline-2.1.358-darwin-arm64.json"
import linux358 from "../../../docs/records/2026-12-26-aot-seam-baseline-2.1.358-linux-x64.json"
import { inputHash as ACTIVE_DARWIN_HASH } from "../../patch/aot-darwin"
import { inputHash as ACTIVE_LINUX_HASH } from "../../patch/aot-linux"
import { type HostPreloadReport, inspectHostPreload } from "./elf-preload"
import { type ImageProfile, parseImage } from "./image"
import { type BodyInfo, buildSeamIndex, type RefKind, resolveArm64BranchTarget, type SeamIndex } from "./seam-index"
import { check } from "./streams"

const PINNED_LINUX_2_1_347_HASH = "4e4eea994ca6eb684ac161b897e1871aa286d900b57cd7a0a813c96cdc394fb9"
const PINNED_DARWIN_2_1_347_HASH = "5dc9dac5dede526b8c9fc7b8cceebc3c8b731f0bf705ba59b569897412894e57"
const PINNED_LINUX_2_1_358_HASH = linux358.input.sha256
const PINNED_DARWIN_2_1_358_HASH = darwin358.input.sha256

export type SeamTier = "tier2" | "tier1"
export type SeamStatus = "resolved" | "ambiguous" | "missing"
export type SeamConfidence = "high" | "medium" | "low"
export type AnchorKind =
  | "body_entry"
  | "internal_entry"
  | "call_site"
  | "literal_ref"
  | "branch_guard"
  | "inline_gate"
  | "header_flag"
  | "trailer_field"

const refAnchorKind = (kind: RefKind): AnchorKind =>
  kind === "literal_resolver" || kind === "ident_stub" ? "call_site" : "literal_ref"

export type CandidateAnchor = {
  kind: AnchorKind
  label: string
  fileOffset: string
  endOffset?: string
  byteLength?: number
  resumeOffset?: string
  calleeOffset?: string
  detail?: string
}

export type SeamCandidate = {
  bodyIndex: number
  functionId: number
  bodyStart: string
  bodyEnd: string
  byteLength: number
  name: string | null
  incomingDirectCalls: number
  matchedEvidence: string[]
  anchors: CandidateAnchor[]
}

export type SeamEntry = {
  id: string
  tier: SeamTier
  category: string
  description: string
  cardinality: "unique" | "set"
  status: SeamStatus
  confidence: SeamConfidence
  ambiguityCount: number
  signature: string
  candidates: SeamCandidate[]
  requiredWitnesses: string[]
  notes?: string[]
}

export type RecorderCallSite = {
  pc: string
  targetKind: "wrapper" | "body"
  targetOffset: string
  bodyIndex: number
  functionId: number
  bodyStart: string
  bodyEnd: string
  eventName: string | null
  nearbyLiterals: string[]
  attributionMatch: "exact" | "preceding" | "prologue" | "none"
  siteFunctionId: number | null
}

export type OracleCheckResult = {
  version: string
  passed: boolean
  checkedCount: number
  mismatches: string[]
}

export type SeamManifest = {
  schemaVersion: 1
  tool: "aot-seam-finder"
  input: {
    path: string
    sha256: string
    fileSize: number
    pinned: boolean
    profile: ImageProfile
    imageBase: string
    codeBase: string
    formatVersion: number
    stamp: string
    identity: string
    functionCount: number
  }
  runtimeDiscovery: {
    allocators: number
    stringResolvers: number
    identStubs: number
    siteCacheBase: string
    stringCellsOffset: string
  }
  hostPreload: HostPreloadReport
  summary: {
    totalSeams: number
    resolved: number
    ambiguous: number
    missing: number
    tier2Total: number
    tier2Resolved: number
    tier1Total: number
    tier1Resolved: number
    recorderCallSites: number
    allResolved: boolean
  }
  seams: SeamEntry[]
  recorderCallSites: RecorderCallSite[]
  oracleValidation?: OracleCheckResult
}

export type LocateSeamsOptions = {
  inputPath?: string
  expectedSha256?: string | null
  allowUnpinned?: boolean
  profile?: ImageProfile
  validateOracle?: "2.1.347" | "2.1.358"
}

const hex = (n: number) => `0x${n.toString(16)}`

const WORKER_FLAGS = [
  "--attach-serve",
  "--bg-pty-host",
  "--bg-spare",
  "--chrome-native-host",
  "--claude-in-chrome-mcp",
  "--daemon-worker",
  "--session-tunnel",
  "--voice-call-helper",
] as const

const OTEL_EXPORTER_ENV_KEYS = ["OTEL_LOGS_EXPORTER", "OTEL_METRICS_EXPORTER", "OTEL_TRACES_EXPORTER"] as const

const PROFILER_ENV_KEYS = [
  "CLAUDE_CODE_FRAME_TIMING_LOG",
  "CLAUDE_CODE_FRAME_TIMING_SAMPLE_EVERY",
  "CLAUDE_CODE_PERFETTO_TRACE",
  "CLAUDE_CODE_PROFILE_QUERY",
  "CLAUDE_CODE_PROFILE_STARTUP",
] as const

const WATCH_EXACT = new Set<string>([
  "sink",
  "logEvent",
  "logEventAsync",
  "[3P telemetry] Agent ids or canonical model not stamped: ",
  "A batch is cut to the size of the queue",
  "_SCHEDULE_DELAY",
  "_EXPORT_TIMEOUT",
  "_MAX_QUEUE_SIZE",
  "_MAX_EXPORT_BATCH_SIZE",
  "scheduledDelayMillis",
  "maxQueueSize",
  "maxExportBatchSize",
  "OTEL_METRICS_INCLUDE_RESOURCE_ATTRIBUTES",
  "OTEL_RESOURCE_ATTRIBUTES",
  "startup_mark",
  "headless_",
  "profiler_initialized",
  "CLAUDE_CODE_PERFETTO_TRACE",
  "[Perfetto] initializePerfettoTracing called, env value: ",
  "CLAUDE_CODE_FRAME_TIMING_LOG",
  "CLAUDE_CODE_FRAME_TIMING_SAMPLE_EVERY",
  "CLAUDE_CODE_PROFILE_STARTUP",
  "CLAUDE_CODE_PROFILE_QUERY",
  "Query profiling not enabled (set CLAUDE_CODE_PROFILE_QUERY=1)",
  "query_fn_entry",
  "query_api_request_sent",
  "traceparent",
  "tracestate",
  "baggage",
  "OpenTelemetry Baggage Key",
  "createBaggage",
  "BaggageImpl",
  "OTEL_LOGS_EXPORTER",
  "OTEL_METRICS_EXPORTER",
  "OTEL_TRACES_EXPORTER",
  "OTEL_EXPORTER_PROMETHEUS_HOST",
  "OTEL_EXPORTER_PROMETHEUS_PORT",
  "DISABLE_ERROR_REPORTING",
  "1p_failed_events.",
  "OTEL_LOG_RAW_API_BODIES",
  "BETA_TRACING_ENDPOINT",
  "ENABLE_BETA_TRACING_DETAILED",
  "telemetry_init_start",
  "[3P telemetry] Event logger set successfully",
  "OTEL_BSP",
  "OTEL_BLRP",
  "shutdown may only be called once per MeterProvider",
  "invalid attempt to force flush after MeterProvider shutdown",
  "replaceMeterProvider",
  "getMeterProvider",
  "ProxyTracerProvider",
  "getTracerProvider",
  "setGlobalTracerProvider",
  "firstPartyEventLoggerProvider",
  "PeriodicExportingMetricReader: metrics export failed (error ",
  "[3P telemetry] getOtlpReaders: types=",
  "[3P telemetry] getOtlpLogExporters: types=",
  "OTel-OTLP-Exporter-JavaScript/0.300.0",
  ...WORKER_FLAGS,
])

function isWatchedSymbol(text: string, _kind: RefKind): boolean {
  if (WATCH_EXACT.has(text)) return true
  if (text.startsWith("claude_code.")) return true
  if (text.startsWith("OTel-OTLP-Exporter-JavaScript/")) return true
  if (text.startsWith("[Perfetto] initializePerfettoTracing")) return true
  if (text.startsWith("PeriodicExportingMetricReader: metrics export failed")) return true
  if (text.startsWith("[3P telemetry] Agent ids or canonical model not stamped:")) return true
  return false
}

function sortAnchors(anchors: CandidateAnchor[]): CandidateAnchor[] {
  return [...anchors].sort((a, b) => {
    const ao = Number.parseInt(a.fileOffset, 16)
    const bo = Number.parseInt(b.fileOffset, 16)
    if (ao !== bo) return ao - bo
    if (a.kind !== b.kind) return a.kind.localeCompare(b.kind)
    return a.label.localeCompare(b.label)
  })
}

function makeCandidate(
  idx: SeamIndex,
  bodyIndex: number,
  evidence: string[],
  extraAnchors: CandidateAnchor[] = [],
  includeBodyEntry = true,
): SeamCandidate {
  const b = idx.image.body(bodyIndex)
  const anchors: CandidateAnchor[] = []
  if (includeBodyEntry) {
    anchors.push({
      kind: "body_entry",
      label: "entry",
      fileOffset: hex(b.start),
      endOffset: hex(b.end),
      byteLength: b.end - b.start,
    })
  }
  anchors.push(...extraAnchors)
  return {
    bodyIndex: b.index,
    functionId: b.functionId,
    bodyStart: hex(b.start),
    bodyEnd: hex(b.end),
    byteLength: b.end - b.start,
    name: b.name,
    incomingDirectCalls: idx.bodyDirectCallCount(b.start),
    matchedEvidence: [...new Set(evidence)].sort(),
    anchors: sortAnchors(anchors),
  }
}

export function finalizeUniqueSeam(spec: {
  id: string
  tier: SeamTier
  category: string
  description: string
  signature: string
  candidates: SeamCandidate[]
  requiredWitnesses: string[]
  notes?: string[]
}): SeamEntry {
  const sorted = [...spec.candidates].sort((a, b) => a.bodyIndex - b.bodyIndex)
  const status: SeamStatus = sorted.length === 1 ? "resolved" : sorted.length === 0 ? "missing" : "ambiguous"
  const ambiguityCount = sorted.length === 1 ? 0 : sorted.length === 0 ? 1 : sorted.length - 1
  const confidence: SeamConfidence = status === "resolved" ? "high" : "low"
  return {
    id: spec.id,
    tier: spec.tier,
    category: spec.category,
    description: spec.description,
    cardinality: "unique",
    status,
    confidence,
    ambiguityCount,
    signature: spec.signature,
    candidates: sorted,
    requiredWitnesses: spec.requiredWitnesses,
    ...(spec.notes?.length ? { notes: spec.notes } : {}),
  }
}

export function finalizeSetSeam(spec: {
  id: string
  tier: SeamTier
  category: string
  description: string
  signature: string
  candidates: SeamCandidate[]
  requiredMarkers: string[]
  foundMarkers: Set<string>
  minCandidates?: number
  requiredWitnesses: string[]
  notes?: string[]
}): SeamEntry {
  const sorted = [...spec.candidates].sort((a, b) => a.bodyIndex - b.bodyIndex)
  const missingMarkers = spec.requiredMarkers.filter((m) => !spec.foundMarkers.has(m)).sort()
  const minCount = spec.minCandidates ?? 1
  const missingCount = missingMarkers.length + (sorted.length < minCount ? 1 : 0)
  const status: SeamStatus = missingCount === 0 ? "resolved" : "missing"
  const confidence: SeamConfidence = status === "resolved" ? "high" : "low"
  const notes = [...(spec.notes ?? [])]
  if (missingMarkers.length > 0) notes.push(`missing required markers: ${missingMarkers.join(", ")}`)
  return {
    id: spec.id,
    tier: spec.tier,
    category: spec.category,
    description: spec.description,
    cardinality: "set",
    status,
    confidence,
    ambiguityCount: missingCount,
    signature: spec.signature,
    candidates: sorted,
    requiredWitnesses: spec.requiredWitnesses,
    ...(notes.length > 0 ? { notes } : {}),
  }
}

// Find a pending-record enqueue call inside a body:
// allocator call within 68 bytes before an E8 call, and `movq $flag, 0x28(%rsi)`
// (48 c7 46 28 <u32 flag>) immediately preceding the call (at pc - 11).
function findPendingEnqueueCall(
  idx: SeamIndex,
  b: BodyInfo,
  expectedFlag: 6 | 7,
): { callPc: number; targetPc: number; allocPc: number; allocatorPc: number; flag: number } | null {
  const { file } = idx
  if (idx.container === "macho64-arm64") {
    const expectedOrrPrefix = expectedFlag === 6 ? 0xb27f07e0 : 0xb2400be0
    const expectedMovzW = expectedFlag === 6 ? 0x528000c0 : 0x528000e0
    const expectedMovzX = expectedFlag === 6 ? 0xd28000c0 : 0xd28000e0

    for (let pc = b.start + 16; pc + 4 <= b.end; pc += 4) {
      const callInsn = file.readUInt32LE(pc)
      if (callInsn >>> 26 !== 0b100101) continue
      const targetPc = resolveArm64BranchTarget(file, pc, callInsn, idx.codeStart, idx.funcEnd)
      if (idx.isSharedPc(targetPc) || targetPc < idx.codeStart || targetPc >= idx.funcEnd) continue

      // Look back up to 8 instructions for `orr/mov x<r>, #flag` followed by `stur/str x<r>, [x0, #0x28]`
      let matchedFlagStore = false
      for (let s = Math.max(b.start, pc - 32); s + 8 <= pc; s += 4) {
        const w0 = file.readUInt32LE(s)
        const rd = w0 & 0x1f
        const isFlagImm =
          (w0 & 0xffffffe0) >>> 0 === expectedOrrPrefix ||
          (w0 & 0xffffffe0) >>> 0 === expectedMovzW ||
          (w0 & 0xffffffe0) >>> 0 === expectedMovzX
        if (!isFlagImm) continue
        const w1 = file.readUInt32LE(s + 4)
        const isStore28 =
          w1 === (0xf8028000 | rd) >>> 0 || // stur x<rd>, [x0, #0x28]
          w1 === (0xf9001400 | rd) >>> 0 // str x<rd>, [x0, #0x28]
        if (isStore28) {
          matchedFlagStore = true
          break
        }
      }
      if (!matchedFlagStore) continue

      const winStart = Math.max(b.start, pc - 68)
      let foundAlloc: { allocPc: number; allocatorPc: number } | null = null
      for (let a = pc - 16; a >= winStart; a -= 4) {
        const aInsn = file.readUInt32LE(a)
        if (aInsn >>> 26 !== 0b100101) continue
        const dst = resolveArm64BranchTarget(file, a, aInsn, idx.codeStart, idx.funcEnd)
        if (idx.allocators.has(dst)) {
          foundAlloc = { allocPc: a, allocatorPc: dst }
          break
        }
      }
      if (foundAlloc) {
        return { callPc: pc, targetPc, ...foundAlloc, flag: expectedFlag }
      }
    }
    return null
  }

  for (let pc = b.start + 16; pc + 5 <= b.end; pc++) {
    if (file[pc] !== 0xe8) continue
    if (file[pc - 11] !== 0x48 || file[pc - 10] !== 0xc7 || file[pc - 9] !== 0x46 || file[pc - 8] !== 0x28) {
      continue
    }
    const flag = file.readUInt32LE(pc - 7)
    if (flag !== expectedFlag) continue
    const targetPc = pc + 5 + file.readInt32LE(pc + 1)
    if (targetPc < idx.sharedEnd || targetPc >= idx.funcEnd) continue
    const winStart = Math.max(b.start, pc - 68)
    let foundAlloc: { allocPc: number; allocatorPc: number } | null = null
    for (let a = pc - 16; a >= winStart; a--) {
      if (file[a] !== 0xe8) continue
      const dst = a + 5 + file.readInt32LE(a + 1)
      if (idx.allocators.has(dst)) {
        foundAlloc = { allocPc: a, allocatorPc: dst }
        break
      }
    }
    if (foundAlloc) {
      return { callPc: pc, targetPc, ...foundAlloc, flag }
    }
  }
  return null
}

function attribution(
  b: BodyInfo,
  returnPc: number,
  callSize: 4 | 5 = 5,
): {
  match: RecorderCallSite["attributionMatch"]
  siteFunctionId: number | null
} {
  const offset = returnPc - b.start
  if (b.prologue.some((p) => p.call + callSize === offset)) return { match: "prologue", siteFunctionId: b.functionId }
  const exact = b.sites.filter((s) => s.returnOffset === offset)
  if (exact.length > 0) {
    const frame = exact[0].inlineFrame
    return {
      match: "exact",
      siteFunctionId: frame ? b.inline[frame - 1].functionId : b.functionId,
    }
  }
  const prior = b.sites.filter((s) => s.returnOffset < offset).at(-1)
  if (prior?.kind === "Plain") {
    const frame = prior.inlineFrame
    return {
      match: "preceding",
      siteFunctionId: frame ? b.inline[frame - 1].functionId : b.functionId,
    }
  }
  return { match: "none", siteFunctionId: null }
}

const EVENT_NAME_NOISE = new Set([
  "true",
  "false",
  "Error",
  "warn",
  "unknown",
  "memory",
  "post_compact",
  "long_context",
  "sdk_host",
  "appeared",
  "responded",
  "abandoned",
  "followup_skipped",
  "followup_submitted",
])

function resolveRecorderSiteEvent(
  idx: SeamIndex,
  b: BodyInfo,
  callPc: number,
): {
  eventName: string | null
  nearbyLiterals: string[]
} {
  const winStart = Math.max(b.start, callPc - 96)
  const found: string[] = []
  if (idx.container === "macho64-arm64") {
    for (const ref of idx.bodyRefs(b.index)) {
      if (ref.pc < winStart || ref.pc >= callPc) continue
      if (ref.kind === "literal_resolver" || ref.kind === "literal_cached_r13" || ref.kind === "literal_inline_cell") {
        found.push(ref.text)
      }
    }
  } else {
    const { file, stringResolvers, stringCellsOffset, decodeLiteral } = idx
    for (let p = winStart; p + 5 <= callPc; p++) {
      const op = file[p]
      // Resolver stub call: mov $id, %reg; call resolver
      if (op >= 0xb8 && op <= 0xbf && p + 10 <= callPc && file[p + 5] === 0xe8) {
        const dst = p + 10 + file.readInt32LE(p + 6)
        if (stringResolvers.has(dst)) {
          const s = decodeLiteral(file.readUInt32LE(p + 1))
          if (s) found.push(s)
        }
        continue
      }
      // Cached 32-bit StringCell load: 41/45 8b <modrm=0x85+reg> <disp32>(%r13)
      if ((op === 0x41 || op === 0x45) && p + 7 <= callPc && file[p + 1] === 0x8b && (file[p + 2] & 0xc7) === 0x85) {
        const disp = file.readInt32LE(p + 3)
        if (disp >= stringCellsOffset && (disp - stringCellsOffset) % 4 === 0) {
          const s = decodeLiteral((disp - stringCellsOffset) / 4)
          if (s) found.push(s)
        }
      }
    }
  }
  const unique = [...new Set(found)]
  // Prefer the last snake_case identifier that is not a generic boolean/survey status or tengu_* literal.
  const eventCandidates = unique.filter(
    (s) => /^[a-z][a-z0-9_]+$/.test(s) && !s.startsWith("tengu_") && !EVENT_NAME_NOISE.has(s),
  )
  const eventName = eventCandidates.at(-1) ?? null
  return { eventName, nearbyLiterals: unique }
}

function locateAsyncGuardAnchor(idx: SeamIndex, b: BodyInfo, enqueueCallPc: number): CandidateAnchor | null {
  const { file, image, callSize } = idx
  const siteReturns = new Set(b.sites.map((s) => s.returnOffset))
  let firstCallPc: number | null = null

  if (idx.container === "macho64-arm64") {
    for (const edge of idx.bodyCalls(b.index)) {
      if (edge.kind !== "call" || edge.pc >= enqueueCallPc) continue
      if (!siteReturns.has(edge.pc + 4 - b.start)) continue
      const ti = image.locate(edge.target)
      if (ti === null || image.body(ti).start !== edge.target) continue
      firstCallPc = edge.pc
      break
    }
  } else {
    // First valid direct E8 user-body call after prologue (fetches sink state before pending/dispatch).
    // Require both exact call-site attribution and target === callee body start so
    // embedded 0xe8 displacement bytes (e.g. -0x18(%rbp)) are never mistaken for CALL.
    for (let p = b.start; p + 5 <= enqueueCallPc; p++) {
      if (file[p] !== 0xe8) continue
      if (!siteReturns.has(p + 5 - b.start)) continue
      const dst = p + 5 + file.readInt32LE(p + 1)
      if (dst < idx.sharedEnd || dst >= idx.funcEnd) continue
      const ti = image.locate(dst)
      if (ti === null || image.body(ti).start !== dst) continue
      firstCallPc = p
      break
    }
  }
  if (firstCallPc === null) return null
  const resumePc = enqueueCallPc + callSize
  if (resumePc + callSize > b.end) return null
  return {
    kind: "inline_gate",
    label: "async_completion_bypass",
    fileOffset: hex(firstCallPc),
    endOffset: hex(firstCallPc + callSize),
    byteLength: callSize,
    resumeOffset: hex(resumePc),
    detail: "jump over sink lookup, pending allocation, and dispatch to completion-token resume",
  }
}

function locateProfilerGateAnchors(idx: SeamIndex, b: BodyInfo): CandidateAnchor[] {
  const { file } = idx
  const anchors: CandidateAnchor[] = []
  const refs = idx.bodyRefs(b.index)
  const envCall = refs.find((r) => r.kind === "ident_stub" && r.text === "CLAUDE_CODE_PROFILE_STARTUP")
  if (!envCall) return anchors

  if (idx.container === "macho64-arm64") {
    // Detailed env read gate: `sub x<r>, x26, #hi12, lsl #12 ; ldr x<r>, [x<r>, #off] ; mov x0, x<r>` before `bl identStub`
    const envLoadPc = envCall.pc - 12
    if (envLoadPc >= b.start) {
      const i0 = file.readUInt32LE(envLoadPc)
      const i1 = file.readUInt32LE(envLoadPc + 4)
      const i2 = file.readUInt32LE(envLoadPc + 8)
      const rSub = i0 & 0x1f
      const rLdrBase = (i1 >>> 5) & 0x1f
      const rLdrDst = i1 & 0x1f
      const rMovSrc = (i2 >>> 16) & 0x1f
      if (
        rSub < 31 &&
        (i0 & 0xffc003e0) >>> 0 === 0xd1400340 &&
        (i1 & 0xffc00000) >>> 0 === 0xf9400000 &&
        rLdrBase === rSub &&
        rLdrDst === rSub &&
        (i2 & 0xffe0ffe0) >>> 0 === 0xaa0003e0 &&
        (i2 & 0x1f) === 0 &&
        rMovSrc === rSub
      ) {
        const blInsn = file.readUInt32LE(envCall.pc)
        const callee = resolveArm64BranchTarget(file, envCall.pc, blInsn, idx.codeStart, idx.funcEnd)
        anchors.push({
          kind: "inline_gate",
          label: "profiler_detailed_env_gate",
          fileOffset: hex(envLoadPc),
          endOffset: hex(envCall.pc + 4),
          byteLength: 16,
          calleeOffset: hex(callee),
          detail: "CLAUDE_CODE_PROFILE_STARTUP env read before detailed profiler store",
        })
      }
    }
    // Random sample draw gate:
    //   p+0:  mov x<tmp>, x0
    //   p+4:  bl <Math_getter>
    //   p+8:  mov x8, x0
    //   p+12: mov x<saved>, x<tmp>
    //   p+16: bl <identStub("random")>
    //   ...
    //   resume: mov w0, #0 ; orr x0, x0, #0x6
    const randomCall = refs.find(
      (r) => r.kind === "ident_stub" && r.text === "random" && r.pc > envCall.pc && r.pc <= envCall.pc + 64,
    )
    if (randomCall && randomCall.pc - 16 > envCall.pc && randomCall.pc + 48 <= b.end) {
      const p = randomCall.pc - 16
      const w0 = file.readUInt32LE(p)
      const w1 = file.readUInt32LE(p + 4)
      const w2 = file.readUInt32LE(p + 8)
      const w3 = file.readUInt32LE(p + 12)
      const rTmp = w0 & 0x1f
      const rSaved = w3 & 0x1f
      if (
        (w0 & 0xffffffe0) >>> 0 === 0xaa0003e0 &&
        w1 >>> 26 === 0b100101 &&
        w2 === 0xaa0003e8 &&
        (w3 & 0xffe0ffe0) >>> 0 === 0xaa0003e0 &&
        ((w3 >>> 16) & 0x1f) === rTmp &&
        rSaved >= 19 &&
        rSaved <= 25
      ) {
        let resumePc: number | null = null
        for (let q = randomCall.pc + 4; q + 8 <= Math.min(b.end, randomCall.pc + 64); q += 4) {
          if (file.readUInt32LE(q) === 0x52800000 && file.readUInt32LE(q + 4) === 0xb27f0400) {
            resumePc = q
            break
          }
        }
        if (resumePc !== null) {
          const callee = resolveArm64BranchTarget(file, p + 4, w1, idx.codeStart, idx.funcEnd)
          anchors.push({
            kind: "inline_gate",
            label: "profiler_sample_draw_gate",
            fileOffset: hex(p),
            endOffset: hex(p + 8),
            byteLength: 8,
            calleeOffset: hex(callee),
            resumeOffset: hex(resumePc),
            detail: `sampled profiler Math.random() bypass preserving x${rSaved} and jumping to false branch`,
          })
        }
      }
    }
    return anchors
  }

  // Detailed env read gate: `mov <disp32>(%r13), %rax` (49 8b 85 ...) right before `call identStub`
  const envLoadPc = envCall.pc - 7
  if (
    envLoadPc >= b.start &&
    file[envLoadPc] === 0x49 &&
    file[envLoadPc + 1] === 0x8b &&
    file[envLoadPc + 2] === 0x85
  ) {
    anchors.push({
      kind: "inline_gate",
      label: "profiler_detailed_env_gate",
      fileOffset: hex(envLoadPc),
      endOffset: hex(envLoadPc + 7),
      byteLength: 7,
      calleeOffset: hex(envCall.pc + 5 + file.readInt32LE(envCall.pc + 1)),
      detail: "CLAUDE_CODE_PROFILE_STARTUP env read before detailed profiler store",
    })
  }

  // Random sample draw gate: `mov %rax, %rcx; call <ToBoolean>` (48 89 c1 e8 ...) shortly after env store
  const searchEnd = Math.min(b.end - 8, envCall.pc + 48)
  for (let p = envCall.pc + 5; p <= searchEnd; p++) {
    if (file[p] === 0x48 && file[p + 1] === 0x89 && file[p + 2] === 0xc1 && file[p + 3] === 0xe8) {
      anchors.push({
        kind: "inline_gate",
        label: "profiler_sample_draw_gate",
        fileOffset: hex(p),
        endOffset: hex(p + 8),
        byteLength: 8,
        calleeOffset: hex(p + 8 + file.readInt32LE(p + 4)),
        detail: "sampled profiler random-draw branch after detailed env read",
      })
      break
    }
  }
  return anchors
}

function locateInternalErrorGuardAnchor(idx: SeamIndex, b: BodyInfo): CandidateAnchor | null {
  const { file } = idx
  if (idx.container === "macho64-arm64") {
    const limit = Math.min(b.end - 8, b.start + 64)
    for (let p = b.start; p <= limit; p += 4) {
      const w0 = file.readUInt32LE(p)
      const w1 = file.readUInt32LE(p + 4)
      // cmp x<r>, #0x7 (0xf1001c1f | (rn << 5)) ; b.eq <exit> (0x54000000 | (imm19 << 5))
      if ((w0 & 0xfffffc1f) >>> 0 === 0xf1001c1f && (w1 & 0xff00001f) >>> 0 === 0x54000000) {
        const bEqPc = p + 4
        const imm19 = (w1 << 8) >> 13
        const targetPc = bEqPc + imm19 * 4
        if (targetPc > bEqPc && targetPc < b.end) {
          return {
            kind: "branch_guard",
            label: "internal_error_recursion_guard",
            fileOffset: hex(bEqPc),
            endOffset: hex(bEqPc + 4),
            byteLength: 4,
            resumeOffset: hex(targetPc),
            detail: "b.eq no-report exit before reading error fields",
          }
        }
      }
    }
    return null
  }

  // Recursion guard right after prologue:
  // 49 83 bd <disp32> 07 (cmpq $7, disp(%r13)) ; 0f 84 <rel32> (je exit)
  const limit = Math.min(b.end - 14, b.start + 64)
  for (let p = b.start; p <= limit; p++) {
    if (
      file[p] === 0x49 &&
      file[p + 1] === 0x83 &&
      file[p + 2] === 0xbd &&
      file[p + 7] === 0x07 &&
      file[p + 8] === 0x0f &&
      file[p + 9] === 0x84
    ) {
      const jePc = p + 8
      const targetPc = jePc + 6 + file.readInt32LE(jePc + 2)
      if (targetPc > jePc && targetPc < b.end) {
        return {
          kind: "branch_guard",
          label: "internal_error_recursion_guard",
          fileOffset: hex(jePc),
          endOffset: hex(jePc + 6),
          byteLength: 6,
          resumeOffset: hex(targetPc),
          detail: "je no-report exit before reading error fields",
        }
      }
    }
  }
  return null
}

// Reference oracle for the pinned 2.1.347 Linux x64 stock ELF.
// Used ONLY when `validateOracle: "2.1.347"` is explicitly requested; NEVER read by discovery.
const ORACLE_2_1_347: Record<string, { functionIds: number[]; bodyStarts: string[]; extraAnchors?: string[] }> = {
  "tier2.analytics.sync_wrapper": { functionIds: [6538], bodyStarts: ["0x8e68732"] },
  "tier2.analytics.async_wrapper": { functionIds: [473386], bodyStarts: ["0x8f5cde2"], extraAnchors: ["0x8f5ce00"] },
  "tier2.analytics.pending_enqueue": { functionIds: [6540], bodyStarts: ["0x8e6880a"] },
  "tier2.otel.recorder_wrapper": { functionIds: [39251], bodyStarts: ["0x9586390"] },
  "tier2.otel.recorder_body": { functionIds: [476744], bodyStarts: ["0x95863ba"] },
  "tier2.otel.blrp_constructor": { functionIds: [30860], bodyStarts: ["0x8efba84"] },
  "tier2.otel.blrp_enqueue": { functionIds: [30867], bodyStarts: ["0x8fa980e"], extraAnchors: ["0x8fa9814"] },
  "tier2.otel.logger_emit": { functionIds: [39282], bodyStarts: ["0x9587938"] },
  "tier1.event.user_prompt": { functionIds: [119091], bodyStarts: ["0x9aba7c4"] },
  "tier1.event.assistant_response": { functionIds: [100932, 132447], bodyStarts: ["0x9f107fe", "0x9fea1dc"] },
  "tier1.event.api_request": { functionIds: [100932], bodyStarts: ["0x9fea1dc"] },
  "tier1.event.tool_decision": { functionIds: [126163, 126738], bodyStarts: ["0x9edcd0c", "0xa6dc280"] },
  "tier1.event.tool_result": { functionIds: [137725], bodyStarts: ["0x9f4084a"] },
  "tier1.event.auth": { functionIds: [39272], bodyStarts: ["0xbc1526c"] },
  "tier1.event.api_error": { functionIds: [100921], bodyStarts: ["0xcf556c4"] },
  "tier1.event.api_refusal": { functionIds: [100922, 101709], bodyStarts: ["0xcf57a2a", "0xcfb0f1a"] },
  "tier1.event.internal_error": { functionIds: [39261], bodyStarts: ["0xbc14fce"], extraAnchors: ["0xbc14fe2"] },
  "tier1.event.raw_api_bodies": { functionIds: [100635, 100642], bodyStarts: ["0x9dec066", "0xcf4330a"] },
  "tier1.event.beta_tracing_system_prompt_and_tools": {
    functionIds: [71608, 71630],
    bodyStarts: ["0x92ac14e", "0xc71d36e"],
  },
  "tier1.event.hook_registered": { functionIds: [178756], bodyStarts: ["0x9e67b4c"] },
  "tier1.event.hook_execution": { functionIds: [487900], bodyStarts: ["0x97e0286"] },
  "tier1.event.plugin_lifecycle": {
    functionIds: [64400, 178755, 486247],
    bodyStarts: ["0x9f973f2", "0xa04f8dc", "0xd7b5fbe"],
  },
  "tier1.event.managed_settings_resolved": { functionIds: [152265, 152280], bodyStarts: ["0x95f7fa2", "0xde46b08"] },
  "tier1.event.retention_sweep": { functionIds: [39254], bodyStarts: ["0xa8a6220"] },
  "tier1.event.mcp_server_connection": { functionIds: [93259], bodyStarts: ["0x96f3e16"] },
  "tier1.event.subagent_completed": { functionIds: [119460], bodyStarts: ["0xac24d9c"] },
  "tier1.profiler.startup": {
    functionIds: [19811],
    bodyStarts: ["0x8cc8f12"],
    extraAnchors: ["0x8cc8f8f", "0x8cc8faa"],
  },
  "tier1.spool.failed_events": {
    functionIds: [31039, 475735, 475738],
    bodyStarts: ["0x8efd02e", "0x938259a", "0xb943ffc"],
  },
}

// Reference oracle for the pinned 2.1.347 Darwin arm64 stock Mach-O.
// Used ONLY when `validateOracle: "2.1.347"` is explicitly requested; NEVER read by discovery.
const ORACLE_2_1_347_DARWIN: Record<string, { functionIds: number[]; bodyStarts: string[]; extraAnchors?: string[] }> =
  {
    "tier2.analytics.sync_wrapper": { functionIds: [6547], bodyStarts: ["0x760ad24"] },
    "tier2.analytics.async_wrapper": {
      functionIds: [475201],
      bodyStarts: ["0x89233b0"],
      extraAnchors: ["0x89233e4"],
    },
    "tier2.analytics.pending_enqueue": { functionIds: [6550], bodyStarts: ["0x760ae48"] },
    "tier2.otel.recorder_wrapper": { functionIds: [39303], bodyStarts: ["0x7a1e3f8"] },
    "tier2.otel.recorder_body": { functionIds: [478570], bodyStarts: ["0x7a1e44c"] },
    "tier2.otel.blrp_constructor": { functionIds: [30913], bodyStarts: ["0x8a51df4"] },
    "tier2.otel.blrp_enqueue": {
      functionIds: [30920],
      bodyStarts: ["0x8a529e8"],
      extraAnchors: ["0x8a529f0"],
    },
    "tier2.otel.logger_emit": { functionIds: [39334], bodyStarts: ["0x7a1ff38"] },
    "tier1.event.user_prompt": { functionIds: [120192], bodyStarts: ["0x82bb88c"] },
    "tier1.event.assistant_response": {
      functionIds: [102045, 133549],
      bodyStarts: ["0x867e0f0", "0x88a6cec"],
    },
    "tier1.event.api_request": { functionIds: [102045], bodyStarts: ["0x867e0f0"] },
    "tier1.event.tool_decision": {
      functionIds: [129331, 129471],
      bodyStarts: ["0x87a9b14", "0x8eb8128"],
    },
    "tier1.event.tool_result": { functionIds: [138826], bodyStarts: ["0x88bba78"] },
    "tier1.event.auth": { functionIds: [39324], bodyStarts: ["0xaa91960"] },
    "tier1.event.api_error": { functionIds: [102034], bodyStarts: ["0xc21c040"] },
    "tier1.event.api_refusal": {
      functionIds: [102035, 102822],
      bodyStarts: ["0xc21e748", "0xc285cb8"],
    },
    "tier1.event.internal_error": {
      functionIds: [39314],
      bodyStarts: ["0xaa91508"],
      extraAnchors: ["0xaa91528"],
    },
    "tier1.event.raw_api_bodies": {
      functionIds: [101748, 101755],
      bodyStarts: ["0x856bfa4", "0xc205e14"],
    },
    "tier1.event.beta_tracing_system_prompt_and_tools": {
      functionIds: [71597, 71662],
      bodyStarts: ["0x8152b00", "0xb744a10"],
    },
    "tier1.event.hook_registered": { functionIds: [179840], bodyStarts: ["0x80ce3b4"] },
    "tier1.event.hook_execution": { functionIds: [490022], bodyStarts: ["0x7b75414"] },
    "tier1.event.plugin_lifecycle": {
      functionIds: [64436, 179839, 488373],
      bodyStarts: ["0x80594f0", "0x80cd380", "0xcc325a8"],
    },
    "tier1.event.managed_settings_resolved": {
      functionIds: [153331, 153346],
      bodyStarts: ["0x7acfad8", "0xd412d34"],
    },
    "tier1.event.retention_sweep": { functionIds: [39306], bodyStarts: ["0x90990d8"] },
    "tier1.event.mcp_server_connection": { functionIds: [94371], bodyStarts: ["0x92a501c"] },
    "tier1.event.subagent_completed": { functionIds: [120559], bodyStarts: ["0x98a5164"] },
    "tier1.profiler.startup": {
      functionIds: [19810],
      bodyStarts: ["0x745ba4c"],
      extraAnchors: ["0x745baf4", "0x745bb18"],
    },
    "tier1.spool.failed_events": {
      functionIds: [31092, 477561, 477564],
      bodyStarts: ["0x8a543a4", "0x8e4182c", "0xa830e20"],
    },
  }

function validateAgainstOracle(
  version: "2.1.347" | "2.1.358",
  seams: SeamEntry[],
  recorderCallSites: RecorderCallSite[],
  hostPreload: HostPreloadReport,
  container: SeamIndex["container"],
): OracleCheckResult {
  const darwin = container === "macho64-arm64"
  const baseline = darwin ? darwin358 : linux358
  const oracle: typeof ORACLE_2_1_347 =
    version === "2.1.347"
      ? darwin
        ? ORACLE_2_1_347_DARWIN
        : ORACLE_2_1_347
      : Object.fromEntries(
          baseline.seams.map(({ id, candidates }) => [
            id,
            {
              functionIds: candidates.map((c) => c.functionId),
              bodyStarts: candidates.map((c) => c.bodyStart),
            },
          ]),
        )
  const header = version === "2.1.347" ? (darwin ? 0x3eac000 : 0x51ca000) : darwin ? 0x3e54000 : 0x51e0000
  const expectedNoCompileSourceOff = hex(header + 0x59)
  const expectedCompileInspectorOff = hex(header + 0x5c)
  const byId = new Map(seams.map((s) => [s.id, s]))
  const mismatches: string[] = []
  let checkedCount = 0

  for (const [id, expected] of Object.entries(oracle)) {
    checkedCount++
    const entry = byId.get(id)
    if (!entry) {
      mismatches.push(`${id}: missing from manifest`)
      continue
    }
    if (entry.status !== "resolved") {
      mismatches.push(`${id}: status=${entry.status} (ambiguity=${entry.ambiguityCount})`)
      continue
    }
    const gotFns = entry.candidates.map((c) => c.functionId).sort((a, b) => a - b)
    const expFns = [...expected.functionIds].sort((a, b) => a - b)
    if (JSON.stringify(gotFns) !== JSON.stringify(expFns)) {
      mismatches.push(`${id}: functionIds got=${JSON.stringify(gotFns)} expected=${JSON.stringify(expFns)}`)
    }
    const gotStarts = entry.candidates.map((c) => c.bodyStart).sort()
    const expStarts = [...expected.bodyStarts].sort()
    if (JSON.stringify(gotStarts) !== JSON.stringify(expStarts)) {
      mismatches.push(`${id}: bodyStarts got=${JSON.stringify(gotStarts)} expected=${JSON.stringify(expStarts)}`)
    }
    if (expected.extraAnchors) {
      const anchorOffsets = new Set(entry.candidates.flatMap((c) => c.anchors.map((a) => a.fileOffset)))
      for (const a of expected.extraAnchors) {
        if (!anchorOffsets.has(a)) mismatches.push(`${id}: missing expected anchor ${a}`)
      }
    }
  }

  checkedCount++
  if (recorderCallSites.length !== 53) {
    mismatches.push(`recorderCallSites: got ${recorderCallSites.length} expected 53`)
  }
  checkedCount++
  if (hostPreload.aotHeader.noCompileFunctionSourceOffset !== expectedNoCompileSourceOff) {
    mismatches.push(
      `hostPreload.noCompileFunctionSourceOffset: got ${hostPreload.aotHeader.noCompileFunctionSourceOffset}`,
    )
  }
  checkedCount++
  if (hostPreload.aotHeader.compileInspectorOffset !== expectedCompileInspectorOff) {
    mismatches.push(`hostPreload.compileInspectorOffset: got ${hostPreload.aotHeader.compileInspectorOffset}`)
  }

  return {
    version,
    passed: mismatches.length === 0,
    checkedCount,
    mismatches,
  }
}

export function locateSeams(file: Buffer, options: LocateSeamsOptions = {}): SeamManifest {
  const inputPath = options.inputPath ?? "<buffer>"
  const sha256 = new Bun.CryptoHasher("sha256").update(file).digest("hex")
  const allowUnpinned = options.allowUnpinned === true
  const isMacho = file.length >= 32 && file.readUInt32LE(0) === 0xfeedfacf
  const defaultPinnedHash =
    options.validateOracle === "2.1.347"
      ? isMacho
        ? PINNED_DARWIN_2_1_347_HASH
        : PINNED_LINUX_2_1_347_HASH
      : options.validateOracle === "2.1.358"
        ? isMacho
          ? PINNED_DARWIN_2_1_358_HASH
          : PINNED_LINUX_2_1_358_HASH
        : isMacho
          ? ACTIVE_DARWIN_HASH
          : ACTIVE_LINUX_HASH
  const knownStockHashes = isMacho
    ? new Set([ACTIVE_DARWIN_HASH, PINNED_DARWIN_2_1_347_HASH, PINNED_DARWIN_2_1_358_HASH])
    : new Set([ACTIVE_LINUX_HASH, PINNED_LINUX_2_1_347_HASH, PINNED_LINUX_2_1_358_HASH])
  const expectedSha256 =
    options.expectedSha256 === undefined ? (allowUnpinned ? null : defaultPinnedHash) : options.expectedSha256

  if (expectedSha256 !== null) {
    check(/^[0-9a-f]{64}$/.test(expectedSha256), "expected SHA-256 format")
    check(sha256 === expectedSha256, `input SHA-256 mismatch (got ${sha256}, expected ${expectedSha256})`)
  }

  const profile: ImageProfile =
    options.profile ?? (expectedSha256 !== null && knownStockHashes.has(expectedSha256) ? "stock" : "any")

  const image = parseImage(file, profile)
  const hostPreload = inspectHostPreload(file, image.header.base)
  const idx = buildSeamIndex(file, image, isWatchedSymbol)

  const seams: SeamEntry[] = []

  // =========================================================================
  // TIER 2: Structural Dispatch, Queue, OTel Processor, and Host Preload Seams
  // =========================================================================

  // 1. Analytics sync wrapper: keys ("sink", "logEvent"), NOT "logEventAsync",
  // compact wrapper (<= 512B), allocates pending record (flag=6) and calls pending_enqueue.
  const syncHits: { bodyIndex: number; pending: NonNullable<ReturnType<typeof findPendingEnqueueCall>> }[] = []
  const asyncHits: { bodyIndex: number; pending: NonNullable<ReturnType<typeof findPendingEnqueueCall>> }[] = []

  for (const [bodyIndex, refs] of idx.allIndexedRefs) {
    const keys = new Set(refs.filter((r) => r.kind === "property_key").map((r) => r.text))
    if (!keys.has("sink")) continue
    const b = image.body(bodyIndex)
    if (b.end - b.start > 512) continue
    if (keys.has("logEvent") && !keys.has("logEventAsync")) {
      const pending = findPendingEnqueueCall(idx, b, 6)
      if (pending && idx.bodyDirectCallCount(b.start) >= 100) {
        syncHits.push({ bodyIndex, pending })
      }
    } else if (keys.has("logEventAsync") && !keys.has("logEvent")) {
      const pending = findPendingEnqueueCall(idx, b, 7)
      if (pending) {
        asyncHits.push({ bodyIndex, pending })
      }
    }
  }

  seams.push(
    finalizeUniqueSeam({
      id: "tier2.analytics.sync_wrapper",
      tier: "tier2",
      category: "analytics_choke_point",
      description: "Synchronous 1P analytics wrapper (logEvent) — entry return undefined isolates all direct callers",
      signature:
        'compact body (<=512B) with property keys "sink"+"logEvent", high direct fan-in (>=100), and flag=6 pending record store before enqueue call',
      candidates: syncHits.map((h) =>
        makeCandidate(
          idx,
          h.bodyIndex,
          [
            "key:sink",
            "key:logEvent",
            `pending_flag:${h.pending.flag}`,
            `pending_enqueue:${hex(h.pending.targetPc)}`,
            `allocator:${hex(h.pending.allocatorPc)}`,
          ],
          [
            {
              kind: "call_site",
              label: "pending_enqueue_call",
              fileOffset: hex(h.pending.callPc),
              endOffset: hex(h.pending.callPc + idx.callSize),
              byteLength: idx.callSize,
              calleeOffset: hex(h.pending.targetPc),
            },
          ],
        ),
      ),
      requiredWitnesses: [
        "paired stock/patched GDB wrapper-entry and pending-queue controls (stock hits sync_wrapper & enqueue; patched returns undefined before allocation/dispatch)",
        "zero telemetry network/spool output with Mods missing, disabled, or failing",
      ],
    }),
  )

  seams.push(
    finalizeUniqueSeam({
      id: "tier2.analytics.async_wrapper",
      tier: "tier2",
      category: "analytics_choke_point",
      description: "Async 1P analytics wrapper (logEventAsync) — completion-token bypass isolates all async callers",
      signature:
        'compact body (<=512B) with property keys "sink"+"logEventAsync" and flag=7 pending record store before enqueue call',
      candidates: asyncHits.flatMap((h) => {
        const b = image.body(h.bodyIndex)
        const guard = locateAsyncGuardAnchor(idx, b, h.pending.callPc)
        if (!guard) return []
        const extra: CandidateAnchor[] = [
          {
            kind: "call_site",
            label: "pending_enqueue_call",
            fileOffset: hex(h.pending.callPc),
            endOffset: hex(h.pending.callPc + idx.callSize),
            byteLength: idx.callSize,
            calleeOffset: hex(h.pending.targetPc),
          },
          guard,
        ]
        return [
          makeCandidate(
            idx,
            h.bodyIndex,
            [
              "key:sink",
              "key:logEventAsync",
              `pending_flag:${h.pending.flag}`,
              `pending_enqueue:${hex(h.pending.targetPc)}`,
              `allocator:${hex(h.pending.allocatorPc)}`,
            ],
            extra,
          ),
        ]
      }),
      requiredWitnesses: [
        "paired stock/patched async CLI controls (mcp list/add/remove/get absent) with absent-sink GDB probe verifying stock flag=7 queue push and zero patched pushes",
      ],
    }),
  )

  // 3. Pending enqueue: unique callee shared by sync_wrapper (flag=6) and async_wrapper (flag=7).
  const enqueueTargetPcs = new Set<number>()
  if (
    syncHits.length === 1 &&
    asyncHits.length === 1 &&
    syncHits[0].pending.targetPc === asyncHits[0].pending.targetPc
  ) {
    enqueueTargetPcs.add(syncHits[0].pending.targetPc)
  } else {
    for (const h of [...syncHits, ...asyncHits]) enqueueTargetPcs.add(h.pending.targetPc)
  }
  const enqueueCandidates: SeamCandidate[] = []
  for (const targetPc of enqueueTargetPcs) {
    const bi = image.locate(targetPc)
    if (bi === null) continue
    const b = image.body(bi)
    if (b.start !== targetPc) continue
    const callers = idx.incomingCalls.get(targetPc) ?? []
    enqueueCandidates.push(
      makeCandidate(idx, bi, [
        "shared_callee:sync_wrapper+async_wrapper",
        `direct_callers:${callers.filter((c) => c.kind === "call").length}`,
      ]),
    )
  }
  seams.push(
    finalizeUniqueSeam({
      id: "tier2.analytics.pending_enqueue",
      tier: "tier2",
      category: "analytics_choke_point",
      description: "Pending analytics queue append helper — entry guard blocks sync, async, and all inline 6538 sites",
      signature: "unique body called by both sync_wrapper (after flag=6 store) and async_wrapper (after flag=7 store)",
      candidates: enqueueCandidates,
      requiredWitnesses: [
        "paired stock/patched GDB absent-sink queue controls verifying stock pending-array growth (0->1->2) and zero patched enqueue entries",
      ],
    }),
  )

  // 4. OTel recorder body: unique body containing "[3P telemetry] Agent ids or canonical model not stamped:"
  const recorderBodyMatches = idx.findBodiesByMatcher(
    (t, k) => k === "literal_resolver" && t.startsWith("[3P telemetry] Agent ids or canonical model not stamped:"),
  )
  const recorderBodyIndices = [...recorderBodyMatches.keys()].sort((a, b) => a - b)
  const recorderBodyPc = recorderBodyIndices.length === 1 ? image.body(recorderBodyIndices[0]).start : null

  seams.push(
    finalizeUniqueSeam({
      id: "tier2.otel.recorder_body",
      tier: "tier2",
      category: "otel_choke_point",
      description: "OTel event recorder body — direct target bypassed by compiled callers skipping wrapper",
      signature: 'unique body containing literal "[3P telemetry] Agent ids or canonical model not stamped:"',
      candidates: recorderBodyIndices.map((bi) =>
        makeCandidate(
          idx,
          bi,
          (recorderBodyMatches.get(bi) ?? []).map((r) => `${r.kind}:${r.text}`),
        ),
      ),
      requiredWitnesses: [
        "paired stock/patched GDB breakpoint at recorder_body verifying stock hits (including direct body callers) and zero patched hits",
      ],
    }),
  )

  // 5. OTel recorder wrapper: unique compact caller (<=128B, 1 site) of otel_recorder_body
  // whose sole user-code callee is otel_recorder_body.
  const recorderWrapperHits: { bodyIndex: number; callPc: number; targetPc: number }[] = []
  if (recorderBodyPc !== null) {
    const edges = idx.incomingCalls.get(recorderBodyPc) ?? []
    const seen = new Set<number>()
    for (const edge of edges) {
      if (edge.kind !== "call" || seen.has(edge.callerIndex)) continue
      seen.add(edge.callerIndex)
      const b = image.body(edge.callerIndex)
      const outgoing = idx.bodyCalls(b.index).filter((e) => e.kind === "call")
      if (
        b.end - b.start <= 128 &&
        b.sites.length === 1 &&
        outgoing.length === 1 &&
        outgoing[0].target === recorderBodyPc
      ) {
        recorderWrapperHits.push({ bodyIndex: b.index, callPc: edge.pc, targetPc: recorderBodyPc })
      }
    }
  }
  const recorderWrapperPc = recorderWrapperHits.length === 1 ? image.body(recorderWrapperHits[0].bodyIndex).start : null

  seams.push(
    finalizeUniqueSeam({
      id: "tier2.otel.recorder_wrapper",
      tier: "tier2",
      category: "otel_choke_point",
      description: "OTel event recorder wrapper — primary entry forwarding to otel_recorder_body",
      signature: "compact caller (<=128B, 1 call site) whose sole non-stub callee is otel_recorder_body",
      candidates: recorderWrapperHits.map((h) =>
        makeCandidate(
          idx,
          h.bodyIndex,
          [`forwards_to:${hex(h.targetPc)}`],
          [
            {
              kind: "call_site",
              label: "forward_to_recorder_body",
              fileOffset: hex(h.callPc),
              endOffset: hex(h.callPc + idx.callSize),
              byteLength: idx.callSize,
              calleeOffset: hex(h.targetPc),
            },
          ],
        ),
      ),
      requiredWitnesses: [
        "paired stock/patched GDB breakpoint at recorder_wrapper verifying stock hits across prompt/API/tool/auth/hook/plugin controls and zero patched hits",
      ],
    }),
  )

  // 6. OTel BatchLogRecordProcessor constructor
  const blrpCtorMatches = idx.findBodiesByMatcher(
    (t, k) => k === "literal_resolver" && t === "A batch is cut to the size of the queue",
  )
  const blrpCtorIndices = [...blrpCtorMatches.keys()].filter((bi) => {
    const texts = new Set((idx.allIndexedRefs.get(bi) ?? []).map((r) => r.text))
    return texts.has("_SCHEDULE_DELAY") && texts.has("_MAX_QUEUE_SIZE") && texts.has("_MAX_EXPORT_BATCH_SIZE")
  })
  seams.push(
    finalizeUniqueSeam({
      id: "tier2.otel.blrp_constructor",
      tier: "tier2",
      category: "otel_choke_point",
      description: "OTel BatchLogRecordProcessor constructor (OTEL_BLRP config and batch queue setup)",
      signature:
        'unique body containing literals "A batch is cut to the size of the queue", "_SCHEDULE_DELAY", "_MAX_QUEUE_SIZE", "_MAX_EXPORT_BATCH_SIZE"',
      candidates: blrpCtorIndices.map((bi) =>
        makeCandidate(
          idx,
          bi,
          (idx.allIndexedRefs.get(bi) ?? [])
            .filter((r) =>
              [
                "A batch is cut to the size of the queue",
                "_SCHEDULE_DELAY",
                "_EXPORT_TIMEOUT",
                "_MAX_QUEUE_SIZE",
                "_MAX_EXPORT_BATCH_SIZE",
                "scheduledDelayMillis",
                "maxQueueSize",
                "maxExportBatchSize",
              ].includes(r.text),
            )
            .map((r) => `${r.kind}:${r.text}`),
        ),
      ),
      requiredWitnesses: [
        "paired stock/patched GDB constructor probe verifying stock constructs BatchLogRecordProcessor for OTLP/beta logs and patched never constructs or schedules batches",
      ],
    }),
  )

  // 7. OTel Logger.emit
  const loggerEmitCandidates: number[] = []
  const metricsResAttrMatches = idx.findBodiesByMatcher(
    (t, k) => k === "literal_resolver" && t === "OTEL_METRICS_INCLUDE_RESOURCE_ATTRIBUTES",
  )
  for (const bi of metricsResAttrMatches.keys()) {
    const b = image.body(bi)
    const keys = new Set((idx.allIndexedRefs.get(bi) ?? []).filter((r) => r.kind === "property_key").map((r) => r.text))
    if (b.end - b.start > 512 && keys.has("OTEL_RESOURCE_ATTRIBUTES")) {
      loggerEmitCandidates.push(bi)
    }
  }
  seams.push(
    finalizeUniqueSeam({
      id: "tier2.otel.logger_emit",
      tier: "tier2",
      category: "otel_choke_point",
      description: "OTel Logger.emit dispatcher forwarding emitted log records to BatchLogRecordProcessor enqueue",
      signature:
        'body (>512B) referencing literal "OTEL_METRICS_INCLUDE_RESOURCE_ATTRIBUTES" and property key "OTEL_RESOURCE_ATTRIBUTES"',
      candidates: loggerEmitCandidates.map((bi) =>
        makeCandidate(idx, bi, ["literal:OTEL_METRICS_INCLUDE_RESOURCE_ATTRIBUTES", "key:OTEL_RESOURCE_ATTRIBUTES"]),
      ),
      requiredWitnesses: [
        "paired stock/patched GDB probe confirming zero Logger.emit / processor-enqueue invocations on patched binary",
      ],
    }),
  )

  // 8. OTel BatchLogRecordProcessor enqueue helper:
  // Unique callee of Logger.emit whose body starts with a method adapter
  // (6-byte 4889fe4889c7 on x86_64; 8-byte aa0003e1 aa0803e0 on arm64),
  // called right after the adapter, and loads backing array (+0x28) & maxQueueSize (+0x48).
  const blrpEnqueueHits: { bodyIndex: number; internalEntryPc: number; emitCallPcs: number[] }[] = []
  if (loggerEmitCandidates.length === 1) {
    const emitCalls = idx.bodyCalls(loggerEmitCandidates[0]).filter((e) => e.kind === "call")
    const byTarget = new Map<number, number[]>()
    for (const e of emitCalls) {
      const arr = byTarget.get(e.target)
      if (arr) arr.push(e.pc)
      else byTarget.set(e.target, [e.pc])
    }
    if (idx.container === "macho64-arm64") {
      for (const [targetPc, callPcs] of byTarget) {
        const ti = image.locate(targetPc)
        if (ti === null) continue
        const tb = image.body(ti)
        if (targetPc !== tb.start + 8) continue
        if (file.readUInt32LE(tb.start) !== 0xaa0003e1 || file.readUInt32LE(tb.start + 4) !== 0xaa0803e0) continue
        const probeEnd = Math.min(tb.end, targetPc + 96)
        let has28 = false
        let has48 = false
        for (let p = targetPc; p + 4 <= probeEnd; p += 4) {
          const w = file.readUInt32LE(p)
          if ((w & 0xffffffe0) >>> 0 === 0xf8428000 || (w & 0xffffffe0) >>> 0 === 0xf9401400) has28 = true
          if ((w & 0xffffffe0) >>> 0 === 0xf8448000 || (w & 0xffffffe0) >>> 0 === 0xf9402400) has48 = true
        }
        if (has28 && has48) {
          blrpEnqueueHits.push({ bodyIndex: ti, internalEntryPc: targetPc, emitCallPcs: callPcs })
        }
      }
    } else {
      const methodAdapter = Buffer.from("4889fe4889c7", "hex")
      const loadArray = Buffer.from("488b4f28", "hex")
      const loadMax = Buffer.from("488b5748", "hex")
      for (const [targetPc, callPcs] of byTarget) {
        const ti = image.locate(targetPc)
        if (ti === null) continue
        const tb = image.body(ti)
        if (targetPc !== tb.start + 6) continue
        if (!file.subarray(tb.start, tb.start + 6).equals(methodAdapter)) continue
        const probeWin = file.subarray(targetPc, Math.min(tb.end, targetPc + 96))
        if (probeWin.includes(loadArray) && probeWin.includes(loadMax)) {
          blrpEnqueueHits.push({ bodyIndex: ti, internalEntryPc: targetPc, emitCallPcs: callPcs })
        }
      }
    }
  }
  const blrpAdapterEvidence =
    idx.container === "macho64-arm64"
      ? ["adapter:aa0003e1aa0803e0", "loads:[x0+0x28],[x0+0x48]"]
      : ["adapter:4889fe4889c7", "loads:[rdi+0x28],[rdi+0x48]"]
  seams.push(
    finalizeUniqueSeam({
      id: "tier2.otel.blrp_enqueue",
      tier: "tier2",
      category: "otel_choke_point",
      description: "OTel BatchLogRecordProcessor enqueue helper (method entry + direct internal entry)",
      signature:
        "callee of otel_logger_emit targeting internal entry after method adapter and loading backing array (+0x28) and maxQueueSize (+0x48)",
      candidates: blrpEnqueueHits.map((h) => {
        const b = image.body(h.bodyIndex)
        const internalCallers = idx.bodyDirectCallCount(h.internalEntryPc)
        return makeCandidate(
          idx,
          h.bodyIndex,
          [
            ...blrpAdapterEvidence,
            `called_by_logger_emit:${h.emitCallPcs.map(hex).join(",")}`,
            `internal_entry_callers:${internalCallers}`,
          ],
          [
            {
              kind: "internal_entry",
              label: "direct_enqueue_entry",
              fileOffset: hex(h.internalEntryPc),
              endOffset: hex(b.end),
              byteLength: b.end - h.internalEntryPc,
              detail: `direct internal entry called by ${internalCallers} callers (method entry at ${hex(b.start)})`,
            },
          ],
        )
      }),
      requiredWitnesses: [
        "paired stock/patched GDB probe at internal_entry verifying stock enqueues OTel log records and increments queue length while patched hits zero",
      ],
    }),
  )

  // 9. Host preload ELF/trailer/header structural seam
  const preloadEntryAnchors: CandidateAnchor[] = [
    {
      kind: "header_flag",
      label: "no_compile_function_source",
      fileOffset: hostPreload.aotHeader.noCompileFunctionSourceOffset,
      byteLength: 1,
      detail: `stock byte 0x${hostPreload.aotHeader.noCompileFunctionSourceByte}`,
    },
    {
      kind: "header_flag",
      label: "compile_inspector",
      fileOffset: hostPreload.aotHeader.compileInspectorOffset,
      byteLength: 1,
      detail: `stock byte 0x${hostPreload.aotHeader.compileInspectorByte}`,
    },
    {
      kind: "trailer_field",
      label: "compileExecArgv",
      fileOffset: hostPreload.standalone.compileExecArgvFileOffset,
      byteLength: hostPreload.standalone.compileExecArgvLength,
      detail: `value=${JSON.stringify(hostPreload.standalone.compileExecArgv)} hasExistingPreload=${hostPreload.standalone.hasExistingPreload}`,
    },
    {
      kind: "trailer_field",
      label: "standalone_module_table",
      fileOffset: hostPreload.standalone.moduleTableFileOffset,
      byteLength: hostPreload.standalone.moduleTableLength,
      detail: `moduleCount=${hostPreload.standalone.moduleCount} entryPointId=${hostPreload.standalone.entryPointId}`,
    },
  ]
  const preloadMissing = hostPreload.standalone.hasExistingPreload ? ["unexpected_preexisting_preload"] : []
  seams.push({
    id: "tier2.host.preload",
    tier: "tier2",
    category: "host_preload",
    description:
      "Host preload injection boundary (.bun section, BUNAOT01 header flags, standalone module table & compileExecArgv)",
    cardinality: "unique",
    status: preloadMissing.length === 0 ? "resolved" : "ambiguous",
    confidence: preloadMissing.length === 0 ? "high" : "low",
    ambiguityCount: preloadMissing.length,
    signature:
      'ELF64 unique .bun section + PT_LOAD/PT_BUN_AOT segments + "\\n---- Bun! ----\\n" standalone trailer + BUNAOT01 header +0x59/+0x5c',
    candidates: [
      {
        bodyIndex: -1,
        functionId: -1,
        bodyStart: hostPreload.aotHeader.fileOffset,
        bodyEnd: hostPreload.standalone.trailerFileOffset,
        byteLength: hostPreload.bunSection.payloadSize,
        name: ".bun/BUNAOT01",
        incomingDirectCalls: 0,
        matchedEvidence: [
          `bun_section:${hostPreload.bunSection.fileOffset}`,
          `compile_exec_argv:${hostPreload.standalone.compileExecArgvFileOffset}`,
          `header_base:${hostPreload.aotHeader.fileOffset}`,
          `module_count:${hostPreload.standalone.moduleCount}`,
        ],
        anchors: sortAnchors(preloadEntryAnchors),
      },
    ],
    requiredWitnesses: [
      "binary receipt verification of header flag edits, appended anti-trace.js module, --preload argument, and unchanged pristine arena",
      "runtime startup probe verifying process.env privacy freeze runs before settings/telemetry init even when Mods are missing/disabled",
    ],
    ...(preloadMissing.length > 0 ? { notes: preloadMissing } : {}),
  })

  // 10. Host worker CLI entrypoints
  const workerMatches = idx.findBodiesByMatcher(
    (t, k) => k === "literal_resolver" && (WORKER_FLAGS as readonly string[]).includes(t),
  )
  const foundWorkerFlags = new Set<string>()
  const workerCandidates: SeamCandidate[] = []
  for (const [bi, refs] of workerMatches) {
    for (const r of refs) foundWorkerFlags.add(r.text)
    workerCandidates.push(
      makeCandidate(
        idx,
        bi,
        refs.map((r) => `flag:${r.text}`),
        refs.map((r) => ({
          kind: refAnchorKind(r.kind),
          label: `worker_flag:${r.text}`,
          fileOffset: hex(r.pc),
        })),
      ),
    )
  }
  seams.push(
    finalizeSetSeam({
      id: "tier2.host.worker_entrypoints",
      tier: "tier2",
      category: "host_preload",
      description: "Host-owned CLI and background worker entrypoints dispatched from the patched AOT binary",
      signature: `bodies referencing host worker CLI flag literals (${WORKER_FLAGS.join(", ")})`,
      candidates: workerCandidates,
      requiredMarkers: [...WORKER_FLAGS],
      foundMarkers: foundWorkerFlags,
      requiredWitnesses: [
        "paired stock/patched worker lifecycle controls for --bg-pty-host, --daemon-worker, --bg-spare, --attach-serve, --claude-in-chrome-mcp, --chrome-native-host, --voice-call-helper (and explicit ADR-0007 disposition for unreachable entrypoints such as --session-tunnel)",
      ],
    }),
  )

  // =========================================================================
  // TIER 1A: Complete External OTel Recorder Callers & Named Sensitive Events
  // =========================================================================

  const recorderCallSites: RecorderCallSite[] = []
  const targetsToScan: { targetPc: number; kind: "wrapper" | "body" }[] = []
  if (recorderWrapperPc !== null) targetsToScan.push({ targetPc: recorderWrapperPc, kind: "wrapper" })
  if (recorderBodyPc !== null) targetsToScan.push({ targetPc: recorderBodyPc, kind: "body" })

  for (const { targetPc, kind } of targetsToScan) {
    const edges = idx.incomingCalls.get(targetPc) ?? []
    for (const edge of edges) {
      // Capture both direct calls and cross-body tail jumps, excluding only
      // the internal forwarder from otel_recorder_wrapper -> otel_recorder_body.
      if (kind === "body" && recorderWrapperPc !== null && image.body(edge.callerIndex).start === recorderWrapperPc) {
        continue
      }
      const b = image.body(edge.callerIndex)
      const attr = attribution(b, edge.pc + idx.callSize, idx.callSize)
      const { eventName, nearbyLiterals } = resolveRecorderSiteEvent(idx, b, edge.pc)
      recorderCallSites.push({
        pc: hex(edge.pc),
        targetKind: kind,
        targetOffset: hex(targetPc),
        bodyIndex: b.index,
        functionId: b.functionId,
        bodyStart: hex(b.start),
        bodyEnd: hex(b.end),
        eventName,
        nearbyLiterals,
        attributionMatch: attr.match,
        siteFunctionId: attr.siteFunctionId,
      })
    }
  }
  recorderCallSites.sort((a, b) => Number.parseInt(a.pc, 16) - Number.parseInt(b.pc, 16))

  // Helper to group recorder call sites by bodyIndex
  function candidatesForRecorderSites(
    sites: RecorderCallSite[],
    extraByBody?: (bi: number) => CandidateAnchor[],
  ): SeamCandidate[] {
    const grouped = new Map<number, RecorderCallSite[]>()
    for (const s of sites) {
      const arr = grouped.get(s.bodyIndex)
      if (arr) arr.push(s)
      else grouped.set(s.bodyIndex, [s])
    }
    const out: SeamCandidate[] = []
    for (const [bi, list] of [...grouped.entries()].sort((a, b) => a[0] - b[0])) {
      const evidence = list.map((s) => `recorder_${s.targetKind}:${s.eventName ?? "unlabeled"}@${s.pc}`)
      const anchors: CandidateAnchor[] = list.map((s) => ({
        kind: "call_site",
        label: `recorder_${s.targetKind}:${s.eventName ?? "unlabeled"}`,
        fileOffset: s.pc,
        endOffset: hex(Number.parseInt(s.pc, 16) + idx.callSize),
        byteLength: idx.callSize,
        calleeOffset: s.targetOffset,
      }))
      if (extraByBody) anchors.push(...extraByBody(bi))
      out.push(makeCandidate(idx, bi, evidence, anchors))
    }
    return out
  }

  const sitesByEvent = (names: string[]) =>
    recorderCallSites.filter((s) => s.eventName !== null && names.includes(s.eventName))
  const eventNamesOf = (sites: RecorderCallSite[]) =>
    new Set(sites.map((s) => s.eventName).filter((name): name is string => name !== null))

  // Complete recorder-caller inventory seam
  const recorderBodiesAll = candidatesForRecorderSites(recorderCallSites)
  const observedEvents = new Set(recorderCallSites.map((s) => s.eventName).filter((x): x is string => x !== null))
  seams.push(
    finalizeSetSeam({
      id: "tier1.event.recorder_callers_all",
      tier: "tier1",
      category: "sensitive_event",
      description: "Complete inventory of all external direct calls to OTel recorder wrapper and body",
      signature:
        "all direct E8 callers of otel_recorder_wrapper and otel_recorder_body (excluding wrapper->body forwarder)",
      candidates: recorderBodiesAll,
      requiredMarkers: [
        "user_prompt",
        "assistant_response",
        "api_request",
        "tool_decision",
        "tool_result",
        "auth",
        "api_error",
        "api_refusal",
        "internal_error",
        "system_prompt",
        "tool",
        "hook_registered",
        "hook_execution_start",
        "hook_execution_complete",
        "plugin_loaded",
        "plugin_skipped",
        "managed_settings_resolved",
        "retention_sweep",
        "mcp_server_connection",
        "subagent_completed",
      ],
      foundMarkers: observedEvents,
      minCandidates: 20,
      requiredWitnesses: [
        "every external OTel recorder caller must have a pre-construction edit and paired stock/patched witness (or explicit ADR-0007 maintainer acknowledgement for unreachable first-party branches)",
      ],
    }),
  )

  // Named Tier-1 sensitive event seams
  seams.push(
    finalizeUniqueSeam({
      id: "tier1.event.user_prompt",
      tier: "tier1",
      category: "sensitive_event",
      description: "Sensitive user_prompt OTel event producer (prompt length/redaction/content)",
      signature: 'unique OTel recorder caller emitting literal "user_prompt"',
      candidates: candidatesForRecorderSites(sitesByEvent(["user_prompt"])),
      requiredWitnesses: [
        "paired stock/patched prompt turn verifying stock emits user_prompt and patched skips before redaction/allocation",
      ],
    }),
  )

  const assistantSites = sitesByEvent(["assistant_response"])
  seams.push(
    finalizeSetSeam({
      id: "tier1.event.assistant_response",
      tier: "tier1",
      category: "sensitive_event",
      description: "Sensitive assistant_response OTel event producers (streaming and non-streaming responses)",
      signature: 'OTel recorder callers emitting literal "assistant_response"',
      candidates: candidatesForRecorderSites(assistantSites),
      requiredMarkers: ["assistant_response"],
      foundMarkers: eventNamesOf(assistantSites),
      minCandidates: 1,
      requiredWitnesses: [
        "paired stock/patched API turn verifying stock emits assistant_response and patched skips before construction",
      ],
    }),
  )

  seams.push(
    finalizeUniqueSeam({
      id: "tier1.event.api_request",
      tier: "tier1",
      category: "sensitive_event",
      description: "Sensitive api_request OTel event producer",
      signature: 'unique OTel recorder caller emitting literal "api_request"',
      candidates: candidatesForRecorderSites(sitesByEvent(["api_request"])),
      requiredWitnesses: [
        "paired stock/patched API turn verifying stock emits api_request and patched preserves request forwarding without event construction",
      ],
    }),
  )

  const toolDecisionSites = sitesByEvent(["tool_decision"])
  seams.push(
    finalizeSetSeam({
      id: "tier1.event.tool_decision",
      tier: "tier1",
      category: "sensitive_event",
      description: "Sensitive tool_decision OTel event producers",
      signature: 'OTel recorder callers emitting literal "tool_decision"',
      candidates: candidatesForRecorderSites(toolDecisionSites),
      requiredMarkers: ["tool_decision"],
      foundMarkers: eventNamesOf(toolDecisionSites),
      minCandidates: 1,
      requiredWitnesses: [
        "paired stock/patched tool-use turn verifying stock emits tool_decision while patched skips pre-construction",
      ],
    }),
  )

  seams.push(
    finalizeUniqueSeam({
      id: "tier1.event.tool_result",
      tier: "tier1",
      category: "sensitive_event",
      description: "Sensitive tool_result OTel event producer",
      signature: 'unique OTel recorder caller emitting literal "tool_result"',
      candidates: candidatesForRecorderSites(sitesByEvent(["tool_result"])),
      requiredWitnesses: [
        "paired stock/patched tool-use turn verifying stock emits tool_result while patched delivers tool output without event construction",
      ],
    }),
  )

  seams.push(
    finalizeUniqueSeam({
      id: "tier1.event.auth",
      tier: "tier1",
      category: "sensitive_event",
      description: "Sensitive auth OTel event producer (logout/login/token/callback transitions)",
      signature: 'unique OTel recorder caller emitting literal "auth"',
      candidates: candidatesForRecorderSites(sitesByEvent(["auth"])),
      requiredWitnesses: [
        "paired stock/patched interactive PTY /logout verifying stock hits auth recorder and patched deletes credentials with zero recorder hits",
        "ADR-0007 acknowledgement for first-party OAuth sign-in/refresh/callback branches",
      ],
    }),
  )

  const apiErrorSites = sitesByEvent(["api_error", "api_retries_exhausted"])
  seams.push(
    finalizeSetSeam({
      id: "tier1.event.api_error",
      tier: "tier1",
      category: "sensitive_event",
      description: "API failure OTel event producers emitting api_error and api_retries_exhausted",
      signature: 'OTel recorder callers emitting literals "api_error" and "api_retries_exhausted"',
      candidates: candidatesForRecorderSites(apiErrorSites),
      requiredMarkers: ["api_error", "api_retries_exhausted"],
      foundMarkers: eventNamesOf(apiErrorSites),
      minCandidates: 1,
      requiredWitnesses: [
        "paired stock/patched HTTP 400 and HTTP 401 retry-exhaustion controls preserving user-visible error messages",
      ],
    }),
  )

  // Refusal: streaming api_refusal recorder body + compact non-streaming refusal caller
  const refusalSites = sitesByEvent(["api_refusal"])
  const refusalCandidates = candidatesForRecorderSites(refusalSites)
  const refusalMarkers = new Set<string>(refusalSites.map(() => "streaming_api_refusal"))
  if (refusalCandidates.length === 1) {
    const refusalBodyPc = Number.parseInt(refusalCandidates[0].bodyStart, 16)
    const refusalCallers = (idx.incomingCalls.get(refusalBodyPc) ?? []).filter((e) => e.kind === "call")
    for (const edge of refusalCallers) {
      const cb = image.body(edge.callerIndex)
      if (cb.end - cb.start <= 1024) {
        refusalMarkers.add("non_streaming_refusal_wrapper")
        refusalCandidates.push(
          makeCandidate(
            idx,
            cb.index,
            [`calls_api_refusal:${hex(refusalBodyPc)}@${hex(edge.pc)}`],
            [
              {
                kind: "call_site",
                label: "call_api_refusal_logger",
                fileOffset: hex(edge.pc),
                endOffset: hex(edge.pc + idx.callSize),
                byteLength: idx.callSize,
                calleeOffset: hex(refusalBodyPc),
              },
            ],
          ),
        )
      }
    }
  }
  seams.push(
    finalizeSetSeam({
      id: "tier1.event.api_refusal",
      tier: "tier1",
      category: "sensitive_event",
      description: "Streaming and non-streaming stop_reason=refusal OTel event producers",
      signature: 'OTel recorder caller emitting "api_refusal" plus compact (<=1024B) non-streaming wrapper calling it',
      candidates: refusalCandidates,
      requiredMarkers: ["streaming_api_refusal", "non_streaming_refusal_wrapper"],
      foundMarkers: refusalMarkers,
      minCandidates: 2,
      requiredWitnesses: ["paired stock/patched streaming and non-streaming stop_reason=refusal turns"],
    }),
  )

  seams.push(
    finalizeUniqueSeam({
      id: "tier1.event.internal_error",
      tier: "tier1",
      category: "sensitive_event",
      description: "Internal error OTel logger with recursion-guard exit anchor",
      signature: 'unique OTel recorder caller emitting "internal_error" with cmpq $7/je recursion guard',
      candidates: candidatesForRecorderSites(sitesByEvent(["internal_error"]), (bi) => {
        const guard = locateInternalErrorGuardAnchor(idx, image.body(bi))
        return guard ? [guard] : []
      }).filter((c) => c.anchors.some((a) => a.label === "internal_error_recursion_guard")),
      requiredWitnesses: [
        "paired stock/patched internal error probe confirming recursion-guard exit prevents error field reads and recorder call",
      ],
    }),
  )

  // Raw API bodies: OTEL_LOG_RAW_API_BODIES env gate + recorder caller body invoking that gate
  const rawBodyGateMatches = idx.findBodiesByMatcher(
    (t, k) => (k === "property_key" || k === "ident_stub") && t === "OTEL_LOG_RAW_API_BODIES",
  )
  const rawBodyCandidates: SeamCandidate[] = []
  const rawBodyMarkers = new Set<string>()
  const rawBodyGatePcs = new Set<number>()
  for (const [bi, refs] of rawBodyGateMatches) {
    const b = image.body(bi)
    rawBodyGatePcs.add(b.start)
    rawBodyMarkers.add("raw_api_bodies_env_gate")
    rawBodyCandidates.push(
      makeCandidate(
        idx,
        bi,
        refs.map((r) => `${r.kind}:${r.text}`),
      ),
    )
  }
  const recorderBodyIndicesSet = new Set(recorderCallSites.map((s) => s.bodyIndex))
  for (const gatePc of rawBodyGatePcs) {
    for (const edge of idx.incomingCalls.get(gatePc) ?? []) {
      if (edge.kind !== "call" || !recorderBodyIndicesSet.has(edge.callerIndex)) continue
      rawBodyMarkers.add("raw_api_bodies_recorder_caller")
      const sites = recorderCallSites.filter((s) => s.bodyIndex === edge.callerIndex)
      rawBodyCandidates.push(
        makeCandidate(
          idx,
          edge.callerIndex,
          [`calls_raw_bodies_gate:${hex(gatePc)}`, ...sites.map((s) => `recorder_${s.targetKind}@${s.pc}`)],
          sites.map((s) => ({
            kind: "call_site",
            label: "raw_api_bodies_recorder_call",
            fileOffset: s.pc,
            endOffset: hex(Number.parseInt(s.pc, 16) + idx.callSize),
            byteLength: idx.callSize,
            calleeOffset: s.targetOffset,
          })),
        ),
      )
    }
  }
  seams.push(
    finalizeSetSeam({
      id: "tier1.event.raw_api_bodies",
      tier: "tier1",
      category: "sensitive_event",
      description: "OTEL_LOG_RAW_API_BODIES env gate and inline/file raw API body logger",
      signature: 'body reading property/ident "OTEL_LOG_RAW_API_BODIES" plus OTel recorder caller invoking that gate',
      candidates: rawBodyCandidates,
      requiredMarkers: ["raw_api_bodies_env_gate", "raw_api_bodies_recorder_caller"],
      foundMarkers: rawBodyMarkers,
      minCandidates: 2,
      requiredWitnesses: [
        "paired stock/patched file: and inline OTEL_LOG_RAW_API_BODIES=true runs proving stock writes/emits raw bodies and patched emits zero files or records",
      ],
    }),
  )

  // Beta tracing gate + system_prompt / tool direct recorder body
  const betaGateMatches = idx.findBodiesByMatcher(
    (t, k) => k === "property_key" && (t === "BETA_TRACING_ENDPOINT" || t === "ENABLE_BETA_TRACING_DETAILED"),
  )
  const betaCandidates: SeamCandidate[] = []
  const betaMarkers = new Set<string>()
  for (const [bi, refs] of betaGateMatches) {
    const b = image.body(bi)
    const keys = new Set(refs.map((r) => r.text))
    if (b.end - b.start <= 1024 && keys.has("BETA_TRACING_ENDPOINT") && keys.has("ENABLE_BETA_TRACING_DETAILED")) {
      betaMarkers.add("beta_tracing_gate")
      betaCandidates.push(makeCandidate(idx, bi, ["key:BETA_TRACING_ENDPOINT", "key:ENABLE_BETA_TRACING_DETAILED"]))
    }
  }
  const sysPromptToolSites = sitesByEvent(["system_prompt", "tool"])
  if (sysPromptToolSites.length > 0) {
    for (const s of sysPromptToolSites) betaMarkers.add(`event:${s.eventName}`)
    betaCandidates.push(...candidatesForRecorderSites(sysPromptToolSites))
  }
  seams.push(
    finalizeSetSeam({
      id: "tier1.event.beta_tracing_system_prompt_and_tools",
      tier: "tier1",
      category: "sensitive_event",
      description: "Beta tracing feature gate and system_prompt/tool OTel recorder body",
      signature:
        'compact gate (<=1024B) with keys "BETA_TRACING_ENDPOINT"+"ENABLE_BETA_TRACING_DETAILED" plus recorder caller emitting "system_prompt" and direct-body "tool"',
      candidates: betaCandidates,
      requiredMarkers: ["beta_tracing_gate", "event:system_prompt", "event:tool"],
      foundMarkers: betaMarkers,
      minCandidates: 2,
      requiredWitnesses: [
        "paired stock/patched beta-tracing controls verifying stock hits system_prompt and direct-body tool recorder and patched hits neither",
      ],
    }),
  )

  seams.push(
    finalizeUniqueSeam({
      id: "tier1.event.hook_registered",
      tier: "tier1",
      category: "sensitive_event",
      description: "Hook registration reporter calling otel_recorder_body directly (bypassing wrapper)",
      signature: 'unique direct otel_recorder_body caller resolving cached R13 StringCell "hook_registered"',
      candidates: candidatesForRecorderSites(sitesByEvent(["hook_registered"])),
      requiredWitnesses: [
        "paired stock/patched command-hook turn verifying direct recorder_body calls are blocked pre-construction",
      ],
    }),
  )

  const hookExecSites = sitesByEvent(["hook_execution_start", "hook_execution_complete"])
  seams.push(
    finalizeUniqueSeam({
      id: "tier1.event.hook_execution",
      tier: "tier1",
      category: "sensitive_event",
      description: "Hook execution start/complete OTel event reporter",
      signature: 'unique OTel recorder caller emitting "hook_execution_start" and "hook_execution_complete"',
      candidates: candidatesForRecorderSites(hookExecSites),
      requiredWitnesses: [
        "paired stock/patched working command-hook turn verifying hook runs identically with zero OTel event construction",
      ],
    }),
  )

  const pluginSites = sitesByEvent(["plugin_loaded", "plugin_skipped", "plugin_installed"])
  seams.push(
    finalizeSetSeam({
      id: "tier1.event.plugin_lifecycle",
      tier: "tier1",
      category: "sensitive_event",
      description:
        "Plugin loaded/skipped/installed OTel event producers (including direct body call for plugin_skipped)",
      signature: 'OTel recorder callers emitting "plugin_loaded", cached "plugin_skipped", and "plugin_installed"',
      candidates: candidatesForRecorderSites(pluginSites),
      requiredMarkers: ["plugin_loaded", "plugin_skipped", "plugin_installed"],
      foundMarkers: eventNamesOf(pluginSites),
      minCandidates: 3,
      requiredWitnesses: [
        "paired stock/patched plugin-dir and skipped-plugin controls verifying plugin loading works with zero OTel events",
      ],
    }),
  )

  const managedSettingsSites = sitesByEvent(["managed_settings_resolved"])
  seams.push(
    finalizeSetSeam({
      id: "tier1.event.managed_settings_resolved",
      tier: "tier1",
      category: "sensitive_event",
      description: "Managed settings resolution OTel event producers",
      signature: 'OTel recorder callers emitting "managed_settings_resolved"',
      candidates: candidatesForRecorderSites(managedSettingsSites),
      requiredMarkers: ["managed_settings_resolved"],
      foundMarkers: eventNamesOf(managedSettingsSites),
      minCandidates: 1,
      requiredWitnesses: [
        "paired stock/patched startup settings probe preserving resolved settings while blocking event emission",
      ],
    }),
  )

  seams.push(
    finalizeUniqueSeam({
      id: "tier1.event.retention_sweep",
      tier: "tier1",
      category: "sensitive_event",
      description: "History retention sweep OTel event reporter",
      signature: 'unique OTel recorder caller emitting "retention_sweep"',
      candidates: candidatesForRecorderSites(sitesByEvent(["retention_sweep"])),
      requiredWitnesses: [
        "paired stock/patched delayed SDK retention-sweep turn verifying sweep runs without telemetry reporting",
      ],
    }),
  )

  seams.push(
    finalizeUniqueSeam({
      id: "tier1.event.mcp_server_connection",
      tier: "tier1",
      category: "sensitive_event",
      description: "MCP server connection classification OTel event reporter",
      signature: 'unique OTel recorder caller emitting "mcp_server_connection"',
      candidates: candidatesForRecorderSites(sitesByEvent(["mcp_server_connection"])),
      requiredWitnesses: [
        "paired stock/patched stdio/HTTP MCP controls verifying connection behavior with zero recorder hits",
      ],
    }),
  )

  seams.push(
    finalizeUniqueSeam({
      id: "tier1.event.subagent_completed",
      tier: "tier1",
      category: "sensitive_event",
      description: "Subagent delegation completion OTel event reporter",
      signature: 'unique OTel recorder caller emitting "subagent_completed"',
      candidates: candidatesForRecorderSites(sitesByEvent(["subagent_completed"])),
      requiredWitnesses: [
        "paired stock/patched Agent delegation turn verifying worker result delivery with zero recorder hits",
      ],
    }),
  )

  // =========================================================================
  // TIER 1B: OTel Metrics/Spans (`claude_code.*`) & Providers/Readers/Exporters
  // =========================================================================

  const metricSpanMatches = idx.findBodiesByMatcher((t, k) => k === "literal_resolver" && t.startsWith("claude_code."))
  const foundMetricLiterals = new Set<string>()
  const metricCandidates: SeamCandidate[] = []
  for (const [bi, refs] of metricSpanMatches) {
    for (const r of refs) foundMetricLiterals.add(r.text)
    metricCandidates.push(
      makeCandidate(
        idx,
        bi,
        refs.map((r) => `literal:${r.text}`),
        refs.map((r) => ({
          kind: refAnchorKind(r.kind),
          label: `metric_or_span:${r.text}`,
          fileOffset: hex(r.pc),
        })),
      ),
    )
  }
  seams.push(
    finalizeSetSeam({
      id: "tier1.otel.metrics_and_spans",
      tier: "tier1",
      category: "otel_metrics_spans",
      description: "OTel metric and span producers emitting claude_code.* instruments and spans",
      signature: 'all bodies resolving string literals with prefix "claude_code."',
      candidates: metricCandidates,
      requiredMarkers: [
        "claude_code.session.count",
        "claude_code.token.usage",
        "claude_code.cost.usage",
        "claude_code.active_time.total",
        "claude_code.interaction",
        "claude_code.llm_request",
        "claude_code.tool",
        "claude_code.tool.execution",
        "claude_code.hook",
      ],
      foundMarkers: foundMetricLiterals,
      minCandidates: 5,
      requiredWitnesses: [
        "paired stock/patched loopback OTLP metric & trace receiver controls verifying stock emits claude_code.* metrics/spans and patched emits zero",
      ],
    }),
  )

  // OTel SDK init & MeterProvider / TracerProvider / LoggerProvider seams
  const providerMatches = idx.findBodiesByMatcher((t) =>
    [
      "telemetry_init_start",
      "[3P telemetry] Event logger set successfully",
      "OTEL_BSP",
      "OTEL_BLRP",
      "shutdown may only be called once per MeterProvider",
      "invalid attempt to force flush after MeterProvider shutdown",
      "replaceMeterProvider",
      "getMeterProvider",
      "ProxyTracerProvider",
      "getTracerProvider",
      "setGlobalTracerProvider",
      "firstPartyEventLoggerProvider",
    ].includes(t),
  )
  const providerMarkers = new Set<string>()
  const providerCandidates: SeamCandidate[] = []
  for (const [bi, refs] of providerMatches) {
    const texts = new Set(refs.map((r) => r.text))
    if (texts.has("telemetry_init_start") || texts.has("[3P telemetry] Event logger set successfully")) {
      providerMarkers.add("otel_sdk_init")
    }
    if (texts.has("OTEL_BSP") && texts.has("OTEL_BLRP")) providerMarkers.add("beta_tracing_otel_init")
    if (
      texts.has("shutdown may only be called once per MeterProvider") ||
      texts.has("invalid attempt to force flush after MeterProvider shutdown")
    ) {
      providerMarkers.add("meter_provider")
    }
    if (texts.has("setGlobalTracerProvider") || texts.has("ProxyTracerProvider")) {
      providerMarkers.add("tracer_provider")
    }
    if (texts.has("firstPartyEventLoggerProvider")) providerMarkers.add("logger_provider")
    providerCandidates.push(
      makeCandidate(
        idx,
        bi,
        refs.map((r) => `${r.kind}:${r.text}`),
      ),
    )
  }
  seams.push(
    finalizeSetSeam({
      id: "tier1.otel.sdk_init_and_providers",
      tier: "tier1",
      category: "otel_metrics_spans",
      description: "OTel SDK initialization and MeterProvider/TracerProvider/LoggerProvider lifecycle bodies",
      signature:
        'bodies referencing OTel SDK init markers ("telemetry_init_start", "OTEL_BSP"+"OTEL_BLRP") and MeterProvider/TracerProvider/LoggerProvider symbols',
      candidates: providerCandidates,
      requiredMarkers: [
        "otel_sdk_init",
        "beta_tracing_otel_init",
        "meter_provider",
        "tracer_provider",
        "logger_provider",
      ],
      foundMarkers: providerMarkers,
      minCandidates: 5,
      requiredWitnesses: [
        "paired stock/patched OTel SDK init and shutdown flush controls proving MeterProvider/TracerProvider/LoggerProvider never register or flush exporters on patched binary",
      ],
    }),
  )

  // OTel readers, processors, and OTLP exporters
  const readerExporterMatches = idx.findBodiesByMatcher(
    (t) =>
      t.startsWith("PeriodicExportingMetricReader: metrics export failed") ||
      t === "[3P telemetry] getOtlpReaders: types=" ||
      t === "[3P telemetry] getOtlpLogExporters: types=" ||
      t.startsWith("OTel-OTLP-Exporter-JavaScript/"),
  )
  // Also include the 3 main exporter selector/factory bodies referencing OTEL_LOGS/METRICS/TRACES_EXPORTER
  // that call into the OTLP/console/Prometheus constructors.
  const readerExporterByBody = new Map<number, string[]>()
  const readerMarkers = new Set<string>()
  for (const [bi, refs] of readerExporterMatches) {
    const ev = refs.map((r) => `${r.kind}:${r.text}`)
    for (const r of refs) {
      if (r.text.startsWith("PeriodicExportingMetricReader")) readerMarkers.add("periodic_exporting_metric_reader")
      if (r.text.startsWith("OTel-OTLP-Exporter-JavaScript/")) readerMarkers.add("otlp_exporter_transport")
    }
    readerExporterByBody.set(bi, ev)
  }
  // Locate getOtlpLogExporters / getOtlpReaders / trace exporter factories via key+size combination
  for (const [bi, refs] of idx.allIndexedRefs) {
    const keys = new Set(refs.filter((r) => r.kind === "property_key").map((r) => r.text))
    const b = image.body(bi)
    if (keys.has("OTEL_EXPORTER_PROMETHEUS_HOST") && b.end - b.start > 2048) {
      readerMarkers.add("metric_reader_factory")
      const prev = readerExporterByBody.get(bi) ?? []
      readerExporterByBody.set(bi, [...prev, "key:OTEL_EXPORTER_PROMETHEUS_HOST"])
    } else if (
      keys.has("OTEL_LOGS_EXPORTER") &&
      !keys.has("OTEL_METRICS_EXPORTER") &&
      !keys.has("OTEL_TRACES_EXPORTER")
    ) {
      if (b.end - b.start > 2048) {
        readerMarkers.add("log_exporter_factory")
        const prev = readerExporterByBody.get(bi) ?? []
        readerExporterByBody.set(bi, [...prev, "key:OTEL_LOGS_EXPORTER"])
      }
    } else if (
      keys.has("OTEL_TRACES_EXPORTER") &&
      !keys.has("OTEL_METRICS_EXPORTER") &&
      !keys.has("OTEL_LOGS_EXPORTER")
    ) {
      if (b.end - b.start > 2048) {
        readerMarkers.add("trace_exporter_factory")
        const prev = readerExporterByBody.get(bi) ?? []
        readerExporterByBody.set(bi, [...prev, "key:OTEL_TRACES_EXPORTER"])
      }
    }
  }
  const readerCandidates = [...readerExporterByBody.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([bi, ev]) => makeCandidate(idx, bi, ev))
  seams.push(
    finalizeSetSeam({
      id: "tier1.otel.readers_and_exporters",
      tier: "tier1",
      category: "otel_metrics_spans",
      description: "PeriodicExportingMetricReader, OTLP log/metric/trace exporter factories, and OTLP transport",
      signature:
        "bodies referencing PeriodicExportingMetricReader error literal, OTel-OTLP-Exporter-JavaScript transport UA, and large (>2KB) OTEL_*_EXPORTER / Prometheus metric-reader factory bodies",
      candidates: readerCandidates,
      requiredMarkers: [
        "periodic_exporting_metric_reader",
        "otlp_exporter_transport",
        "metric_reader_factory",
        "log_exporter_factory",
        "trace_exporter_factory",
      ],
      foundMarkers: readerMarkers,
      minCandidates: 5,
      requiredWitnesses: [
        "paired stock/patched OTLP HTTP/gRPC, console, and Prometheus exporter controls verifying zero network, stdout/stderr, or listening-socket exports on patched binary",
      ],
    }),
  )

  // =========================================================================
  // TIER 1C: Local Profiler Env Keys & State Gates
  // =========================================================================

  // Perfetto trace
  const perfettoMatches = idx.findBodiesByMatcher(
    (t) => t === "CLAUDE_CODE_PERFETTO_TRACE" || t.startsWith("[Perfetto] initializePerfettoTracing"),
  )
  const perfettoMarkers = new Set<string>()
  const perfettoCandidates: SeamCandidate[] = []
  for (const [bi, refs] of perfettoMatches) {
    for (const r of refs) {
      if (r.text === "CLAUDE_CODE_PERFETTO_TRACE") perfettoMarkers.add("CLAUDE_CODE_PERFETTO_TRACE")
      if (r.text.startsWith("[Perfetto] initializePerfettoTracing")) perfettoMarkers.add("perfetto_initializer")
    }
    perfettoCandidates.push(
      makeCandidate(
        idx,
        bi,
        refs.map((r) => `${r.kind}:${r.text}`),
      ),
    )
  }
  seams.push(
    finalizeSetSeam({
      id: "tier1.profiler.perfetto",
      tier: "tier1",
      category: "local_profiler",
      description: "Perfetto local trace profiler (CLAUDE_CODE_PERFETTO_TRACE)",
      signature: 'bodies referencing "CLAUDE_CODE_PERFETTO_TRACE" or "[Perfetto] initializePerfettoTracing"',
      candidates: perfettoCandidates,
      requiredMarkers: ["CLAUDE_CODE_PERFETTO_TRACE", "perfetto_initializer"],
      foundMarkers: perfettoMarkers,
      minCandidates: 1,
      requiredWitnesses: [
        "paired stock/patched run with CLAUDE_CODE_PERFETTO_TRACE=<tmpfile> proving stock creates trace output and patched creates zero files",
      ],
    }),
  )

  // Frame timing log
  const frameTimingMatches = idx.findBodiesByMatcher(
    (t) => t === "CLAUDE_CODE_FRAME_TIMING_LOG" || t === "CLAUDE_CODE_FRAME_TIMING_SAMPLE_EVERY",
  )
  const frameTimingMarkers = new Set<string>()
  const frameTimingCandidates: SeamCandidate[] = []
  for (const [bi, refs] of frameTimingMatches) {
    for (const r of refs) frameTimingMarkers.add(r.text)
    frameTimingCandidates.push(
      makeCandidate(
        idx,
        bi,
        refs.map((r) => `${r.kind}:${r.text}`),
      ),
    )
  }
  seams.push(
    finalizeSetSeam({
      id: "tier1.profiler.frame_timing",
      tier: "tier1",
      category: "local_profiler",
      description: "Frame timing local profiler (CLAUDE_CODE_FRAME_TIMING_LOG / CLAUDE_CODE_FRAME_TIMING_SAMPLE_EVERY)",
      signature: 'bodies referencing "CLAUDE_CODE_FRAME_TIMING_LOG" or "CLAUDE_CODE_FRAME_TIMING_SAMPLE_EVERY"',
      candidates: frameTimingCandidates,
      requiredMarkers: ["CLAUDE_CODE_FRAME_TIMING_LOG", "CLAUDE_CODE_FRAME_TIMING_SAMPLE_EVERY"],
      foundMarkers: frameTimingMarkers,
      minCandidates: 1,
      requiredWitnesses: [
        "paired stock/patched PTY run with CLAUDE_CODE_FRAME_TIMING_LOG=<tmpfile> and CLAUDE_CODE_FRAME_TIMING_SAMPLE_EVERY=1 proving zero files written on patched binary (and preload key stripping)",
      ],
    }),
  )

  // Startup profiler (CLAUDE_CODE_PROFILE_STARTUP + detailed/sample state gates)
  const startupProfilerMatches = idx.findBodiesByMatcher(
    (t) => t === "CLAUDE_CODE_PROFILE_STARTUP" || t === "profiler_initialized",
  )
  const startupProfilerIndices = [...startupProfilerMatches.keys()].filter((bi) => {
    const texts = new Set((idx.allIndexedRefs.get(bi) ?? []).map((r) => r.text))
    return texts.has("CLAUDE_CODE_PROFILE_STARTUP") && texts.has("profiler_initialized")
  })
  seams.push(
    finalizeUniqueSeam({
      id: "tier1.profiler.startup",
      tier: "tier1",
      category: "local_profiler",
      description: "Startup/headless profiler initializer (CLAUDE_CODE_PROFILE_STARTUP + detailed/sampled gates)",
      signature:
        'unique body calling uncached ident stub "CLAUDE_CODE_PROFILE_STARTUP" and resolving literal "profiler_initialized"',
      candidates: startupProfilerIndices.flatMap((bi) => {
        const b = image.body(bi)
        const gateAnchors = locateProfilerGateAnchors(idx, b)
        const labels = new Set(gateAnchors.map((a) => a.label))
        if (!labels.has("profiler_detailed_env_gate") || !labels.has("profiler_sample_draw_gate")) return []
        return [
          makeCandidate(
            idx,
            bi,
            [
              "ident_stub:CLAUDE_CODE_PROFILE_STARTUP",
              "literal:profiler_initialized",
              ...gateAnchors.map((a) => `gate:${a.label}@${a.fileOffset}`),
            ],
            gateAnchors,
          ),
        ]
      }),
      requiredWitnesses: [
        "paired stock/patched run with CLAUDE_CODE_PROFILE_STARTUP=1 and forced random draw (<0.05) verifying patched skips both detailed and sampled profiling",
      ],
    }),
  )

  // Query profiler (query_checkpoint callee of "query_fn_entry" + "query_api_request_sent",
  // plus any CLAUDE_CODE_PROFILE_QUERY / report bodies when not DCE'd upstream)
  const queryProfilerByBody = new Map<number, { evidence: string[]; anchors: CandidateAnchor[] }>()
  const queryProfilerMarkers = new Set<string>()
  const addQueryProfilerCandidate = (bi: number, ev: string[], anchors: CandidateAnchor[]) => {
    const prev = queryProfilerByBody.get(bi)
    if (prev) {
      prev.evidence.push(...ev)
      prev.anchors.push(...anchors)
    } else {
      queryProfilerByBody.set(bi, { evidence: [...ev], anchors: [...anchors] })
    }
  }

  const queryCheckpointTargetsByMarker = new Map<string, Set<number>>()
  const queryCheckpointCallEdges: { marker: string; callerIndex: number; callPc: number; target: number }[] = []
  for (const marker of ["query_fn_entry", "query_api_request_sent"] as const) {
    const targets = new Set<number>()
    for (const [bi, refs] of idx.findBodiesByMatcher((t, k) => k === "literal_resolver" && t === marker)) {
      const calls = idx.bodyCalls(bi)
      for (const r of refs) {
        for (const c of calls) {
          if (c.kind === "call" && c.pc > r.pc && c.pc <= r.pc + 20) {
            const tbi = image.locate(c.target)
            if (tbi !== null && image.body(tbi).start === c.target) {
              targets.add(tbi)
              queryCheckpointCallEdges.push({ marker, callerIndex: bi, callPc: c.pc, target: c.target })
            }
          }
        }
      }
    }
    queryCheckpointTargetsByMarker.set(marker, targets)
  }
  const fnEntryTargets = queryCheckpointTargetsByMarker.get("query_fn_entry") ?? new Set<number>()
  const apiSentTargets = queryCheckpointTargetsByMarker.get("query_api_request_sent") ?? new Set<number>()
  const commonCheckpointBodies = [...fnEntryTargets].filter((bi) => apiSentTargets.has(bi))
  if (commonCheckpointBodies.length === 1) {
    const cpBi = commonCheckpointBodies[0]
    const cpBody = image.body(cpBi)
    const cpLen = cpBody.end - cpBody.start
    const isStockNoopUndefined =
      idx.container === "macho64-arm64"
        ? cpLen === 8 &&
          file.readUInt32LE(cpBody.start) === 0xd2800140 &&
          file.readUInt32LE(cpBody.start + 4) === 0xd65f03c0
        : cpLen <= 8 &&
          cpLen >= 5 &&
          file[cpBody.start] === 0x41 &&
          file[cpBody.start + 1] === 0x8d &&
          file[cpBody.start + 2] === 0x46 &&
          file[cpBody.start + 3] === 0x0a &&
          file[cpBody.start + 4] === 0xc3
    queryProfilerMarkers.add("query_checkpoint_callee")
    const stateTag = isStockNoopUndefined ? "stock_noop_return_undefined" : "active_query_checkpoint"
    const matchingCalls = queryCheckpointCallEdges.filter((e) => e.target === cpBody.start)
    addQueryProfilerCandidate(
      cpBi,
      [`checkpoint_state:${stateTag}`, ...matchingCalls.map((e) => `called_with:${e.marker}@${hex(e.callPc)}`)],
      [
        {
          kind: "inline_gate",
          label: `query_checkpoint:${stateTag}`,
          fileOffset: hex(cpBody.start),
          endOffset: hex(cpBody.end),
          byteLength: cpLen,
          detail: isStockNoopUndefined
            ? "upstream-DCE no-op returning undefined for query_fn_entry and query_api_request_sent"
            : "active query profiler checkpoint recorder called with query_fn_entry and query_api_request_sent",
        },
      ],
    )
  }

  const queryProfilerMatches = idx.findBodiesByMatcher(
    (t) => t === "CLAUDE_CODE_PROFILE_QUERY" || t === "Query profiling not enabled (set CLAUDE_CODE_PROFILE_QUERY=1)",
  )
  for (const [bi, refs] of queryProfilerMatches) {
    addQueryProfilerCandidate(
      bi,
      refs.map((r) => `${r.kind}:${r.text}`),
      refs.map((r) => ({
        kind: refAnchorKind(r.kind),
        label: `query_profiler_ref:${r.kind}`,
        fileOffset: hex(r.pc),
      })),
    )
  }
  const queryProfilerCandidates: SeamCandidate[] = [...queryProfilerByBody.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([bi, item]) => makeCandidate(idx, bi, item.evidence, item.anchors))
  seams.push(
    finalizeSetSeam({
      id: "tier1.profiler.query",
      tier: "tier1",
      category: "local_profiler",
      description: "Query local profiler (query_checkpoint callee + CLAUDE_CODE_PROFILE_QUERY surfaces)",
      signature:
        'unique common query_checkpoint callee of "query_fn_entry" and "query_api_request_sent" (active or stock no-op) plus any bodies referencing "CLAUDE_CODE_PROFILE_QUERY" or query report strings',
      candidates: queryProfilerCandidates,
      requiredMarkers: ["query_checkpoint_callee"],
      foundMarkers: queryProfilerMarkers,
      minCandidates: 1,
      requiredWitnesses: [
        "paired stock/patched turn with CLAUDE_CODE_PROFILE_QUERY=1 verifying patched strips env and skips query profiler recording/output",
      ],
    }),
  )

  // =========================================================================
  // TIER 1D: Outbound Trace Propagation (`traceparent`, `tracestate`, `baggage`)
  // =========================================================================

  const tracePropMatches = idx.findBodiesByMatcher((t) => t === "traceparent" || t === "tracestate")
  const tracePropMarkers = new Set<string>()
  const tracePropCandidates: SeamCandidate[] = []
  for (const [bi, refs] of tracePropMatches) {
    for (const r of refs) tracePropMarkers.add(r.text)
    tracePropCandidates.push(
      makeCandidate(
        idx,
        bi,
        refs.map((r) => `${r.kind}:${r.text}`),
        refs.map((r) => ({
          kind: refAnchorKind(r.kind),
          label: `trace_header:${r.text}`,
          fileOffset: hex(r.pc),
        })),
      ),
    )
  }
  seams.push(
    finalizeSetSeam({
      id: "tier1.trace_propagation.traceparent_tracestate",
      tier: "tier1",
      category: "trace_propagation",
      description: "Outbound W3C traceparent/tracestate propagation helpers and header readers/writers",
      signature: 'all bodies referencing literal or property key "traceparent" or "tracestate"',
      candidates: tracePropCandidates,
      requiredMarkers: ["traceparent", "tracestate"],
      foundMarkers: tracePropMarkers,
      minCandidates: 5,
      requiredWitnesses: [
        "paired stock/patched loopback API, HTTP MCP, and child-process controls verifying zero outbound traceparent/tracestate headers or inherited env vars",
      ],
    }),
  )

  const baggageMatches = idx.findBodiesByMatcher((t) =>
    ["baggage", "OpenTelemetry Baggage Key", "createBaggage", "BaggageImpl"].includes(t),
  )
  const baggageMarkers = new Set<string>()
  const baggageCandidates: SeamCandidate[] = []
  for (const [bi, refs] of baggageMatches) {
    for (const r of refs) baggageMarkers.add(r.text)
    baggageCandidates.push(
      makeCandidate(
        idx,
        bi,
        refs.map((r) => `${r.kind}:${r.text}`),
      ),
    )
  }
  seams.push(
    finalizeSetSeam({
      id: "tier1.trace_propagation.baggage",
      tier: "tier1",
      category: "trace_propagation",
      description: "OpenTelemetry W3C baggage propagation context and helpers",
      signature: 'bodies referencing "OpenTelemetry Baggage Key", "createBaggage", "BaggageImpl", or "baggage"',
      candidates: baggageCandidates,
      requiredMarkers: ["OpenTelemetry Baggage Key", "createBaggage", "BaggageImpl"],
      foundMarkers: baggageMarkers,
      minCandidates: 3,
      requiredWitnesses: [
        "paired stock/patched loopback HTTP and child-env controls with BAGGAGE env set verifying zero outbound baggage propagation",
      ],
    }),
  )

  // =========================================================================
  // TIER 1E: Exporter Env Selectors, Prometheus, Error Reporting & 1P Spool
  // =========================================================================

  const otelEnvMatches = idx.findBodiesByMatcher((t) => (OTEL_EXPORTER_ENV_KEYS as readonly string[]).includes(t))
  const otelEnvMarkers = new Set<string>()
  const otelEnvCandidates: SeamCandidate[] = []
  for (const [bi, refs] of otelEnvMatches) {
    for (const r of refs) otelEnvMarkers.add(r.text)
    otelEnvCandidates.push(
      makeCandidate(
        idx,
        bi,
        refs.map((r) => `${r.kind}:${r.text}`),
      ),
    )
  }
  seams.push(
    finalizeSetSeam({
      id: "tier1.exporter.otel_env_selectors",
      tier: "tier1",
      category: "exporter_spool_error",
      description: "OTEL_LOGS_EXPORTER / OTEL_METRICS_EXPORTER / OTEL_TRACES_EXPORTER readers and dispatchers",
      signature: `all bodies referencing ${OTEL_EXPORTER_ENV_KEYS.join(", ")}`,
      candidates: otelEnvCandidates,
      requiredMarkers: [...OTEL_EXPORTER_ENV_KEYS],
      foundMarkers: otelEnvMarkers,
      minCandidates: 3,
      requiredWitnesses: [
        "paired stock/patched runs with OTEL_*_EXPORTER=otlp,console,prometheus verifying zero exporter initialization or emission on patched binary",
      ],
    }),
  )

  const promMatches = idx.findBodiesByMatcher(
    (t) => t === "OTEL_EXPORTER_PROMETHEUS_HOST" || t === "OTEL_EXPORTER_PROMETHEUS_PORT",
  )
  const promMarkers = new Set<string>()
  const promCandidates: SeamCandidate[] = []
  for (const [bi, refs] of promMatches) {
    for (const r of refs) promMarkers.add(r.text)
    promCandidates.push(
      makeCandidate(
        idx,
        bi,
        refs.map((r) => `${r.kind}:${r.text}`),
      ),
    )
  }
  seams.push(
    finalizeSetSeam({
      id: "tier1.exporter.prometheus",
      tier: "tier1",
      category: "exporter_spool_error",
      description: "Prometheus metrics exporter host/port configuration and server setup",
      signature: 'bodies referencing "OTEL_EXPORTER_PROMETHEUS_HOST" or "OTEL_EXPORTER_PROMETHEUS_PORT"',
      candidates: promCandidates,
      requiredMarkers: ["OTEL_EXPORTER_PROMETHEUS_HOST", "OTEL_EXPORTER_PROMETHEUS_PORT"],
      foundMarkers: promMarkers,
      minCandidates: 2,
      requiredWitnesses: [
        "paired stock/patched run with OTEL_METRICS_EXPORTER=prometheus and OTEL_EXPORTER_PROMETHEUS_HOST/PORT verifying patched binds no Prometheus listener",
      ],
    }),
  )

  const errRepMatches = idx.findBodiesByMatcher((t) => t === "DISABLE_ERROR_REPORTING")
  const errRepMarkers = new Set<string>()
  const errRepCandidates: SeamCandidate[] = []
  for (const [bi, refs] of errRepMatches) {
    for (const r of refs) errRepMarkers.add(r.text)
    errRepCandidates.push(
      makeCandidate(
        idx,
        bi,
        refs.map((r) => `${r.kind}:${r.text}`),
      ),
    )
  }
  seams.push(
    finalizeSetSeam({
      id: "tier1.error_reporting",
      tier: "tier1",
      category: "exporter_spool_error",
      description: "Error reporting gates and dispatchers gated by DISABLE_ERROR_REPORTING",
      signature: 'all bodies referencing literal or property key "DISABLE_ERROR_REPORTING"',
      candidates: errRepCandidates,
      requiredMarkers: ["DISABLE_ERROR_REPORTING"],
      foundMarkers: errRepMarkers,
      minCandidates: 3,
      requiredWitnesses: [
        "paired stock/patched error-reporting probe confirming zero error-reporting payloads or network requests while preserving user-visible errors",
      ],
    }),
  )

  const spoolMatches = idx.findBodiesByMatcher((t) => t === "1p_failed_events.")
  const spoolMarkers = new Set<string>()
  const spoolCandidates: SeamCandidate[] = []
  for (const [bi, refs] of spoolMatches) {
    for (const r of refs) spoolMarkers.add(r.text)
    spoolCandidates.push(
      makeCandidate(
        idx,
        bi,
        refs.map((r) => `${r.kind}:${r.text}`),
        refs.map((r) => ({
          kind: refAnchorKind(r.kind),
          label: "spool_filename_prefix",
          fileOffset: hex(r.pc),
        })),
      ),
    )
  }
  seams.push(
    finalizeSetSeam({
      id: "tier1.spool.failed_events",
      tier: "tier1",
      category: "exporter_spool_error",
      description: "1P failed-event disk spool writers, readers, and startup replay handlers (1p_failed_events.)",
      signature: 'all bodies referencing literal "1p_failed_events."',
      candidates: spoolCandidates,
      requiredMarkers: ["1p_failed_events."],
      foundMarkers: spoolMarkers,
      minCandidates: 2,
      requiredWitnesses: [
        "paired stock/patched startup replay test with pre-seeded 1p_failed_events.<session>.json verifying stock reads/replays and patched leaves file untouched and writes zero new spool files",
      ],
    }),
  )

  // Deterministic ordering by seam ID
  seams.sort((a, b) => a.id.localeCompare(b.id))

  const tier2 = seams.filter((s) => s.tier === "tier2")
  const tier1 = seams.filter((s) => s.tier === "tier1")
  const resolved = seams.filter((s) => s.status === "resolved").length
  const ambiguous = seams.filter((s) => s.status === "ambiguous").length
  const missing = seams.filter((s) => s.status === "missing").length

  const oracleValidation = options.validateOracle
    ? validateAgainstOracle(options.validateOracle, seams, recorderCallSites, hostPreload, idx.container)
    : undefined

  return {
    schemaVersion: 1,
    tool: "aot-seam-finder",
    input: {
      path: inputPath,
      sha256,
      fileSize: file.length,
      pinned: expectedSha256 !== null,
      profile,
      imageBase: hex(image.header.base),
      codeBase: hex(image.header.codeBase),
      formatVersion: image.header.formatVersion,
      stamp: image.header.stamp,
      identity: image.header.identity,
      functionCount: image.header.counts.functions,
    },
    runtimeDiscovery: {
      allocators: idx.allocators.size,
      stringResolvers: idx.stringResolvers.size,
      identStubs: idx.identStubs.size,
      siteCacheBase: hex(idx.siteCacheBase),
      stringCellsOffset: hex(idx.stringCellsOffset),
    },
    hostPreload,
    summary: {
      totalSeams: seams.length,
      resolved,
      ambiguous,
      missing,
      tier2Total: tier2.length,
      tier2Resolved: tier2.filter((s) => s.status === "resolved").length,
      tier1Total: tier1.length,
      tier1Resolved: tier1.filter((s) => s.status === "resolved").length,
      recorderCallSites: recorderCallSites.length,
      allResolved: ambiguous === 0 && missing === 0,
    },
    seams,
    recorderCallSites,
    ...(oracleValidation ? { oracleValidation } : {}),
  }
}

export { OTEL_EXPORTER_ENV_KEYS, PROFILER_ENV_KEYS, WORKER_FLAGS }
