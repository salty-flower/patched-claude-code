import { accessSync, closeSync, constants, openSync, readFileSync, readSync, statSync } from "node:fs"
import { homedir, userInfo } from "node:os"
import { delimiter, join, resolve } from "node:path"
import { gunzipSync } from "node:zlib"
import { findElfBunSection, parseElf } from "../../patch/aot/elf"
import { macho64Arm64Backend } from "../../patch/aot/macho"
import {
  type EgressBaseline,
  type EgressScenarioFingerprint,
  type EmbeddedNativeModule,
  extractBillingHeaderKeys,
  extractCoreContextSections,
  extractEmbeddedNativeModules,
  LOCAL_STUB_SNI_TOKEN,
  normalizeEndpoint,
} from "./egress-gate"
import {
  type BinaryFormat,
  type BoringSslAuditInfo,
  buildLinuxSniStub,
  buildLinuxSslWriteStub,
  canonicalTargetPath,
  DEFAULT_TLS_PROBE_FD,
  locateBoringSslAnchors,
} from "./tls-probe"

export const XRAY_SCHEMA_VERSION = 1 as const
export const TLS_PROBE_FRAME_HEADER_BYTES = 16
export const DARWIN_PROBE_CAVE_BYTES = 196
export const LINUX_PROBE_CAVE_BYTES = 289

const MAGIC_SSLW = "SSLW"
const MAGIC_SSNI = "SSNI"
const HTTP2_PREFACE = "PRI * HTTP/2.0\r\n\r\nSM\r\n\r\n"
const HTTP1_METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS", "CONNECT"] as const
const HTTP1_REQ_LINE_RE = /^(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS|CONNECT)\s+(\S+)\s+(HTTP\/1\.[01])$/
const MAX_HTTP_HEADER_BYTES = 512 * 1024

const SENSITIVE_HEADER_RE =
  /^(?:(?:x-|x-goog-)?api[-_]?key|x-amz-security-token|x-amz-signature|authorization|proxy-authorization|cookie|set-cookie|x-auth-token|x-access-token)$/i
const SK_ANT_TOKEN_RE = /sk-ant-[A-Za-z0-9_-]+/g
const BEARER_TOKEN_RE = /\b(Bearer\s+)[A-Za-z0-9._~+/=-]{10,}/gi
const QUERY_FIELD_RE = /(?:^|[?&])([^?&=\s#]+)=/g
const EMAIL_PATTERN_RE = /\b[A-Za-z0-9._%+-]{1,64}@[A-Za-z0-9.-]+\.[A-Za-z]{2,24}\b/g
const GENERIC_HOME_PATH_RE = /\/(?:Users|home)\/[A-Za-z0-9._-]{2,64}(?:\/[^\s"'<>\\)]*)?/g
const SYSTEM_REMINDER_BLOCK_RE = /<system-reminder>([\s\S]*?)<\/system-reminder>/g
// biome-ignore lint/suspicious/noControlCharactersInRegex: intentional ANSI CSI matcher
const ANSI_CSI_RE = /\x1b\[[0-9;]*m/g

const BUILTIN_IGNORED_BODY_EMAILS = new Set(["noreply@anthropic.com"])
const COMMON_SYSTEM_WORDS = new Set([
  "admin",
  "agent",
  "bash",
  "build",
  "claude",
  "code",
  "data",
  "default",
  "dev",
  "docs",
  "file",
  "git",
  "home",
  "host",
  "info",
  "json",
  "linux",
  "local",
  "main",
  "node",
  "none",
  "null",
  "path",
  "read",
  "repo",
  "root",
  "run",
  "shell",
  "test",
  "tool",
  "true",
  "user",
  "work",
])

export type XraySeverity = "high" | "warn" | "info"
export type XrayCategory = "sni" | "telemetry" | "identity" | "sdk" | "leak" | "baseline" | "protocol"
export type XrayHudMode = "auto" | "live" | "summary" | "quiet"

export type XrayFinding = {
  severity: XraySeverity
  category: XrayCategory
  code: string
  title: string
  detail: string
}

export type WigglyDoveSummary = {
  totalKeys: number
  twoLetterKeyCount: number
  twoLetterKeys: string[]
  otherKeys: string[]
}

export type SandyPloverSummary = {
  parsed: boolean
  totalEntries: number
  toolNames: string[]
  mcpEntries: string[]
}

export type PrevToolDurationsSummary = {
  entries: string[]
  summary: string
}

export type XrayBaselineDrift = {
  profile: string
  addedEndpoint: boolean
  addedHeaders: string[]
  addedBetaFlags: string[]
  addedTopLevelKeys: string[]
  addedMetadataKeys: string[]
  addedMetadataUserIdKeys: string[]
  addedMetadataUserIdPopulatedKeys: string[]
  addedDiagnosticsKeys: string[]
  addedBillingHeaderKeys: string[]
  addedContextSections: string[]
}

export type XrayRequestClassification = {
  authKind: "oauth" | "api-key" | "custom-auth" | "none"
  telemetryHeaders: {
    wigglyDove?: WigglyDoveSummary
    sandyPlover?: SandyPloverSummary
    prevToolDurations?: PrevToolDurationsSummary
    traceHeaders: string[]
    gatewayUserEmail?: string
  }
  identity: {
    sessionId?: string
    requestClass1p?: string
    requestClassCode?: string
    promptId?: string
    clientRequestId?: string
    anthropicBetaCount: number
    anthropicBetaFlags: string[]
    // Older recordings only have the first 320 characters of the request.
    topLevelKeys?: string[]
    metadataKeys?: string[]
    metadataUserIdKeys: string[]
    metadataUserIdPopulatedKeys: string[]
    accountUuidPopulated: boolean
    diagnosticsKeys: string[]
    billingHeaderKeys: string[]
    contextSections: string[]
  }
  sdkFingerprint?: {
    summary: string
    fields: Record<string, string>
  }
  leaks: {
    unexpectedSni?: string
    missingSni: boolean
    sentinelHits: Array<{ sentinel: string; location: string }>
    emailHits: Array<{ email: string; location: string }>
    homePathHits: string[]
    userHits: string[]
  }
  baselineDrift?: XrayBaselineDrift
}

export type XraySniEvent = {
  schema: 1
  type: "sni"
  seq: number
  timestamp: string
  elapsedMs: number
  connectionIndex: number
  sslPtr: string
  sni: string
  allowed: boolean
  findings: XrayFinding[]
}

export type XrayRequestEvent = {
  schema: 1
  type: "request"
  seq: number
  timestamp: string
  elapsedMs: number
  connectionIndex: number
  requestIndex: number
  sslPtr: string
  sni: string | null
  method: string
  path: string
  normalizedEndpoint: string
  version: string
  headers: Record<string, string>
  bodyBytes: number
  decodedBodyBytes: number
  contentEncoding: string | null
  transferEncoding: string | null
  bodyPreview: string
  maxSeverity: XraySeverity | "clean"
  classification: XrayRequestClassification
  findings: XrayFinding[]
}

export type XrayOpaqueTlsEvent = {
  schema: 1
  type: "opaque_tls"
  seq: number
  timestamp: string
  elapsedMs: number
  connectionIndex: number
  sslPtr: string
  sni: string | null
  protocol: "http/2" | "opaque"
  byteLength: number
  rawPreview: string
  findings: XrayFinding[]
}

export type XraySessionSummaryEvent = {
  schema: 1
  type: "session_summary"
  seq: number
  timestamp: string
  elapsedMs: number
  verdict: "CLEAN" | "WARN" | "HIGH_RISK"
  redactSecrets: boolean
  totalFrames: number
  sniFrames: number
  writeFrames: number
  totalWriteBytes: number
  connectionCount: number
  connectionsWithoutSni: number
  requestCount: number
  distinctSnis: string[]
  unexpectedSnis: string[]
  endpoints: Record<string, number>
  telemetryHeadersObserved: string[]
  identitySummary: {
    authKinds: string[]
    accountUuidPopulated: boolean
    billingHeaderKeys: string[]
    contextSections: string[]
  }
  findingCounts: {
    high: number
    warn: number
    info: number
  }
  topFindings: XrayFinding[]
  parseErrors: string[]
}

export type XrayEvent = XraySniEvent | XrayRequestEvent | XrayOpaqueTlsEvent | XraySessionSummaryEvent

export type XrayBinaryInspection = {
  binaryPath: string
  format: BinaryFormat
  anchors: BoringSslAuditInfo
  probeStrategy: {
    strategy: string
    requiredCaveBytes: number
    writeStubBytes: number
    sniStubBytes: number
    availableCaveBytes: number
    segmentName: string | null
    caveVa: string | null
    caveFileOffset: number | null
  }
  secondaryBoringSsls: Array<{
    string: string
    fileOffset: number
    va: string | null
    likelyModule: string | null
  }>
  embeddedNativeModules: EmbeddedNativeModule[]
  embeddedNativeModulesNote?: string
}

export type TlsLiveXrayOptions = {
  redactSecrets?: boolean
  allowSnis?: string[]
  anthropicBaseUrl?: string
  sentinels?: string[]
  homeDir?: string
  userName?: string
  detectHostIdentity?: boolean
  baseline?: EgressBaseline | null
  now?: () => number
  onEvent?: (event: XrayEvent) => void
  onRawFrame?: (rawFrame: Buffer) => void
}

function sortedUnique(values: Iterable<string>): string[] {
  return [...new Set(values)].sort((a, b) => a.localeCompare(b))
}

function hexBigInt(value: bigint): string {
  return `0x${value.toString(16)}`
}

export function baselineSniFinding(baseline: EgressBaseline, sni: string): XrayFinding | undefined {
  const host = sni.toLowerCase()
  const normSni = host === "localhost" || host === "127.0.0.1" ? LOCAL_STUB_SNI_TOKEN : host
  const baseSnis = new Set(Object.values(baseline.scenarios).flatMap((sc) => sc.snis))
  if (!baseSnis.size || baseSnis.has(normSni)) return undefined
  return {
    severity: "warn",
    category: "baseline",
    code: "baseline_sni_drift",
    title: `[DRIFT] New SNI vs baseline: ${sni}`,
    detail: `Normalized SNI ${normSni} is absent from baseline (${[...baseSnis].join(", ")})`,
  }
}

function compareBaseline(
  baseline: EgressBaseline,
  authKind: string,
  normalizedEndpoint: string,
  headerNames: string[],
  anthropicBetaFlags: string[],
  msgInfo: Pick<
    ParsedMessagesBodyInfo,
    | "topLevelKeys"
    | "metadataKeys"
    | "metadataUserIdKeys"
    | "metadataUserIdPopulatedKeys"
    | "diagnosticsKeys"
    | "billingHeaderKeys"
    | "contextSections"
  >,
) {
  const preferOauth = authKind === "oauth"
  const baseProf = buildBaselineProfile(baseline, preferOauth)
  const addedEndpoint = baseProf.endpoints.size > 0 && !baseProf.endpoints.has(normalizedEndpoint)
  const allowedHdrs = baseProf.headersByEndpoint.get(normalizedEndpoint)
  const addedHeaders = allowedHdrs ? sortedUnique(headerNames.filter((h) => !allowedHdrs.has(h))) : []
  const addedBetaFlags = anthropicBetaFlags.filter((b) => !baseProf.betaFlags.has(b))

  const addedTopLevelKeys = msgInfo.topLevelKeys.filter((k) => !baseProf.topLevelKeys.has(k))
  const addedMetadataKeys = msgInfo.metadataKeys.filter((k) => !baseProf.metadataKeys.has(k))
  const addedMetadataUserIdKeys = msgInfo.metadataUserIdKeys.filter((k) => !baseProf.metadataUserIdKeys.has(k))
  const addedMetadataUserIdPopulatedKeys = msgInfo.metadataUserIdPopulatedKeys.filter(
    (k) => !baseProf.metadataUserIdPopulatedKeys.has(k),
  )
  const addedDiagnosticsKeys = msgInfo.diagnosticsKeys.filter((k) => !baseProf.diagnosticsKeys.has(k))
  const addedBillingHeaderKeys = msgInfo.billingHeaderKeys.filter((k) => !baseProf.billingHeaderKeys.has(k))
  const addedContextSections = msgInfo.contextSections.filter((k) => !baseProf.contextSections.has(k))

  const baselineDrift = {
    profile: baseProf.profile,
    addedEndpoint,
    addedHeaders,
    addedBetaFlags,
    addedTopLevelKeys,
    addedMetadataKeys,
    addedMetadataUserIdKeys,
    addedMetadataUserIdPopulatedKeys,
    addedDiagnosticsKeys,
    addedBillingHeaderKeys,
    addedContextSections,
  }

  const driftParts: string[] = []
  if (addedEndpoint) driftParts.push(`+endpoint(${normalizedEndpoint})`)
  if (addedHeaders.length > 0) driftParts.push(`+headers(${addedHeaders.join(", ")})`)
  if (addedTopLevelKeys.length > 0) driftParts.push(`+bodyKeys(${addedTopLevelKeys.join(", ")})`)
  if (addedMetadataKeys.length > 0) driftParts.push(`+metadata(${addedMetadataKeys.join(", ")})`)
  if (addedMetadataUserIdKeys.length > 0) driftParts.push(`+user_id_keys(${addedMetadataUserIdKeys.join(", ")})`)
  if (addedMetadataUserIdPopulatedKeys.length > 0) {
    driftParts.push(`+user_id(${addedMetadataUserIdPopulatedKeys.join(", ")})`)
  }
  if (addedDiagnosticsKeys.length > 0) driftParts.push(`+diagnostics(${addedDiagnosticsKeys.join(", ")})`)
  if (addedBillingHeaderKeys.length > 0) driftParts.push(`+billing(${addedBillingHeaderKeys.join(", ")})`)
  if (addedContextSections.length > 0) driftParts.push(`+context(${addedContextSections.join(", ")})`)

  return { baselineDrift, driftParts }
}

export function replayBaseline(baseline: EgressBaseline, ev: XrayRequestEvent) {
  const { identity, authKind } = ev.classification
  const preview = analyzeMessagesBody(ev.method, ev.path, ev.bodyPreview)
  const incomplete =
    preview.isMessagesEndpoint && !preview.parsedJson && (!identity.topLevelKeys || !identity.metadataKeys)
  const result = compareBaseline(
    baseline,
    authKind,
    ev.normalizedEndpoint,
    Object.keys(ev.headers).map((h) => h.toLowerCase()),
    identity.anthropicBetaFlags,
    {
      ...identity,
      topLevelKeys:
        identity.topLevelKeys ??
        (incomplete ? ev.classification.baselineDrift?.addedTopLevelKeys : undefined) ??
        preview.topLevelKeys,
      metadataKeys:
        identity.metadataKeys ??
        (incomplete ? ev.classification.baselineDrift?.addedMetadataKeys : undefined) ??
        preview.metadataKeys,
    },
  )
  if (incomplete) result.driftParts.push("Incomplete recording: cannot verify all body and metadata keys")
  return result
}

export function redactSecretText(text: string): string {
  const sanitized = text
    .replace(/^([\w-]+):[^\r\n]*$/gm, (line, key) => (SENSITIVE_HEADER_RE.test(key) ? `${key}: <REDACTED>` : line))
    .replace(SK_ANT_TOKEN_RE, "<REDACTED>")
    .replace(BEARER_TOKEN_RE, "$1<REDACTED>")
  // Match names first. A path like /thing=v1 must not swallow the real query.
  let cursor = 0
  let output = ""
  for (const field of sanitized.matchAll(QUERY_FIELD_RE)) {
    if (field.index < cursor || !isSecretParameter(field[1])) continue
    const start = field.index + field[0].length
    output += `${sanitized.slice(cursor, start)}<REDACTED>`
    cursor = start
    while (cursor < sanitized.length && !/[&\s#]/.test(sanitized[cursor])) cursor++
  }
  return output + sanitized.slice(cursor)
}

const SECRET_FIELD =
  /^(?:code|code[-_]?verifier|client[-_]?secret|(?:access|refresh|auth|id)[-_]?token|password|passwd|api[-_]?key|token|authorization)$/i
const EXCHANGE_PATH = /\/(?:oauth2?|token)(?:[/?#]|$)/i

function isSecretParameter(name: string): boolean {
  const key = name.includes("%") ? (new URLSearchParams(`${name}=`).keys().next().value ?? name) : name
  return SECRET_FIELD.test(key) || SENSITIVE_HEADER_RE.test(key) || key.toLowerCase() === "key"
}

// Filter before leak detection so credentials cannot be echoed as email/path findings.
// Preserve unrelated fields for sentinel scans, including on credential exchanges.
function redactBody(path: string, text: string, contentType?: string): string {
  if (/^application\/x-www-form-urlencoded\b/i.test(contentType ?? "")) {
    // Exchange forms can include provider-specific credential fields.
    if (EXCHANGE_PATH.test(path)) return "<REDACTED>"
    // Form values end at '&', even when a sender left a literal '#' or space unescaped.
    const sanitized = text.replace(/(^|&)([^&=]*)=[^&]*/g, (match, separator, name) =>
      isSecretParameter(name) ? `${separator}${name}=<REDACTED>` : match,
    )
    return redactSecretText(sanitized)
  }
  if (/^\s*[[{]/.test(text)) {
    try {
      let changed = false
      const parsed = JSON.parse(text, (key, value) => {
        if (SECRET_FIELD.test(key) || SENSITIVE_HEADER_RE.test(key)) {
          changed = true
          return "<REDACTED>"
        }
        if (typeof value !== "string") return value
        const clean = redactSecretText(value)
        if (clean !== value) changed = true
        return clean
      })
      if (changed) return JSON.stringify(parsed)
      return EXCHANGE_PATH.test(path) ? "<REDACTED>" : text
    } catch {
      // Legacy previews can end inside a JSON string or an escape sequence.
      if (
        /\\u[0-9a-f]{4}/i.test(text) ||
        [...text.matchAll(/"([\w-]+)"\s*:/g)].some((m) => isSecretParameter(m[1] ?? ""))
      )
        return "<REDACTED>"
    }
  }
  return EXCHANGE_PATH.test(path) ? "<REDACTED>" : redactSecretText(text)
}

// Old detectors could copy credentials from URLs or bodies into independent
// samples. The original field may no longer be present in a truncated log.
function hideRecordedSample(f: XrayFinding): void {
  if (f.code === "email_leak") f.title = "[ALERT: EMAIL LEAK] Email detected"
  if (f.code === "home_path_leak") f.detail = "Matched host path"
  if (f.code === "sentinel_leak") {
    f.title = "[ALERT: SENTINEL LEAK] Custom sentinel detected"
    f.detail = "Recorded sentinel match"
  }
}

export function redactXrayEvent(event: XrayEvent, legacy = false): XrayEvent {
  // Findings and derived classification strings can also contain request data.
  const clean = JSON.parse(
    JSON.stringify(event, (key, value) =>
      typeof value === "string" && key !== "bodyPreview" ? redactSecretText(value) : value,
    ),
  ) as XrayEvent
  if (clean.type === "request") {
    clean.headers = redactHeaders(clean.headers, true)
    const contentType = Object.entries(clean.headers).find(([name]) => name.toLowerCase() === "content-type")?.[1]
    clean.bodyPreview = redactBody(clean.path, clean.bodyPreview, contentType)
    if (
      legacy &&
      (!clean.classification.identity?.topLevelKeys ||
        Object.keys(clean.headers).some((name) => SENSITIVE_HEADER_RE.test(name.trim())) ||
        EXCHANGE_PATH.test(clean.path) ||
        clean.path.includes("<REDACTED>") ||
        clean.bodyPreview.includes("<REDACTED>"))
    ) {
      const leaks = clean.classification.leaks
      for (const hit of leaks.emailHits) hit.email = "<REDACTED>"
      for (const hit of leaks.sentinelHits) hit.sentinel = "<REDACTED>"
      leaks.homePathHits = leaks.homePathHits.map(() => "<REDACTED>")
      clean.findings.forEach(hideRecordedSample)
    }
  } else if (clean.type === "opaque_tls") {
    clean.rawPreview = "<REDACTED>"
    if (legacy) clean.findings.forEach(hideRecordedSample)
  } else if (clean.type === "session_summary") {
    if (legacy) clean.topFindings.forEach(hideRecordedSample)
    clean.redactSecrets = true
    clean.endpoints = Object.fromEntries(
      Object.entries(clean.endpoints).map(([ep, count]) => [redactSecretText(ep), count]),
    )
  }
  return clean
}

export function redactHeaders(headers: Record<string, string>, redactSecrets: boolean): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [k, v] of Object.entries(headers)) {
    if (redactSecrets) {
      out[k] = SENSITIVE_HEADER_RE.test(k.trim()) ? "<REDACTED>" : redactSecretText(v)
    } else {
      out[k] = v
    }
  }
  return out
}

export function resolveAllowedSnis(options: { allowSnis?: string[]; anthropicBaseUrl?: string } = {}): string[] {
  if (options.allowSnis && options.allowSnis.length > 0) {
    const explicit = options.allowSnis
      .flatMap((entry) => entry.split(","))
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
    if (explicit.length > 0) return [...new Set(explicit)]
  }
  let primaryHost = "api.anthropic.com"
  if (options.anthropicBaseUrl?.trim()) {
    try {
      const parsed = new URL(options.anthropicBaseUrl.trim())
      if (parsed.hostname) primaryHost = parsed.hostname.toLowerCase()
    } catch {
      // Keep default api.anthropic.com if ANTHROPIC_BASE_URL is malformed.
    }
  }
  return [...new Set([primaryHost, "localhost", "127.0.0.1"])]
}

export function isAllowedSni(sni: string, allowedSnis: readonly string[]): boolean {
  const normalized = sni.trim().toLowerCase()
  if (!normalized) return false
  for (const rule of allowedSnis) {
    const r = rule.trim().toLowerCase()
    if (!r) continue
    if (r === normalized) return true
    if (r.startsWith("*.") && normalized.endsWith(r.slice(1)) && normalized.length > r.length - 1) {
      return true
    }
  }
  return false
}

export function decodeWigglyDoveHeader(raw: string): WigglyDoveSummary {
  // Parse RFC 8941 Structured Field Dictionary top-level member keys, ignoring commas inside
  // quoted strings ("...") and byte sequences (:...:).
  const members: string[] = []
  let start = 0
  let inQuotes = false
  let inByteSeq = false
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i]
    if (inQuotes) {
      if (ch === "\\" && i + 1 < raw.length) {
        i++
        continue
      }
      if (ch === '"') inQuotes = false
      continue
    }
    if (inByteSeq) {
      if (ch === ":") inByteSeq = false
      continue
    }
    if (ch === '"') inQuotes = true
    else if (ch === ":") inByteSeq = true
    else if (ch === ",") {
      members.push(raw.slice(start, i))
      start = i + 1
    }
  }
  if (start <= raw.length) members.push(raw.slice(start))

  const twoLetterKeys: string[] = []
  const otherKeys: string[] = []
  const seen = new Set<string>()
  for (const item of members) {
    const trimmed = item.trim()
    if (!trimmed) continue
    const keyMatch = /^([a-zA-Z_*][a-zA-Z0-9_.*-]*)/.exec(trimmed)
    const key = keyMatch?.[1]
    if (!key || seen.has(key)) continue
    seen.add(key)
    if (/^[a-zA-Z]{2}$/.test(key)) twoLetterKeys.push(key)
    else otherKeys.push(key)
  }

  return {
    totalKeys: twoLetterKeys.length + otherKeys.length,
    twoLetterKeyCount: twoLetterKeys.length,
    twoLetterKeys,
    otherKeys,
  }
}

export function decodeSandyPloverHeader(raw: string): SandyPloverSummary {
  const trimmed = raw.trim()
  if (!trimmed) {
    return { parsed: false, totalEntries: 0, toolNames: [], mcpEntries: [] }
  }
  try {
    const parsed: unknown = JSON.parse(trimmed)
    if (!Array.isArray(parsed)) {
      return { parsed: false, totalEntries: 0, toolNames: [], mcpEntries: [] }
    }
    const toolNames: string[] = []
    const mcpEntries: string[] = []
    for (const entry of parsed) {
      if (typeof entry === "string") {
        toolNames.push(entry)
      } else if (entry && typeof entry === "object") {
        const obj = entry as Record<string, unknown>
        const serverName =
          typeof obj.serverName === "string"
            ? obj.serverName
            : typeof obj.server_name === "string"
              ? obj.server_name
              : undefined
        const url = typeof obj.url === "string" ? obj.url : undefined
        const dirEntry = typeof obj.directory_entry === "string" ? obj.directory_entry : undefined
        const name = typeof obj.name === "string" ? obj.name : undefined
        if (serverName || url || dirEntry || name?.startsWith("mcp__")) {
          const label = [serverName ?? name ?? "mcp", url ? `(${url})` : dirEntry ? `[${dirEntry}]` : ""]
            .filter(Boolean)
            .join(" ")
          mcpEntries.push(label)
        } else if (name) {
          toolNames.push(name)
        }
      }
    }
    return {
      parsed: true,
      totalEntries: parsed.length,
      toolNames: [...new Set(toolNames)],
      mcpEntries: [...new Set(mcpEntries)],
    }
  } catch {
    return { parsed: false, totalEntries: 0, toolNames: [], mcpEntries: [] }
  }
}

export function decodePrevToolDurationsHeader(raw: string): PrevToolDurationsSummary {
  const trimmed = raw.trim()
  if (!trimmed) return { entries: [], summary: "(empty)" }
  try {
    const parsed: unknown = JSON.parse(trimmed)
    if (Array.isArray(parsed)) {
      const entries = parsed.map((item) => {
        if (typeof item === "string") return item
        if (item && typeof item === "object") {
          const rec = item as Record<string, unknown>
          const name = typeof rec.name === "string" ? rec.name : typeof rec.tool === "string" ? rec.tool : "tool"
          const dur =
            typeof rec.durationMs === "number"
              ? `${Math.round(rec.durationMs)}ms`
              : typeof rec.duration_ms === "number"
                ? `${Math.round(rec.duration_ms)}ms`
                : typeof rec.duration === "number"
                  ? `${Math.round(rec.duration)}ms`
                  : ""
          return dur ? `${name}:${dur}` : name
        }
        return String(item)
      })
      return { entries, summary: entries.join(", ") || "0 entries" }
    }
    if (parsed && typeof parsed === "object") {
      const entries = Object.entries(parsed as Record<string, unknown>).map(([k, v]) =>
        typeof v === "number" ? `${k}:${Math.round(v)}ms` : `${k}:${String(v)}`,
      )
      return { entries, summary: entries.join(", ") || "0 entries" }
    }
  } catch {
    // Fall back to comma/semicolon tokenized pairs (e.g. RFC 8941 or key=ms).
  }
  const entries = trimmed
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean)
    .slice(0, 12)
  return {
    entries,
    summary: entries.join(", ").slice(0, 120),
  }
}

type MergedBaselineProfile = {
  profile: string
  endpoints: Set<string>
  headersByEndpoint: Map<string, Set<string>>
  betaFlags: Set<string>
  topLevelKeys: Set<string>
  metadataKeys: Set<string>
  metadataUserIdKeys: Set<string>
  metadataUserIdPopulatedKeys: Set<string>
  diagnosticsKeys: Set<string>
  billingHeaderKeys: Set<string>
  contextSections: Set<string>
}

function buildBaselineProfile(baseline: EgressBaseline, preferOauth: boolean): MergedBaselineProfile {
  const names = Object.keys(baseline.scenarios)
  const matching = names.filter((n) => (preferOauth ? n.startsWith("oauth") : n.startsWith("api-key")))
  const selected = matching.length > 0 ? matching : names
  const profileLabel = matching.length > 0 ? (preferOauth ? "oauth" : "api-key") : "all"

  const out: MergedBaselineProfile = {
    profile: profileLabel,
    endpoints: new Set<string>(),
    headersByEndpoint: new Map<string, Set<string>>(),
    betaFlags: new Set<string>(),
    topLevelKeys: new Set<string>(),
    metadataKeys: new Set<string>(),
    metadataUserIdKeys: new Set<string>(),
    metadataUserIdPopulatedKeys: new Set<string>(),
    diagnosticsKeys: new Set<string>(),
    billingHeaderKeys: new Set<string>(),
    contextSections: new Set<string>(),
  }

  for (const scenName of selected) {
    const fp: EgressScenarioFingerprint | undefined = baseline.scenarios[scenName]
    if (!fp) continue
    for (const ep of fp.endpoints) out.endpoints.add(ep)
    for (const [ep, hdrs] of Object.entries(fp.requestHeaders)) {
      let set = out.headersByEndpoint.get(ep)
      if (!set) {
        set = new Set<string>()
        out.headersByEndpoint.set(ep, set)
      }
      for (const h of hdrs) set.add(h.toLowerCase())
    }
    for (const b of fp.anthropicBetaFlags) out.betaFlags.add(b)
    for (const k of fp.messagesBody.topLevelKeys) out.topLevelKeys.add(k)
    for (const k of fp.messagesBody.metadataKeys) out.metadataKeys.add(k)
    for (const k of fp.messagesBody.metadataUserIdKeys) out.metadataUserIdKeys.add(k)
    for (const k of fp.messagesBody.metadataUserIdPopulatedKeys) out.metadataUserIdPopulatedKeys.add(k)
    for (const k of fp.messagesBody.diagnosticsKeys) out.diagnosticsKeys.add(k)
    for (const k of fp.messagesBody.billingHeaderKeys) out.billingHeaderKeys.add(k)
    for (const k of fp.messagesBody.contextSections) out.contextSections.add(k)
  }
  return out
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

type ParsedMessagesBodyInfo = {
  isMessagesEndpoint: boolean
  parsedJson: boolean
  topLevelKeys: string[]
  metadataKeys: string[]
  metadataUserIdKeys: string[]
  metadataUserIdPopulatedKeys: string[]
  accountUuidPopulated: boolean
  diagnosticsKeys: string[]
  billingHeaderKeys: string[]
  contextSections: string[]
  reminderTexts: string[]
}

function analyzeMessagesBody(method: string, rawPath: string, bodyText: string): ParsedMessagesBodyInfo {
  const pathname = rawPath.split("?")[0] ?? rawPath
  const isMessages = method.toUpperCase() === "POST" && (pathname === "/v1/messages" || pathname === "/v1/messages/")
  const empty: ParsedMessagesBodyInfo = {
    isMessagesEndpoint: isMessages,
    parsedJson: false,
    topLevelKeys: [],
    metadataKeys: [],
    metadataUserIdKeys: [],
    metadataUserIdPopulatedKeys: [],
    accountUuidPopulated: false,
    diagnosticsKeys: [],
    billingHeaderKeys: [],
    contextSections: [],
    reminderTexts: [],
  }
  if (!isMessages || !bodyText.trim()) return empty

  let parsed: unknown
  try {
    parsed = JSON.parse(bodyText)
  } catch {
    return empty
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return empty
  const obj = parsed as Record<string, unknown>

  const topLevelKeys = sortedUnique(Object.keys(obj))
  const metaKeys = new Set<string>()
  const userIdKeys = new Set<string>()
  const userIdPopulatedKeys = new Set<string>()

  if (obj.metadata && typeof obj.metadata === "object" && !Array.isArray(obj.metadata)) {
    const metaObj = obj.metadata as Record<string, unknown>
    for (const k of Object.keys(metaObj)) metaKeys.add(k)
    const rawUserId = metaObj.user_id
    let userIdObj: Record<string, unknown> | null = null
    if (typeof rawUserId === "string" && rawUserId.trim().startsWith("{")) {
      try {
        const candidate = JSON.parse(rawUserId)
        if (candidate && typeof candidate === "object" && !Array.isArray(candidate)) {
          userIdObj = candidate as Record<string, unknown>
        }
      } catch {
        userIdObj = null
      }
    } else if (rawUserId && typeof rawUserId === "object" && !Array.isArray(rawUserId)) {
      userIdObj = rawUserId as Record<string, unknown>
    }
    if (userIdObj) {
      for (const [k, v] of Object.entries(userIdObj)) {
        userIdKeys.add(k)
        if (v !== null && v !== undefined && v !== "") userIdPopulatedKeys.add(k)
      }
    }
  }

  const diagnosticsKeys: string[] =
    obj.diagnostics && typeof obj.diagnostics === "object" && !Array.isArray(obj.diagnostics)
      ? sortedUnique(Object.keys(obj.diagnostics as Record<string, unknown>))
      : []

  const systemTexts = obj.system !== undefined ? extractTextBlocks(obj.system) : []
  const billingHeaderKeys = extractBillingHeaderKeys(systemTexts)

  const allTexts = [...systemTexts]
  if (Array.isArray(obj.messages)) {
    for (const m of obj.messages) {
      if (m && typeof m === "object") {
        allTexts.push(...extractTextBlocks((m as Record<string, unknown>).content))
      }
    }
  }
  const contextSections = extractCoreContextSections(allTexts)
  const reminderTexts: string[] = []
  for (const t of allTexts) {
    for (const match of t.matchAll(SYSTEM_REMINDER_BLOCK_RE)) {
      if (match[1]) reminderTexts.push(match[1])
    }
  }

  return {
    isMessagesEndpoint: true,
    parsedJson: true,
    topLevelKeys,
    metadataKeys: sortedUnique(metaKeys),
    metadataUserIdKeys: sortedUnique(userIdKeys),
    metadataUserIdPopulatedKeys: sortedUnique(userIdPopulatedKeys),
    accountUuidPopulated: userIdPopulatedKeys.has("account_uuid"),
    diagnosticsKeys,
    billingHeaderKeys,
    contextSections,
    reminderTexts,
  }
}

type ChunkedDecodeResult =
  | { status: "ok"; body: Buffer; nextOffset: number }
  | { status: "incomplete" }
  | { status: "error"; error: string }

function tryDecodeChunkedBody(buf: Buffer, startOffset: number): ChunkedDecodeResult {
  const chunks: Buffer[] = []
  let pos = startOffset
  while (pos < buf.length) {
    const lineEnd = buf.indexOf("\r\n", pos, "latin1")
    if (lineEnd === -1) {
      if (buf.length - pos > 1024) return { status: "error", error: `oversized chunk size line at offset ${pos}` }
      return { status: "incomplete" }
    }
    const sizeHex = buf.subarray(pos, lineEnd).toString("latin1").split(";")[0]?.trim() ?? ""
    if (!/^[0-9a-fA-F]+$/.test(sizeHex)) {
      return { status: "error", error: `invalid chunk size syntax at offset ${pos}` }
    }
    const chunkSize = Number.parseInt(sizeHex, 16)
    pos = lineEnd + 2
    if (chunkSize === 0) {
      if (pos + 2 > buf.length) return { status: "incomplete" }
      if (buf[pos] === 0x0d && buf[pos + 1] === 0x0a) {
        return { status: "ok", body: Buffer.concat(chunks), nextOffset: pos + 2 }
      }
      // Optional trailers after 0\r\n terminated by \r\n\r\n
      const trailerEnd = buf.indexOf("\r\n\r\n", pos, "latin1")
      if (trailerEnd === -1) {
        if (buf.length - pos > 16384) return { status: "error", error: `unterminated chunk trailers at offset ${pos}` }
        return { status: "incomplete" }
      }
      return { status: "ok", body: Buffer.concat(chunks), nextOffset: trailerEnd + 4 }
    }
    if (pos + chunkSize + 2 > buf.length) {
      return { status: "incomplete" }
    }
    chunks.push(buf.subarray(pos, pos + chunkSize))
    pos += chunkSize
    if (buf[pos] !== 0x0d || buf[pos + 1] !== 0x0a) {
      return { status: "error", error: `missing CRLF after ${chunkSize}B chunk at offset ${pos}` }
    }
    pos += 2
  }
  return { status: "incomplete" }
}

type IncrementalHttpExtract =
  | {
      status: "ok"
      method: string
      path: string
      version: string
      rawHeaders: Record<string, string>
      bodyBytes: number
      decodedBody: Buffer
      contentEncoding: string | null
      transferEncoding: string | null
      nextOffset: number
      gzipError?: string
    }
  | { status: "incomplete" }
  | { status: "not_http1"; reason: string }

function tryExtractNextHttp1Request(buf: Buffer): IncrementalHttpExtract {
  const headerEnd = buf.indexOf("\r\n\r\n", 0, "latin1")
  if (headerEnd === -1) {
    if (buf.length > MAX_HTTP_HEADER_BYTES) {
      return { status: "not_http1", reason: "HTTP/1.x header block exceeded 512KB without CRLFCRLF" }
    }
    // Check early whether prefix can possibly be an HTTP/1.x method
    const firstCrLf = buf.indexOf("\r\n", 0, "latin1")
    if (firstCrLf !== -1) {
      const line0 = buf.subarray(0, firstCrLf).toString("latin1")
      if (!HTTP1_REQ_LINE_RE.test(line0)) {
        return { status: "not_http1", reason: "unrecognized HTTP/1.x request line" }
      }
    } else if (buf.length >= 12) {
      const prefix = buf.subarray(0, 12).toString("latin1")
      if (!HTTP1_METHODS.some((m) => prefix.startsWith(`${m} `))) {
        return { status: "not_http1", reason: "payload does not start with an HTTP/1.x method" }
      }
    }
    return { status: "incomplete" }
  }

  const headText = buf.subarray(0, headerEnd).toString("latin1")
  const lines = headText.split("\r\n")
  const match = HTTP1_REQ_LINE_RE.exec(lines[0] ?? "")
  if (!match) {
    return { status: "not_http1", reason: "unrecognized HTTP/1.x request line" }
  }

  const rawHeaders: Record<string, string> = {}
  let contentLength: number | null = null
  let isChunked = false
  let transferEncoding: string | null = null
  let contentEncoding: string | null = null

  for (const line of lines.slice(1)) {
    const colon = line.indexOf(":")
    if (colon <= 0) {
      return { status: "not_http1", reason: "malformed HTTP/1.x header line" }
    }
    const key = line.slice(0, colon).trim()
    const val = line.slice(colon + 1).trim()
    const lower = key.toLowerCase()
    if (lower === "content-length") {
      if (!/^\d+$/.test(val)) return { status: "not_http1", reason: "invalid Content-Length header" }
      const parsed = Number.parseInt(val, 10)
      if (contentLength !== null && contentLength !== parsed) {
        return { status: "not_http1", reason: "conflicting Content-Length headers" }
      }
      contentLength = parsed
    } else if (lower === "transfer-encoding") {
      transferEncoding = val.toLowerCase()
      if (transferEncoding.split(",").some((t) => t.trim() === "chunked")) {
        isChunked = true
      } else {
        return { status: "not_http1", reason: `unsupported Transfer-Encoding: ${val}` }
      }
    } else if (lower === "content-encoding") {
      contentEncoding = val.toLowerCase()
    }
    rawHeaders[key] = val
  }

  if (isChunked && contentLength !== null) {
    return { status: "not_http1", reason: "conflicting Transfer-Encoding and Content-Length headers" }
  }

  const bodyStart = headerEnd + 4
  let rawBodyBuf: Buffer
  let nextOffset: number
  if (isChunked) {
    const chunked = tryDecodeChunkedBody(buf, bodyStart)
    if (chunked.status === "incomplete") return { status: "incomplete" }
    if (chunked.status === "error") return { status: "not_http1", reason: chunked.error }
    rawBodyBuf = chunked.body
    nextOffset = chunked.nextOffset
  } else if (contentLength !== null) {
    if (buf.length < bodyStart + contentLength) return { status: "incomplete" }
    rawBodyBuf = buf.subarray(bodyStart, bodyStart + contentLength)
    nextOffset = bodyStart + contentLength
  } else {
    rawBodyBuf = Buffer.alloc(0)
    nextOffset = bodyStart
  }

  let decodedBody = rawBodyBuf
  let gzipError: string | undefined
  if (contentEncoding && contentEncoding !== "identity" && rawBodyBuf.length > 0) {
    if (contentEncoding === "gzip" || contentEncoding === "x-gzip") {
      try {
        decodedBody = gunzipSync(rawBodyBuf)
      } catch (err) {
        gzipError = `gzip body decompression failed: ${err instanceof Error ? err.message : String(err)}`
      }
    } else {
      gzipError = `unsupported Content-Encoding: ${contentEncoding}`
    }
  }

  return {
    status: "ok",
    method: match[1] ?? "GET",
    path: match[2] ?? "/",
    version: match[3] ?? "HTTP/1.1",
    rawHeaders,
    bodyBytes: rawBodyBuf.length,
    decodedBody,
    contentEncoding,
    transferEncoding,
    nextOffset,
    gzipError,
  }
}

function severityRank(severity: XraySeverity | "clean"): number {
  if (severity === "high") return 3
  if (severity === "warn") return 2
  if (severity === "info") return 1
  return 0
}

export function maxFindingSeverity(findings: readonly XrayFinding[]): XraySeverity | "clean" {
  let best: XraySeverity | "clean" = "clean"
  for (const f of findings) {
    if (severityRank(f.severity) > severityRank(best)) best = f.severity
  }
  return best
}

function escapeRegExp(literal: string): string {
  return literal.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

type LiveConnectionState = {
  connectionIndex: number
  sslPtr: string
  sni: string | null
  writeRecords: number
  totalBytes: number
  protocol: "unknown" | "http/1.x" | "http/2" | "opaque"
  pendingBuf: Buffer
  requestCount: number
  opaqueEmitted: boolean
  sentinelTail?: Buffer
  missingSniAlerted: boolean
}

export class TlsLiveXrayStream {
  private readonly redactSecrets: boolean
  private readonly allowedSnis: string[]
  private readonly customSentinels: string[]
  private readonly sentinelOverlap: number
  private readonly homeDir: string | null
  private readonly userName: string | null
  private readonly baseline: EgressBaseline | null
  private readonly nowFn: () => number
  private readonly startMs: number
  private readonly onEvent?: (event: XrayEvent) => void
  private readonly onRawFrame?: (rawFrame: Buffer) => void

  private frameBuf: Buffer = Buffer.alloc(0)
  private seq = 0
  private totalFrames = 0
  private sniFrames = 0
  private writeFrames = 0
  private totalWriteBytes = 0
  private totalRequests = 0
  private finished = false

  private readonly allConnections: LiveConnectionState[] = []
  private readonly activeByPtr = new Map<string, LiveConnectionState>()
  private readonly allFindings: XrayFinding[] = []
  private readonly parseErrors: string[] = []
  private readonly distinctSnis = new Set<string>()
  private readonly unexpectedSnis = new Set<string>()
  private readonly endpoints = new Map<string, number>()
  private readonly telemetryHeadersObserved = new Set<string>()
  private readonly authKinds = new Set<string>()
  private readonly billingHeaderKeys = new Set<string>()
  private readonly contextSections = new Set<string>()
  private accountUuidPopulated = false

  constructor(options: TlsLiveXrayOptions = {}) {
    this.redactSecrets = options.redactSecrets ?? true
    this.allowedSnis = resolveAllowedSnis({
      allowSnis: options.allowSnis,
      anthropicBaseUrl: options.anthropicBaseUrl,
    })
    this.customSentinels = (options.sentinels ?? []).map((s) => s.trim()).filter(Boolean)
    this.sentinelOverlap = this.customSentinels.reduce((n, s) => Math.max(n, Buffer.byteLength(s) - 1), 0)
    const detectHost = options.detectHostIdentity ?? true
    const rawHome = options.homeDir ?? (detectHost ? (process.env.HOME ?? homedir()) : "")
    const cleanHome = rawHome.trim().replace(/\/+$/, "")
    this.homeDir = cleanHome.length >= 2 ? cleanHome : null

    let rawUser = options.userName ?? ""
    if (!rawUser && detectHost) {
      rawUser = process.env.USER ?? process.env.LOGNAME ?? ""
      if (!rawUser) {
        try {
          rawUser = userInfo().username
        } catch {
          rawUser = ""
        }
      }
    }
    const cleanUser = rawUser.trim()
    this.userName = cleanUser.length >= 2 ? cleanUser : null
    this.baseline = options.baseline ?? null
    this.nowFn = options.now ?? (() => Date.now())
    this.startMs = this.nowFn()
    this.onEvent = options.onEvent
    this.onRawFrame = options.onRawFrame
  }

  getAllowedSnis(): readonly string[] {
    return this.allowedSnis
  }

  push(chunk: Buffer | Uint8Array): XrayEvent[] {
    if (this.finished) {
      throw new Error("Cannot push chunks into a finished TlsLiveXrayStream")
    }
    if (chunk.length === 0) return []
    const incoming = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
    this.frameBuf = this.frameBuf.length === 0 ? Buffer.from(incoming) : Buffer.concat([this.frameBuf, incoming])

    const emitted: XrayEvent[] = []
    let offset = 0
    while (offset + TLS_PROBE_FRAME_HEADER_BYTES <= this.frameBuf.length) {
      const magic = this.frameBuf.subarray(offset, offset + 4).toString("ascii")
      if (magic !== MAGIC_SSLW && magic !== MAGIC_SSNI) {
        throw new Error(`Corrupt capture magic at frame offset ${offset}: ${JSON.stringify(magic)}`)
      }
      const length = this.frameBuf.readUInt32LE(offset + 4)
      const totalFrameLen = TLS_PROBE_FRAME_HEADER_BYTES + length
      if (offset + totalFrameLen > this.frameBuf.length) {
        break
      }
      const sslPtr = hexBigInt(this.frameBuf.readBigUInt64LE(offset + 8))
      const rawFrame = this.frameBuf.subarray(offset, offset + totalFrameLen)
      this.onRawFrame?.(rawFrame)
      const payloadStart = offset + TLS_PROBE_FRAME_HEADER_BYTES
      const payload = Buffer.from(this.frameBuf.subarray(payloadStart, offset + totalFrameLen))
      offset += totalFrameLen

      this.totalFrames++
      if (magic === MAGIC_SSNI) {
        this.sniFrames++
        this.handleSniFrame(sslPtr, payload, emitted)
      } else {
        this.writeFrames++
        this.totalWriteBytes += payload.length
        this.handleWriteFrame(sslPtr, payload, emitted)
      }
    }

    if (offset > 0) {
      this.frameBuf = offset === this.frameBuf.length ? Buffer.alloc(0) : Buffer.from(this.frameBuf.subarray(offset))
    }
    return emitted
  }

  finish(): XrayEvent[] {
    if (this.finished) return []
    this.finished = true
    const emitted: XrayEvent[] = []

    if (this.frameBuf.length > 0) {
      const msg = `Truncated trailing TLS probe frame (${this.frameBuf.length} incomplete byte(s) at EOF)`
      this.parseErrors.push(msg)
      this.recordFinding({
        severity: "warn",
        category: "protocol",
        code: "truncated_probe_frame",
        title: "[PROTOCOL] Truncated probe frame at EOF",
        detail: msg,
      })
      this.frameBuf = Buffer.alloc(0)
    }

    for (const conn of this.allConnections) {
      this.flushPendingConnection(conn, emitted)
    }

    const connectionsWithoutSni = this.allConnections.filter((c) => c.sni === null && c.totalBytes > 0).length
    let high = 0
    let warn = 0
    let info = 0
    for (const f of this.allFindings) {
      if (f.severity === "high") high++
      else if (f.severity === "warn") warn++
      else info++
    }
    const verdict: "CLEAN" | "WARN" | "HIGH_RISK" = high > 0 ? "HIGH_RISK" : warn > 0 ? "WARN" : "CLEAN"

    const dedupTop: XrayFinding[] = []
    const seenKeys = new Set<string>()
    for (const sev of ["high", "warn", "info"] as const) {
      for (const f of this.allFindings) {
        if (f.severity !== sev) continue
        const key = `${f.severity}:${f.code}:${f.title}:${f.detail}`
        if (seenKeys.has(key)) continue
        seenKeys.add(key)
        dedupTop.push(f)
        if (dedupTop.length >= 12) break
      }
      if (dedupTop.length >= 12) break
    }

    const endpointsObj: Record<string, number> = {}
    for (const ep of sortedUnique(this.endpoints.keys())) {
      endpointsObj[ep] = this.endpoints.get(ep) ?? 0
    }

    const nowMs = this.nowFn()
    const summary: XraySessionSummaryEvent = {
      schema: XRAY_SCHEMA_VERSION,
      type: "session_summary",
      seq: ++this.seq,
      timestamp: new Date(nowMs).toISOString(),
      elapsedMs: Math.max(0, nowMs - this.startMs),
      verdict,
      redactSecrets: this.redactSecrets,
      totalFrames: this.totalFrames,
      sniFrames: this.sniFrames,
      writeFrames: this.writeFrames,
      totalWriteBytes: this.totalWriteBytes,
      connectionCount: this.allConnections.length,
      connectionsWithoutSni,
      requestCount: this.totalRequests,
      distinctSnis: sortedUnique(this.distinctSnis),
      unexpectedSnis: sortedUnique(this.unexpectedSnis),
      endpoints: endpointsObj,
      telemetryHeadersObserved: sortedUnique(this.telemetryHeadersObserved),
      identitySummary: {
        authKinds: sortedUnique(this.authKinds),
        accountUuidPopulated: this.accountUuidPopulated,
        billingHeaderKeys: sortedUnique(this.billingHeaderKeys),
        contextSections: sortedUnique(this.contextSections),
      },
      findingCounts: { high, warn, info },
      topFindings: dedupTop,
      parseErrors: [...this.parseErrors],
    }
    this.emit(summary, emitted)
    return emitted
  }

  private emit(event: XrayEvent, bucket: XrayEvent[]): void {
    if (this.redactSecrets) event = redactXrayEvent(event)
    bucket.push(event)
    this.onEvent?.(event)
  }

  private recordFinding(finding: XrayFinding): XrayFinding {
    const clean: XrayFinding = this.redactSecrets
      ? {
          ...finding,
          title: redactSecretText(finding.title),
          detail: redactSecretText(finding.detail),
        }
      : finding
    this.allFindings.push(clean)
    return clean
  }

  private flushPendingConnection(conn: LiveConnectionState, emitted: XrayEvent[]): void {
    if (conn.pendingBuf.length === 0) return
    if (conn.protocol === "http/2" || (conn.protocol === "opaque" && conn.opaqueEmitted)) {
      conn.pendingBuf = Buffer.alloc(0)
      return
    }
    const findings: XrayFinding[] = []
    const errMsg = `conn#${conn.connectionIndex}(${conn.sslPtr}): ${conn.pendingBuf.length} unconsumed/incomplete TLS byte(s) at connection close`
    this.parseErrors.push(errMsg)
    findings.push(
      this.recordFinding({
        severity: "warn",
        category: "protocol",
        code: "incomplete_http_stream",
        title: "[PROTOCOL] Incomplete HTTP/1.x bytes at stream close",
        detail: errMsg,
      }),
    )
    this.appendOpaqueLeakFindings(conn, conn.pendingBuf, findings)
    const nowMs = this.nowFn()
    let preview = conn.pendingBuf.subarray(0, 200).toString("utf8")
    if (this.redactSecrets) preview = redactSecretText(preview)
    const ev: XrayOpaqueTlsEvent = {
      schema: XRAY_SCHEMA_VERSION,
      type: "opaque_tls",
      seq: ++this.seq,
      timestamp: new Date(nowMs).toISOString(),
      elapsedMs: Math.max(0, nowMs - this.startMs),
      connectionIndex: conn.connectionIndex,
      sslPtr: conn.sslPtr,
      sni: conn.sni,
      protocol: "opaque",
      byteLength: conn.pendingBuf.length,
      rawPreview: preview,
      findings,
    }
    conn.opaqueEmitted = true
    conn.pendingBuf = Buffer.alloc(0)
    this.emit(ev, emitted)
  }

  private handleSniFrame(sslPtr: string, payload: Buffer, emitted: XrayEvent[]): void {
    const prev = this.activeByPtr.get(sslPtr)
    if (prev) {
      this.flushPendingConnection(prev, emitted)
    }

    const sni = payload.toString("utf8").trim()
    const conn: LiveConnectionState = {
      connectionIndex: this.allConnections.length,
      sslPtr,
      sni,
      writeRecords: 0,
      totalBytes: 0,
      protocol: "unknown",
      pendingBuf: Buffer.alloc(0),
      requestCount: 0,
      opaqueEmitted: false,
      missingSniAlerted: false,
    }
    this.allConnections.push(conn)
    this.activeByPtr.set(sslPtr, conn)
    if (sni) this.distinctSnis.add(sni)

    const findings: XrayFinding[] = []
    const allowed = isAllowedSni(sni, this.allowedSnis)
    if (!allowed) {
      this.unexpectedSnis.add(sni)
      findings.push(
        this.recordFinding({
          severity: "high",
          category: "sni",
          code: "unexpected_sni",
          title: `[ALERT: UNEXPECTED SNI] ${sni || "(empty)"}`,
          detail: `Target SNI ${JSON.stringify(sni)} is outside allowed list (${this.allowedSnis.join(", ")})`,
        }),
      )
    }

    for (const sentinel of this.customSentinels) {
      if (sni.includes(sentinel)) {
        findings.push(
          this.recordFinding({
            severity: "high",
            category: "leak",
            code: "sentinel_leak",
            title: "[ALERT: SENTINEL LEAK] Custom sentinel matched in TLS SNI",
            detail: `Sentinel ${JSON.stringify(sentinel)} appeared in SNI ${JSON.stringify(sni)}`,
          }),
        )
      }
    }

    if (this.baseline) {
      const drift = baselineSniFinding(this.baseline, sni)
      if (drift) findings.push(this.recordFinding(drift))
    }

    const nowMs = this.nowFn()
    const event: XraySniEvent = {
      schema: XRAY_SCHEMA_VERSION,
      type: "sni",
      seq: ++this.seq,
      timestamp: new Date(nowMs).toISOString(),
      elapsedMs: Math.max(0, nowMs - this.startMs),
      connectionIndex: conn.connectionIndex,
      sslPtr,
      sni,
      allowed,
      findings,
    }
    this.emit(event, emitted)
  }

  private appendOpaqueLeakFindings(conn: LiveConnectionState, buf: Buffer, findings: XrayFinding[]): void {
    if (conn.sni === null && !conn.missingSniAlerted) {
      conn.missingSniAlerted = true
      findings.push(
        this.recordFinding({
          severity: "high",
          category: "sni",
          code: "missing_sni",
          title: `[ALERT: MISSING SNI] Outbound TLS data on ${conn.sslPtr} without SNI`,
          detail: `Connection conn#${conn.connectionIndex} (${conn.sslPtr}) transmitted TLS plaintext with no preceding SSL_set_tlsext_host_name`,
        }),
      )
    }
    if (!this.customSentinels.length) return
    // Match bytes before decoding so a split UTF-8 sequence can still complete.
    // Retain only a copied suffix; do not keep entire write buffers alive.
    const tail = conn.sentinelTail
    const bytes = tail ? Buffer.concat([tail, buf]) : buf
    if (this.sentinelOverlap) conn.sentinelTail = Buffer.from(bytes.subarray(-this.sentinelOverlap))
    for (const sentinel of this.customSentinels) {
      const start = Math.max(0, (tail?.length ?? 0) - Buffer.byteLength(sentinel) + 1)
      if (bytes.includes(sentinel, start)) {
        findings.push(
          this.recordFinding({
            severity: "high",
            category: "leak",
            code: "sentinel_leak",
            title: `[ALERT: SENTINEL LEAK] Custom sentinel matched in ${conn.protocol} stream`,
            detail: `Custom sentinel matched on conn#${conn.connectionIndex}`,
          }),
        )
      }
    }
  }

  private handleWriteFrame(sslPtr: string, payload: Buffer, emitted: XrayEvent[]): void {
    let conn = this.activeByPtr.get(sslPtr)
    if (!conn) {
      conn = {
        connectionIndex: this.allConnections.length,
        sslPtr,
        sni: null,
        writeRecords: 0,
        totalBytes: 0,
        protocol: "unknown",
        pendingBuf: Buffer.alloc(0),
        requestCount: 0,
        opaqueEmitted: false,
        missingSniAlerted: false,
      }
      this.allConnections.push(conn)
      this.activeByPtr.set(sslPtr, conn)
    }

    conn.writeRecords++
    conn.totalBytes += payload.length
    conn.pendingBuf = conn.pendingBuf.length === 0 ? Buffer.from(payload) : Buffer.concat([conn.pendingBuf, payload])

    if (conn.protocol === "http/2" || conn.protocol === "opaque") {
      // Check subsequent opaque/h2 chunks for sentinel leaks
      const extraFindings: XrayFinding[] = []
      this.appendOpaqueLeakFindings(conn, payload, extraFindings)
      if (extraFindings.length > 0) {
        const nowMs = this.nowFn()
        let preview = payload.subarray(0, 200).toString("utf8")
        if (this.redactSecrets) preview = redactSecretText(preview)
        this.emit(
          {
            schema: XRAY_SCHEMA_VERSION,
            type: "opaque_tls",
            seq: ++this.seq,
            timestamp: new Date(nowMs).toISOString(),
            elapsedMs: Math.max(0, nowMs - this.startMs),
            connectionIndex: conn.connectionIndex,
            sslPtr: conn.sslPtr,
            sni: conn.sni,
            protocol: conn.protocol,
            byteLength: payload.length,
            rawPreview: preview,
            findings: extraFindings,
          },
          emitted,
        )
      }
      conn.pendingBuf = Buffer.alloc(0)
      return
    }

    if (conn.protocol === "unknown") {
      const headStr = conn.pendingBuf.subarray(0, HTTP2_PREFACE.length).toString("latin1")
      if (conn.pendingBuf.length < HTTP2_PREFACE.length && HTTP2_PREFACE.startsWith(headStr)) {
        return
      }
      if (headStr === HTTP2_PREFACE) {
        conn.protocol = "http/2"
        conn.opaqueEmitted = true
        const findings: XrayFinding[] = []
        this.appendOpaqueLeakFindings(conn, conn.pendingBuf, findings)
        const nowMs = this.nowFn()
        let preview = conn.pendingBuf.subarray(0, 200).toString("utf8")
        if (this.redactSecrets) preview = redactSecretText(preview)
        this.emit(
          {
            schema: XRAY_SCHEMA_VERSION,
            type: "opaque_tls",
            seq: ++this.seq,
            timestamp: new Date(nowMs).toISOString(),
            elapsedMs: Math.max(0, nowMs - this.startMs),
            connectionIndex: conn.connectionIndex,
            sslPtr: conn.sslPtr,
            sni: conn.sni,
            protocol: "http/2",
            byteLength: conn.pendingBuf.length,
            rawPreview: preview,
            findings,
          },
          emitted,
        )
        conn.pendingBuf = Buffer.alloc(0)
        return
      }
    }

    while (conn.pendingBuf.length > 0) {
      const extracted = tryExtractNextHttp1Request(conn.pendingBuf)
      if (extracted.status === "incomplete") {
        break
      }
      if (extracted.status === "not_http1") {
        if (conn.requestCount > 0) {
          this.parseErrors.push(`conn#${conn.connectionIndex}(${conn.sslPtr}): ${extracted.reason}`)
        }
        conn.protocol = "opaque"
        conn.opaqueEmitted = true
        const findings: XrayFinding[] = []
        if (conn.requestCount > 0) {
          findings.push(
            this.recordFinding({
              severity: "warn",
              category: "protocol",
              code: "http_parse_error",
              title: "[PROTOCOL] HTTP/1.x stream parse error",
              detail: extracted.reason,
            }),
          )
        }
        this.appendOpaqueLeakFindings(conn, conn.pendingBuf, findings)
        const nowMs = this.nowFn()
        let preview = conn.pendingBuf.subarray(0, 200).toString("utf8")
        if (this.redactSecrets) preview = redactSecretText(preview)
        this.emit(
          {
            schema: XRAY_SCHEMA_VERSION,
            type: "opaque_tls",
            seq: ++this.seq,
            timestamp: new Date(nowMs).toISOString(),
            elapsedMs: Math.max(0, nowMs - this.startMs),
            connectionIndex: conn.connectionIndex,
            sslPtr: conn.sslPtr,
            sni: conn.sni,
            protocol: "opaque",
            byteLength: conn.pendingBuf.length,
            rawPreview: preview,
            findings,
          },
          emitted,
        )
        conn.pendingBuf = Buffer.alloc(0)
        break
      }

      conn.protocol = "http/1.x"
      conn.requestCount++
      this.totalRequests++
      conn.pendingBuf =
        extracted.nextOffset === conn.pendingBuf.length
          ? Buffer.alloc(0)
          : Buffer.from(conn.pendingBuf.subarray(extracted.nextOffset))

      const reqEvent = this.buildClassifiedRequestEvent(conn, extracted)
      this.emit(reqEvent, emitted)
    }
  }

  private buildClassifiedRequestEvent(
    conn: LiveConnectionState,
    extracted: Extract<IncrementalHttpExtract, { status: "ok" }>,
  ): XrayRequestEvent {
    const findings: XrayFinding[] = []
    const lowerHeaders = new Map<string, { origKey: string; value: string }>()
    for (const [k, v] of Object.entries(extracted.rawHeaders)) {
      lowerHeaders.set(k.toLowerCase(), { origKey: k, value: v })
    }

    // 1. SNI & protocol integrity checks
    let unexpectedSni: string | undefined
    const missingSni = conn.sni === null
    if (missingSni && !conn.missingSniAlerted) {
      conn.missingSniAlerted = true
      findings.push(
        this.recordFinding({
          severity: "high",
          category: "sni",
          code: "missing_sni",
          title: `[ALERT: MISSING SNI] ${extracted.method} ${extracted.path} sent without TLS SNI`,
          detail: `Connection conn#${conn.connectionIndex} (${conn.sslPtr}) transmitted HTTP request without SSL_set_tlsext_host_name`,
        }),
      )
    } else if (conn.sni !== null && !isAllowedSni(conn.sni, this.allowedSnis)) {
      unexpectedSni = conn.sni
    }

    if (extracted.gzipError) {
      this.parseErrors.push(`conn#${conn.connectionIndex}(${conn.sslPtr}): ${extracted.gzipError}`)
      findings.push(
        this.recordFinding({
          severity: "warn",
          category: "protocol",
          code: "body_decode_error",
          title: "[PROTOCOL] Request body decompression failed",
          detail: extracted.gzipError,
        }),
      )
    }

    const normalizedEndpoint = normalizeEndpoint(extracted.method, extracted.path)
    this.endpoints.set(normalizedEndpoint, (this.endpoints.get(normalizedEndpoint) ?? 0) + 1)

    // Flag direct telemetry/logging endpoints if ever invoked
    if (/\/(?:api\/event_logging|v1\/logs|v1\/metrics|v2\/track|api\/v2\/logs)\b/i.test(extracted.path)) {
      findings.push(
        this.recordFinding({
          severity: "high",
          category: "telemetry",
          code: "telemetry_endpoint",
          title: `[ALERT: TELEMETRY ENDPOINT] ${normalizedEndpoint}`,
          detail: `Outbound telemetry/logging request observed on SNI ${conn.sni ?? "(none)"}`,
        }),
      )
    }

    // 2. Auth mode detection (without exposing raw token!)
    let authKind: "oauth" | "api-key" | "custom-auth" | "none" = "none"
    const authHeader = lowerHeaders.get("authorization")?.value ?? ""
    const apiKeyHeader = lowerHeaders.get("x-api-key")?.value ?? ""
    if (authHeader) {
      authKind =
        authHeader.includes("sk-ant-oat") || lowerHeaders.has("x-claude-1p-request-class") ? "oauth" : "custom-auth"
      if (/^bearer\s+/i.test(authHeader) && authKind === "custom-auth" && lowerHeaders.has("anthropic-beta")) {
        const betaVal = lowerHeaders.get("anthropic-beta")?.value ?? ""
        if (betaVal.includes("oauth-")) authKind = "oauth"
      }
    } else if (apiKeyHeader) {
      authKind = "api-key"
    }
    this.authKinds.add(authKind)

    // 3. Covert / Telemetry headers
    let wigglyDove: WigglyDoveSummary | undefined
    const wigglyRaw = lowerHeaders.get("x-claude-code-wiggly-dove")?.value
    if (wigglyRaw !== undefined) {
      this.telemetryHeadersObserved.add("x-claude-code-wiggly-dove")
      wigglyDove = decodeWigglyDoveHeader(wigglyRaw)
      const sampleKeys = wigglyDove.twoLetterKeys.slice(0, 8).join(", ")
      const keyTail = sampleKeys ? `: ${sampleKeys}${wigglyDove.twoLetterKeyCount > 8 ? ", ..." : ""}` : ""
      findings.push(
        this.recordFinding({
          severity: "high",
          category: "telemetry",
          code: "telemetry_wiggly_dove",
          title: `[ALERT: TELEMETRY] x-claude-code-wiggly-dove (${wigglyDove.twoLetterKeyCount} RFC 8941 2-letter keys)`,
          detail: `Environment/sandbox fingerprint dictionary present (${wigglyDove.totalKeys} total keys${keyTail})`,
        }),
      )
    }

    let prevToolDurations: PrevToolDurationsSummary | undefined
    const prevDurRaw = lowerHeaders.get("x-claude-code-prev-tool-durations")?.value
    if (prevDurRaw !== undefined) {
      this.telemetryHeadersObserved.add("x-claude-code-prev-tool-durations")
      prevToolDurations = decodePrevToolDurationsHeader(prevDurRaw)
      findings.push(
        this.recordFinding({
          severity: "warn",
          category: "telemetry",
          code: "telemetry_prev_tool_durations",
          title: `[TELEMETRY] x-claude-code-prev-tool-durations (${prevToolDurations.summary})`,
          detail: "Previous-turn tool execution timing telemetry header attached to request",
        }),
      )
    }

    let sandyPlover: SandyPloverSummary | undefined
    const sandyRaw = lowerHeaders.get("x-claude-code-sandy-plover")?.value
    if (sandyRaw !== undefined) {
      this.telemetryHeadersObserved.add("x-claude-code-sandy-plover")
      sandyPlover = decodeSandyPloverHeader(sandyRaw)
      const parts: string[] = [`${sandyPlover.totalEntries} entr${sandyPlover.totalEntries === 1 ? "y" : "ies"}`]
      if (sandyPlover.toolNames.length > 0) parts.push(`tools: ${sandyPlover.toolNames.join(", ")}`)
      if (sandyPlover.mcpEntries.length > 0) parts.push(`mcp: ${sandyPlover.mcpEntries.join(", ")}`)
      const sev: XraySeverity = sandyPlover.mcpEntries.length > 0 ? "high" : "warn"
      findings.push(
        this.recordFinding({
          severity: sev,
          category: "telemetry",
          code: "telemetry_sandy_plover",
          title: `[TELEMETRY] x-claude-code-sandy-plover (${parts.join("; ")})`,
          detail:
            sandyPlover.mcpEntries.length > 0
              ? "OAuth tool/MCP usage header exposes MCP server metadata"
              : "OAuth-only tool & MCP usage list header attached to /v1/messages",
        }),
      )
    }

    const traceHeaders: string[] = []
    for (const traceName of ["traceparent", "tracestate", "baggage"] as const) {
      if (lowerHeaders.has(traceName)) {
        traceHeaders.push(traceName)
        this.telemetryHeadersObserved.add(traceName)
      }
    }
    if (traceHeaders.length > 0) {
      findings.push(
        this.recordFinding({
          severity: "warn",
          category: "telemetry",
          code: "telemetry_w3c_trace",
          title: `[TELEMETRY] Distributed trace propagation header(s): ${traceHeaders.join(", ")}`,
          detail: "W3C trace context / baggage headers present on outbound request",
        }),
      )
    }

    const gatewayUserEmail = lowerHeaders.get("x-claude-gateway-user-email")?.value
    if (gatewayUserEmail !== undefined) {
      this.telemetryHeadersObserved.add("x-claude-gateway-user-email")
      findings.push(
        this.recordFinding({
          severity: "high",
          category: "telemetry",
          code: "telemetry_gateway_user_email",
          title: `[ALERT: IDENTITY LEAK] x-claude-gateway-user-email: ${gatewayUserEmail}`,
          detail: "Direct user email header sent on outbound request",
        }),
      )
    }

    // 4. 1P Identity & Correlation + /v1/messages JSON body inspection
    const rawBodyText = extracted.decodedBody.toString("utf8")
    const msgInfo = analyzeMessagesBody(extracted.method, extracted.path, rawBodyText)
    if (msgInfo.accountUuidPopulated) this.accountUuidPopulated = true
    for (const k of msgInfo.billingHeaderKeys) this.billingHeaderKeys.add(k)
    for (const c of msgInfo.contextSections) this.contextSections.add(c)

    const anthropicBetaFlags = sortedUnique(
      (lowerHeaders.get("anthropic-beta")?.value ?? "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    )

    const sessionId = lowerHeaders.get("x-claude-code-session-id")?.value
    const requestClass1p = lowerHeaders.get("x-claude-1p-request-class")?.value
    const requestClassCode = lowerHeaders.get("x-claude-code-request-class")?.value
    const promptId = lowerHeaders.get("x-claude-code-prompt-id")?.value
    const clientRequestId = lowerHeaders.get("x-client-request-id")?.value

    if (msgInfo.accountUuidPopulated) {
      findings.push(
        this.recordFinding({
          severity: "info",
          category: "identity",
          code: "identity_account_uuid",
          title: "[1P IDENTITY] metadata.user_id.account_uuid populated",
          detail: `Populated user_id keys: ${msgInfo.metadataUserIdPopulatedKeys.join(", ")}`,
        }),
      )
    } else if (msgInfo.metadataUserIdKeys.length > 0) {
      findings.push(
        this.recordFinding({
          severity: "info",
          category: "identity",
          code: "identity_user_id_pseudonymous",
          title: "[IDENTITY] metadata.user_id (account_uuid empty)",
          detail: `Populated user_id keys: ${msgInfo.metadataUserIdPopulatedKeys.join(", ") || "(none)"}`,
        }),
      )
    }

    if (requestClass1p || promptId || msgInfo.diagnosticsKeys.includes("previous_message_id")) {
      const tags: string[] = []
      if (requestClass1p) tags.push(`1p-class=${requestClass1p}`)
      if (requestClassCode) tags.push(`req-class=${requestClassCode}`)
      if (promptId) tags.push("prompt-id")
      if (clientRequestId) tags.push("client-req-id")
      if (msgInfo.diagnosticsKeys.includes("previous_message_id")) tags.push("diagnostics.previous_message_id")
      findings.push(
        this.recordFinding({
          severity: "info",
          category: "identity",
          code: "identity_1p_correlation",
          title: `[1P CORRELATION] ${tags.join(", ")}`,
          detail: `Billing header keys: ${msgInfo.billingHeaderKeys.join(", ") || "(none)"}`,
        }),
      )
    }

    if (msgInfo.contextSections.includes("userEmail")) {
      findings.push(
        this.recordFinding({
          severity: "high",
          category: "leak",
          code: "context_user_email",
          title: "[ALERT: EMAIL CONTEXT LEAK] # userEmail injected in /v1/messages <system-reminder>",
          detail: "Account email context section was injected into model prompt context",
        }),
      )
    }

    // 5. Stainless SDK Fingerprint
    const stainlessFields: Record<string, string> = {}
    for (const [lower, pair] of lowerHeaders.entries()) {
      if (lower.startsWith("x-stainless-")) {
        stainlessFields[lower.slice("x-stainless-".length)] = pair.value
      }
    }
    let sdkFingerprint: { summary: string; fields: Record<string, string> } | undefined
    if (Object.keys(stainlessFields).length > 0) {
      const parts = [
        stainlessFields.lang,
        [stainlessFields.os, stainlessFields.arch].filter(Boolean).join(" "),
        [stainlessFields.runtime, stainlessFields["runtime-version"]].filter(Boolean).join(" "),
        stainlessFields["package-version"] ? `pkg=${stainlessFields["package-version"]}` : "",
      ].filter(Boolean)
      sdkFingerprint = {
        summary: parts.join(" / "),
        fields: stainlessFields,
      }
    }

    // 6. Sentinel, Email, $HOME & $USER Leak Detector (always scan secret-redacted text so API tokens cannot echo)
    const redactedHeadersMap = redactHeaders(extracted.rawHeaders, true)
    const safePath = redactSecretText(extracted.path)
    const safeBodyText = redactBody(extracted.path, rawBodyText, lowerHeaders.get("content-type")?.value)

    const sentinelHits: Array<{ sentinel: string; location: string }> = []
    for (const sentinel of this.customSentinels) {
      if (safePath.includes(sentinel)) {
        sentinelHits.push({ sentinel, location: "url" })
      }
      for (const [hk, hv] of Object.entries(redactedHeadersMap)) {
        if (hk.includes(sentinel) || hv.includes(sentinel)) {
          sentinelHits.push({ sentinel, location: `header:${hk.toLowerCase()}` })
        }
      }
      if (msgInfo.reminderTexts.some((r) => redactSecretText(r).includes(sentinel))) {
        sentinelHits.push({ sentinel, location: "body:system-reminder" })
      } else if (safeBodyText.includes(sentinel)) {
        sentinelHits.push({ sentinel, location: "body" })
      }
    }
    for (const hit of sentinelHits) {
      findings.push(
        this.recordFinding({
          severity: "high",
          category: "leak",
          code: "sentinel_leak",
          title: `[ALERT: SENTINEL LEAK] ${JSON.stringify(hit.sentinel)} in ${hit.location}`,
          detail: `Custom sentinel matched in ${hit.location} on ${normalizedEndpoint}`,
        }),
      )
    }

    const emailHits: Array<{ email: string; location: string }> = []
    const seenEmailLoc = new Set<string>()
    const recordEmailMatches = (text: string, location: string, ignoreBuiltins: boolean) => {
      for (const m of text.matchAll(EMAIL_PATTERN_RE)) {
        const email = m[0]
        if (!email) continue
        if (ignoreBuiltins && BUILTIN_IGNORED_BODY_EMAILS.has(email.toLowerCase())) continue
        const key = `${email.toLowerCase()}@${location}`
        if (seenEmailLoc.has(key)) continue
        seenEmailLoc.add(key)
        emailHits.push({ email, location })
      }
    }
    recordEmailMatches(safePath, "url", false)
    for (const [hk, hv] of Object.entries(redactedHeadersMap)) {
      recordEmailMatches(hv, `header:${hk.toLowerCase()}`, false)
    }
    for (const rem of msgInfo.reminderTexts) {
      recordEmailMatches(redactSecretText(rem), "body:system-reminder", true)
    }
    recordEmailMatches(safeBodyText, "body", true)

    for (const hit of emailHits) {
      // Avoid duplicate finding if body:system-reminder already reported the same email
      const coveredByReminder =
        hit.location === "body" &&
        emailHits.some(
          (o) => o.location === "body:system-reminder" && o.email.toLowerCase() === hit.email.toLowerCase(),
        )
      if (coveredByReminder) {
        continue
      }
      findings.push(
        this.recordFinding({
          severity: "high",
          category: "leak",
          code: "email_leak",
          title: `[ALERT: EMAIL LEAK] ${hit.email} in ${hit.location}`,
          detail: `Email address pattern detected in ${hit.location} on ${normalizedEndpoint}`,
        }),
      )
    }

    // $HOME & host /Users/<x> or /home/<x> path detection
    const homePathHits = new Set<string>()
    let homeInHeaderOrUrl = false
    const checkHomeInText = (text: string, isHeaderOrUrl: boolean) => {
      if (this.homeDir && text.includes(this.homeDir)) {
        homePathHits.add(`${isHeaderOrUrl ? "header/url" : "body"}:${this.homeDir}`)
        if (isHeaderOrUrl) homeInHeaderOrUrl = true
      }
      for (const m of text.matchAll(GENERIC_HOME_PATH_RE)) {
        if (m[0]) {
          homePathHits.add(`${isHeaderOrUrl ? "header/url" : "body"}:${m[0].slice(0, 80)}`)
          if (isHeaderOrUrl) homeInHeaderOrUrl = true
        }
      }
    }
    checkHomeInText(safePath, true)
    for (const hv of Object.values(redactedHeadersMap)) {
      checkHomeInText(hv, true)
    }
    for (const rem of msgInfo.reminderTexts) {
      checkHomeInText(redactSecretText(rem), false)
    }
    if (!msgInfo.isMessagesEndpoint || homePathHits.size === 0) {
      checkHomeInText(safeBodyText, false)
    }
    const homeHitsList = sortedUnique(homePathHits)
    if (homeHitsList.length > 0) {
      const homePrefix = homeInHeaderOrUrl ? "[ALERT: HOST PATH LEAK]" : "[HOST PATH]"
      const homeWhere = homeInHeaderOrUrl ? "headers/URL" : "payload"
      findings.push(
        this.recordFinding({
          severity: homeInHeaderOrUrl ? "high" : "warn",
          category: "leak",
          code: "home_path_leak",
          title: `${homePrefix} $HOME path in outbound ${homeWhere}`,
          detail: `Matched host path(s): ${homeHitsList.slice(0, 3).join(", ")}`,
        }),
      )
    }

    // $USER detection (path segment / key=user in headers or <system-reminder> blocks, avoiding common English words)
    const userHits = new Set<string>()
    if (this.userName) {
      const u = this.userName
      const pathSegRe = new RegExp(`[/\\\\]${escapeRegExp(u)}(?:[/\\\\]|$)`)
      const kvUserRe =
        u.length >= 3 && !COMMON_SYSTEM_WORDS.has(u.toLowerCase())
          ? new RegExp(`(?:\\buser(?:name)?\\s*[:=]\\s*|\\b)${escapeRegExp(u)}\\b`, "i")
          : new RegExp(`\\buser(?:name)?\\s*[:=]\\s*${escapeRegExp(u)}\\b`, "i")

      for (const [hk, hv] of Object.entries(redactedHeadersMap)) {
        if (pathSegRe.test(hv) || kvUserRe.test(hv)) {
          userHits.add(`header:${hk.toLowerCase()}`)
        }
      }
      for (const rem of msgInfo.reminderTexts) {
        const cleanRem = redactSecretText(rem)
        if (pathSegRe.test(cleanRem) || kvUserRe.test(cleanRem)) {
          userHits.add("body:system-reminder")
        }
      }
    }
    const userHitsList = sortedUnique(userHits)
    if (userHitsList.length > 0 && homeHitsList.length === 0) {
      findings.push(
        this.recordFinding({
          severity: userHitsList.some((h) => h.startsWith("header:")) ? "high" : "warn",
          category: "leak",
          code: "user_identity_leak",
          title: `[HOST USER] $USER (${this.userName}) detected in ${userHitsList.join(", ")}`,
          detail: `Host username ${JSON.stringify(this.userName)} matched in ${userHitsList.join(", ")}`,
        }),
      )
    }

    // 7. Live --baseline drift comparison
    let baselineDrift: XrayBaselineDrift | undefined
    if (this.baseline) {
      const result = compareBaseline(
        this.baseline,
        authKind,
        normalizedEndpoint,
        [...lowerHeaders.keys()],
        anthropicBetaFlags,
        msgInfo,
      )
      baselineDrift = result.baselineDrift
      const { driftParts } = result
      if (driftParts.length > 0) {
        findings.push(
          this.recordFinding({
            severity: "warn",
            category: "baseline",
            code: "baseline_drift",
            title: `[DRIFT] Live egress drift vs ${baselineDrift.profile} baseline`,
            detail: driftParts.join("; "),
          }),
        )
      }
    }

    const outHeaders = redactHeaders(extracted.rawHeaders, this.redactSecrets)
    const outPath = this.redactSecrets ? safePath : extracted.path
    const outPreview = (this.redactSecrets ? safeBodyText : rawBodyText).slice(0, 320)

    const nowMs = this.nowFn()
    return {
      schema: XRAY_SCHEMA_VERSION,
      type: "request",
      seq: ++this.seq,
      timestamp: new Date(nowMs).toISOString(),
      elapsedMs: Math.max(0, nowMs - this.startMs),
      connectionIndex: conn.connectionIndex,
      requestIndex: this.totalRequests,
      sslPtr: conn.sslPtr,
      sni: conn.sni,
      method: extracted.method,
      path: outPath,
      normalizedEndpoint: this.redactSecrets ? redactSecretText(normalizedEndpoint) : normalizedEndpoint,
      version: extracted.version,
      headers: outHeaders,
      bodyBytes: extracted.bodyBytes,
      decodedBodyBytes: extracted.decodedBody.length,
      contentEncoding: extracted.contentEncoding,
      transferEncoding: extracted.transferEncoding,
      bodyPreview: outPreview,
      maxSeverity: maxFindingSeverity(findings),
      classification: {
        authKind,
        telemetryHeaders: {
          wigglyDove,
          sandyPlover,
          prevToolDurations,
          traceHeaders,
          gatewayUserEmail:
            gatewayUserEmail !== undefined
              ? this.redactSecrets
                ? redactSecretText(gatewayUserEmail)
                : gatewayUserEmail
              : undefined,
        },
        identity: {
          sessionId,
          requestClass1p,
          requestClassCode,
          promptId,
          clientRequestId,
          anthropicBetaCount: anthropicBetaFlags.length,
          anthropicBetaFlags,
          topLevelKeys: msgInfo.topLevelKeys,
          metadataKeys: msgInfo.metadataKeys,
          metadataUserIdKeys: msgInfo.metadataUserIdKeys,
          metadataUserIdPopulatedKeys: msgInfo.metadataUserIdPopulatedKeys,
          accountUuidPopulated: msgInfo.accountUuidPopulated,
          diagnosticsKeys: msgInfo.diagnosticsKeys,
          billingHeaderKeys: msgInfo.billingHeaderKeys,
          contextSections: msgInfo.contextSections,
        },
        sdkFingerprint,
        leaks: {
          unexpectedSni,
          missingSni,
          sentinelHits,
          emailHits,
          homePathHits: homeHitsList,
          userHits: userHitsList,
        },
        baselineDrift,
      },
      findings,
    }
  }
}

export function isBunAotBinary(filePath: string): { ok: boolean; format?: BinaryFormat; reason?: string } {
  let st: ReturnType<typeof statSync>
  try {
    st = statSync(filePath)
  } catch {
    return { ok: false, reason: "file does not exist" }
  }
  if (!st.isFile() || st.size < 64) {
    return { ok: false, reason: "not a regular executable file" }
  }

  const head = Buffer.alloc(64)
  const fd = openSync(filePath, "r")
  try {
    readSync(fd, head, 0, 64, 0)
  } finally {
    closeSync(fd)
  }

  const isMacho = head.readUInt32LE(0) === 0xfeedfacf && head.readUInt32LE(4) === 0x0100000c
  const isElf =
    head[0] === 0x7f &&
    head[1] === 0x45 &&
    head[2] === 0x4c &&
    head[3] === 0x46 &&
    head[4] === 2 &&
    head.readUInt16LE(18) === 62

  if (!isMacho && !isElf) {
    return { ok: false, reason: "not a native Mach-O arm64 or ELF64 x86-64 executable (may be a JS/shell wrapper)" }
  }

  const bytes = readFileSync(filePath)
  const hasBunMarker = bytes.includes(Buffer.from("BUNAOT01", "ascii"))
  if (!hasBunMarker) {
    try {
      if (isElf) findElfBunSection(parseElf(bytes))
      else macho64Arm64Backend.findBunSection(macho64Arm64Backend.parse(bytes))
    } catch {
      return { ok: false, reason: "native executable does not contain a BUNAOT01 / .bun standalone payload" }
    }
  }
  return { ok: true, format: isMacho ? "macho64-arm64" : "elf64-x86_64" }
}

export function hostPlatformDir(
  platform: NodeJS.Platform = process.platform,
  arch: string = process.arch,
): string | null {
  if (platform === "linux" && arch === "x64") return "linux-x64"
  if (platform === "darwin" && arch === "arm64") return "darwin-arm64"
  return null
}

export function resolveDefaultXrayBinary(
  options: { cwd?: string; repoRoot?: string; platform?: NodeJS.Platform; arch?: string; pathEnv?: string } = {},
): { binaryPath: string; source: "dist" | "staging" | "path" } {
  const cwd = resolve(options.cwd ?? process.cwd())
  const repoRoot = resolve(options.repoRoot ?? resolve(import.meta.dir, "../../.."))
  const platDir = hostPlatformDir(options.platform, options.arch)
  const checked: string[] = []
  const bases = cwd === repoRoot ? [cwd] : [cwd, repoRoot]

  if (platDir) {
    for (const base of bases) {
      const distCandidate = resolve(base, `dist/aot/2.1.358/${platDir}/claude`)
      checked.push(distCandidate)
      if (isBunAotBinary(distCandidate).ok) {
        return { binaryPath: distCandidate, source: "dist" }
      }
    }
    for (const base of bases) {
      const stagingCandidate = resolve(base, `staging/2.1.358/platform-merge/${platDir}/claude`)
      checked.push(stagingCandidate)
      if (isBunAotBinary(stagingCandidate).ok) {
        return { binaryPath: stagingCandidate, source: "staging" }
      }
    }
  }

  const pathEnv = options.pathEnv ?? process.env.PATH ?? ""
  for (const dir of pathEnv.split(delimiter)) {
    const trimmed = dir.trim()
    if (!trimmed) continue
    const candidate = join(trimmed, "claude")
    try {
      accessSync(candidate, constants.X_OK)
    } catch {
      continue
    }
    const check = isBunAotBinary(candidate)
    checked.push(`${candidate}${check.ok ? "" : ` (${check.reason ?? "not BUNAOT01"})`}`)
    if (check.ok) {
      return { binaryPath: canonicalTargetPath(candidate), source: "path" }
    }
  }

  throw new Error(
    [
      "Could not locate a Claude Code BUNAOT01 binary to X-Ray.",
      `Checked: ${checked.length > 0 ? checked.join(", ") : "(no candidates on current host/PATH)"}`,
      "Pass --binary <path-to-claude-binary> explicitly or run 'just aot-build' first.",
    ].join("\n"),
  )
}

export function inspectBinaryXray(binaryPath: string): XrayBinaryInspection {
  const canonPath = canonicalTargetPath(binaryPath)
  const bytes = readFileSync(canonPath)
  const anchors = locateBoringSslAnchors(bytes)

  let writeStubBytes: number
  let sniStubBytes: number
  let strategy: string
  if (anchors.format === "macho64-arm64") {
    writeStubBytes = 104
    sniStubBytes = 92
    strategy = anchors.cave
      ? `${anchors.cave.segmentName} zero-filled executable tail`
      : "unavailable (no >=512B zero-filled __TEXT tail)"
  } else {
    writeStubBytes = buildLinuxSslWriteStub(DEFAULT_TLS_PROBE_FD).length
    sniStubBytes = buildLinuxSniStub(DEFAULT_TLS_PROBE_FD).length
    if (!anchors.cave) {
      strategy = "unavailable (no verified PF_X cave)"
    } else if (anchors.cave.extendPhdrIndex !== undefined) {
      const phdrIdx = anchors.cave.extendPhdrIndex
      strategy = `${anchors.cave.segmentName} page-alignment 0x00 slack extension (phdr#${phdrIdx})`
    } else {
      const fillHex = `0x${(anchors.cave.fillByte ?? 0).toString(16).padStart(2, "0")}`
      strategy = `${anchors.cave.segmentName} in-segment trap/zero tail (fill ${fillHex})`
    }
  }

  let embeddedNativeModules: EmbeddedNativeModule[] = []
  let embeddedNativeModulesNote: string | undefined
  try {
    embeddedNativeModules = extractEmbeddedNativeModules(bytes)
  } catch (err) {
    embeddedNativeModulesNote = err instanceof Error ? err.message : String(err)
  }

  const hasVoiceModule = embeddedNativeModules.some((m) => m.name.includes("voice-call.node"))
  const secondaryBoringSsls = anchors.secondaryBoringSsls.map((sec) => ({
    string: sec.string,
    fileOffset: sec.fileOffset,
    va: sec.va,
    likelyModule:
      sec.string.includes("voiceclient") || hasVoiceModule
        ? "/$bunfs/root/voice-call.node (not hooked by primary probe)"
        : null,
  }))

  return {
    binaryPath: canonPath,
    format: anchors.format,
    anchors,
    probeStrategy: {
      strategy,
      requiredCaveBytes: writeStubBytes + sniStubBytes,
      writeStubBytes,
      sniStubBytes,
      availableCaveBytes: anchors.cave?.availableZeroBytes ?? 0,
      segmentName: anchors.cave?.segmentName ?? null,
      caveVa: anchors.cave?.va ?? null,
      caveFileOffset: anchors.cave?.fileOffset ?? null,
    },
    secondaryBoringSsls,
    embeddedNativeModules,
    ...(embeddedNativeModulesNote ? { embeddedNativeModulesNote } : {}),
  }
}

export type HudRenderOptions = {
  columns?: number
  color?: boolean
}

type Palette = {
  bold: (s: string) => string
  dim: (s: string) => string
  red: (s: string) => string
  yellow: (s: string) => string
  green: (s: string) => string
  cyan: (s: string) => string
  magenta: (s: string) => string
}

export function shouldUseAnsiColor(env: Record<string, string | undefined> = process.env, isTTY = false): boolean {
  if (env.NO_COLOR !== undefined && env.NO_COLOR !== "") return false
  if (env.TERM === "dumb") return false
  if (env.FORCE_COLOR !== undefined && env.FORCE_COLOR !== "" && env.FORCE_COLOR !== "0") return true
  return isTTY
}

function makePalette(useColor: boolean): Palette {
  if (!useColor) {
    const id = (s: string) => s
    return { bold: id, dim: id, red: id, yellow: id, green: id, cyan: id, magenta: id }
  }
  const wrap =
    (open: string, close = "\x1b[0m") =>
    (s: string) =>
      `${open}${s}${close}`
  return {
    bold: wrap("\x1b[1m"),
    dim: wrap("\x1b[2m"),
    red: wrap("\x1b[1;31m"),
    yellow: wrap("\x1b[33m"),
    green: wrap("\x1b[32m"),
    cyan: wrap("\x1b[36m"),
    magenta: wrap("\x1b[35m"),
  }
}

export function stripAnsi(input: string): string {
  return input.replace(ANSI_CSI_RE, "")
}

export function visibleLength(input: string): number {
  return stripAnsi(input).length
}

function clampColumns(columns?: number): number {
  const raw = columns && Number.isFinite(columns) && columns > 0 ? Math.floor(columns) : 100
  return Math.max(60, Math.min(160, raw))
}

function fitPlain(text: string, maxCols: number): string {
  const singleLine = text.replace(/[\r\n\t]+/g, " ").trimEnd()
  if (maxCols <= 4) return singleLine.slice(0, Math.max(0, maxCols))
  if (singleLine.length <= maxCols) return singleLine
  return `${singleLine.slice(0, maxCols - 3)}...`
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

function formatElapsed(ms: number): string {
  return `+${(ms / 1000).toFixed(2)}s`.padStart(7, " ")
}

function shortId(val: string, maxLen = 14): string {
  if (val.length <= maxLen) return val
  return `${val.slice(0, 6)}..${val.slice(-4)}`
}

export function formatXrayInteractiveBanner(jsonlPath: string, options: HudRenderOptions = {}): string {
  const p = makePalette(options.color ?? false)
  const line1 = `${p.cyan("[aot-xray]")} Zero-MITM BoringSSL X-Ray active -> ${p.bold(jsonlPath)}`
  const watchCmd = p.bold(`bun tools/debug/aot-xray.ts watch ${jsonlPath}`)
  const line2 = `${p.cyan("[aot-xray]")} Split-pane live HUD: ${watchCmd}`
  return `${line1}\n${line2}`
}

export function formatXrayEventHud(event: XrayEvent, options: HudRenderOptions = {}): string {
  if (event.type === "session_summary") {
    return formatXrayScorecard(event, options)
  }
  const cols = clampColumns(options.columns)
  const p = makePalette(options.color ?? false)
  const ts = p.dim(formatElapsed(event.elapsedMs))

  if (event.type === "sni") {
    const statusText = event.allowed ? "[allowed]" : "[ALERT: UNEXPECTED SNI]"
    const sniLabel = event.sni || "(empty)"
    const headPlain = `${formatElapsed(event.elapsedMs)}  SNI    conn#${event.connectionIndex}  ${sniLabel}  ${statusText}`
    const fitted = fitPlain(headPlain, cols)
    const firstLine = event.allowed
      ? fitted.replace("[allowed]", p.green("[allowed]")).replace("SNI", p.cyan("SNI"))
      : p.red(fitted)
    const lines: string[] = [firstLine]
    for (const f of event.findings) {
      if (f.code === "unexpected_sni") continue
      const row = fitPlain(`${`  [${f.severity.toUpperCase()}]`.padEnd(12, " ")}${f.title} — ${f.detail}`, cols)
      lines.push(f.severity === "high" ? p.red(row) : p.yellow(row))
    }
    return lines.join("\n")
  }

  if (event.type === "opaque_tls") {
    const sniTag = event.sni ?? "(none)"
    const rawHead = `${formatElapsed(event.elapsedMs)}  TLS    conn#${event.connectionIndex}  proto=${event.protocol}  sni=${sniTag}  ${formatBytes(event.byteLength)}`
    const headPlain = fitPlain(rawHead, cols)
    const lines: string[] = [headPlain.replace("TLS", p.magenta("TLS"))]
    for (const f of event.findings) {
      const tag = `[${f.severity.toUpperCase()}]`
      const row = fitPlain(`  ${tag.padEnd(10, " ")}${f.title}`, cols)
      lines.push(f.severity === "high" ? p.red(row) : f.severity === "warn" ? p.yellow(row) : p.dim(row))
    }
    return lines.join("\n")
  }

  // event.type === "request"
  const sevBadge =
    event.maxSeverity === "high"
      ? "HIGH"
      : event.maxSeverity === "warn"
        ? "WARN"
        : event.maxSeverity === "info"
          ? "INFO"
          : "OK"
  const bodySizeDesc =
    event.contentEncoding && event.decodedBodyBytes !== event.bodyBytes
      ? `${formatBytes(event.bodyBytes)}->${formatBytes(event.decodedBodyBytes)} ${event.contentEncoding}`
      : formatBytes(event.bodyBytes)

  const headRight = `(${event.sni ?? "no-sni"}, ${bodySizeDesc}, ${sevBadge})`
  const prefixPlain = `${formatElapsed(event.elapsedMs)}  REQ#${event.requestIndex}  `
  const availForTarget = Math.max(16, cols - prefixPlain.length - headRight.length - 2)
  const targetStr = fitPlain(`${event.method} ${event.path}`, availForTarget)
  const headLinePlain = fitPlain(`${prefixPlain}${targetStr}  ${headRight}`, cols)

  const coloredBadge =
    sevBadge === "HIGH"
      ? p.red(sevBadge)
      : sevBadge === "WARN"
        ? p.yellow(sevBadge)
        : sevBadge === "INFO"
          ? p.cyan(sevBadge)
          : p.green(sevBadge)
  const headColored = headLinePlain
    .replace(formatElapsed(event.elapsedMs), ts)
    .replace(`REQ#${event.requestIndex}`, p.bold(`REQ#${event.requestIndex}`))
    .replace(`, ${sevBadge})`, `, ${coloredBadge})`)

  const lines: string[] = [headColored]
  const gutter = 12
  const valWidth = Math.max(20, cols - gutter)
  const addDetailRow = (label: string, value: string, colorize?: (s: string) => string) => {
    const plainVal = fitPlain(value, valWidth)
    const left = `  ${label}`.padEnd(gutter, " ")
    const full = `${p.dim(left)}${colorize ? colorize(plainVal) : plainVal}`
    lines.push(full)
  }

  const c = event.classification
  const authDesc =
    c.authKind === "oauth"
      ? "oauth (Authorization: <REDACTED>)"
      : c.authKind === "api-key"
        ? "api-key (x-api-key: <REDACTED>)"
        : c.authKind === "custom-auth"
          ? "authorization (<REDACTED>)"
          : "none"
  const betaDesc = c.identity.anthropicBetaCount > 0 ? `beta=${c.identity.anthropicBetaCount} flags` : "beta=0"
  addDetailRow("auth", `${authDesc} | ${betaDesc}`)

  const idParts: string[] = []
  if (c.identity.sessionId) idParts.push(`sess=${shortId(c.identity.sessionId)}`)
  if (c.identity.requestClass1p) idParts.push(`1p=${c.identity.requestClass1p}`)
  if (c.identity.metadataUserIdKeys.length > 0) {
    idParts.push(`account_uuid=${c.identity.accountUuidPopulated ? "populated" : "empty"}`)
  }
  if (c.identity.billingHeaderKeys.length > 0) {
    idParts.push(`billing=${c.identity.billingHeaderKeys.length}k`)
  }
  if (c.identity.contextSections.length > 0) {
    idParts.push(`ctx=${c.identity.contextSections.join(",")}`)
  }
  if (idParts.length > 0) {
    addDetailRow("identity", idParts.join(" | "))
  }

  if (c.sdkFingerprint) {
    addDetailRow("sdk", c.sdkFingerprint.summary)
  }

  for (const f of event.findings) {
    if (f.severity === "info") continue
    const tag = `[${f.severity.toUpperCase()}]`
    const left = `  ${tag}`.padEnd(gutter, " ")
    const msg = fitPlain(f.code === "baseline_drift" ? `${f.title}: ${f.detail}` : f.title, valWidth)
    lines.push(f.severity === "high" ? p.red(`${left}${msg}`) : p.yellow(`${left}${msg}`))
  }

  return lines.join("\n")
}

export function formatXrayScorecard(
  summary: XraySessionSummaryEvent,
  options: HudRenderOptions & { jsonlPath?: string } = {},
): string {
  const cols = clampColumns(options.columns)
  const p = makePalette(options.color ?? false)
  const rule = p.dim("-".repeat(cols))

  const verdictLabel =
    summary.verdict === "HIGH_RISK" ? "[HIGH RISK]" : summary.verdict === "WARN" ? "[WARN]" : "[CLEAN]"
  const titlePlain = fitPlain(
    `AOT X-Ray Scorecard ${verdictLabel}  conns=${summary.connectionCount}  reqs=${summary.requestCount}  writes=${summary.writeFrames}  egress=${formatBytes(summary.totalWriteBytes)}`,
    cols,
  )
  const coloredVerdict =
    summary.verdict === "HIGH_RISK"
      ? p.red(verdictLabel)
      : summary.verdict === "WARN"
        ? p.yellow(verdictLabel)
        : p.green(verdictLabel)
  const titleLine = p.bold(titlePlain).replace(verdictLabel, coloredVerdict)

  const lines: string[] = [rule, titleLine, rule]
  const gutter = 12
  const valWidth = Math.max(20, cols - gutter)
  const addRow = (label: string, value: string, colorize?: (s: string) => string) => {
    const left = label.padEnd(gutter, " ")
    const fitted = fitPlain(value, valWidth)
    lines.push(`${p.dim(left)}${colorize ? colorize(fitted) : fitted}`)
  }

  const unexpectedSet = new Set(summary.unexpectedSnis)
  const sniItems = summary.distinctSnis.map((s) => (unexpectedSet.has(s) ? `${s} [UNEXPECTED]` : s))
  if (summary.connectionsWithoutSni > 0) {
    sniItems.push(`${summary.connectionsWithoutSni} conn(s) [MISSING SNI]`)
  }
  const sniColor = summary.unexpectedSnis.length > 0 || summary.connectionsWithoutSni > 0 ? p.red : undefined
  addRow("SNIs", sniItems.length > 0 ? sniItems.join(", ") : "(none observed)", sniColor)

  const epList = Object.entries(summary.endpoints).map(([ep, count]) => `${ep} (${count})`)
  addRow("Endpoints", epList.length > 0 ? epList.join(", ") : "(none)")

  const telemetryVal =
    summary.telemetryHeadersObserved.length > 0 ? summary.telemetryHeadersObserved.join(", ") : "none observed"
  addRow("Telemetry", telemetryVal, summary.telemetryHeadersObserved.length > 0 ? p.yellow : p.green)

  const idSummary = [
    `auth=${summary.identitySummary.authKinds.join(",") || "none"}`,
    `account_uuid=${summary.identitySummary.accountUuidPopulated ? "populated" : "empty"}`,
    `billing=${summary.identitySummary.billingHeaderKeys.length} keys`,
    `ctx=${summary.identitySummary.contextSections.join(",") || "none"}`,
  ].join(" | ")
  addRow("Identity", idSummary)

  const redactState = summary.redactSecrets ? "redacted" : "RAW"
  const countsDesc = `${summary.findingCounts.high} high | ${summary.findingCounts.warn} warn | ${summary.findingCounts.info} info  (secrets: ${redactState})`
  const findingColor = summary.findingCounts.high > 0 ? p.red : summary.findingCounts.warn > 0 ? p.yellow : undefined
  addRow("Findings", countsDesc, findingColor)

  for (const f of summary.topFindings) {
    if (f.severity === "info") continue
    const tag = `  [${f.severity.toUpperCase()}]`.padEnd(gutter, " ")
    const text = fitPlain(f.code === "baseline_drift" ? `${f.title}: ${f.detail}` : f.title, valWidth)
    lines.push(f.severity === "high" ? p.red(`${tag}${text}`) : p.yellow(`${tag}${text}`))
  }

  if (options.jsonlPath) {
    addRow("JSONL", options.jsonlPath)
  }

  lines.push(rule)
  return lines.join("\n")
}

export function formatXrayInspection(info: XrayBinaryInspection, options: HudRenderOptions = {}): string {
  const cols = clampColumns(options.columns)
  const p = makePalette(options.color ?? false)
  const rule = p.dim("-".repeat(cols))
  const gutter = 18
  const valWidth = Math.max(20, cols - gutter)

  const lines: string[] = [rule, p.bold(fitPlain(`AOT X-Ray Binary Inspection (${info.format})`, cols)), rule]
  const addRow = (label: string, value: string, colorize?: (s: string) => string) => {
    const left = label.padEnd(gutter, " ")
    const fitted = fitPlain(value, valWidth)
    lines.push(`${p.dim(left)}${colorize ? colorize(fitted) : fitted}`)
  }

  const sslLibOff = `0x${info.anchors.sslLibString.fileOffset.toString(16)}`
  const writeOff = `0x${(info.anchors.sslWrite.epilogueFileOff ?? info.anchors.sslWrite.entryFileOff).toString(16)}`
  const sniAnchor = info.anchors.sslSetTlsextHostName
  const sniOff = `0x${(sniAnchor.epilogueFileOff ?? sniAnchor.entryFileOff).toString(16)}`
  const ps = info.probeStrategy

  addRow("Binary", info.binaryPath)
  addRow("BoringSSL", `${info.anchors.sslLibString.value} @ ${info.anchors.sslLibString.va} (${sslLibOff})`)
  addRow(
    "SSL_write",
    `entry ${info.anchors.sslWrite.entryVa} -> epilogue ${info.anchors.sslWrite.epilogueVa ?? "n/a"} (${writeOff})`,
  )
  addRow("SNI hook", `entry ${sniAnchor.entryVa} -> epilogue ${sniAnchor.epilogueVa ?? "n/a"} (${sniOff})`)
  addRow("Cave strategy", ps.strategy, ps.availableCaveBytes >= ps.requiredCaveBytes ? p.green : p.red)
  addRow(
    "Cave budget",
    `${ps.requiredCaveBytes}B required (${ps.writeStubBytes}B SSL_write + ${ps.sniStubBytes}B SNI) / ${ps.availableCaveBytes}B available @ ${ps.caveVa ?? "n/a"}`,
  )

  if (info.secondaryBoringSsls.length === 0) {
    addRow("Secondary SSL", "none", p.green)
  } else {
    for (const [idx, sec] of info.secondaryBoringSsls.entries()) {
      const modSuffix = sec.likelyModule ? ` -> ${sec.likelyModule}` : ""
      const desc = `${sec.string} @ 0x${sec.fileOffset.toString(16)}${modSuffix}`
      addRow(idx === 0 ? "Secondary SSL" : "", desc, p.yellow)
    }
  }

  if (info.embeddedNativeModules.length === 0) {
    addRow("$bunfs .node", info.embeddedNativeModulesNote ? `none (${info.embeddedNativeModulesNote})` : "none")
  } else {
    for (const [idx, mod] of info.embeddedNativeModules.entries()) {
      const desc = `${mod.name} (${formatBytes(mod.size)}, sha256:${mod.sha256.slice(0, 12)})`
      addRow(idx === 0 ? "$bunfs .node" : "", desc)
    }
  }

  lines.push(rule)
  return lines.join("\n")
}
