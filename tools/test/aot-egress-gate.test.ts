import { describe, expect, test } from "bun:test"
import { existsSync, linkSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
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
import { assertSafeAuditOutputPath, parseTlsProbeCapture, summarizeTlsCapture } from "../debug/aot/tls-probe"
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
    const report = compareEgressBaseline(baseline, observed)
    expect(report.passed).toBe(true)
    expect(report.addedEmbeddedNativeModules).toEqual([])
    expect(report.changedEmbeddedNativeModuleHashes).toEqual(["/$bunfs/root/audio-capture.node"])
  })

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
    const { observed } = await runLiveEgressGate({
      binaryPath: DARWIN_PATCHED_PATH,
      version: baseline.version,
    })
    const report = compareEgressBaseline(baseline, observed, { requireLocalStubOnly: true })
    expect(report.passed, formatEgressReportSummary(report)).toBe(true)
    expect(report.totalViolations).toBe(0)
  }, 90000)
})

describe.skipIf(!CAN_RUN_LINUX)("Linux x64 live egress gate against tracked 2.1.358 baseline", () => {
  test("passes with zero egress violations across api-key, api-key-tool, oauth, and oauth-tool", async () => {
    const baseline = validateEgressBaseline(JSON.parse(readFileSync(LINUX_BASELINE_PATH, "utf8")))
    const { observed } = await runLiveEgressGate({
      binaryPath: LINUX_PATCHED_PATH,
      version: baseline.version,
    })
    const validatedObserved = validateEgressBaseline(observed)
    expect(validatedObserved.platform).toBe("elf64-x86_64")
    const report = compareEgressBaseline(baseline, validatedObserved, { requireLocalStubOnly: true })
    expect(report.passed, formatEgressReportSummary(report)).toBe(true)
    expect(report.totalViolations).toBe(0)
  }, 90000)
})
