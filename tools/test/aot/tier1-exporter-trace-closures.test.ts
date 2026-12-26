import { afterAll, beforeAll, expect, test } from "bun:test"
import { chmodSync, copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { createServer as createNetServer } from "node:net"
import { resolve } from "node:path"
import { createSecureContext, TLSSocket } from "node:tls"
import { directory, stock as stockPath } from "../../patch/aot-linux"
import { startClaudeApiStub } from "../helpers/claude-api-stub"
import { respond } from "../helpers/workflow-history-stub"
import { hx, sym } from "./target-symbols"

const root = resolve(import.meta.dir, "../../..")
const suite = mkdtempSync(resolve(root, "staging/aot-tier1-closures-"))
const stock = resolve(suite, "claude-stock")
const patched = resolve(root, directory, "claude")
const gdbScript = resolve(suite, "tier1-closures-observe.gdb")
const caCertPath = resolve(suite, "local-ca.crt")
const leafKeyPath = resolve(suite, "local-leaf.key")
const leafCertPath = resolve(suite, "local-leaf.crt")
const apiKey = "sk-ant-dummy-local"
const answer = "AOT_TIER1_CLOSURE_OK"
const w3cTraceparentPattern = /^00-([0-9a-f]{32})-([0-9a-f]{16})-01$/

const closureBreakpoints: readonly [number, string][] = [
  // Target 1: Datadog downstream gates, lookahead/flush, env allowlist, and HTTP intake
  [sym("exporter.datadog_gate"), "dd.is_enabled_body"],
  [sym("dd.track_event"), "dd.track_event"],
  [sym("dd.init_body"), "dd.init_body"],
  [sym("exporter.datadog_flush"), "dd.flush_async_body"],
  [sym("dd.flush_calls_allowed"), "dd.flush_calls_allowed"],
  [sym("dd.is_allowed_in_env_body"), "dd.is_allowed_in_env_body"],
  [sym("exporter.datadog_send"), "dd.send_async_body"],
  [sym("dd.send_axios_post"), "dd.send_axios_post"],
  // Target 2: BigQuery downstream metrics_enabled check, export, flush, and shutdown
  [sym("bq.is_enabled_body"), "bq.is_enabled_body"],
  [sym("exporter.bigquery_builder"), "bq.reader_builder_body"],
  [sym("bq.exporter_ctor"), "bq.exporter_ctor"],
  [sym("bq.export_entry"), "bq.export_entry"],
  [sym("bq.do_export_entry"), "bq.do_export_entry"],
  [sym("bq.check_metrics_enabled_call"), "bq.check_metrics_enabled_call"],
  [sym("bq.fetch_metrics_enabled_entry"), "bq.fetch_metrics_enabled_entry"],
  [sym("bq.post_metrics_call"), "bq.post_metrics_call"],
  [sym("bq.force_flush_entry"), "bq.force_flush_entry"],
  [sym("bq.shutdown_entry"), "bq.shutdown_entry"],
  // Target 3: First-party traceparent emission & trace-header injection
  [sym("trace.should_propagate"), "tr.should_propagate_body"],
  [sym("trace_mcp_caller"), "tr.mcp_propagate"],
  [sym("trace.get_active_traceparent"), "tr.get_active_tp_body"],
  [sym("trace_active_traceparent_calls_get_trace_headers"), "tr.active_calls_trace_headers"],
  [sym("trace_api_is_1p_branch"), "tr.api_is_1p_branch"],
  [sym("trace_api_propagate_calls_trace_headers"), "tr.api_calls_trace_headers"],
  [sym("trace.get_trace_headers"), "tr.trace_headers_body"],
  [sym("trace_get_trace_headers_calls_inject"), "tr.trace_headers_calls_inject"],
  [sym("trace.w3c_inject"), "tr.w3c_inject_body"],
  [sym("tr.record_llm_attempt_body"), "tr.record_llm_attempt_body"],
  [sym("trace.get_current_traceparent"), "tr.get_current_tp_body"],
]

type CapturedProxyRequest = {
  host: string
  method: string
  path: string
  headers: Record<string, string>
  body: string
}

function runOpenssl(args: string[]): void {
  const proc = Bun.spawnSync(["openssl", ...args], { stdout: "pipe", stderr: "pipe" })
  if (proc.exitCode !== 0) {
    throw new Error(`openssl ${args.join(" ")} failed (${proc.exitCode}): ${proc.stderr.toString("utf8")}`)
  }
}

function decodeChunkedBody(buf: Buffer): Buffer | null {
  const parts: Buffer[] = []
  let offset = 0
  while (offset < buf.length) {
    const lineEnd = buf.indexOf("\r\n", offset)
    if (lineEnd === -1) return null
    const sizeText = buf.subarray(offset, lineEnd).toString("ascii").split(";")[0]?.trim() ?? ""
    const size = Number.parseInt(sizeText, 16)
    if (!Number.isFinite(size) || size < 0) return null
    offset = lineEnd + 2
    if (size === 0) {
      if (buf.length < offset + 2) return null
      return Buffer.concat(parts)
    }
    if (buf.length < offset + size + 2) return null
    parts.push(buf.subarray(offset, offset + size))
    offset += size + 2
  }
  return null
}

function parseHttpRequest(
  buf: Buffer,
): { method: string; path: string; headers: Record<string, string>; body: string } | null {
  const sep = buf.indexOf("\r\n\r\n")
  if (sep === -1) return null
  const lines = buf.subarray(0, sep).toString("utf8").split("\r\n")
  const [method = "", path = ""] = (lines[0] ?? "").split(" ")
  const headers: Record<string, string> = {}
  for (const line of lines.slice(1)) {
    const colon = line.indexOf(":")
    if (colon > 0) headers[line.slice(0, colon).trim().toLowerCase()] = line.slice(colon + 1).trim()
  }
  const rest = buf.subarray(sep + 4)
  let rawBody: Buffer
  if (headers["transfer-encoding"]?.toLowerCase().includes("chunked")) {
    const decoded = decodeChunkedBody(rest)
    if (!decoded) return null
    rawBody = decoded
  } else {
    const contentLength = Number(headers["content-length"] ?? "0")
    if (contentLength > 0 && rest.length < contentLength) return null
    rawBody = rest.subarray(0, contentLength)
  }
  const body =
    headers["content-encoding"]?.toLowerCase() === "gzip"
      ? Buffer.from(Bun.gunzipSync(new Uint8Array(rawBody))).toString("utf8")
      : rawBody.toString("utf8")
  return { method, path, headers, body }
}

function sseResponse(text: string, toolUse?: { id: string; name: string; input: Record<string, unknown> }): string {
  const events = [
    'event: message_start\ndata: {"type":"message_start","message":{"id":"msg_local_1p","type":"message","role":"assistant","model":"claude-sonnet-4-6","content":[],"stop_reason":null,"stop_sequence":null,"usage":{"input_tokens":10,"output_tokens":1}}}\n\n',
  ]
  if (toolUse) {
    events.push(
      `event: content_block_start\ndata: ${JSON.stringify({ type: "content_block_start", index: 0, content_block: { type: "tool_use", id: toolUse.id, name: toolUse.name, input: {} } })}\n\n`,
      `event: content_block_delta\ndata: ${JSON.stringify({ type: "content_block_delta", index: 0, delta: { type: "input_json_delta", partial_json: JSON.stringify(toolUse.input) } })}\n\n`,
      'event: content_block_stop\ndata: {"type":"content_block_stop","index":0}\n\n',
      'event: message_delta\ndata: {"type":"message_delta","delta":{"stop_reason":"tool_use","stop_sequence":null},"usage":{"output_tokens":5}}\n\n',
    )
  } else {
    events.push(
      'event: content_block_start\ndata: {"type":"content_block_start","index":0,"content_block":{"type":"text","text":""}}\n\n',
      `event: content_block_delta\ndata: ${JSON.stringify({ type: "content_block_delta", index: 0, delta: { type: "text_delta", text } })}\n\n`,
      'event: content_block_stop\ndata: {"type":"content_block_stop","index":0}\n\n',
      'event: message_delta\ndata: {"type":"message_delta","delta":{"stop_reason":"end_turn","stop_sequence":null},"usage":{"output_tokens":4}}\n\n',
    )
  }
  events.push('event: message_stop\ndata: {"type":"message_stop"}\n\n')
  return events.join("")
}

async function startLocalTlsConnectProxy(opts: { mcpToolId?: string; mcpToolName?: string } = {}) {
  const secureContext = createSecureContext({
    key: readFileSync(leafKeyPath),
    cert: readFileSync(leafCertPath),
  })
  const connects: string[] = []
  const requests: CapturedProxyRequest[] = []

  const server = createNetServer((socket) => {
    let upgraded = false
    let connectBuf = Buffer.alloc(0)
    socket.on("error", () => {})
    socket.on("data", (chunk) => {
      if (upgraded) return
      connectBuf = Buffer.concat([connectBuf, typeof chunk === "string" ? Buffer.from(chunk) : chunk])
      const sep = connectBuf.indexOf("\r\n\r\n")
      if (sep === -1) return
      const firstLine = connectBuf.subarray(0, sep).toString("utf8").split("\r\n")[0] ?? ""
      connects.push(firstLine)
      const match = firstLine.match(/^CONNECT\s+([^:\s]+):(\d+)/)
      if (!match) {
        socket.end("HTTP/1.1 403 Forbidden\r\nContent-Length: 0\r\nConnection: close\r\n\r\n")
        return
      }
      const targetHost = match[1]
      upgraded = true
      socket.removeAllListeners("data")
      socket.write("HTTP/1.1 200 Connection Established\r\n\r\n")

      const tlsSock = new TLSSocket(socket, { isServer: true, secureContext })
      tlsSock.on("error", () => {})
      let reqBuf = Buffer.alloc(0)
      tlsSock.on("data", (data) => {
        reqBuf = Buffer.concat([reqBuf, typeof data === "string" ? Buffer.from(data) : data])
        const parsed = parseHttpRequest(reqBuf)
        if (!parsed) return
        reqBuf = Buffer.alloc(0)
        requests.push({ host: targetHost, ...parsed })

        if (
          targetHost === "api.anthropic.com" &&
          parsed.path.startsWith("/api/claude_code/organizations/metrics_enabled")
        ) {
          const body = JSON.stringify({ metrics_logging_enabled: true })
          tlsSock.end(
            `HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: ${Buffer.byteLength(body)}\r\nConnection: close\r\n\r\n${body}`,
          )
          return
        }
        if (targetHost === "api.anthropic.com" && parsed.path.startsWith("/api/claude_code/metrics")) {
          const body = JSON.stringify({ status: "ok" })
          tlsSock.end(
            `HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: ${Buffer.byteLength(body)}\r\nConnection: close\r\n\r\n${body}`,
          )
          return
        }
        if (targetHost === "api.anthropic.com" && parsed.path.startsWith("/v1/messages")) {
          const { mcpToolId, mcpToolName } = opts
          const toolUse =
            mcpToolId && mcpToolName && parsed.body.includes(mcpToolName) && !parsed.body.includes(mcpToolId)
              ? { id: mcpToolId, name: mcpToolName, input: {} }
              : undefined
          const body = sseResponse(answer, toolUse)
          tlsSock.end(
            `HTTP/1.1 200 OK\r\nContent-Type: text/event-stream\r\nContent-Length: ${Buffer.byteLength(body)}\r\nConnection: close\r\n\r\n${body}`,
          )
          return
        }
        if (targetHost === "http-intake.logs.us5.datadoghq.com" && parsed.path.startsWith("/api/v2/logs")) {
          tlsSock.end(
            "HTTP/1.1 202 Accepted\r\nContent-Type: application/json\r\nContent-Length: 2\r\nConnection: close\r\n\r\n{}",
          )
          return
        }
        tlsSock.end(
          "HTTP/1.1 403 Forbidden\r\nContent-Type: application/json\r\nContent-Length: 2\r\nConnection: close\r\n\r\n{}",
        )
      })
    })
  })

  await new Promise<void>((res) => server.listen(0, "127.0.0.1", res))
  const port = (server.address() as { port: number }).port
  return {
    url: `http://127.0.0.1:${port}`,
    connects,
    requests,
    reset() {
      connects.length = 0
      requests.length = 0
    },
    stop() {
      server.close()
    },
  }
}

function closureGdbArgs(logPath: string): string[] {
  return [
    "gdb",
    "-nx",
    "-batch",
    "--return-child-result",
    "-iex",
    `set logging file ${logPath}`,
    "-x",
    gdbScript,
    "--args",
  ]
}

function readClosureEvents(logPath: string, expectedExit: number): string[] {
  const raw = readFileSync(logPath, "utf8")
  const events = raw.split("\n").filter((line) => line.startsWith("T1C "))
  expect(events.filter((line) => line === "T1C live")).toHaveLength(1)
  expect(events.at(-1)).toBe(`T1C exit ${expectedExit}`)
  return events
}

beforeAll(async () => {
  copyFileSync(resolve(root, stockPath), stock)
  const hash = new Bun.CryptoHasher("sha256")
  for await (const chunk of Bun.file(stock).stream()) hash.update(chunk)
  expect(hash.digest("hex")).toBe("b4867406bbf4053e627d466a46dde08b509962e4f0cd240deefc08ed440617d5")
  chmodSync(stock, 0o700)

  const caKeyPath = resolve(suite, "local-ca.key")
  const leafCsrPath = resolve(suite, "local-leaf.csr")
  const extPath = resolve(suite, "local-san.ext")
  writeFileSync(
    extPath,
    [
      "basicConstraints=CA:FALSE",
      "subjectAltName=DNS:api.anthropic.com,DNS:http-intake.logs.us5.datadoghq.com,IP:127.0.0.1",
    ].join("\n"),
  )
  runOpenssl([
    "req",
    "-x509",
    "-newkey",
    "rsa:2048",
    "-nodes",
    "-keyout",
    caKeyPath,
    "-out",
    caCertPath,
    "-days",
    "1",
    "-subj",
    "/CN=LocalAOTClosureTestCA",
  ])
  runOpenssl([
    "req",
    "-newkey",
    "rsa:2048",
    "-nodes",
    "-keyout",
    leafKeyPath,
    "-out",
    leafCsrPath,
    "-subj",
    "/CN=api.anthropic.com",
  ])
  runOpenssl([
    "x509",
    "-req",
    "-in",
    leafCsrPath,
    "-CA",
    caCertPath,
    "-CAkey",
    caKeyPath,
    "-CAcreateserial",
    "-out",
    leafCertPath,
    "-days",
    "1",
    "-extfile",
    extPath,
  ])

  const lines = [
    "set pagination off",
    "set logging redirect on",
    "set logging enabled on",
    "set disable-randomization off",
    "set print thread-events off",
    "handle SIGTERM SIGPWR SIGUSR1 SIGUSR2 SIGPIPE nostop noprint pass",
    "catch syscall mmap",
    `condition 1 $r9 == ${hx("mapping_aot_offset")} && $rdx == 5 && $rax == $rdi`,
    "run",
    "disable 1",
    `set $base=$rax-${hx("mapping_aot_offset")}`,
    `tbreak *($base+${hx("runtime_live_pc")})`,
    "commands",
    "silent",
    'printf "T1C live\\n"',
    "continue",
    "end",
  ]
  for (const [offset, label] of closureBreakpoints) {
    lines.push(
      `break *($base+0x${offset.toString(16)})`,
      "commands",
      "silent",
      `printf "T1C ${label}\\n"`,
      "continue",
      "end",
    )
  }
  lines.push("continue", 'printf "T1C exit %d\\n", $_exitcode', "")
  writeFileSync(gdbScript, lines.join("\n"))
})

afterAll(() => rmSync(suite, { recursive: true, force: true }))

test("paired Datadog downstream gates, lookahead/flush, env allowlist, and /api/v2/logs intake stay zero in patched", async () => {
  const apiStub = await startClaudeApiStub({
    responder: (req) => respond(req, [{ type: "text", text: answer }]),
  })
  const proxy = await startLocalTlsConnectProxy()
  try {
    for (const binary of [stock, patched]) {
      proxy.reset()
      const home = mkdtempSync(resolve(suite, "datadog-"))
      writeFileSync(
        resolve(home, ".claude.json"),
        JSON.stringify({
          hasCompletedOnboarding: true,
          cachedGrowthBookFeatures: { tengu_log_datadog_events: true },
        }),
      )
      const logPath = resolve(home, "dd.log")
      const child = Bun.spawn(
        [...closureGdbArgs(logPath), binary, "--tools", "", "--output-format", "json", "-p", "datadog closure control"],
        {
          cwd: home,
          stdin: "ignore",
          stdout: "pipe",
          stderr: "pipe",
          timeout: 30000,
          env: {
            HOME: home,
            PATH: process.env.PATH,
            SHELL: "/bin/bash",
            ANTHROPIC_BASE_URL: apiStub.baseUrl,
            ANTHROPIC_API_KEY: apiKey,
            HTTP_PROXY: proxy.url,
            HTTPS_PROXY: proxy.url,
            NO_PROXY: "127.0.0.1",
            NODE_EXTRA_CA_CERTS: caCertPath,
            SSL_CERT_FILE: caCertPath,
            DISABLE_AUTOUPDATER: "1",
            ENABLE_TOOL_SEARCH: "false",
            CLAUDE_CODE_DATADOG_FLUSH_INTERVAL_MS: "50",
            CLAUDE_CODE_BYOC_ENABLE_DATADOG: "1",
            CLAUDE_CODE_REMOTE: "true",
          },
        },
      )
      const [exit, out, err] = await Promise.all([
        child.exited,
        new Response(child.stdout).text(),
        new Response(child.stderr).text(),
      ])
      expect(exit, err).toBe(0)
      expect(JSON.parse(out).result).toBe(answer)

      const events = readClosureEvents(logPath, 0)
      const ddPosts = proxy.requests.filter(
        (req) =>
          req.host === "http-intake.logs.us5.datadoghq.com" &&
          req.method === "POST" &&
          req.path.startsWith("/api/v2/logs"),
      )

      if (binary === stock) {
        const unique = [...new Set(events)]
        for (const witness of [
          "T1C dd.is_enabled_body",
          "T1C dd.track_event",
          "T1C dd.init_body",
          "T1C dd.flush_async_body",
          "T1C dd.flush_calls_allowed",
          "T1C dd.is_allowed_in_env_body",
          "T1C dd.send_async_body",
          "T1C dd.send_axios_post",
        ]) {
          expect(unique).toContain(witness)
        }
        expect(proxy.connects.some((line) => line.startsWith("CONNECT http-intake.logs.us5.datadoghq.com:443 "))).toBe(
          true,
        )
        expect(ddPosts.length).toBeGreaterThan(0)
        expect(ddPosts.every((req) => Boolean(req.headers["dd-api-key"]))).toBe(true)
        const entries = ddPosts.flatMap((req) => JSON.parse(req.body) as { ddsource?: string; ddtags?: string }[])
        expect(entries.length).toBeGreaterThan(0)
        expect(entries.some((entry) => entry.ddsource === "nodejs" && entry.ddtags?.includes("event:tengu_"))).toBe(
          true,
        )
      } else {
        expect(events).toEqual(["T1C live", "T1C exit 0"])
        expect(proxy.connects).toEqual([])
        expect(proxy.requests).toEqual([])
        expect(ddPosts).toEqual([])
      }
    }
  } finally {
    proxy.stop()
    apiStub.stop()
  }
}, 90000)

test("paired BigQuery downstream metrics_enabled check and /api/claude_code/metrics export stay zero in patched", async () => {
  const proxy = await startLocalTlsConnectProxy()
  try {
    for (const binary of [stock, patched]) {
      proxy.reset()
      const home = mkdtempSync(resolve(suite, "bigquery-"))
      writeFileSync(resolve(home, ".claude.json"), JSON.stringify({ hasCompletedOnboarding: true }))
      const debugPath = resolve(home, "debug.log")
      const logPath = resolve(home, "bq.log")
      const child = Bun.spawn(
        [
          ...closureGdbArgs(logPath),
          binary,
          "--debug-file",
          debugPath,
          "--tools",
          "",
          "--output-format",
          "json",
          "-p",
          "bigquery closure control",
        ],
        {
          cwd: home,
          stdin: "ignore",
          stdout: "pipe",
          stderr: "pipe",
          timeout: 30000,
          env: {
            HOME: home,
            PATH: process.env.PATH,
            SHELL: "/bin/bash",
            // Keep ANTHROPIC_BASE_URL unset so stock treats api.anthropic.com as the matching
            // credential host while HTTPS_PROXY + local CA keep all traffic loopback-only.
            ANTHROPIC_API_KEY: apiKey,
            HTTP_PROXY: proxy.url,
            HTTPS_PROXY: proxy.url,
            NO_PROXY: "127.0.0.1",
            NODE_EXTRA_CA_CERTS: caCertPath,
            SSL_CERT_FILE: caCertPath,
            DISABLE_AUTOUPDATER: "1",
            ENABLE_TOOL_SEARCH: "false",
            CLAUDE_CODE_ENABLE_TELEMETRY: "1",
            OTEL_METRICS_EXPORTER: "none",
          },
        },
      )
      const [exit, out, err] = await Promise.all([
        child.exited,
        new Response(child.stdout).text(),
        new Response(child.stderr).text(),
      ])
      expect(exit, err).toBe(0)
      const parsed = JSON.parse(out)
      expect(parsed.result).toBe(answer)
      expect(parsed.total_cost_usd).toBeGreaterThan(0)
      expect(parsed.usage?.input_tokens).toBeGreaterThan(0)
      expect(parsed.usage?.output_tokens).toBeGreaterThan(0)

      const events = readClosureEvents(logPath, 0)
      const debugText = existsSync(debugPath) ? readFileSync(debugPath, "utf8") : ""
      const metricsEnabledGets = proxy.requests.filter(
        (req) =>
          req.host === "api.anthropic.com" &&
          req.method === "GET" &&
          req.path.startsWith("/api/claude_code/organizations/metrics_enabled"),
      )
      const metricsPosts = proxy.requests.filter(
        (req) =>
          req.host === "api.anthropic.com" && req.method === "POST" && req.path.startsWith("/api/claude_code/metrics"),
      )
      const telemetryNonBq = proxy.requests.filter(
        (req) =>
          req.path.startsWith("/api/event_logging/") ||
          req.path.startsWith("/api/eval/") ||
          req.host.includes("datadoghq.com"),
      )

      if (binary === stock) {
        const unique = [...new Set(events)]
        for (const witness of [
          "T1C bq.is_enabled_body",
          "T1C bq.reader_builder_body",
          "T1C bq.exporter_ctor",
          "T1C bq.export_entry",
          "T1C bq.do_export_entry",
          "T1C bq.check_metrics_enabled_call",
          "T1C bq.fetch_metrics_enabled_entry",
          "T1C bq.post_metrics_call",
          "T1C bq.force_flush_entry",
          "T1C bq.shutdown_entry",
        ]) {
          expect(unique).toContain(witness)
        }
        expect(metricsEnabledGets.length).toBeGreaterThan(0)
        expect(metricsPosts.length).toBeGreaterThan(0)
        const payload = JSON.parse(metricsPosts[0].body) as {
          resource_attributes?: Record<string, string>
          metrics?: { name: string }[]
        }
        expect(payload.resource_attributes?.["service.name"]).toBe("claude-code")
        expect(payload.resource_attributes?.["service.version"]).toBe("2.1.358")
        const metricNames = (payload.metrics ?? []).map((m) => m.name)
        expect(metricNames).toContain("claude_code.session.count")
        expect(metricNames).toContain("claude_code.token.usage")
        expect(metricNames).toContain("claude_code.cost.usage")
        expect(metricNames).toContain("claude_code.active_time.total")
        expect(debugText).toContain("BigQuery metrics exported successfully")
        expect(debugText).toContain("BigQuery metrics exporter shutdown complete")
      } else {
        expect(events).toEqual(["T1C live", "T1C exit 0"])
        expect(metricsEnabledGets).toEqual([])
        expect(metricsPosts).toEqual([])
        expect(telemetryNonBq).toEqual([])
        expect(debugText).not.toContain("BigQuery metrics")
      }
    }
  } finally {
    proxy.stop()
  }
}, 90000)

test("paired first-party tengu_trace_lantern traceparent synthesis via trace-header injection emits on API and HTTP MCP in stock and stays zero in patched", async () => {
  const mcpToolId = "toolu_tier1_1p_mcp_ping"
  const mcpToolName = "mcp__tplocal__ping"
  const mcpRequests: {
    method?: string
    traceparent: string | null
    tracestate: string | null
    baggage: string | null
  }[] = []
  const mcpServer = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    async fetch(req) {
      const body = req.method === "POST" ? await req.json().catch(() => null) : null
      mcpRequests.push({
        method: body?.method,
        traceparent: req.headers.get("traceparent"),
        tracestate: req.headers.get("tracestate"),
        baggage: req.headers.get("baggage"),
      })
      if (body?.method === "initialize") {
        return Response.json({
          jsonrpc: "2.0",
          id: body.id,
          result: {
            protocolVersion: "2025-03-26",
            capabilities: { tools: {} },
            serverInfo: { name: "tplocal", version: "1.0" },
          },
        })
      }
      if (body?.method === "tools/list") {
        return Response.json({
          jsonrpc: "2.0",
          id: body.id,
          result: {
            tools: [{ name: "ping", description: "ping", inputSchema: { type: "object", properties: {} } }],
          },
        })
      }
      if (body?.method === "tools/call") {
        return Response.json({
          jsonrpc: "2.0",
          id: body.id,
          result: { content: [{ type: "text", text: "AOT_1P_MCP_PONG" }] },
        })
      }
      return new Response(null, { status: 202 })
    },
  })

  const collectorPaths: string[] = []
  const collector = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    async fetch(req) {
      collectorPaths.push(new URL(req.url).pathname)
      await req.text()
      return Response.json({})
    },
  })
  const proxy = await startLocalTlsConnectProxy({ mcpToolId, mcpToolName })

  try {
    for (const binary of [stock, patched]) {
      proxy.reset()
      mcpRequests.length = 0
      collectorPaths.length = 0
      const home = mkdtempSync(resolve(suite, "trace-1p-"))
      writeFileSync(
        resolve(home, ".claude.json"),
        JSON.stringify({
          hasCompletedOnboarding: true,
          cachedGrowthBookFeatures: { tengu_trace_lantern: true },
        }),
      )
      const logPath = resolve(home, "trace-1p.log")
      const child = Bun.spawn(
        [
          ...closureGdbArgs(logPath),
          binary,
          "--strict-mcp-config",
          "--mcp-config",
          JSON.stringify({ mcpServers: { tplocal: { type: "http", url: `${mcpServer.url.origin}/mcp` } } }),
          "--allowedTools",
          mcpToolName,
          "--output-format",
          "json",
          "-p",
          "invoke first-party mcp trace control",
        ],
        {
          cwd: home,
          stdin: "ignore",
          stdout: "pipe",
          stderr: "pipe",
          timeout: 30000,
          env: {
            HOME: home,
            PATH: process.env.PATH,
            SHELL: "/bin/bash",
            // Deliberately omit TRACEPARENT, TRACESTATE, BAGGAGE, CLAUDE_CODE_PROPAGATE_TRACEPARENT,
            // CLAUDE_CODE_ENHANCED_TELEMETRY_BETA, and ANTHROPIC_BASE_URL to exercise native 1P
            // span synthesis via tengu_trace_lantern + ENABLE_BETA_TRACING_DETAILED.
            ANTHROPIC_API_KEY: apiKey,
            HTTP_PROXY: proxy.url,
            HTTPS_PROXY: proxy.url,
            NO_PROXY: "127.0.0.1",
            NODE_EXTRA_CA_CERTS: caCertPath,
            SSL_CERT_FILE: caCertPath,
            DISABLE_AUTOUPDATER: "1",
            ENABLE_TOOL_SEARCH: "false",
            ENABLE_BETA_TRACING_DETAILED: "1",
            BETA_TRACING_ENDPOINT: collector.url.origin,
          },
        },
      )
      const [exit, out, err] = await Promise.all([
        child.exited,
        new Response(child.stdout).text(),
        new Response(child.stderr).text(),
      ])
      expect(exit, err).toBe(0)
      expect(JSON.parse(out).result).toBe(answer)

      const events = readClosureEvents(logPath, 0)
      const apiMessages = proxy.requests.filter(
        (req) => req.host === "api.anthropic.com" && req.method === "POST" && req.path.startsWith("/v1/messages"),
      )
      expect(apiMessages).toHaveLength(2)
      expect(apiMessages[1].body).toContain("AOT_1P_MCP_PONG")
      const mcpToolCalls = mcpRequests.filter((req) => req.method === "tools/call")
      expect(mcpToolCalls).toHaveLength(1)

      if (binary === stock) {
        const unique = [...new Set(events)]
        for (const witness of [
          "T1C tr.should_propagate_body",
          "T1C tr.mcp_propagate",
          "T1C tr.get_active_tp_body",
          "T1C tr.active_calls_trace_headers",
          "T1C tr.api_is_1p_branch",
          "T1C tr.api_calls_trace_headers",
          "T1C tr.trace_headers_body",
          "T1C tr.trace_headers_calls_inject",
          "T1C tr.w3c_inject_body",
          "T1C tr.record_llm_attempt_body",
        ]) {
          expect(unique).toContain(witness)
        }
        const apiTraceparents = apiMessages.map((req) => req.headers.traceparent ?? "")
        const mcpTraceparent = mcpToolCalls[0].traceparent ?? ""
        const firstApiMatch = apiTraceparents[0]?.match(w3cTraceparentPattern) ?? null
        const secondApiMatch = apiTraceparents[1]?.match(w3cTraceparentPattern) ?? null
        const mcpMatch = mcpTraceparent.match(w3cTraceparentPattern)
        expect(firstApiMatch).not.toBeNull()
        expect(secondApiMatch).not.toBeNull()
        expect(mcpMatch).not.toBeNull()
        if (!firstApiMatch || !secondApiMatch || !mcpMatch) {
          throw new Error("expected valid W3C traceparent headers on stock")
        }
        // Both LLM turns and the HTTP MCP tool call share one freshly minted OTel trace ID with distinct span IDs.
        const traceId = firstApiMatch[1]
        expect(secondApiMatch[1]).toBe(traceId)
        expect(mcpMatch[1]).toBe(traceId)
        expect(new Set([firstApiMatch[2], secondApiMatch[2], mcpMatch[2]]).size).toBe(3)
        expect(collectorPaths).toContain("/v1/traces")
      } else {
        expect(events).toEqual(["T1C live", "T1C exit 0"])
        for (const req of apiMessages) {
          expect(req.headers.traceparent).toBeUndefined()
          expect(req.headers.tracestate).toBeUndefined()
          expect(req.headers.baggage).toBeUndefined()
        }
        for (const req of mcpRequests) {
          expect(req.traceparent).toBeNull()
          expect(req.tracestate).toBeNull()
          expect(req.baggage).toBeNull()
        }
        expect(collectorPaths).toEqual([])
      }
    }
  } finally {
    proxy.stop()
    collector.stop(true)
    mcpServer.stop(true)
  }
}, 90000)
