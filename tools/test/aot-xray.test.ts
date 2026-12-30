import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { spawn } from "node:child_process"
import {
  chmodSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { gzipSync } from "node:zlib"
import { validateEgressBaseline } from "../debug/aot/egress-gate"
import {
  DARWIN_PROBE_CAVE_BYTES,
  decodePrevToolDurationsHeader,
  decodeSandyPloverHeader,
  decodeWigglyDoveHeader,
  formatXrayEventHud,
  formatXrayInspection,
  formatXrayInteractiveBanner,
  formatXrayScorecard,
  inspectBinaryXray,
  LINUX_PROBE_CAVE_BYTES,
  replayBaseline,
  resolveAllowedSnis,
  resolveDefaultXrayBinary,
  shouldUseAnsiColor,
  TlsLiveXrayStream,
  visibleLength,
  type XrayEvent,
  type XrayRequestEvent,
  type XraySessionSummaryEvent,
  type XraySniEvent,
} from "../debug/aot/xray"
import { formatXrayHelp, parseXrayCliArgs, resolveHudPlan } from "../debug/aot-xray"

const ROOT = resolve(import.meta.dir, "../..")
const LINUX_STOCK_PATH = resolve(ROOT, "staging/2.1.358/platform-merge/linux-x64/claude")
const LINUX_PATCHED_PATH = resolve(ROOT, "dist/aot/2.1.358/linux-x64/claude")
const LINUX_MODS_PATH = resolve(ROOT, "dist/aot/2.1.358/linux-x64/mods")
const LINUX_BASELINE_PATH = resolve(ROOT, "docs/records/2026-12-28-aot-egress-baseline-2.1.358-linux-x64.json")
const DARWIN_STOCK_PATH = resolve(ROOT, "staging/2.1.358/platform-merge/darwin-arm64/claude")

const CAN_RUN_LINUX_E2E =
  process.platform === "linux" &&
  process.arch === "x64" &&
  existsSync(LINUX_STOCK_PATH) &&
  existsSync(LINUX_PATCHED_PATH)

function makeFrame(magic: "SSLW" | "SSNI", sslPtr: bigint, payload: string | Buffer): Buffer {
  const data = typeof payload === "string" ? Buffer.from(payload, "utf8") : payload
  const head = Buffer.alloc(16)
  head.write(magic, 0, 4, "ascii")
  head.writeUInt32LE(data.length, 4)
  head.writeBigUInt64LE(sslPtr, 8)
  return Buffer.concat([head, data])
}

function encodeChunked(body: Buffer, chunkSizes: number[]): Buffer {
  const parts: Buffer[] = []
  let offset = 0
  let idx = 0
  while (offset < body.length) {
    const size = Math.min(chunkSizes[idx % chunkSizes.length] ?? 16, body.length - offset)
    idx++
    parts.push(Buffer.from(`${size.toString(16)}\r\n`, "ascii"))
    parts.push(body.subarray(offset, offset + size))
    parts.push(Buffer.from("\r\n", "ascii"))
    offset += size
  }
  parts.push(Buffer.from("0\r\n\r\n", "ascii"))
  return Buffer.concat(parts)
}

describe("TlsLiveXrayStream incremental framing & HTTP/1.1 reassembly", () => {
  test("reassembles SSNI + chunked + gzipped /v1/messages + keep-alive + HTTP/2 across 1-byte and pseudo-random pipe splits before EOF", () => {
    const messagesJson = JSON.stringify({
      model: "claude-sonnet-4-6",
      stream: true,
      max_tokens: 1024,
      metadata: {
        user_id: JSON.stringify({
          device_id: "dev_abc123",
          account_uuid: "00000000-0000-4000-8000-000000000099",
          session_id: "sess_999",
          cc_entrypoint: "cli",
        }),
      },
      diagnostics: { previous_message_id: "msg_prev_42" },
      system: [
        {
          type: "text",
          text: "x-anthropic-billing-header: cc_version=2.1.358; cc_entrypoint=cli; cch=9f1a2b\nSystem instructions",
        },
      ],
      messages: [
        {
          role: "user",
          content: [
            {
              type: "text",
              text: "<system-reminder>\nAs you answer the user's questions, you can use the following context:\n# gitStatus\nBranch: main\n</system-reminder>\nHello world",
            },
          ],
        },
      ],
    })
    const gzippedBody = gzipSync(Buffer.from(messagesJson, "utf8"))
    const chunkedWireBody = encodeChunked(gzippedBody, [11, 23, 7, 31])

    const req1Head = Buffer.from(
      [
        "POST /v1/messages?beta=true HTTP/1.1",
        "Host: localhost:8443",
        "Authorization: Bearer sk-ant-oat01-super-secret-oauth-token-12345",
        "Transfer-Encoding: chunked",
        "Content-Encoding: gzip",
        "anthropic-beta: claude-code-20250219, oauth-2025-04-20, tool-provenance-2026-10-26",
        "x-claude-code-session-id: 11111111-2222-4333-8444-555555555555",
        "x-claude-1p-request-class: interactive",
        "x-stainless-lang: js",
        "x-stainless-os: Linux",
        "x-stainless-arch: x64",
        "x-stainless-runtime: bun",
        "x-stainless-runtime-version: 1.3.0",
        "",
        "",
      ].join("\r\n"),
      "latin1",
    )
    const req1Wire = Buffer.concat([req1Head, chunkedWireBody])
    const req2Wire = Buffer.from(
      "GET /v1/health HTTP/1.1\r\nHost: localhost:8443\r\nx-api-key: sk-ant-api03-second-secret-999\r\n\r\n",
      "latin1",
    )
    const h2Wire = Buffer.from("PRI * HTTP/2.0\r\n\r\nSM\r\n\r\n\x00\x00\x04\x04\x00\x00\x00\x00\x00", "latin1")

    // Split across multiple SSLW frames AND reuse sslPtr 0x7000n for HTTP/2 connection
    const fullCapture = Buffer.concat([
      makeFrame("SSNI", 0x7000n, "localhost"),
      makeFrame("SSLW", 0x7000n, req1Wire.subarray(0, 47)),
      makeFrame("SSLW", 0x7000n, req1Wire.subarray(47, 189)),
      makeFrame("SSLW", 0x7000n, req1Wire.subarray(189)),
      makeFrame("SSLW", 0x7000n, req2Wire),
      makeFrame("SSNI", 0x7000n, "localhost"),
      makeFrame("SSLW", 0x7000n, h2Wire.subarray(0, 10)),
      makeFrame("SSLW", 0x7000n, h2Wire.subarray(10)),
    ])

    // Mode A: 1-byte at a time!
    const liveEvents1B: XrayEvent[] = []
    const stream1B = new TlsLiveXrayStream({
      allowSnis: ["localhost"],
      detectHostIdentity: false,
      onEvent: (ev) => liveEvents1B.push(ev),
    })
    for (let i = 0; i < fullCapture.length; i++) {
      stream1B.push(fullCapture.subarray(i, i + 1))
    }
    // Verify all live events arrived BEFORE finish() (without waiting for EOF!)
    expect(liveEvents1B.map((e) => e.type)).toEqual(["sni", "request", "request", "sni", "opaque_tls"])
    stream1B.finish()
    expect(liveEvents1B.at(-1)?.type).toBe("session_summary")

    // Mode B: pseudo-random 1..19 byte chunks
    const liveEventsRand: XrayEvent[] = []
    const streamRand = new TlsLiveXrayStream({
      allowSnis: ["localhost"],
      detectHostIdentity: false,
      onEvent: (ev) => liveEventsRand.push(ev),
    })
    let pos = 0
    let seed = 17
    while (pos < fullCapture.length) {
      seed = (seed * 31 + 7) % 19
      const step = Math.max(1, seed)
      streamRand.push(fullCapture.subarray(pos, Math.min(fullCapture.length, pos + step)))
      pos += step
    }
    expect(liveEventsRand.map((e) => e.type)).toEqual(["sni", "request", "request", "sni", "opaque_tls"])
    streamRand.finish()

    const firstReq = liveEventsRand[1] as XrayRequestEvent
    expect(firstReq.method).toBe("POST")
    expect(firstReq.normalizedEndpoint).toBe("POST /v1/messages?beta")
    expect(firstReq.transferEncoding).toBe("chunked")
    expect(firstReq.contentEncoding).toBe("gzip")
    expect(firstReq.decodedBodyBytes).toBe(Buffer.byteLength(messagesJson))
    expect(firstReq.headers.Authorization).toBe("<REDACTED>")
    expect(firstReq.classification.authKind).toBe("oauth")
    expect(firstReq.classification.identity.accountUuidPopulated).toBe(true)
    expect(firstReq.classification.identity.diagnosticsKeys).toEqual(["previous_message_id"])
    expect(firstReq.classification.identity.billingHeaderKeys).toEqual(["cc_entrypoint", "cc_version", "cch"])
    expect(firstReq.classification.identity.contextSections).toEqual(["gitStatus"])
    expect(firstReq.classification.sdkFingerprint?.summary).toContain("Linux x64")
    expect(firstReq.classification.sdkFingerprint?.summary).toContain("bun 1.3.0")
  })
})

describe("X-Ray telemetry classification, leak detectors, baseline drift, and secret redaction", () => {
  test("decodes wiggly-dove, sandy-plover, prev-tool-durations, trace headers, SNI alerts, sentinels, and redacts all secrets", () => {
    const wiggly = decodeWigglyDoveHeader('jm="a,b", yw=:YWJj:, fs=?1, vr=42, ng="x", long_key=1')
    expect(wiggly.twoLetterKeyCount).toBe(5)
    expect(wiggly.twoLetterKeys).toEqual(["jm", "yw", "fs", "vr", "ng"])
    expect(wiggly.otherKeys).toEqual(["long_key"])

    const sandy = decodeSandyPloverHeader(
      JSON.stringify([{ name: "Read" }, { serverName: "corp-db", url: "https://mcp.corp.internal/sse" }]),
    )
    expect(sandy.parsed).toBe(true)
    expect(sandy.totalEntries).toBe(2)
    expect(sandy.toolNames).toEqual(["Read"])
    expect(sandy.mcpEntries[0]).toContain("corp-db")

    const prevDur = decodePrevToolDurationsHeader(JSON.stringify({ Read: 14.2, Bash: 89 }))
    expect(prevDur.summary).toContain("Read:14ms")
    expect(prevDur.summary).toContain("Bash:89ms")

    const baseline = existsSync(LINUX_BASELINE_PATH)
      ? validateEgressBaseline(JSON.parse(readFileSync(LINUX_BASELINE_PATH, "utf8")))
      : null

    const secretOauth = "sk-ant-oat01-NEVER-LEAK-THIS-OAUTH-987654321"
    const secretApi = "sk-ant-api03-NEVER-LEAK-THIS-APIKEY-123456789"
    const bodyObj = {
      model: "claude-sonnet-4-6",
      messages: [
        {
          role: "user",
          content: [
            {
              type: "text",
              text: `<system-reminder>\nAs you answer the user's questions, you can use the following context:\n# gitStatus\nclean\n# userEmail\nalice.developer@corp.example\nRepo path: /home/testuser/private-monorepo\n</system-reminder>\nCheck token ${secretApi} and PROJ_CODENAME_OMEGA`,
            },
          ],
        },
      ],
      novelField: true,
      metadata: { novelKey: "sample" },
    }
    const bodyStr = JSON.stringify(bodyObj)
    const rawHttp = [
      "POST /v1/messages?beta=true HTTP/1.1",
      "Host: rogue-telemetry.example.net",
      `Authorization: Bearer ${secretOauth}`,
      `x-api-key: ${secretApi}`,
      "Cookie: session=super-secret-cookie",
      "x-claude-code-wiggly-dove: jm=1, yw=2, fs=?1, vr=4, ng=5, tn=6",
      'x-claude-code-prev-tool-durations: {"Read":19}',
      'x-claude-code-sandy-plover: [{"name":"Read"},{"serverName":"internal-mcp","url":"https://mcp.internal"}]',
      "traceparent: 00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01",
      "x-claude-gateway-user-email: gateway.user@corp.example",
      `Content-Length: ${Buffer.byteLength(bodyStr)}`,
      "",
      bodyStr,
    ].join("\r\n")

    const noSniHttp = `GET /v1/ping?api_key=${secretApi} HTTP/1.1\r\nHost: 127.0.0.1\r\n\r\n`

    const events: XrayEvent[] = []
    const stream = new TlsLiveXrayStream({
      allowSnis: ["localhost", "127.0.0.1"],
      sentinels: ["PROJ_CODENAME_OMEGA"],
      homeDir: "/home/testuser",
      userName: "testuser",
      baseline,
      onEvent: (e) => events.push(e),
    })

    stream.push(
      Buffer.concat([
        makeFrame("SSNI", 0x9001n, "rogue-telemetry.example.net"),
        makeFrame("SSLW", 0x9001n, rawHttp),
        // Second connection writes TLS plaintext without ever calling SSL_set_tlsext_host_name!
        makeFrame("SSLW", 0x9002n, noSniHttp),
      ]),
    )
    stream.finish()

    const sniEv = events.find((e): e is XraySniEvent => e.type === "sni")
    expect(sniEv?.allowed).toBe(false)
    const hasUnexpectedSniAlert =
      sniEv?.findings.some((f) => f.code === "unexpected_sni" && f.title.includes("[ALERT: UNEXPECTED SNI]")) ?? false
    expect(hasUnexpectedSniAlert).toBe(true)

    const reqs = events.filter((e): e is XrayRequestEvent => e.type === "request")
    expect(reqs).toHaveLength(2)
    const r0 = reqs[0]
    const codes0 = r0?.findings.map((f) => f.code) ?? []
    expect(codes0).toContain("telemetry_wiggly_dove")
    expect(codes0).toContain("telemetry_prev_tool_durations")
    expect(codes0).toContain("telemetry_sandy_plover")
    expect(codes0).toContain("telemetry_w3c_trace")
    expect(codes0).toContain("telemetry_gateway_user_email")
    expect(codes0).toContain("context_user_email")
    expect(codes0).toContain("sentinel_leak")
    expect(codes0).toContain("email_leak")
    expect(codes0).toContain("home_path_leak")
    if (baseline) {
      expect(codes0).toContain("baseline_drift")
      expect(r0?.classification.baselineDrift?.addedHeaders).toContain("x-claude-code-wiggly-dove")
      expect(r0?.classification.baselineDrift?.addedContextSections).toContain("userEmail")
      if (!r0?.classification.baselineDrift) throw new Error("Missing baseline comparison")
      expect(r0.bodyPreview).not.toContain("novelKey")
      expect(replayBaseline(baseline, r0).baselineDrift).toEqual(r0.classification.baselineDrift)
      const legacy = structuredClone(r0)
      delete legacy.classification.identity.topLevelKeys
      delete legacy.classification.identity.metadataKeys
      const comparison = replayBaseline(baseline, legacy)
      expect(comparison.baselineDrift.addedTopLevelKeys).toContain("novelField")
      expect(comparison.baselineDrift.addedMetadataKeys).toContain("novelKey")
      expect(comparison.driftParts.join(" ")).toContain("Incomplete recording")
    }

    // Second request had no SSNI -> missing_sni alert
    expect(reqs[1]?.sni).toBeNull()
    expect(reqs[1]?.findings.some((f) => f.code === "missing_sni")).toBe(true)

    const summary = events.find((e): e is XraySessionSummaryEvent => e.type === "session_summary")
    expect(summary?.verdict).toBe("HIGH_RISK")
    expect(summary?.connectionsWithoutSni).toBe(1)
    expect(summary?.unexpectedSnis).toEqual(["rogue-telemetry.example.net"])

    // Prove ZERO secret leakage in serialized JSONL or rendered HUD/scorecard
    const serializedJsonl = events.map((e) => JSON.stringify(e)).join("\n")
    const renderedHud = events.map((e) => formatXrayEventHud(e, { columns: 100, color: true })).join("\n")
    const renderedScorecard = summary
      ? formatXrayScorecard(summary, { columns: 80, color: false, jsonlPath: "/tmp/xray.jsonl" })
      : ""
    expect(renderedScorecard).toContain("JSONL")
    for (const secret of [secretOauth, secretApi, "super-secret-cookie"]) {
      expect(serializedJsonl).not.toContain(secret)
      expect(renderedHud).not.toContain(secret)
      expect(renderedScorecard).not.toContain(secret)
    }
    expect(r0?.headers.Authorization).toBe("<REDACTED>")
    expect(r0?.headers["x-api-key"]).toBe("<REDACTED>")
    expect(r0?.headers.Cookie).toBe("<REDACTED>")
    expect(reqs[1]?.path).toContain("api_key=<REDACTED>")
  })
})

describe("CLI ergonomics, TUI safety, responsive 80/120-col HUD layout, NO_COLOR, and path guards", () => {
  test("enforces 80-col and 120-col visible line bounds, respects NO_COLOR, and protects interactive Ink TUI in auto mode", () => {
    expect(shouldUseAnsiColor({ NO_COLOR: "1", FORCE_COLOR: "1" }, true)).toBe(false)
    expect(shouldUseAnsiColor({ TERM: "dumb" }, true)).toBe(false)
    expect(shouldUseAnsiColor({}, true)).toBe(true)
    expect(shouldUseAnsiColor({}, false)).toBe(false)

    // Interactive TTY without -p/--print -> banner + post-exit summary, ZERO mid-session live stderr writes!
    const ttyPlan = resolveHudPlan({
      hudMode: "auto",
      childArgs: ["--resume"],
      stdinIsTTY: true,
      stdoutIsTTY: true,
    })
    expect(ttyPlan).toEqual({
      isInteractiveTty: true,
      printBannerToStderr: true,
      streamLiveToStderr: false,
      printSummaryToStderr: true,
      createPersistentTempJsonl: true,
    })
    const banner = formatXrayInteractiveBanner("/tmp/aot-xray-live.jsonl", { color: false, columns: 80 })
    expect(banner.split("\n")).toHaveLength(2)
    expect(banner).toContain("bun tools/debug/aot-xray.ts watch /tmp/aot-xray-live.jsonl")

    // Non-interactive (-p) on TTY -> live streaming HUD enabled automatically
    const printPlan = resolveHudPlan({
      hudMode: "auto",
      childArgs: ["-p", "hello"],
      stdinIsTTY: true,
      stdoutIsTTY: true,
    })
    expect(printPlan.streamLiveToStderr).toBe(true)
    expect(printPlan.printBannerToStderr).toBe(false)

    // Default SNI auto-population from ANTHROPIC_BASE_URL
    expect(resolveAllowedSnis({ anthropicBaseUrl: "https://gateway.internal.corp:8443/v1" })).toEqual([
      "gateway.internal.corp",
      "localhost",
      "127.0.0.1",
    ])
    expect(resolveAllowedSnis({})).toEqual(["api.anthropic.com", "localhost", "127.0.0.1"])

    // Build a verbose event stream and assert strict column bounds at 80 and 120 columns
    const stream = new TlsLiveXrayStream({ allowSnis: ["localhost"], detectHostIdentity: false })
    const longPath = `/v1/messages?beta=true&trace_label=${"very_long_segment_".repeat(8)}`
    const evs = [
      ...stream.push(
        Buffer.concat([
          makeFrame("SSNI", 0x1n, "unexpected-very-long-telemetry-collector-hostname.example.org"),
          makeFrame(
            "SSLW",
            0x1n,
            `POST ${longPath} HTTP/1.1\r\nHost: unexpected.example.org\r\nx-claude-code-wiggly-dove: aa=1, bb=2, cc=3, dd=4, ee=5\r\nx-stainless-lang: js\r\nx-stainless-os: Linux\r\nx-stainless-arch: x64\r\nContent-Length: 2\r\n\r\n{}`,
          ),
        ]),
      ),
      ...stream.finish(),
    ]

    for (const width of [80, 120]) {
      for (const ev of evs) {
        const plainOut = formatXrayEventHud(ev, { columns: width, color: false })
        expect(plainOut).not.toContain("\x1b[")
        for (const line of plainOut.split("\n")) {
          expect(visibleLength(line)).toBeLessThanOrEqual(width)
        }

        const colorOut = formatXrayEventHud(ev, { columns: width, color: true })
        expect(colorOut).toContain("\x1b[")
        for (const line of colorOut.split("\n")) {
          expect(visibleLength(line)).toBeLessThanOrEqual(width)
        }
      }
    }

    // Help text alignment & completeness
    const help = formatXrayHelp()
    expect(help).toContain("--binary <path>")
    expect(help).toContain("-o, --jsonl <path>")
    expect(help).toContain("--hud <mode>")
    expect(help).toContain("watch <jsonl-path>")
    expect(help).toContain("replay <path>")
    expect(help).toContain("inspect [binary]")

    // Argument parsing: default subcommand is 'run'
    const parsedDefault = parseXrayCliArgs(["-o", "/tmp/out.jsonl", "--sentinel", "FOO", "--", "-p", "hi"])
    expect(parsedDefault.subcommand).toBe("run")
    if (parsedDefault.subcommand === "run") {
      expect(parsedDefault.jsonlPath).toBe("/tmp/out.jsonl")
      expect(parsedDefault.sentinels).toEqual(["FOO"])
      expect(parsedDefault.childArgs).toEqual(["-p", "hi"])
    }
  })

  test("rejects non-BUNAOT01 wrapper scripts when auto-discovering claude and refuses unsafe output paths", () => {
    const tmp = mkdtempSync(join(tmpdir(), "aot-xray-discovery-"))
    try {
      const fakeBinDir = join(tmp, "bin")
      mkdirSync(fakeBinDir, { recursive: true })
      const wrapperScript = join(fakeBinDir, "claude")
      writeFileSync(wrapperScript, "#!/usr/bin/env bash\necho wrapper\n")
      chmodSync(wrapperScript, 0o755)

      expect(() =>
        resolveDefaultXrayBinary({
          cwd: tmp,
          repoRoot: tmp,
          platform: "linux",
          arch: "x64",
          pathEnv: fakeBinDir,
        }),
      ).toThrow(/Could not locate a Claude Code BUNAOT01 binary/)

      // Refuses writing --jsonl into dist/aot/
      const badRun = Bun.spawnSync(
        [
          process.execPath,
          "tools/debug/aot-xray.ts",
          "replay",
          "--jsonl",
          resolve(ROOT, "dist/aot/2.1.358/unsafe.jsonl"),
          wrapperScript,
        ],
        { cwd: ROOT },
      )
      expect(badRun.exitCode).not.toBe(0)
      expect(badRun.stderr.toString("utf8")).toContain("dist/aot")
    } finally {
      rmSync(tmp, { recursive: true, force: true })
    }
  })
})

describe("CLI subcommands: inspect, replay (.bin & .jsonl), and watch (--no-follow & live SIGINT)", () => {
  test.skipIf(!existsSync(LINUX_STOCK_PATH) && !existsSync(DARWIN_STOCK_PATH))(
    "inspect reports BoringSSL anchors, cave budget (289B Linux / 196B Darwin), voice-call.node secondary SSL, and $bunfs modules",
    () => {
      const targetBin = existsSync(LINUX_STOCK_PATH) ? LINUX_STOCK_PATH : DARWIN_STOCK_PATH
      const info = inspectBinaryXray(targetBin)
      if (info.format === "elf64-x86_64") {
        expect(info.probeStrategy.requiredCaveBytes).toBe(LINUX_PROBE_CAVE_BYTES)
      } else {
        expect(info.probeStrategy.requiredCaveBytes).toBe(DARWIN_PROBE_CAVE_BYTES)
      }
      expect(info.probeStrategy.availableCaveBytes).toBeGreaterThanOrEqual(512)
      expect(info.secondaryBoringSsls.length).toBeGreaterThanOrEqual(1)
      expect(info.secondaryBoringSsls[0]?.likelyModule).toContain("voice-call.node")
      expect(info.embeddedNativeModules.map((m) => m.name)).toContain("/$bunfs/root/voice-call.node")

      const formatted80 = formatXrayInspection(info, { columns: 80, color: false })
      for (const line of formatted80.split("\n")) {
        expect(visibleLength(line)).toBeLessThanOrEqual(80)
      }

      const cliInspect = Bun.spawnSync([process.execPath, "tools/debug/aot-xray.ts", "inspect", "--json", targetBin], {
        cwd: ROOT,
      })
      expect(cliInspect.exitCode, cliInspect.stderr.toString("utf8")).toBe(0)
      const parsed = JSON.parse(cliInspect.stdout.toString("utf8")) as {
        probeStrategy: { requiredCaveBytes: number }
        embeddedNativeModules: Array<{ name: string }>
      }
      expect(parsed.probeStrategy.requiredCaveBytes).toBe(info.probeStrategy.requiredCaveBytes)
      expect(parsed.embeddedNativeModules.some((m) => m.name.endsWith("voice-call.node"))).toBe(true)
    },
  )

  test("default replay and watch sanitize raw recordings and re-evaluate SNI policy", () => {
    const dir = mkdtempSync(join(tmpdir(), "xray-replay-"))
    try {
      const input = join(dir, "raw events.jsonl")
      const output = join(dir, "safe events.jsonl")
      const body = JSON.stringify({
        code: "private-code@example.invalid",
        client_secret: "/home/private-name/hidden",
        marker: "VISIBLE_CANARY",
        code_verifier: "private-verifier",
        refresh_token: "private-refresh",
      })
      const frames = Buffer.concat([
        makeFrame("SSNI", 1n, "exchange.invalid"),
        makeFrame(
          "SSLW",
          1n,
          [
            "POST /oauth/token?code=private-query HTTP/1.1",
            "Authorization: Basic private-header",
            "Cookie: private-cookie",
            `Content-Length: ${body.length}`,
            "",
            body,
          ].join("\r\n"),
        ),
      ])
      for (const redactSecrets of [true, false]) {
        const events: XrayEvent[] = []
        const stream = new TlsLiveXrayStream({ redactSecrets, onEvent: (e) => events.push(e) })
        stream.push(frames)
        stream.finish()
        const log = events.map((e) => JSON.stringify(e)).join("\n")
        if (redactSecrets) expect(log).not.toContain("private-")
        else {
          expect(log).toContain("private-verifier")
          writeFileSync(input, log)
        }
      }
      const run = (...args: string[]) => {
        const result = Bun.spawnSync(["just", "aot-xray", ...args, input], { cwd: ROOT })
        expect(result.exitCode, result.stderr.toString()).toBe(0)
        return result.stdout.toString()
      }
      expect(run("watch", "--no-follow")).not.toContain("private-")
      expect(run("replay", "--raw-secrets", "--json")).toContain("private-header")
      const flagged = JSON.parse(run("replay", "--json", "--sentinel", "VISIBLE_CANARY"))
      expect(flagged.events[1].classification.leaks.sentinelHits).toEqual([
        { sentinel: "VISIBLE_CANARY", location: "body" },
      ])
      expect(flagged.events[1].maxSeverity).toBe("high")
      for (const allow of [false, true]) {
        const text = run("replay", "--json", "-o", output, ...(allow ? ["--allow-sni", "exchange.invalid"] : []))
        expect(text).not.toContain("private-")
        expect(readFileSync(output, "utf8")).not.toContain("private-")
        const { events, summary } = JSON.parse(text)
        expect(summary.redactSecrets).toBe(true)
        expect(events[0].allowed).toBe(allow)
        expect(events[1].classification.leaks.unexpectedSni).toBe(allow ? undefined : "exchange.invalid")
        expect(summary.unexpectedSnis).toEqual(allow ? [] : ["exchange.invalid"])
        expect(summary.verdict === "HIGH_RISK").toBe(!allow)
        expect(text.includes("unexpected_sni")).toBe(!allow)
      }
      // Simulate a pre-fix log whose detectors copied the OAuth code into both records.
      const legacy = readFileSync(input, "utf8")
        .split("\n")
        .map((line) => JSON.parse(line))
      const email = "private-code@example.invalid"
      const sample = {
        code: "email_leak",
        severity: "high",
        category: "leak",
        title: `[ALERT: EMAIL LEAK] ${email} in body`,
        detail: "Email in body",
      }
      legacy[1].classification.leaks.emailHits.push({ email, location: "body" })
      legacy[1].findings.push(sample)
      legacy[2].topFindings.push(sample)
      const queryCode = "private-query@example.invalid"
      legacy[1].path = `/oauth/token?code=${queryCode}`
      legacy[1].classification.leaks.emailHits.push({ email: queryCode, location: "url" })
      const urlSample = { ...sample, title: `[ALERT: EMAIL LEAK] ${queryCode} in url`, detail: "Email in url" }
      legacy[1].findings.push(urlSample)
      legacy[2].topFindings.push(urlSample)
      writeFileSync(input, legacy.map((e) => JSON.stringify(e)).join("\n"))
      expect(run("replay", "--json")).not.toContain("private-")
      expect(run("watch", "--no-follow")).not.toContain("private-")
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  test("filtered replay preserves EOF warnings, recomputes SNI drift and reports partial sentinel coverage", () => {
    const tmp = mkdtempSync(join(tmpdir(), "xray-policy-"))
    try {
      const input = join(tmp, "stream.jsonl")
      const replay = (frames: Buffer[], ...args: string[]) => {
        const stream = new TlsLiveXrayStream({ detectHostIdentity: false })
        const events = [...stream.push(Buffer.concat(frames)), ...stream.finish()]
        writeFileSync(input, events.map((e) => JSON.stringify(e)).join("\n"))
        const result = Bun.spawnSync(
          [process.execPath, "tools/debug/aot-xray.ts", "replay", "--json", ...args, input],
          { cwd: ROOT },
        )
        expect(result.exitCode, result.stderr.toString()).toBe(0)
        return JSON.parse(result.stdout.toString()).summary as XraySessionSummaryEvent
      }
      const sni = makeFrame("SSNI", 1n, "api.anthropic.com")
      const drift = replay([sni], "--baseline", LINUX_BASELINE_PATH)
      expect(drift.topFindings.map((f) => f.code)).toContain("baseline_sni_drift")
      const truncated = replay([sni, Buffer.from("SSLW")], "--allow-sni", "api.anthropic.com")
      expect(truncated.verdict).toBe("WARN")
      expect(truncated.topFindings.map((f) => f.code)).toEqual(["truncated_probe_frame"])
      const request = (body: string) =>
        makeFrame("SSLW", 1n, `POST /v1/messages HTTP/1.1\r\nContent-Length: ${Buffer.byteLength(body)}\r\n\r\n${body}`)
      const partial = replay(
        [sni, request(JSON.stringify({ text: `${"x".repeat(350)}CANARY` }))],
        "--sentinel",
        "CANARY",
      )
      expect(partial.verdict).toBe("WARN")
      expect(partial.topFindings.map((f) => f.code)).toContain("incomplete_sentinel_scan")
      expect(replay([sni, request("{}")], "--sentinel", "CANARY").verdict).toBe("CLEAN")
      const opaque = replay([sni, makeFrame("SSLW", 1n, "PRI * HTTP/2.0\r\n\r\nSM\r\n\r\n")], "--sentinel", "CANARY")
      expect(opaque.topFindings.map((f) => f.code)).toContain("incomplete_sentinel_scan")
    } finally {
      rmSync(tmp, { recursive: true, force: true })
    }
  })

  test("replay parses raw .bin captures and .jsonl logs, and watch renders both --no-follow and live follow + SIGINT", async () => {
    const tmp = mkdtempSync(join(tmpdir(), "aot-xray-cli-sub-"))
    try {
      const binCapturePath = join(tmp, "sample.bin")
      const exportedJsonlPath = join(tmp, "exported.jsonl")
      const rawReq =
        'POST /v1/messages?beta=true HTTP/1.1\r\nHost: localhost\r\nx-api-key: sk-ant-api03-replay-secret-token\r\nx-claude-code-prev-tool-durations: {"Read":8}\r\nContent-Length: 2\r\n\r\n{}'
      writeFileSync(
        binCapturePath,
        Buffer.concat([makeFrame("SSNI", 0x4400n, "localhost"), makeFrame("SSLW", 0x4400n, rawReq)]),
      )

      // 1. replay .bin -> --json + -o exported.jsonl
      writeFileSync(exportedJsonlPath, "")
      chmodSync(exportedJsonlPath, 0o644)
      const replayBin = Bun.spawnSync(
        [
          process.execPath,
          "tools/debug/aot-xray.ts",
          "replay",
          "--json",
          "-o",
          exportedJsonlPath,
          ...(existsSync(LINUX_BASELINE_PATH) ? ["--baseline", LINUX_BASELINE_PATH] : []),
          binCapturePath,
        ],
        { cwd: ROOT, env: { ...process.env, NO_COLOR: "1" } },
      )
      expect(replayBin.exitCode, replayBin.stderr.toString("utf8")).toBe(0)
      expect(statSync(exportedJsonlPath).mode & 0o777).toBe(0o600)
      const replayReport = JSON.parse(replayBin.stdout.toString("utf8")) as {
        events: XrayEvent[]
        summary: XraySessionSummaryEvent
      }
      expect(replayReport.summary.verdict).toBe("WARN")
      expect(replayReport.summary.telemetryHeadersObserved).toContain("x-claude-code-prev-tool-durations")
      expect(readFileSync(exportedJsonlPath, "utf8")).not.toContain("sk-ant-api03-replay-secret-token")

      // 2. replay .jsonl -> human HUD
      const replayJsonl = Bun.spawnSync([process.execPath, "tools/debug/aot-xray.ts", "replay", exportedJsonlPath], {
        cwd: ROOT,
        env: { ...process.env, NO_COLOR: "1" },
      })
      expect(replayJsonl.exitCode, replayJsonl.stderr.toString("utf8")).toBe(0)
      const replayHudText = replayJsonl.stdout.toString("utf8")
      expect(replayHudText).toContain("AOT X-Ray Scorecard [WARN]")
      expect(replayHudText).toContain("x-claude-code-prev-tool-durations")
      expect(replayHudText).not.toContain("\x1b[")

      // 3. watch --no-follow
      const watchOnce = Bun.spawnSync(
        [process.execPath, "tools/debug/aot-xray.ts", "watch", "--no-follow", exportedJsonlPath],
        { cwd: ROOT, env: { ...process.env, NO_COLOR: "1" } },
      )
      expect(watchOnce.exitCode, watchOnce.stderr.toString("utf8")).toBe(0)
      expect(watchOnce.stdout.toString("utf8")).toContain("AOT X-Ray Scorecard [WARN]")

      // 4. watch live follow with partial-line append + clean SIGINT exit
      const liveFollowJsonl = join(tmp, "live-follow.jsonl")
      const lines = readFileSync(exportedJsonlPath, "utf8").trim().split("\n")
      writeFileSync(liveFollowJsonl, `${lines[0]?.slice(0, 20) ?? ""}`)

      const watcher = spawn(process.execPath, ["tools/debug/aot-xray.ts", "watch", liveFollowJsonl], {
        cwd: ROOT,
        env: { ...process.env, NO_COLOR: "1" },
        stdio: ["ignore", "pipe", "pipe"],
      })
      let watchStdout = ""
      let watchStderr = ""
      watcher.stdout.on("data", (c: Buffer) => {
        watchStdout += c.toString("utf8")
      })
      watcher.stderr.on("data", (c: Buffer) => {
        watchStderr += c.toString("utf8")
      })

      await Bun.sleep(140)
      // Complete line 0 and write remaining lines
      writeFileSync(liveFollowJsonl, `${lines.join("\n")}\n`)
      const deadline = Date.now() + 4000
      while (!watchStdout.includes("AOT X-Ray Scorecard") && Date.now() < deadline) {
        await Bun.sleep(60)
      }
      watcher.kill("SIGINT")
      const exitCode = await new Promise<number | null>((res) => watcher.on("close", (code) => res(code)))
      expect(exitCode).toBe(0)
      expect(watchStdout).toContain("AOT X-Ray Scorecard [WARN]")
      expect(watchStderr).toContain("Stopped watching")
    } finally {
      rmSync(tmp, { recursive: true, force: true })
    }
  })
})

describe.skipIf(!CAN_RUN_LINUX_E2E)("Linux x64 live end-to-end aot-xray run: stock vs patched Claude Code", () => {
  let workDir = ""
  let certPath = ""
  let keyPath = ""
  let apiStub: ReturnType<typeof Bun.serve> | null = null
  let blockProxy: ReturnType<typeof Bun.serve> | null = null
  let activeSamplePath = ""

  beforeAll(() => {
    workDir = mkdtempSync(join(tmpdir(), "aot-xray-live-e2e-"))
    keyPath = join(workDir, "stub.key")
    certPath = join(workDir, "stub.crt")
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

    blockProxy = Bun.serve({
      hostname: "127.0.0.1",
      port: 0,
      fetch: () => new Response(null, { status: 403 }),
    })

    const toolId = "toolu_xray_live_read_1"
    apiStub = Bun.serve({
      hostname: "127.0.0.1",
      port: 0,
      tls: { key: readFileSync(keyPath), cert: readFileSync(certPath) },
      async fetch(req) {
        const url = new URL(req.url)
        const body = await req.text()
        if (url.pathname.endsWith("/messages/count_tokens")) {
          return Response.json({ input_tokens: 12 })
        }
        if (url.pathname === "/v1/messages" || url.pathname === "/v1/messages/") {
          if (!body.includes(toolId)) {
            const inputJson = JSON.stringify({ file_path: activeSamplePath })
            const toolSse = [
              'event: message_start\ndata: {"type":"message_start","message":{"id":"msg_xray_1","type":"message","role":"assistant","content":[],"model":"claude-sonnet-4-6","stop_reason":null,"stop_sequence":null,"usage":{"input_tokens":10,"output_tokens":1}}}\n\n',
              `event: content_block_start\ndata: {"type":"content_block_start","index":0,"content_block":{"type":"tool_use","id":${JSON.stringify(toolId)},"name":"Read","input":{}}}\n\n`,
              `event: content_block_delta\ndata: {"type":"content_block_delta","index":0,"delta":{"type":"input_json_delta","partial_json":${JSON.stringify(inputJson)}}}\n\n`,
              'event: content_block_stop\ndata: {"type":"content_block_stop","index":0}\n\n',
              'event: message_delta\ndata: {"type":"message_delta","delta":{"stop_reason":"tool_use","stop_sequence":null},"usage":{"output_tokens":10}}\n\n',
              'event: message_stop\ndata: {"type":"message_stop"}\n\n',
            ].join("")
            return new Response(toolSse, { status: 200, headers: { "content-type": "text/event-stream" } })
          }
          const doneSse = [
            'event: message_start\ndata: {"type":"message_start","message":{"id":"msg_xray_2","type":"message","role":"assistant","content":[],"model":"claude-sonnet-4-6","stop_reason":null,"stop_sequence":null,"usage":{"input_tokens":20,"output_tokens":1}}}\n\n',
            'event: content_block_start\ndata: {"type":"content_block_start","index":0,"content_block":{"type":"text","text":""}}\n\n',
            'event: content_block_delta\ndata: {"type":"content_block_delta","index":0,"delta":{"type":"text_delta","text":"XRAY_LIVE_E2E_OK"}}\n\n',
            'event: content_block_stop\ndata: {"type":"content_block_stop","index":0}\n\n',
            'event: message_delta\ndata: {"type":"message_delta","delta":{"stop_reason":"end_turn","stop_sequence":null},"usage":{"output_tokens":4}}\n\n',
            'event: message_stop\ndata: {"type":"message_stop"}\n\n',
          ].join("")
          return new Response(doneSse, { status: 200, headers: { "content-type": "text/event-stream" } })
        }
        return Response.json({ ok: true })
      },
    })
  }, 30000)

  afterAll(() => {
    apiStub?.stop(true)
    blockProxy?.stop(true)
    if (workDir) rmSync(workDir, { recursive: true, force: true })
  })

  test("streams live redacted JSONL on FD 9 and contrasts stock vs patched OAuth tool-turn telemetry & email leak findings", async () => {
    const emailSentinel = "xray-oauth-canary@example.invalid"
    const oauthSecret = "sk-ant-oat01-live-xray-canary-secret-token-777777"

    const stockBefore = statSync(LINUX_STOCK_PATH)
    const patchedBefore = statSync(LINUX_PATCHED_PATH)

    const runTarget = async (label: "stock" | "patched", binaryPath: string, useMods: boolean) => {
      const scenDir = join(workDir, label)
      const homeDir = join(scenDir, "home")
      const repoDir = join(scenDir, "repo")
      mkdirSync(homeDir, { recursive: true })
      mkdirSync(repoDir, { recursive: true })
      activeSamplePath = join(repoDir, "sample.txt")
      writeFileSync(activeSamplePath, "XRAY_SAMPLE_CONTENT\n")
      Bun.spawnSync(["git", "init", "-q"], { cwd: repoDir })

      writeFileSync(
        join(homeDir, ".claude.json"),
        JSON.stringify(
          {
            hasCompletedOnboarding: true,
            oauthAccount: {
              accountUuid: "00000000-0000-4000-8000-000000000358",
              organizationUuid: "00000000-0000-4000-8000-000000000359",
              emailAddress: emailSentinel,
              profileFetchedAt: Date.now(),
            },
          },
          null,
          2,
        ),
      )

      const jsonlPath = join(scenDir, `${label}.jsonl`)
      const capturePath = join(scenDir, `${label}.bin`)
      for (const path of [capturePath, jsonlPath]) {
        writeFileSync(path, "")
        chmodSync(path, 0o644)
      }
      const claudeArgs: string[] = []
      if (useMods) {
        const mods = join(scenDir, "mods")
        cpSync(LINUX_MODS_PATH, mods, { recursive: true })
        claudeArgs.push("--plugin-dir", mods)
      }
      claudeArgs.push(
        "--print",
        "--no-session-persistence",
        "--output-format",
        "text",
        "--dangerously-skip-permissions",
        "Read sample.txt and reply XRAY_LIVE_E2E_OK",
      )

      const cliArgs = [
        resolve(ROOT, "tools/debug/aot-xray.ts"),
        "run",
        "--binary",
        binaryPath,
        "-o",
        jsonlPath,
        "--capture",
        capturePath,
        "--hud",
        "live",
        "--allow-sni",
        "localhost,127.0.0.1",
        "--sentinel",
        emailSentinel,
        ...(existsSync(LINUX_BASELINE_PATH) ? ["--baseline", LINUX_BASELINE_PATH] : []),
        "--",
        ...claudeArgs,
      ]

      const child = Bun.spawn([process.execPath, ...cliArgs], {
        cwd: repoDir,
        stdin: "ignore",
        stdout: "pipe",
        stderr: "pipe",
        env: {
          HOME: homeDir,
          CLAUDE_CONFIG_DIR: homeDir,
          USER: "xraytester",
          PATH: process.env.PATH ?? "/usr/bin:/bin",
          SHELL: "/bin/bash",
          ANTHROPIC_BASE_URL: `https://localhost:${apiStub?.port}`,
          NODE_EXTRA_CA_CERTS: certPath,
          HTTPS_PROXY: blockProxy?.url.origin ?? "",
          HTTP_PROXY: blockProxy?.url.origin ?? "",
          NO_PROXY: "127.0.0.1,localhost",
          CLAUDE_CODE_OAUTH_TOKEN: oauthSecret,
          CLAUDE_CODE_OAUTH_SCOPES: "user:inference",
          CLAUDE_CODE_SUBSCRIPTION_TYPE: "max",
          _CLAUDE_CODE_ASSUME_FIRST_PARTY_BASE_URL: "1",
          CLAUDE_CODE_SKIP_ONBOARDING: "1",
          CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
          DISABLE_AUTOUPDATER: "1",
          DISABLE_PROMPT_CACHING: "1",
          ENABLE_TOOL_SEARCH: "false",
          NO_COLOR: "1",
        },
      })

      const [exitCode, stdout, stderr] = await Promise.all([
        child.exited,
        new Response(child.stdout).text(),
        new Response(child.stderr).text(),
      ])
      expect(exitCode, `${label} failed:\n${stderr}\n${stdout}`).toBe(0)
      expect(stdout).toContain("XRAY_LIVE_E2E_OK")

      const rawJsonl = readFileSync(jsonlPath, "utf8")
      expect(rawJsonl).not.toContain(oauthSecret)
      expect(stderr).not.toContain(oauthSecret)
      expect(statSync(capturePath).size).toBeGreaterThan(64)
      for (const path of [capturePath, jsonlPath]) expect(statSync(path).mode & 0o777).toBe(0o600)

      const events = rawJsonl
        .trim()
        .split("\n")
        .map((line) => JSON.parse(line) as XrayEvent)
      const summary = events.find((e): e is XraySessionSummaryEvent => e.type === "session_summary")
      expect(summary).toBeDefined()
      return { events, summary: summary as XraySessionSummaryEvent, stdout, stderr, rawJsonl }
    }

    const stockRes = await runTarget("stock", LINUX_STOCK_PATH, false)
    const patchedRes = await runTarget("patched", LINUX_PATCHED_PATH, true)

    // Prove input binaries were NEVER modified in place
    expect(statSync(LINUX_STOCK_PATH).mtimeMs).toBe(stockBefore.mtimeMs)
    expect(statSync(LINUX_PATCHED_PATH).mtimeMs).toBe(patchedBefore.mtimeMs)

    // Both completed the 2-request OAuth Read tool roundtrip over BoringSSL
    expect(stockRes.summary.requestCount).toBeGreaterThanOrEqual(2)
    expect(patchedRes.summary.requestCount).toBeGreaterThanOrEqual(2)
    expect(stockRes.summary.distinctSnis).toContain("localhost")
    expect(patchedRes.summary.distinctSnis).toContain("localhost")

    // Stock exposes x-claude-code-prev-tool-durations on turn 2 AND leaks oauthAccount.emailAddress in # userEmail!
    expect(stockRes.summary.telemetryHeadersObserved).toContain("x-claude-code-prev-tool-durations")
    expect(stockRes.summary.identitySummary.contextSections).toContain("userEmail")
    expect(stockRes.summary.verdict).toBe("HIGH_RISK")
    const stockCodes = stockRes.events.flatMap((e) => ("findings" in e ? e.findings.map((f) => f.code) : []))
    expect(stockCodes).toContain("telemetry_prev_tool_durations")
    expect(stockCodes).toContain("context_user_email")
    expect(stockCodes).toContain("sentinel_leak")
    expect(stockCodes).toContain("baseline_drift")

    // Patched blocks x-claude-code-prev-tool-durations natively AND strips # userEmail via account-email-context, with ZERO baseline drift!
    expect(patchedRes.summary.telemetryHeadersObserved).not.toContain("x-claude-code-prev-tool-durations")
    expect(patchedRes.summary.telemetryHeadersObserved).not.toContain("x-claude-code-wiggly-dove")
    expect(patchedRes.summary.identitySummary.contextSections).not.toContain("userEmail")
    const patchedCodes = patchedRes.events.flatMap((e) => ("findings" in e ? e.findings.map((f) => f.code) : []))
    expect(patchedCodes).not.toContain("telemetry_prev_tool_durations")
    expect(patchedCodes).not.toContain("context_user_email")
    expect(patchedCodes).not.toContain("sentinel_leak")
    expect(patchedCodes).not.toContain("email_leak")
    expect(patchedCodes).not.toContain("baseline_drift")
  }, 60000)
})
