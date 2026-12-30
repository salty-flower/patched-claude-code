import { createHash } from "node:crypto"
import { elf64X64Backend } from "../../patch/aot/elf"
import { macho64Arm64Backend } from "../../patch/aot/macho"
import type { BinaryFormat, CapturedHttpRequest, TlsCaptureSummary } from "./tls-probe"

export const EGRESS_BASELINE_SCHEMA = 1
export const LOCAL_STUB_SNI_TOKEN = "<local-stub>"

export function defaultEgressGateBinaryPath(
  platform: NodeJS.Platform = process.platform,
  arch: string = process.arch,
): string {
  if (platform === "linux" && arch === "x64") {
    return "dist/aot/2.1.358/linux-x64/claude"
  }
  return "dist/aot/2.1.358/darwin-arm64/claude"
}

const CORE_CONTEXT_MARKER = "As you answer the user's questions, you can use the following context:"
const SYSTEM_REMINDER_RE = /<system-reminder>([\s\S]*?)<\/system-reminder>/g

export type MessagesBodySchema = {
  requestCount: number
  unparsedCount: number
  malformedUserIdCount: number
  topLevelKeys: string[]
  metadataKeys: string[]
  metadataUserIdKeys: string[]
  metadataUserIdPopulatedKeys: string[]
  diagnosticsKeys: string[]
  billingHeaderKeys: string[]
  contextSections: string[]
}

export type EgressScenarioFingerprint = {
  snis: string[]
  connectionsWithoutSni: number
  protocols: Array<"http/1.x" | "http/2" | "opaque">
  endpoints: string[]
  requestHeaders: Record<string, string[]>
  anthropicBetaFlags: string[]
  httpParseErrors: string[]
  unconsumedTlsBytes: number
  messagesBody: MessagesBodySchema
  forbiddenStringHits?: string[]
}

export type EmbeddedNativeModule = {
  name: string
  size: number
  sha256: string
}

export type EgressBaseline = {
  schema: 1
  version: string
  platform: BinaryFormat
  secondaryBoringSsls: string[]
  embeddedNativeModules: EmbeddedNativeModule[]
  scenarios: Record<string, EgressScenarioFingerprint>
}

export type EgressScenarioDiff = {
  scenario: string
  passed: boolean
  violations: string[]
  informational: string[]
  unexpectedExternalSnis: string[]
  connectionsWithoutSni: number
  addedSnis: string[]
  addedProtocols: string[]
  addedEndpoints: string[]
  addedHeaders: Record<string, string[]>
  addedTopLevelKeys: string[]
  addedMetadataKeys: string[]
  addedMetadataUserIdKeys: string[]
  addedMetadataUserIdPopulatedKeys: string[]
  addedDiagnosticsKeys: string[]
  addedBillingHeaderKeys: string[]
  addedContextSections: string[]
  addedBetaFlags: string[]
  removedBetaFlags: string[]
  httpParseErrors: string[]
  unconsumedTlsBytes: number
  malformedUserIdCount: number
  forbiddenStringHits: string[]
}

export type EgressComparisonReport = {
  passed: boolean
  baselineVersion: string
  observedVersion: string
  platform: BinaryFormat
  platformMismatch: boolean
  addedSecondaryBoringSsls: string[]
  removedSecondaryBoringSsls: string[]
  addedEmbeddedNativeModules: string[]
  removedEmbeddedNativeModules: string[]
  changedEmbeddedNativeModuleHashes: string[]
  missingScenarios: string[]
  extraScenarios: string[]
  scenarios: Record<string, EgressScenarioDiff>
  totalViolations: number
}

const NATIVE_MODULE_EXT_RE = /\.(?:node|dylib|so|wasm|exe)$/i
const NATIVE_MODULE_MAGICS = new Set([0xfeedfacf, 0xbebafeca, 0xcafebabe, 0x464c457f, 0x6d736100])

export function extractEmbeddedNativeModules(buf: Buffer): EmbeddedNativeModule[] {
  if (buf.length < 64) {
    throw new Error("Input file too small to extract embedded native modules")
  }
  const isMacho = buf.readUInt32LE(0) === 0xfeedfacf && buf.readUInt32LE(4) === 0x0100000c
  const isElf =
    buf[0] === 0x7f &&
    buf[1] === 0x45 &&
    buf[2] === 0x4c &&
    buf[3] === 0x46 &&
    buf[4] === 2 &&
    buf.readUInt16LE(18) === 62
  if (!isMacho && !isElf) {
    throw new Error("Unsupported executable format for embedded native module extraction")
  }

  const blob = isMacho
    ? macho64Arm64Backend.extractBlob(buf, macho64Arm64Backend.findBunSection(macho64Arm64Backend.parse(buf)))
    : elf64X64Backend.extractBlob(buf, elf64X64Backend.findBunSection(elf64X64Backend.parse(buf)))

  const nativeModules: EmbeddedNativeModule[] = []
  for (const mod of blob.modules) {
    const name = blob.data.subarray(mod.name.off, mod.name.off + mod.name.len).toString("utf8")
    const payloadPair =
      mod.contents.len > 0 ? mod.contents : (mod.pairs.find((p, i) => i > 0 && p.len > 0) ?? mod.contents)
    const contents = blob.data.subarray(payloadPair.off, payloadPair.off + payloadPair.len)
    const magic = contents.length >= 4 ? contents.readUInt32LE(0) : 0
    if (NATIVE_MODULE_EXT_RE.test(name) || NATIVE_MODULE_MAGICS.has(magic)) {
      nativeModules.push({
        name,
        size: contents.length,
        sha256: createHash("sha256").update(contents).digest("hex"),
      })
    }
  }
  return nativeModules.sort((a, b) => a.name.localeCompare(b.name))
}

function sortedUnique(values: Iterable<string>): string[] {
  return [...new Set(values)].sort((a, b) => a.localeCompare(b))
}

export function normalizeEndpoint(method: string, rawPath: string): string {
  const qIdx = rawPath.indexOf("?")
  if (qIdx === -1) return `${method.toUpperCase()} ${rawPath}`
  const pathname = rawPath.slice(0, qIdx)
  const queryPart = rawPath.slice(qIdx + 1)
  const keys = sortedUnique(
    queryPart
      .split("&")
      .map((pair) => pair.split("=")[0]?.trim() ?? "")
      .filter(Boolean),
  )
  return keys.length > 0
    ? `${method.toUpperCase()} ${pathname}?${keys.join("&")}`
    : `${method.toUpperCase()} ${pathname}`
}

function isMessagesEndpoint(rawPath: string): boolean {
  const pathname = rawPath.split("?")[0] ?? rawPath
  return pathname === "/v1/messages" || pathname === "/v1/messages/"
}

function extractTextBlocks(value: unknown): string[] {
  const texts: string[] = []
  if (typeof value === "string") {
    texts.push(value)
    return texts
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      if (typeof item === "string") {
        texts.push(item)
      } else if (item && typeof item === "object") {
        const record = item as Record<string, unknown>
        if (typeof record.text === "string") texts.push(record.text)
        if (record.content !== undefined) texts.push(...extractTextBlocks(record.content))
      }
    }
  }
  return texts
}

export function extractCoreContextSections(texts: string[]): string[] {
  const sections = new Set<string>()
  for (const text of texts) {
    if (!text.includes(CORE_CONTEXT_MARKER)) continue
    for (const match of text.matchAll(SYSTEM_REMINDER_RE)) {
      const inner = match[1] ?? ""
      if (!inner.includes(CORE_CONTEXT_MARKER)) continue
      const afterMarker = inner.slice(inner.indexOf(CORE_CONTEXT_MARKER) + CORE_CONTEXT_MARKER.length)
      for (const line of afterMarker.split(/\r?\n/)) {
        // Core context sections are single-token camelCase/word headings like `# claudeMd`, `# currentDate`, `# userEmail`, `# gitStatus`.
        const heading = /^#\s+([A-Za-z][A-Za-z0-9_.-]{1,63})$/.exec(line.trim())
        if (heading?.[1]) sections.add(heading[1])
      }
    }
  }
  return sortedUnique(sections)
}

export function extractBillingHeaderKeys(texts: string[]): string[] {
  const keys = new Set<string>()
  const prefix = "x-anthropic-billing-header:"
  for (const text of texts) {
    const idx = text.indexOf(prefix)
    if (idx === -1) continue
    const line = text.slice(idx + prefix.length).split(/\r?\n/, 1)[0] ?? ""
    for (const part of line.split(";")) {
      const eq = part.indexOf("=")
      if (eq <= 0) continue
      const key = part.slice(0, eq).trim()
      if (key) keys.add(key)
    }
  }
  return sortedUnique(keys)
}

function inspectMessagesBody(
  req: CapturedHttpRequest,
  topKeys: Set<string>,
  metaKeys: Set<string>,
  userIdKeys: Set<string>,
  userIdPopulatedKeys: Set<string>,
  diagnosticsKeys: Set<string>,
  billingHeaderKeys: Set<string>,
  contextSections: Set<string>,
): { parsed: boolean; malformedUserId: boolean } {
  if (!req.bodyText.trim()) return { parsed: false, malformedUserId: false }
  let parsed: unknown
  try {
    parsed = JSON.parse(req.bodyText)
  } catch {
    return { parsed: false, malformedUserId: false }
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return { parsed: false, malformedUserId: false }
  const obj = parsed as Record<string, unknown>
  for (const key of Object.keys(obj)) topKeys.add(key)

  let malformedUserId = false
  const metadata = obj.metadata
  if (metadata && typeof metadata === "object" && !Array.isArray(metadata)) {
    const metaObj = metadata as Record<string, unknown>
    for (const key of Object.keys(metaObj)) metaKeys.add(key)

    if (Object.hasOwn(metaObj, "user_id")) {
      const userId = metaObj.user_id
      let parsedUserId: Record<string, unknown> | null = null
      if (typeof userId === "string") {
        if (userId.trim().startsWith("{")) {
          try {
            const candidate = JSON.parse(userId)
            if (candidate && typeof candidate === "object" && !Array.isArray(candidate)) {
              parsedUserId = candidate as Record<string, unknown>
            } else {
              malformedUserId = true
            }
          } catch {
            malformedUserId = true
          }
        } else {
          malformedUserId = true
        }
      } else if (userId && typeof userId === "object" && !Array.isArray(userId)) {
        parsedUserId = userId as Record<string, unknown>
      } else {
        malformedUserId = true
      }
      if (parsedUserId) {
        for (const [k, v] of Object.entries(parsedUserId)) {
          userIdKeys.add(k)
          if (v !== null && v !== undefined && v !== "") userIdPopulatedKeys.add(k)
        }
      }
    }
  }

  const diagnostics = obj.diagnostics
  if (diagnostics && typeof diagnostics === "object" && !Array.isArray(diagnostics)) {
    for (const key of Object.keys(diagnostics as Record<string, unknown>)) diagnosticsKeys.add(key)
  }

  const systemTexts = obj.system !== undefined ? extractTextBlocks(obj.system) : []
  for (const k of extractBillingHeaderKeys(systemTexts)) billingHeaderKeys.add(k)

  const textBlocks: string[] = [...systemTexts]
  if (Array.isArray(obj.messages)) {
    for (const msg of obj.messages) {
      if (msg && typeof msg === "object") {
        textBlocks.push(...extractTextBlocks((msg as Record<string, unknown>).content))
      }
    }
  }
  for (const sec of extractCoreContextSections(textBlocks)) contextSections.add(sec)
  return { parsed: true, malformedUserId }
}

export function extractScenarioFingerprint(
  summary: TlsCaptureSummary,
  options: { localStubHosts?: string[]; forbiddenStrings?: string[] } = {},
): EgressScenarioFingerprint {
  const localStubSet = new Set((options.localStubHosts ?? ["localhost", "127.0.0.1"]).map((h) => h.toLowerCase()))
  const snis = new Set<string>()
  const protocols = new Set<"http/1.x" | "http/2" | "opaque">()
  const endpoints = new Set<string>()
  const headerSets = new Map<string, Set<string>>()
  const betaFlags = new Set<string>()
  const httpParseErrors: string[] = []
  let connectionsWithoutSni = 0
  let unconsumedTlsBytes = 0

  const topKeys = new Set<string>()
  const metaKeys = new Set<string>()
  const userIdKeys = new Set<string>()
  const userIdPopulatedKeys = new Set<string>()
  const diagnosticsKeys = new Set<string>()
  const billingHeaderKeys = new Set<string>()
  const contextSections = new Set<string>()
  let msgReqCount = 0
  let unparsedCount = 0
  let malformedUserIdCount = 0

  const forbidden = options.forbiddenStrings ?? []
  const forbiddenHits = new Set<string>()

  for (const conn of summary.connections) {
    if (conn.sni !== null) {
      const normalized = localStubSet.has(conn.sni.toLowerCase()) ? LOCAL_STUB_SNI_TOKEN : conn.sni.toLowerCase()
      snis.add(normalized)
    } else if (conn.totalBytes > 0) {
      connectionsWithoutSni++
    }
    if (conn.totalBytes > 0) {
      protocols.add(conn.protocol)
    }
    for (const err of conn.parseErrors) {
      httpParseErrors.push(`conn#${conn.connectionIndex}(${conn.sslPtr}): ${err}`)
    }
    unconsumedTlsBytes += conn.unconsumedBytes
    for (const needle of forbidden) {
      if (conn.sni?.includes(needle) || conn.rawPreview.includes(needle)) forbiddenHits.add(needle)
    }
    for (const req of conn.requests) {
      const endpoint = normalizeEndpoint(req.method, req.path)
      endpoints.add(endpoint)
      let hSet = headerSets.get(endpoint)
      if (!hSet) {
        hSet = new Set<string>()
        headerSets.set(endpoint, hSet)
      }
      for (const [k, v] of Object.entries(req.headers)) {
        const lower = k.toLowerCase()
        hSet.add(lower)
        if (lower === "anthropic-beta") {
          for (const token of v.split(",")) {
            const trimmed = token.trim()
            if (trimmed) betaFlags.add(trimmed)
          }
        }
        for (const needle of forbidden) {
          if (k.includes(needle) || v.includes(needle)) forbiddenHits.add(needle)
        }
      }
      for (const needle of forbidden) {
        if (req.path.includes(needle) || req.bodyText.includes(needle)) forbiddenHits.add(needle)
      }

      if (req.method.toUpperCase() === "POST" && isMessagesEndpoint(req.path)) {
        msgReqCount++
        const res = inspectMessagesBody(
          req,
          topKeys,
          metaKeys,
          userIdKeys,
          userIdPopulatedKeys,
          diagnosticsKeys,
          billingHeaderKeys,
          contextSections,
        )
        if (!res.parsed) unparsedCount++
        if (res.malformedUserId) malformedUserIdCount++
      }
    }
  }

  const requestHeaders: Record<string, string[]> = {}
  for (const endpoint of sortedUnique(headerSets.keys())) {
    requestHeaders[endpoint] = sortedUnique(headerSets.get(endpoint) ?? [])
  }

  const result: EgressScenarioFingerprint = {
    snis: sortedUnique(snis),
    connectionsWithoutSni,
    protocols: sortedUnique(protocols) as Array<"http/1.x" | "http/2" | "opaque">,
    endpoints: sortedUnique(endpoints),
    requestHeaders,
    anthropicBetaFlags: sortedUnique(betaFlags),
    httpParseErrors: sortedUnique(httpParseErrors),
    unconsumedTlsBytes,
    messagesBody: {
      requestCount: msgReqCount,
      unparsedCount,
      malformedUserIdCount,
      topLevelKeys: sortedUnique(topKeys),
      metadataKeys: sortedUnique(metaKeys),
      metadataUserIdKeys: sortedUnique(userIdKeys),
      metadataUserIdPopulatedKeys: sortedUnique(userIdPopulatedKeys),
      diagnosticsKeys: sortedUnique(diagnosticsKeys),
      billingHeaderKeys: sortedUnique(billingHeaderKeys),
      contextSections: sortedUnique(contextSections),
    },
  }
  if (forbiddenHits.size > 0) {
    result.forbiddenStringHits = sortedUnique(forbiddenHits)
  }
  return result
}

export function validateEgressBaseline(raw: unknown): EgressBaseline {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("Egress baseline must be a JSON object")
  }
  const obj = raw as Record<string, unknown>
  if (obj.schema !== EGRESS_BASELINE_SCHEMA) {
    throw new Error(`Unsupported egress baseline schema: ${String(obj.schema)}`)
  }
  if (typeof obj.version !== "string" || !obj.version) {
    throw new Error("Egress baseline missing version string")
  }
  if (obj.platform !== "macho64-arm64" && obj.platform !== "elf64-x86_64") {
    throw new Error(`Unsupported egress baseline platform: ${String(obj.platform)}`)
  }
  if (!Array.isArray(obj.secondaryBoringSsls)) {
    throw new Error("Egress baseline missing secondaryBoringSsls array")
  }
  if (!Array.isArray(obj.embeddedNativeModules)) {
    throw new Error("Egress baseline missing required embeddedNativeModules array")
  }
  for (const entry of obj.embeddedNativeModules) {
    if (
      !entry ||
      typeof entry !== "object" ||
      typeof (entry as Record<string, unknown>).name !== "string" ||
      typeof (entry as Record<string, unknown>).size !== "number" ||
      typeof (entry as Record<string, unknown>).sha256 !== "string"
    ) {
      throw new Error("Egress baseline contains malformed embeddedNativeModules entry")
    }
  }
  if (!obj.scenarios || typeof obj.scenarios !== "object" || Array.isArray(obj.scenarios)) {
    throw new Error("Egress baseline missing scenarios object")
  }
  return obj as unknown as EgressBaseline
}

function setDiff(observed: string[], baseline: string[]): string[] {
  const baseSet = new Set(baseline)
  return observed.filter((item) => !baseSet.has(item))
}

// API-key scenarios target the custom stub, whereas OAuth scenarios explicitly
// opt into first-party behavior. Legacy fingerprints include pre-Mod telemetry.
const CUSTOM_GATEWAY_FORBIDDEN_HEADERS = new Set([
  "x-claude-code-session-id",
  "x-claude-code-sandy-plover",
  "x-claude-1p-request-class",
  "x-claude-code-request-class",
  "x-claude-code-prompt-id",
  "x-client-request-id",
])

function checkGatewayPrivacy(scenario: EgressScenarioFingerprint, violations: string[]): void {
  const headers = Object.entries(scenario.requestHeaders)
    .filter(([endpoint]) => endpoint.startsWith("POST /v1/messages"))
    .flatMap(([, names]) => names)
    .filter((name) => CUSTOM_GATEWAY_FORBIDDEN_HEADERS.has(name) || name.startsWith("x-stainless-"))
  if (headers.length) violations.push(`custom gateway received client header(s): ${sortedUnique(headers).join(", ")}`)
  const body = scenario.messagesBody
  if (
    body.metadataKeys.includes("user_id") ||
    body.metadataUserIdKeys.length ||
    body.metadataUserIdPopulatedKeys.length
  ) {
    violations.push("custom gateway received metadata.user_id")
  }
  if (body.topLevelKeys.includes("diagnostics") || body.diagnosticsKeys.length) {
    violations.push("custom gateway received diagnostics")
  }
  if (body.billingHeaderKeys.length) violations.push("custom gateway received x-anthropic-billing-header")
}

export function compareEgressBaseline(
  baseline: EgressBaseline,
  observed: EgressBaseline,
  options: { requireLocalStubOnly?: boolean; strictBetaFlags?: boolean; customGatewayMods?: boolean } = {},
): EgressComparisonReport {
  const requireLocalStubOnly = options.requireLocalStubOnly ?? true
  const strictBetaFlags = options.strictBetaFlags ?? false

  const platformMismatch = baseline.platform !== observed.platform
  const addedSecondaryBoringSsls = setDiff(observed.secondaryBoringSsls, baseline.secondaryBoringSsls)
  const removedSecondaryBoringSsls = setDiff(baseline.secondaryBoringSsls, observed.secondaryBoringSsls)

  const baseNative = baseline.embeddedNativeModules
  const obsNative = observed.embeddedNativeModules
  const baseNativeNames = baseNative.map((m) => m.name)
  const obsNativeNames = obsNative.map((m) => m.name)
  const addedEmbeddedNativeModules = setDiff(obsNativeNames, baseNativeNames)
  const removedEmbeddedNativeModules = setDiff(baseNativeNames, obsNativeNames)
  const baseHashByName = new Map(baseNative.map((m) => [m.name, m.sha256]))
  const changedEmbeddedNativeModuleHashes = obsNative
    .filter((m) => baseHashByName.has(m.name) && baseHashByName.get(m.name) !== m.sha256)
    .map((m) => m.name)

  const baselineNames = Object.keys(baseline.scenarios).sort((a, b) => a.localeCompare(b))
  const observedNames = Object.keys(observed.scenarios).sort((a, b) => a.localeCompare(b))
  const missingScenarios = setDiff(baselineNames, observedNames)
  const extraScenarios = setDiff(observedNames, baselineNames)

  const scenarios: Record<string, EgressScenarioDiff> = {}
  let totalViolations =
    (platformMismatch ? 1 : 0) +
    addedSecondaryBoringSsls.length +
    addedEmbeddedNativeModules.length +
    missingScenarios.length

  for (const name of observedNames) {
    const obs = observed.scenarios[name]
    const base = baseline.scenarios[name]
    const violations: string[] = []
    const informational: string[] = []

    const unexpectedExternalSnis = requireLocalStubOnly ? obs.snis.filter((sni) => sni !== LOCAL_STUB_SNI_TOKEN) : []
    const connectionsWithoutSni = obs.connectionsWithoutSni ?? 0
    const addedSnis = base ? setDiff(obs.snis, base.snis) : []
    const addedProtocols = base ? setDiff(obs.protocols, base.protocols) : []
    const addedEndpoints = base ? setDiff(obs.endpoints, base.endpoints) : []
    const addedHeaders: Record<string, string[]> = {}
    if (base) {
      for (const [ep, obsHeaders] of Object.entries(obs.requestHeaders)) {
        const diff = setDiff(obsHeaders, base.requestHeaders[ep] ?? [])
        if (diff.length > 0) addedHeaders[ep] = diff
      }
    }
    const addedTopLevelKeys = base ? setDiff(obs.messagesBody.topLevelKeys, base.messagesBody.topLevelKeys) : []
    const addedMetadataKeys = base ? setDiff(obs.messagesBody.metadataKeys, base.messagesBody.metadataKeys) : []
    const addedMetadataUserIdKeys = base
      ? setDiff(obs.messagesBody.metadataUserIdKeys, base.messagesBody.metadataUserIdKeys)
      : []
    const addedMetadataUserIdPopulatedKeys = base
      ? setDiff(obs.messagesBody.metadataUserIdPopulatedKeys, base.messagesBody.metadataUserIdPopulatedKeys)
      : []
    const addedDiagnosticsKeys = base
      ? setDiff(obs.messagesBody.diagnosticsKeys, base.messagesBody.diagnosticsKeys)
      : []
    const addedBillingHeaderKeys = base
      ? setDiff(obs.messagesBody.billingHeaderKeys, base.messagesBody.billingHeaderKeys)
      : []
    const addedContextSections = base
      ? setDiff(obs.messagesBody.contextSections, base.messagesBody.contextSections)
      : []
    const addedBetaFlags = base ? setDiff(obs.anthropicBetaFlags, base.anthropicBetaFlags) : []
    const removedBetaFlags = base ? setDiff(base.anthropicBetaFlags, obs.anthropicBetaFlags) : []
    const httpParseErrors = obs.httpParseErrors ?? []
    const unconsumedTlsBytes = obs.unconsumedTlsBytes ?? 0
    const malformedUserIdCount = obs.messagesBody.malformedUserIdCount ?? 0
    const forbiddenStringHits = obs.forbiddenStringHits ?? []

    if (name === "api-key" || name === "api-key-tool") {
      if (options.customGatewayMods === false)
        informational.push("no Mods loaded, skipping custom gateway stripping checks")
      else checkGatewayPrivacy(obs, violations)
    }
    if (base && (name === "oauth" || name === "oauth-tool")) {
      for (const field of [
        "diagnosticsKeys",
        "billingHeaderKeys",
        "metadataUserIdKeys",
        "metadataUserIdPopulatedKeys",
      ] as const) {
        const missing = setDiff(base.messagesBody[field], obs.messagesBody[field])
        if (missing.length) violations.push(`missing first-party OAuth ${field}: ${missing.join(", ")}`)
      }
    }

    if (unexpectedExternalSnis.length > 0) {
      violations.push(`unexpected external SNI(s): ${unexpectedExternalSnis.join(", ")}`)
    }
    if (requireLocalStubOnly && connectionsWithoutSni > 0) {
      violations.push(`${connectionsWithoutSni} outbound TLS connection(s) carried data without an observed SNI`)
    }
    if (addedSnis.length > 0) {
      violations.push(`new SNI(s) vs baseline: ${addedSnis.join(", ")}`)
    }
    if (addedProtocols.length > 0) {
      violations.push(`new TLS protocol(s) vs baseline: ${addedProtocols.join(", ")}`)
    }
    if (addedEndpoints.length > 0) {
      violations.push(`new endpoint(s) vs baseline: ${addedEndpoints.join(", ")}`)
    }
    for (const [ep, hdrs] of Object.entries(addedHeaders)) {
      violations.push(`new header(s) on ${ep}: ${hdrs.join(", ")}`)
    }
    if (httpParseErrors.length > 0) {
      violations.push(`HTTP stream parse error(s): ${httpParseErrors.join("; ")}`)
    }
    if (unconsumedTlsBytes > 0) {
      violations.push(`${unconsumedTlsBytes} unconsumed trailing byte(s) in TLS write stream`)
    }
    if (obs.messagesBody.unparsedCount > 0) {
      violations.push(`${obs.messagesBody.unparsedCount} /v1/messages request body(s) failed JSON parse`)
    }
    if (malformedUserIdCount > 0) {
      violations.push(`${malformedUserIdCount} /v1/messages request(s) had malformed metadata.user_id`)
    }
    if (base && base.messagesBody.requestCount > 0 && obs.messagesBody.requestCount === 0) {
      violations.push("positive control failed: observed 0 POST /v1/messages requests")
    }
    if (addedTopLevelKeys.length > 0) {
      violations.push(`new /v1/messages top-level key(s): ${addedTopLevelKeys.join(", ")}`)
    }
    if (addedMetadataKeys.length > 0) {
      violations.push(`new /v1/messages metadata key(s): ${addedMetadataKeys.join(", ")}`)
    }
    if (addedMetadataUserIdKeys.length > 0) {
      violations.push(`new /v1/messages metadata.user_id key(s): ${addedMetadataUserIdKeys.join(", ")}`)
    }
    if (addedMetadataUserIdPopulatedKeys.length > 0) {
      violations.push(
        `newly populated /v1/messages metadata.user_id key(s): ${addedMetadataUserIdPopulatedKeys.join(", ")}`,
      )
    }
    if (addedDiagnosticsKeys.length > 0) {
      violations.push(`new /v1/messages diagnostics key(s): ${addedDiagnosticsKeys.join(", ")}`)
    }
    if (addedBillingHeaderKeys.length > 0) {
      violations.push(`new x-anthropic-billing-header key(s): ${addedBillingHeaderKeys.join(", ")}`)
    }
    if (addedContextSections.length > 0) {
      violations.push(`new injected core context section(s): ${addedContextSections.join(", ")}`)
    }
    if (forbiddenStringHits.length > 0) {
      violations.push(`forbidden sentinel(s) leaked in TLS plaintext: ${forbiddenStringHits.join(", ")}`)
    }
    if (addedBetaFlags.length > 0) {
      const msg = `new anthropic-beta flag(s): ${addedBetaFlags.join(", ")}`
      if (strictBetaFlags) violations.push(msg)
      else informational.push(msg)
    }
    if (removedBetaFlags.length > 0) {
      informational.push(`removed anthropic-beta flag(s): ${removedBetaFlags.join(", ")}`)
    }
    if (base) {
      const removedEndpoints = setDiff(base.endpoints, obs.endpoints)
      if (removedEndpoints.length > 0) {
        informational.push(`removed endpoint(s): ${removedEndpoints.join(", ")}`)
      }
      const removedTop = setDiff(base.messagesBody.topLevelKeys, obs.messagesBody.topLevelKeys)
      if (removedTop.length > 0) {
        informational.push(`removed /v1/messages top-level key(s): ${removedTop.join(", ")}`)
      }
    }

    totalViolations += violations.length
    scenarios[name] = {
      scenario: name,
      passed: violations.length === 0,
      violations,
      informational,
      unexpectedExternalSnis,
      connectionsWithoutSni,
      addedSnis,
      addedProtocols,
      addedEndpoints,
      addedHeaders,
      addedTopLevelKeys,
      addedMetadataKeys,
      addedMetadataUserIdKeys,
      addedMetadataUserIdPopulatedKeys,
      addedDiagnosticsKeys,
      addedBillingHeaderKeys,
      addedContextSections,
      addedBetaFlags,
      removedBetaFlags,
      httpParseErrors,
      unconsumedTlsBytes,
      malformedUserIdCount,
      forbiddenStringHits,
    }
  }

  return {
    passed: totalViolations === 0,
    baselineVersion: baseline.version,
    observedVersion: observed.version,
    platform: observed.platform,
    platformMismatch,
    addedSecondaryBoringSsls,
    removedSecondaryBoringSsls,
    addedEmbeddedNativeModules,
    removedEmbeddedNativeModules,
    changedEmbeddedNativeModuleHashes,
    missingScenarios,
    extraScenarios,
    scenarios,
    totalViolations,
  }
}

export function formatEgressReportSummary(report: EgressComparisonReport): string {
  const lines: string[] = []
  lines.push(
    `AOT Egress Gate [${report.passed ? "PASS" : "FAIL"}]: observed=${report.observedVersion} baseline=${report.baselineVersion} platform=${report.platform} violations=${report.totalViolations}`,
  )
  if (report.platformMismatch) {
    lines.push(`  FAIL baseline platform mismatch (observed ${report.platform})`)
  }
  if (report.addedSecondaryBoringSsls.length > 0) {
    lines.push(`  FAIL added secondary BoringSSL: ${report.addedSecondaryBoringSsls.join(", ")}`)
  }
  if (report.addedEmbeddedNativeModules.length > 0) {
    lines.push(`  FAIL added embedded native module(s): ${report.addedEmbeddedNativeModules.join(", ")}`)
  }
  if (report.changedEmbeddedNativeModuleHashes.length > 0) {
    lines.push(`  info changed embedded native module hash(es): ${report.changedEmbeddedNativeModuleHashes.join(", ")}`)
  }
  if (report.missingScenarios.length > 0) {
    lines.push(`  FAIL missing scenario(s): ${report.missingScenarios.join(", ")}`)
  }
  for (const [name, diff] of Object.entries(report.scenarios)) {
    lines.push(`  [${diff.passed ? "PASS" : "FAIL"}] scenario=${name}`)
    for (const v of diff.violations) lines.push(`    - FAIL: ${v}`)
    for (const info of diff.informational) lines.push(`    - info: ${info}`)
  }
  return lines.join("\n")
}
