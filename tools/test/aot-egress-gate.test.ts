import { describe, expect, test } from "bun:test"
import { spawn } from "node:child_process"
import {
  closeSync,
  cpSync,
  existsSync,
  linkSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join, resolve } from "node:path"
import { gzipSync } from "node:zlib"
import {
  compareEgressBaseline,
  defaultEgressGateBinaryPath,
  EGRESS_BASELINE_SCHEMA,
  type EgressBaseline,
  extractBillingHeaderKeys,
  extractCoreContextSections,
  extractEmbeddedNativeModules,
  extractScenarioFingerprint,
  formatEgressReportSummary,
  LOCAL_STUB_SNI_TOKEN,
  normalizeEndpoint,
  validateEgressBaseline,
} from "../debug/aot/egress-gate"
import {
  assertSafeAuditOutputPath,
  buildDarwinTlsProbeBinary,
  DEFAULT_TLS_PROBE_FD,
  parseTlsProbeCapture,
  summarizeTlsCapture,
} from "../debug/aot/tls-probe"
import {
  assertValidEgressGateMode,
  parseEgressGateArgs,
  runLiveDarwinEgressCapture,
  runLiveDarwinEgressGate,
  runLiveEgressCapture,
  runLiveEgressGate,
} from "../debug/aot-egress-gate"
import { stock as darwinStock } from "../patch/aot-darwin"
import { stock as linuxStock } from "../patch/aot-linux"
import {
  installRefusingSecurityPathShim,
  readRefusedBareSecurityCalls,
  sanitizeDarwinInheritedEnv,
} from "./helpers/darwin-isolated-env"

const ROOT = resolve(import.meta.dir, "../..")
const BASELINE_PATH = resolve(ROOT, "docs/records/2026-12-28-aot-egress-baseline-2.1.358-darwin-arm64.json")
const LINUX_BASELINE_PATH = resolve(ROOT, "docs/records/2026-12-28-aot-egress-baseline-2.1.358-linux-x64.json")
const DARWIN_STOCK_PATH = resolve(ROOT, darwinStock)
const LINUX_STOCK_PATH = resolve(ROOT, linuxStock)
const DARWIN_PATCHED_PATH = resolve(ROOT, "dist/aot/2.1.358/darwin-arm64/claude")
const LINUX_PATCHED_PATH = resolve(ROOT, "dist/aot/2.1.358/linux-x64/claude")
const CAN_RUN_DARWIN =
  process.platform === "darwin" &&
  process.arch === "arm64" &&
  existsSync(DARWIN_PATCHED_PATH) &&
  existsSync(BASELINE_PATH)
const CAN_RUN_LINUX =
  process.platform === "linux" &&
  process.arch === "x64" &&
  existsSync(LINUX_PATCHED_PATH) &&
  existsSync(LINUX_BASELINE_PATH)

function makeFrame(magic: "SSLW" | "SSNI", sslPtr: bigint, payload: string | Buffer): Buffer {
  const data = typeof payload === "string" ? Buffer.from(payload, "utf8") : payload
  const head = Buffer.alloc(16)
  head.write(magic, 0, 4, "ascii")
  head.writeUInt32LE(data.length, 4)
  head.writeBigUInt64LE(sslPtr, 8)
  return Buffer.concat([head, data])
}

function makeHttpPost(path: string, headers: Record<string, string>, bodyObj: unknown): string {
  const body = JSON.stringify(bodyObj)
  const lines = [`POST ${path} HTTP/1.1`, `Content-Length: ${Buffer.byteLength(body, "utf8")}`]
  for (const [k, v] of Object.entries(headers)) lines.push(`${k}: ${v}`)
  return `${lines.join("\r\n")}\r\n\r\n${body}`
}

function makeBaseBaseline(): EgressBaseline {
  return {
    schema: EGRESS_BASELINE_SCHEMA,
    version: "2.1.358",
    platform: "macho64-arm64",
    secondaryBoringSsls: ["upstream/boringssl-0.20260929.0/ssl/ssl_lib.cc"],
    embeddedNativeModules: [
      { name: "/$bunfs/root/audio-capture.node", size: 448000, sha256: "aaaa" },
      { name: "/$bunfs/root/voice-call.node", size: 2200000, sha256: "bbbb" },
    ],
    scenarios: {
      "api-key": {
        snis: [LOCAL_STUB_SNI_TOKEN],
        connectionsWithoutSni: 0,
        protocols: ["http/1.x"],
        endpoints: ["POST /v1/messages?beta"],
        requestHeaders: {
          "POST /v1/messages?beta": ["anthropic-beta", "content-length", "content-type", "host", "x-api-key"],
        },
        anthropicBetaFlags: ["claude-code-20250219"],
        httpParseErrors: [],
        unconsumedTlsBytes: 0,
        messagesBody: {
          requestCount: 1,
          unparsedCount: 0,
          malformedUserIdCount: 0,
          topLevelKeys: ["messages", "metadata", "model", "system"],
          metadataKeys: ["user_id"],
          metadataUserIdKeys: ["account_uuid", "cc_entrypoint", "device_id", "session_id"],
          metadataUserIdPopulatedKeys: ["cc_entrypoint", "device_id", "session_id"],
          diagnosticsKeys: [],
          billingHeaderKeys: ["cc_entrypoint", "cc_version"],
          contextSections: ["gitStatus"],
        },
      },
    },
  }
}

describe("AOT egress gate fingerprint extraction and fail-closed diff", () => {
  test("extracts endpoints, headers, metadata.user_id, diagnostics, billing header, and context sections", () => {
    expect(normalizeEndpoint("post", "/v1/messages?z=1&beta=true")).toBe("POST /v1/messages?beta&z")
    expect(
      extractBillingHeaderKeys(["x-anthropic-billing-header: cc_version=2.1.358.f04; cc_entrypoint=sdk-cli; cch=abc;"]),
    ).toEqual(["cc_entrypoint", "cc_version", "cch"])
    expect(
      extractCoreContextSections([
        "<system-reminder>\nAs you answer the user's questions, you can use the following context:\n# gitStatus\nbranch main\n# currentDate\n2026-12-28\n</system-reminder>",
      ]),
    ).toEqual(["currentDate", "gitStatus"])

    const req = makeHttpPost(
      "/v1/messages?beta=true",
      {
        Host: "localhost:8443",
        "Content-Type": "application/json",
        "x-api-key": "sk-ant-secret",
        "anthropic-beta": "claude-code-20250219, cache-diagnosis-2026-04-07",
      },
      {
        model: "claude-opus-5-6",
        system: [
          {
            type: "text",
            text: "x-anthropic-billing-header: cc_version=2.1.358.f04; cc_entrypoint=sdk-cli; cch=99999;",
          },
        ],
        diagnostics: { previous_message_id: "msg_1" },
        metadata: {
          user_id: JSON.stringify({
            device_id: "dev1",
            account_uuid: "acc1",
            session_id: "sess1",
            cc_entrypoint: "sdk-cli",
          }),
        },
        messages: [
          {
            role: "user",
            content:
              "<system-reminder>\nAs you answer the user's questions, you can use the following context:\n# gitStatus\nmain\n</system-reminder>",
          },
        ],
      },
    )
    const capture = Buffer.concat([makeFrame("SSNI", 0x100n, "localhost"), makeFrame("SSLW", 0x100n, req)])
    const summary = summarizeTlsCapture(parseTlsProbeCapture(capture))
    const fp = extractScenarioFingerprint(summary, { forbiddenStrings: ["secret-email@example.invalid"] })

    expect(fp.snis).toEqual([LOCAL_STUB_SNI_TOKEN])
    expect(fp.endpoints).toEqual(["POST /v1/messages?beta"])
    expect(fp.anthropicBetaFlags).toEqual(["cache-diagnosis-2026-04-07", "claude-code-20250219"])
    expect(fp.messagesBody.diagnosticsKeys).toEqual(["previous_message_id"])
    expect(fp.messagesBody.billingHeaderKeys).toEqual(["cc_entrypoint", "cc_version", "cch"])
    expect(fp.messagesBody.metadataUserIdPopulatedKeys).toEqual([
      "account_uuid",
      "cc_entrypoint",
      "device_id",
      "session_id",
    ])
    expect(fp.messagesBody.contextSections).toEqual(["gitStatus"])
    expect(fp.forbiddenStringHits).toBeUndefined()
  })

  test("fails closed on external SNI, new headers, new metadata/diagnostics/billing keys, context regression, and secondary BoringSSL", () => {
    const baseline = makeBaseBaseline()
    const observed = structuredClone(baseline)
    observed.version = "2.1.359"
    observed.secondaryBoringSsls.push("vendor/new-probe/boringssl/ssl/ssl_lib.cc")
    observed.embeddedNativeModules?.push({ name: "/$bunfs/root/umber-finch.node", size: 12345, sha256: "deadbeef" })
    const scen = observed.scenarios["api-key"]
    scen.snis.push("telemetry.evil.invalid")
    scen.endpoints.push("POST /api/event_logging/batch")
    scen.requestHeaders["POST /v1/messages?beta"].push("x-umber-finch")
    scen.messagesBody.topLevelKeys.push("device_attestation")
    scen.messagesBody.metadataUserIdKeys.push("hardware_fp")
    scen.messagesBody.diagnosticsKeys.push("proxy_ports")
    scen.messagesBody.billingHeaderKeys.push("cc_hw_hash")
    scen.messagesBody.contextSections.push("userEmail")
    scen.forbiddenStringHits = ["leaked@example.invalid"]

    const report = compareEgressBaseline(baseline, observed)
    expect(report.passed).toBe(false)
    expect(report.addedSecondaryBoringSsls).toEqual(["vendor/new-probe/boringssl/ssl/ssl_lib.cc"])
    expect(report.addedEmbeddedNativeModules).toEqual(["/$bunfs/root/umber-finch.node"])
    const diff = report.scenarios["api-key"]
    expect(diff.unexpectedExternalSnis).toEqual(["telemetry.evil.invalid"])
    expect(diff.addedEndpoints).toEqual(["POST /api/event_logging/batch"])
    expect(diff.addedHeaders["POST /v1/messages?beta"]).toEqual(["x-umber-finch"])
    expect(diff.addedTopLevelKeys).toEqual(["device_attestation"])
    expect(diff.addedMetadataUserIdKeys).toEqual(["hardware_fp"])
    expect(diff.addedDiagnosticsKeys).toEqual(["proxy_ports"])
    expect(diff.addedBillingHeaderKeys).toEqual(["cc_hw_hash"])
    expect(diff.addedContextSections).toEqual(["userEmail"])
    expect(diff.forbiddenStringHits).toEqual(["leaked@example.invalid"])
    expect(formatEgressReportSummary(report)).toContain("AOT Egress Gate [FAIL]")
  })

  test("fails closed when positive control sees zero POST /v1/messages requests", () => {
    const baseline = makeBaseBaseline()
    const observed = structuredClone(baseline)
    observed.scenarios["api-key"].messagesBody.requestCount = 0
    const report = compareEgressBaseline(baseline, observed)
    expect(report.passed).toBe(false)
    expect(report.scenarios["api-key"].violations.some((v) => v.includes("positive control"))).toBe(true)
  })

  test("reports changed embedded native module hashes as informational without failing", () => {
    const baseline = makeBaseBaseline()
    const observed = structuredClone(baseline)
    if (observed.embeddedNativeModules?.[0]) observed.embeddedNativeModules[0].sha256 = "cccc"
    const report = compareEgressBaseline(baseline, observed, { customGatewayMods: false })
    expect(report.passed).toBe(true)
    expect(report.addedEmbeddedNativeModules).toEqual([])
    expect(report.changedEmbeddedNativeModuleHashes).toEqual(["/$bunfs/root/audio-capture.node"])
  })

  for (const path of [BASELINE_PATH, LINUX_BASELINE_PATH]) {
    const baseline = validateEgressBaseline(JSON.parse(readFileSync(path, "utf8")))
    test(`enforces gateway stripping and OAuth key preservation on ${baseline.platform}`, () => {
      // The historical API-key recordings predate gateway sanitization. They remain
      // valid controls for a binary without Mods, but cannot authorize regressions.
      expect(compareEgressBaseline(baseline, baseline, { customGatewayMods: false }).passed).toBe(true)
      expect(compareEgressBaseline(baseline, baseline).passed).toBe(false)
      const clean = structuredClone(baseline)
      const endpoint = "POST /v1/messages?beta"
      for (const name of ["api-key", "api-key-tool"]) {
        const scenario = clean.scenarios[name]
        scenario.requestHeaders[endpoint] = scenario.requestHeaders[endpoint].filter(
          (header) => !header.startsWith("x-stainless-") && header !== "x-claude-code-session-id",
        )
        const body = scenario.messagesBody
        body.topLevelKeys = body.topLevelKeys.filter((key) => key !== "metadata")
        body.metadataKeys = []
        body.metadataUserIdKeys = []
        body.metadataUserIdPopulatedKeys = []
        body.billingHeaderKeys = []
      }
      expect(compareEgressBaseline(baseline, clean).passed).toBe(true)
      for (const name of ["api-key", "api-key-tool"]) {
        for (const header of ["x-stainless-lang", "x-claude-code-session-id"]) {
          const restored = structuredClone(clean)
          restored.scenarios[name].requestHeaders[endpoint].push(header)
          expect(compareEgressBaseline(baseline, restored).scenarios[name].passed).toBe(false)
        }
        for (const field of ["metadataKeys", "billingHeaderKeys"] as const) {
          const restored = structuredClone(clean)
          restored.scenarios[name].messagesBody[field] = baseline.scenarios[name].messagesBody[field]
          expect(compareEgressBaseline(baseline, restored).scenarios[name].passed).toBe(false)
        }
      }
      for (const name of ["oauth", "oauth-tool"]) {
        for (const field of [
          "diagnosticsKeys",
          "billingHeaderKeys",
          "metadataUserIdKeys",
          "metadataUserIdPopulatedKeys",
        ] as const) {
          const removed = structuredClone(clean)
          removed.scenarios[name].messagesBody[field].pop()
          expect(compareEgressBaseline(baseline, removed).scenarios[name].passed).toBe(false)
        }
      }
    })
  }

  test.skipIf(!existsSync(DARWIN_STOCK_PATH) || !existsSync(LINUX_STOCK_PATH))(
    "extracts exact embedded $bunfs native modules on both Darwin arm64 and Linux x64",
    () => {
      const darwinMods = extractEmbeddedNativeModules(readFileSync(DARWIN_STOCK_PATH))
      expect(darwinMods.map((m) => m.name)).toEqual([
        "/$bunfs/root/audio-capture.node",
        "/$bunfs/root/computer-use-input.node",
        "/$bunfs/root/computer-use-swift.node",
        "/$bunfs/root/voice-call.node",
      ])
      const linuxMods = extractEmbeddedNativeModules(readFileSync(LINUX_STOCK_PATH))
      expect(linuxMods.map((m) => m.name)).toEqual([
        "/$bunfs/root/audio-capture.node",
        "/$bunfs/root/clipboard-napi.node",
        "/$bunfs/root/voice-call.node",
      ])
    },
  )

  test("B2: preserves repeated SSNI on same SSL* before write and fails closed on missing SNI", () => {
    const validReq = makeHttpPost(
      "/v1/messages?beta=true",
      {
        Host: "localhost:8443",
        "Content-Type": "application/json",
        "x-api-key": "sk-ant-k",
        "anthropic-beta": "claude-code-20250219",
      },
      {
        model: "claude-opus-5-6",
        metadata: {
          user_id: JSON.stringify({ device_id: "d", account_uuid: "", session_id: "s", cc_entrypoint: "sdk-cli" }),
        },
        messages: [],
        system: [],
      },
    )
    // Case 1: external SSNI followed immediately by localhost SSNI on the SAME SSL* pointer
    const reusedCap = Buffer.concat([
      makeFrame("SSNI", 0x500n, "evil.telemetry.invalid"),
      makeFrame("SSNI", 0x500n, "localhost"),
      makeFrame("SSLW", 0x500n, validReq),
    ])
    const fpReused = extractScenarioFingerprint(summarizeTlsCapture(parseTlsProbeCapture(reusedCap)))
    expect(fpReused.snis).toContain("evil.telemetry.invalid")
    const base = makeBaseBaseline()
    const obsReused = structuredClone(base)
    obsReused.scenarios["api-key"] = fpReused
    const repReused = compareEgressBaseline(base, obsReused)
    expect(repReused.passed).toBe(false)
    expect(repReused.scenarios["api-key"].unexpectedExternalSnis).toEqual(["evil.telemetry.invalid"])

    // Case 2: outbound TLS write with NO SSNI frame
    const noSniCap = makeFrame("SSLW", 0x600n, validReq)
    const fpNoSni = extractScenarioFingerprint(summarizeTlsCapture(parseTlsProbeCapture(noSniCap)))
    expect(fpNoSni.connectionsWithoutSni).toBe(1)
    const obsNoSni = structuredClone(base)
    obsNoSni.scenarios["api-key"] = fpNoSni
    const repNoSni = compareEgressBaseline(base, obsNoSni)
    expect(repNoSni.passed).toBe(false)
    expect(repNoSni.scenarios["api-key"].connectionsWithoutSni).toBe(1)
  })

  test("B3: parses valid chunked+gzip requests and fails closed on truncated, malformed-chunk, corrupt-gzip, or trailing streams", () => {
    const bodyObj = {
      model: "claude-opus-5-6",
      metadata: {
        user_id: JSON.stringify({ device_id: "d", account_uuid: "", session_id: "s", cc_entrypoint: "sdk-cli" }),
      },
      messages: [],
      system: [],
    }
    const gzBody = gzipSync(Buffer.from(JSON.stringify(bodyObj), "utf8"))
    const chunkedValid = Buffer.concat([
      Buffer.from(
        "POST /v1/messages?beta=true HTTP/1.1\r\nHost: localhost\r\nTransfer-Encoding: chunked\r\nContent-Encoding: gzip\r\n\r\n",
        "latin1",
      ),
      Buffer.from(`${gzBody.length.toString(16)}\r\n`, "latin1"),
      gzBody,
      Buffer.from("\r\n0\r\n\r\n", "latin1"),
    ])
    const okFp = extractScenarioFingerprint(
      summarizeTlsCapture(
        parseTlsProbeCapture(
          Buffer.concat([makeFrame("SSNI", 0x700n, "localhost"), makeFrame("SSLW", 0x700n, chunkedValid)]),
        ),
      ),
    )
    expect(okFp.httpParseErrors).toEqual([])
    expect(okFp.unconsumedTlsBytes).toBe(0)
    expect(okFp.messagesBody.requestCount).toBe(1)
    expect(okFp.messagesBody.unparsedCount).toBe(0)

    // 1. Truncated Content-Length
    const trunc = 'POST /v1/messages?beta=true HTTP/1.1\r\nHost: localhost\r\nContent-Length: 500\r\n\r\n{"short":true}'
    const truncFp = extractScenarioFingerprint(
      summarizeTlsCapture(
        parseTlsProbeCapture(Buffer.concat([makeFrame("SSNI", 0x701n, "localhost"), makeFrame("SSLW", 0x701n, trunc)])),
      ),
    )
    expect(truncFp.httpParseErrors.length).toBeGreaterThan(0)
    expect(truncFp.unconsumedTlsBytes).toBeGreaterThan(0)

    // 2. Malformed chunk delimiter (missing CRLF after payload)
    const badChunk =
      "POST /v1/messages?beta=true HTTP/1.1\r\nHost: localhost\r\nTransfer-Encoding: chunked\r\n\r\n4\r\nTESTXX0\r\n\r\n"
    const badChunkFp = extractScenarioFingerprint(
      summarizeTlsCapture(
        parseTlsProbeCapture(
          Buffer.concat([makeFrame("SSNI", 0x702n, "localhost"), makeFrame("SSLW", 0x702n, badChunk)]),
        ),
      ),
    )
    expect(badChunkFp.httpParseErrors.length).toBeGreaterThan(0)
    expect(badChunkFp.unconsumedTlsBytes).toBeGreaterThan(0)

    // 3. Corrupt gzip payload (must NOT fall back to raw bytes)
    const badGz =
      "POST /v1/messages?beta=true HTTP/1.1\r\nHost: localhost\r\nContent-Encoding: gzip\r\nContent-Length: 10\r\n\r\nnot-a-gzip"
    const badGzFp = extractScenarioFingerprint(
      summarizeTlsCapture(
        parseTlsProbeCapture(Buffer.concat([makeFrame("SSNI", 0x703n, "localhost"), makeFrame("SSLW", 0x703n, badGz)])),
      ),
    )
    expect(badGzFp.httpParseErrors.some((e) => e.includes("gzip"))).toBe(true)

    // 4. Valid first request followed by incomplete second request
    const validFirst = makeHttpPost("/v1/messages?beta=true", { Host: "localhost" }, bodyObj)
    const partialSecond = "POST /api/secret_leak HTTP/1.1\r\nHost: localhost\r\n"
    const trailFp = extractScenarioFingerprint(
      summarizeTlsCapture(
        parseTlsProbeCapture(
          Buffer.concat([
            makeFrame("SSNI", 0x704n, "localhost"),
            makeFrame("SSLW", 0x704n, validFirst + partialSecond),
          ]),
        ),
      ),
    )
    expect(trailFp.messagesBody.requestCount).toBe(1)
    expect(trailFp.httpParseErrors.length).toBeGreaterThan(0)
    expect(trailFp.unconsumedTlsBytes).toBe(Buffer.byteLength(partialSecond, "utf8"))

    // 5. Non-empty chunk trailers must fail closed (never silently discarded)
    const withTrailer =
      "POST /v1/messages?beta=true HTTP/1.1\r\nHost: localhost\r\nTransfer-Encoding: chunked\r\n\r\n2\r\n{}\r\n0\r\nX-Secret-Trailer: hidden\r\n\r\n"
    const trailerFp = extractScenarioFingerprint(
      summarizeTlsCapture(
        parseTlsProbeCapture(
          Buffer.concat([makeFrame("SSNI", 0x705n, "localhost"), makeFrame("SSLW", 0x705n, withTrailer)]),
        ),
      ),
    )
    expect(trailerFp.httpParseErrors.some((e) => e.includes("trailer"))).toBe(true)

    // 6. Conflicting Transfer-Encoding + Content-Length & unsupported Transfer-Encoding must fail closed
    const conflictReq =
      "POST /v1/messages?beta=true HTTP/1.1\r\nHost: localhost\r\nTransfer-Encoding: chunked\r\nContent-Length: 2\r\n\r\n2\r\n{}\r\n0\r\n\r\n"
    const conflictFp = extractScenarioFingerprint(
      summarizeTlsCapture(
        parseTlsProbeCapture(
          Buffer.concat([makeFrame("SSNI", 0x706n, "localhost"), makeFrame("SSLW", 0x706n, conflictReq)]),
        ),
      ),
    )
    expect(conflictFp.httpParseErrors.some((e) => e.includes("conflicting Transfer-Encoding"))).toBe(true)

    const multiTeReq =
      "POST /v1/messages?beta=true HTTP/1.1\r\nHost: localhost\r\nTransfer-Encoding: gzip, chunked\r\n\r\n0\r\n\r\n"
    const multiTeFp = extractScenarioFingerprint(
      summarizeTlsCapture(
        parseTlsProbeCapture(
          Buffer.concat([makeFrame("SSNI", 0x707n, "localhost"), makeFrame("SSLW", 0x707n, multiTeReq)]),
        ),
      ),
    )
    expect(multiTeFp.httpParseErrors.some((e) => e.includes("unsupported Transfer-Encoding"))).toBe(true)

    // 7. N1: Parser errors must never echo raw secret plaintext from malformed headers, lines, or query strings
    const secretMalformed = "POST /v1/messages?beta=true HTTP/1.1\r\nBearer sk-ant-TOPSECRET-LEAK-999\r\n\r\n"
    const secretErrFp = extractScenarioFingerprint(
      summarizeTlsCapture(
        parseTlsProbeCapture(
          Buffer.concat([makeFrame("SSNI", 0x708n, "localhost"), makeFrame("SSLW", 0x708n, secretMalformed)]),
        ),
      ),
    )
    expect(secretErrFp.httpParseErrors.length).toBeGreaterThan(0)
    expect(secretErrFp.httpParseErrors.join("\n")).not.toContain("sk-ant-TOPSECRET-LEAK-999")

    const secretQueryTrunc =
      "POST /v1/messages?api_key=sk-ant-QUERYSECRET-888 HTTP/1.1\r\nHost: localhost\r\nContent-Length: 99\r\n\r\n{}"
    const secretQueryGz =
      "POST /v1/messages?api_key=sk-ant-QUERYSECRET-888 HTTP/1.1\r\nHost: localhost\r\nContent-Encoding: gzip\r\nContent-Length: 4\r\n\r\nXXXX"
    for (const raw of [secretQueryTrunc, secretQueryGz]) {
      const qFp = extractScenarioFingerprint(
        summarizeTlsCapture(
          parseTlsProbeCapture(Buffer.concat([makeFrame("SSNI", 0x709n, "localhost"), makeFrame("SSLW", 0x709n, raw)])),
        ),
      )
      expect(qFp.httpParseErrors.length).toBeGreaterThan(0)
      expect(qFp.httpParseErrors.join("\n")).not.toContain("sk-ant-QUERYSECRET-888")
    }
  })

  test("B5: fails closed on newly populated metadata.user_id keys and malformed user_id", () => {
    const baseline = makeBaseBaseline()
    const obsPop = structuredClone(baseline)
    obsPop.scenarios["api-key"].messagesBody.metadataUserIdPopulatedKeys.push("account_uuid")
    const repPop = compareEgressBaseline(baseline, obsPop)
    expect(repPop.passed).toBe(false)
    expect(repPop.scenarios["api-key"].addedMetadataUserIdPopulatedKeys).toEqual(["account_uuid"])

    const badUserIdReq = makeHttpPost(
      "/v1/messages?beta=true",
      { Host: "localhost" },
      { model: "claude-opus-5-6", metadata: { user_id: "not-json-at-all" }, messages: [], system: [] },
    )
    const fpBad = extractScenarioFingerprint(
      summarizeTlsCapture(
        parseTlsProbeCapture(
          Buffer.concat([makeFrame("SSNI", 0x800n, "localhost"), makeFrame("SSLW", 0x800n, badUserIdReq)]),
        ),
      ),
    )
    expect(fpBad.messagesBody.malformedUserIdCount).toBe(1)
    const obsBad = structuredClone(baseline)
    obsBad.scenarios["api-key"] = fpBad
    const repBad = compareEgressBaseline(baseline, obsBad)
    expect(repBad.passed).toBe(false)
    expect(repBad.scenarios["api-key"].malformedUserIdCount).toBe(1)
  })

  test("B6 & B7: rejects baseline missing embeddedNativeModules, same-path self-comparison, and symlink overwrite aliases", () => {
    const invalid = structuredClone(makeBaseBaseline()) as Record<string, unknown>
    delete invalid.embeddedNativeModules
    expect(() => validateEgressBaseline(invalid)).toThrow(/embeddedNativeModules/)

    // Symlink, dangling symlink, and hard-link overwrite guards (fully self-contained inside tmp)
    const tmp = mkdtempSync(join(tmpdir(), "egress-guard-test-"))
    try {
      const target = join(tmp, "real-input.bin")
      const symAlias = join(tmp, "alias-input.bin")
      const hardAlias = join(tmp, "hard-input.bin")
      writeFileSync(target, "bin")
      symlinkSync(target, symAlias)
      linkSync(target, hardAlias)
      expect(() => assertSafeAuditOutputPath(symAlias, [target])).toThrow(/Refusing to overwrite protected path/)
      expect(() => assertSafeAuditOutputPath(hardAlias, [target])).toThrow(/Refusing to overwrite hard-linked/)

      // Self-contained dist/aot symlink (both existing target and dangling symlink to non-existent file inside dist/aot)
      const fakeDistAot = join(tmp, "fake-repo", "dist", "aot")
      mkdirSync(fakeDistAot, { recursive: true })
      const distAlias = join(tmp, "dist-aot-link")
      symlinkSync(fakeDistAot, distAlias)
      expect(() => assertSafeAuditOutputPath(join(distAlias, "capture.bin"), [])).toThrow(/dist\/aot/)

      const danglingLink = join(tmp, "dangling-to-dist-aot")
      symlinkSync(join(fakeDistAot, "does-not-exist-yet.bin"), danglingLink)
      expect(() => assertSafeAuditOutputPath(danglingLink, [])).toThrow(/dist\/aot/)

      // Relative `..` symlink nested under a symlinked parent directory (must resolve against real parent, not lexical parent)
      const nestedRealParent = join(tmp, "fake-repo", "dist", "sub")
      mkdirSync(nestedRealParent, { recursive: true })
      const parentLink = join(tmp, "shortcut-to-sub")
      symlinkSync(nestedRealParent, parentLink)
      symlinkSync("../aot/nested-relative.bin", join(nestedRealParent, "rel-to-aot"))
      expect(() => assertSafeAuditOutputPath(join(parentLink, "rel-to-aot"), [])).toThrow(/dist\/aot/)

      // Same-path --baseline and --write-baseline rejected by CLI
      const sameBaseline = join(tmp, "baseline.json")
      writeFileSync(sameBaseline, JSON.stringify(makeBaseBaseline()))
      const cliRes = Bun.spawnSync(
        [
          process.execPath,
          "tools/debug/aot-egress-gate.ts",
          "--baseline",
          sameBaseline,
          "--write-baseline",
          sameBaseline,
        ],
        { cwd: ROOT },
      )
      expect(cliRes.exitCode).toBe(1)
      expect(cliRes.stderr.toString("utf8")).toContain("self-comparison")
    } finally {
      rmSync(tmp, { recursive: true, force: true })
    }
  })

  test("fails closed when neither --baseline nor --write-baseline is provided or when --baseline is missing", () => {
    expect(() => assertValidEgressGateMode(parseEgressGateArgs(["--summary"]))).toThrow(/without --baseline/)
    expect(() =>
      assertValidEgressGateMode(parseEgressGateArgs(["--baseline", "/tmp/does-not-exist-egress-baseline-99999.json"])),
    ).toThrow(/does not exist/)

    const noBaselineCli = Bun.spawnSync([process.execPath, "tools/debug/aot-egress-gate.ts", "--summary"], {
      cwd: ROOT,
    })
    expect(noBaselineCli.exitCode).toBe(1)
    expect(noBaselineCli.stderr.toString("utf8")).toContain("without --baseline")

    const missingBaselineCli = Bun.spawnSync(
      [
        process.execPath,
        "tools/debug/aot-egress-gate.ts",
        "--baseline",
        "/tmp/does-not-exist-egress-baseline-99999.json",
      ],
      { cwd: ROOT },
    )
    expect(missingBaselineCli.exitCode).toBe(1)
    expect(missingBaselineCli.stderr.toString("utf8")).toContain("does not exist")
  })

  test("parses platform-aware CLI options and validates tracked Darwin & Linux 2.1.358 baseline files", async () => {
    expect(defaultEgressGateBinaryPath("darwin", "arm64")).toBe("dist/aot/2.1.358/darwin-arm64/claude")
    expect(defaultEgressGateBinaryPath("linux", "x64")).toBe("dist/aot/2.1.358/linux-x64/claude")

    const darwinOpts = parseEgressGateArgs(["--scenarios", "api-key,oauth", "--strict-beta", "--summary"], {
      platform: "darwin",
      arch: "arm64",
    })
    expect(darwinOpts.binaryPath).toBe("dist/aot/2.1.358/darwin-arm64/claude")
    expect(darwinOpts.scenarios).toEqual(["api-key", "oauth"])
    expect(darwinOpts.strictBeta).toBe(true)
    expect(darwinOpts.summary).toBe(true)

    const linuxOpts = parseEgressGateArgs(["--summary"], { platform: "linux", arch: "x64" })
    expect(linuxOpts.binaryPath).toBe("dist/aot/2.1.358/linux-x64/claude")

    // Backward-compatible function aliases remain bound to runLiveEgressGate
    expect(runLiveDarwinEgressGate).toBe(runLiveEgressGate)
    expect(runLiveEgressCapture).toBe(runLiveEgressGate)
    expect(runLiveDarwinEgressCapture).toBe(runLiveEgressGate)

    expect(existsSync(BASELINE_PATH)).toBe(true)
    const darwinBaseline = validateEgressBaseline(JSON.parse(readFileSync(BASELINE_PATH, "utf8")))
    expect(darwinBaseline.version).toBe("2.1.358")
    expect(darwinBaseline.platform).toBe("macho64-arm64")
    expect(Object.keys(darwinBaseline.scenarios).sort()).toEqual(["api-key", "api-key-tool", "oauth", "oauth-tool"])

    expect(existsSync(LINUX_BASELINE_PATH)).toBe(true)
    const linuxBaseline = validateEgressBaseline(JSON.parse(readFileSync(LINUX_BASELINE_PATH, "utf8")))
    expect(linuxBaseline.version).toBe("2.1.358")
    expect(linuxBaseline.platform).toBe("elf64-x86_64")
    expect(linuxBaseline.secondaryBoringSsls).toEqual(["upstream-voiceclient/boringssl-0.20260929.0/ssl/ssl_lib.cc"])
    expect(linuxBaseline.embeddedNativeModules).toHaveLength(3)
    expect(linuxBaseline.embeddedNativeModules.map((m) => m.name)).toEqual([
      "/$bunfs/root/audio-capture.node",
      "/$bunfs/root/clipboard-napi.node",
      "/$bunfs/root/voice-call.node",
    ])
    expect(Object.keys(linuxBaseline.scenarios).sort()).toEqual(["api-key", "api-key-tool", "oauth", "oauth-tool"])
    if (existsSync(LINUX_STOCK_PATH)) {
      expect(linuxBaseline.embeddedNativeModules).toEqual(extractEmbeddedNativeModules(readFileSync(LINUX_STOCK_PATH)))
    }

    if (process.platform === "darwin" && existsSync(LINUX_STOCK_PATH)) {
      await expect(runLiveEgressGate({ binaryPath: LINUX_STOCK_PATH, version: "2.1.358" })).rejects.toThrow(
        /requires linux-x64/,
      )
    } else if (process.platform === "linux" && existsSync(DARWIN_STOCK_PATH)) {
      await expect(runLiveEgressGate({ binaryPath: DARWIN_STOCK_PATH, version: "2.1.358" })).rejects.toThrow(
        /requires darwin-arm64/,
      )
    }
  })
})

describe.skipIf(!CAN_RUN_DARWIN)("Darwin arm64 live egress gate against tracked 2.1.358 baseline", () => {
  test("passes with zero egress violations across api-key, api-key-tool, oauth, and oauth-tool", async () => {
    const baseline = validateEgressBaseline(JSON.parse(readFileSync(BASELINE_PATH, "utf8")))
    const { observed, customGatewayMods } = await runLiveEgressGate({
      binaryPath: DARWIN_PATCHED_PATH,
      version: baseline.version,
    })
    const report = compareEgressBaseline(baseline, observed, { requireLocalStubOnly: true, customGatewayMods })
    expect(report.passed, formatEgressReportSummary(report)).toBe(true)
    expect(report.totalViolations).toBe(0)
  }, 90000)

  test("logged-out per-model routing emits zero BoringSSL SNI/SSL_write frames on unrouted Claude models and local-stub TLS only on routed models", async () => {
    const workDir = mkdtempSync(join(tmpdir(), "aot-egress-logged-out-"))
    const probeBin = join(workDir, "claude.logged-out-probe")
    const keyPath = join(workDir, "server.key")
    const certPath = join(workDir, "server.crt")
    const bareSecurityLog = join(workDir, "bare-security.log")
    const siblingMods = resolve(dirname(DARWIN_PATCHED_PATH), "mods")
    const observedRequests: Array<{
      method: string
      pathname: string
      search: string
      authorization: string | null
      apiKey: string | null
      model: string | null
    }> = []

    const runProbeWithFd9 = (
      args: string[],
      opts: { cwd: string; env: Record<string, string>; capturePath: string; timeoutMs?: number },
    ): Promise<{ exitCode: number | null; stdout: string; stderr: string }> =>
      new Promise((resolveDone, rejectDone) => {
        writeFileSync(opts.capturePath, Buffer.alloc(0))
        const fd9 = openSync(opts.capturePath, "a")
        const stdio: Array<"ignore" | "pipe" | number> = ["ignore", "pipe", "pipe"]
        while (stdio.length < DEFAULT_TLS_PROBE_FD) stdio.push("ignore")
        stdio.push(fd9)
        const child = spawn(probeBin, args, { cwd: opts.cwd, env: opts.env, stdio })
        let stdout = ""
        let stderr = ""
        child.stdout?.on("data", (chunk: Buffer) => {
          stdout += chunk.toString("utf8")
        })
        child.stderr?.on("data", (chunk: Buffer) => {
          stderr += chunk.toString("utf8")
        })
        const timer = setTimeout(() => {
          child.kill("SIGTERM")
        }, opts.timeoutMs ?? 30000)
        child.on("error", (err) => {
          clearTimeout(timer)
          closeSync(fd9)
          rejectDone(err)
        })
        child.on("close", (code) => {
          clearTimeout(timer)
          closeSync(fd9)
          resolveDone({ exitCode: code, stdout, stderr })
        })
      })

    let server: ReturnType<typeof Bun.serve> | null = null
    try {
      buildDarwinTlsProbeBinary(DARWIN_PATCHED_PATH, probeBin)
      const gen = Bun.spawnSync([
        "openssl",
        "req",
        "-x509",
        "-newkey",
        "ec",
        "-pkeyopt",
        "ec_paramgen_curve:prime256v1",
        "-keyout",
        keyPath,
        "-out",
        certPath,
        "-days",
        "1",
        "-nodes",
        "-subj",
        "/CN=localhost",
        "-addext",
        "subjectAltName=DNS:localhost,IP:127.0.0.1",
      ])
      expect(gen.exitCode, gen.stderr.toString("utf8")).toBe(0)

      server = Bun.serve({
        hostname: "127.0.0.1",
        port: 0,
        tls: { key: readFileSync(keyPath), cert: readFileSync(certPath) },
        async fetch(req) {
          const url = new URL(req.url)
          const rawBody = await req.text()
          let model: string | null = null
          try {
            const parsed = JSON.parse(rawBody) as { model?: unknown }
            if (typeof parsed.model === "string") model = parsed.model
          } catch {}
          observedRequests.push({
            method: req.method,
            pathname: url.pathname,
            search: url.search,
            authorization: req.headers.get("authorization"),
            apiKey: req.headers.get("x-api-key"),
            model,
          })
          if (url.pathname.endsWith("/messages/count_tokens")) {
            return Response.json({ input_tokens: 12 })
          }
          if (url.pathname === "/v1/messages" || url.pathname === "/v1/messages/") {
            const sse = [
              'event: message_start\ndata: {"type":"message_start","message":{"id":"msg_pm_1","type":"message","role":"assistant","content":[],"model":"custom-routed","stop_reason":null,"stop_sequence":null,"usage":{"input_tokens":10,"output_tokens":1}}}\n\n',
              'event: content_block_start\ndata: {"type":"content_block_start","index":0,"content_block":{"type":"text","text":""}}\n\n',
              'event: content_block_delta\ndata: {"type":"content_block_delta","index":0,"delta":{"type":"text_delta","text":"LOGGED_OUT_TLS_ROUTED_OK"}}\n\n',
              'event: content_block_stop\ndata: {"type":"content_block_stop","index":0}\n\n',
              'event: message_delta\ndata: {"type":"message_delta","delta":{"stop_reason":"end_turn","stop_sequence":null},"usage":{"output_tokens":3}}\n\n',
              'event: message_stop\ndata: {"type":"message_stop"}\n\n',
            ].join("")
            return new Response(sse, { status: 200, headers: { "content-type": "text/event-stream" } })
          }
          return Response.json({ ok: true })
        },
      })

      const baseInherited = sanitizeDarwinInheritedEnv(process.env)
      const shim = installRefusingSecurityPathShim(workDir, baseInherited.PATH)
      const homeDir = join(workDir, "home")
      const cfgDir = join(workDir, "config")
      const repoDir = join(workDir, "repo")
      mkdirSync(homeDir, { recursive: true })
      mkdirSync(cfgDir, { recursive: true })
      mkdirSync(repoDir, { recursive: true })

      // Strictly logged out: no OAuth, no Keychain path, no global ANTHROPIC_API_KEY / ANTHROPIC_AUTH_TOKEN / ANTHROPIC_BASE_URL.
      const loggedOutEnv: Record<string, string> = {
        ...baseInherited,
        PATH: shim.shimmedPath,
        PCC_BARE_SECURITY_LOG: bareSecurityLog,
        HOME: homeDir,
        CLAUDE_CONFIG_DIR: cfgDir,
        NODE_EXTRA_CA_CERTS: certPath,
        ANTHROPIC_MODEL_BASE_URL_custom_routed: `https://localhost:${server.port}`,
        ANTHROPIC_MODEL_AUTH_TOKEN_custom_routed: "routed-tls-bearer-token",
        ANTHROPIC_MODEL_BASE_URL_key_routed: `https://localhost:${server.port}`,
        ANTHROPIC_MODEL_API_KEY_key_routed: "routed-tls-api-key",
        CLAUDE_CODE_SKIP_ONBOARDING: "1",
        DISABLE_AUTOUPDATER: "1",
        DISABLE_PROMPT_CACHING: "1",
      }
      const pluginDir = join(workDir, "mods")
      const pluginArgs: string[] = []
      if (existsSync(siblingMods)) {
        cpSync(siblingMods, pluginDir, { recursive: true })
        pluginArgs.push("--plugin-dir", pluginDir)
      }

      // 1. Negative privacy invariant: unrouted first-party Claude model fails locally in validateHeaders()
      // with ZERO BoringSSL SNI frames, ZERO SSL_write frames, ZERO stub hits, and ZERO bare security calls.
      const unroutedCapturePath = join(workDir, "capture-unrouted.bin")
      const unroutedRes = await runProbeWithFd9(
        [
          ...pluginArgs,
          "--model",
          "claude-sonnet-4-6",
          "--print",
          "--no-session-persistence",
          "--setting-sources",
          "user",
          "--strict-mcp-config",
          "--tools",
          "",
          "--output-format",
          "text",
          "hello",
        ],
        { cwd: repoDir, env: loggedOutEnv, capturePath: unroutedCapturePath },
      )
      expect(unroutedRes.exitCode).not.toBe(0)
      expect(`${unroutedRes.stdout}\n${unroutedRes.stderr}`).toContain("Not logged in")
      const unroutedBytes = readFileSync(unroutedCapturePath)
      const unroutedRecords = parseTlsProbeCapture(unroutedBytes)
      const unroutedSummary = summarizeTlsCapture(unroutedRecords)
      const unroutedFp = extractScenarioFingerprint(unroutedSummary, { localStubHosts: ["localhost", "127.0.0.1"] })
      expect(unroutedRecords).toHaveLength(0)
      expect(unroutedSummary.sniRecords).toBe(0)
      expect(unroutedSummary.writeRecords).toBe(0)
      expect(unroutedFp.snis).toEqual([])
      expect(unroutedFp.connectionsWithoutSni).toBe(0)
      expect(observedRequests).toHaveLength(0)
      const unroutedShimCalls = readRefusedBareSecurityCalls(bareSecurityLog)
      expect(unroutedShimCalls.length).toBeGreaterThan(0)
      expect(unroutedShimCalls.every((c) => c.startsWith("find-generic-password "))).toBe(true)

      // 2. Positive BoringSSL TLS egress: routed AUTH_TOKEN ([1m] stripped) and API_KEY models succeed
      // over HTTPS with only LOCAL_STUB_SNI_TOKEN and zero external SNIs.
      const routedCapturePath = join(workDir, "capture-routed-create.bin")
      const routedCreate = await runProbeWithFd9(
        [
          ...pluginArgs,
          "--model",
          "custom-routed[1m]",
          "--print",
          "--no-session-persistence",
          "--setting-sources",
          "user",
          "--strict-mcp-config",
          "--tools",
          "",
          "--output-format",
          "text",
          "Reply LOGGED_OUT_TLS_ROUTED_OK",
        ],
        { cwd: repoDir, env: loggedOutEnv, capturePath: routedCapturePath },
      )
      expect(routedCreate.exitCode, routedCreate.stderr).toBe(0)
      expect(routedCreate.stdout.trim()).toBe("LOGGED_OUT_TLS_ROUTED_OK")

      const routedCountCapturePath = join(workDir, "capture-routed-count.bin")
      const routedCount = await runProbeWithFd9(
        [
          ...pluginArgs,
          "--model",
          "custom-routed[1m]",
          "--print",
          "--no-session-persistence",
          "--setting-sources",
          "user",
          "--strict-mcp-config",
          "--tools",
          "",
          "--output-format",
          "text",
          "/context",
        ],
        { cwd: repoDir, env: loggedOutEnv, capturePath: routedCountCapturePath },
      )
      expect(routedCount.exitCode, routedCount.stderr).toBe(0)

      const keyCapturePath = join(workDir, "capture-key-create.bin")
      const keyCreate = await runProbeWithFd9(
        [
          ...pluginArgs,
          "--model",
          "key-routed",
          "--print",
          "--no-session-persistence",
          "--setting-sources",
          "user",
          "--strict-mcp-config",
          "--tools",
          "",
          "--output-format",
          "text",
          "Reply LOGGED_OUT_TLS_ROUTED_OK",
        ],
        { cwd: repoDir, env: loggedOutEnv, capturePath: keyCapturePath },
      )
      expect(keyCreate.exitCode, keyCreate.stderr).toBe(0)
      expect(keyCreate.stdout.trim()).toBe("LOGGED_OUT_TLS_ROUTED_OK")

      for (const [capPath, expectedPathPrefix, expectedEndpointPrefix] of [
        [routedCapturePath, "/v1/messages", "POST /v1/messages"] as const,
        [routedCountCapturePath, "/v1/messages/count_tokens", "POST /v1/messages/count_tokens"] as const,
        [keyCapturePath, "/v1/messages", "POST /v1/messages"] as const,
      ]) {
        const records = parseTlsProbeCapture(readFileSync(capPath))
        const writeRecords = records.filter((r) => r.kind === "write")
        expect(writeRecords.length).toBeGreaterThan(0)
        const summary = summarizeTlsCapture(records)
        expect(summary.writeRecords).toBe(writeRecords.length)
        expect(summary.totalWriteBytes).toBeGreaterThan(0)
        expect(
          summary.connections.some((conn) =>
            conn.requests.some((req) => req.method === "POST" && req.path.startsWith(expectedPathPrefix)),
          ),
        ).toBe(true)
        const fp = extractScenarioFingerprint(summary, { localStubHosts: ["localhost", "127.0.0.1"] })
        expect(fp.snis).toEqual([LOCAL_STUB_SNI_TOKEN])
        expect(fp.connectionsWithoutSni).toBe(0)
        expect(fp.endpoints.some((ep) => ep.startsWith(expectedEndpointPrefix))).toBe(true)
      }

      const tokenMsgReq = observedRequests.find((r) => r.pathname === "/v1/messages" && r.model === "custom-routed")
      expect(tokenMsgReq).toBeDefined()
      expect(tokenMsgReq?.search).toBe("?beta=true")
      expect(tokenMsgReq?.authorization).toBe("Bearer routed-tls-bearer-token")
      expect(tokenMsgReq?.apiKey).toBeNull()

      const tokenCountReq = observedRequests.find((r) => r.pathname.endsWith("/messages/count_tokens"))
      expect(tokenCountReq).toBeDefined()
      expect(tokenCountReq?.authorization).toBe("Bearer routed-tls-bearer-token")

      const keyMsgReq = observedRequests.find((r) => r.pathname === "/v1/messages" && r.model === "key-routed")
      expect(keyMsgReq).toBeDefined()
      expect(keyMsgReq?.apiKey).toBe("routed-tls-api-key")
      expect(keyMsgReq?.authorization).toBeNull()
      const allShimCalls = readRefusedBareSecurityCalls(bareSecurityLog)
      expect(allShimCalls.every((c) => c.startsWith("find-generic-password "))).toBe(true)
    } finally {
      server?.stop(true)
      rmSync(workDir, { recursive: true, force: true })
    }
  }, 90000)
})

describe.skipIf(!CAN_RUN_LINUX)("Linux x64 live egress gate against tracked 2.1.358 baseline", () => {
  test("passes with zero egress violations across api-key, api-key-tool, oauth, and oauth-tool", async () => {
    const baseline = validateEgressBaseline(JSON.parse(readFileSync(LINUX_BASELINE_PATH, "utf8")))
    const { observed, customGatewayMods } = await runLiveEgressGate({
      binaryPath: LINUX_PATCHED_PATH,
      version: baseline.version,
    })
    const validatedObserved = validateEgressBaseline(observed)
    expect(validatedObserved.platform).toBe("elf64-x86_64")
    const report = compareEgressBaseline(baseline, validatedObserved, { requireLocalStubOnly: true, customGatewayMods })
    expect(report.passed, formatEgressReportSummary(report)).toBe(true)
    expect(report.totalViolations).toBe(0)
  }, 90000)
})
