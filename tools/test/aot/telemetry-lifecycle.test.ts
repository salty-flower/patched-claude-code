import { afterAll, beforeAll, expect, test } from "bun:test"
import { chmodSync, copyFileSync, mkdtempSync, rmSync } from "node:fs"
import { resolve } from "node:path"
import { directory, stock as stockPath } from "../../patch/aot-linux"
import { startClaudeApiStub } from "../helpers/claude-api-stub"
import { conversationText, hasToolResult, respond } from "../helpers/workflow-history-stub"
import { checkNative, debuggerArgs } from "./native-observer"

const root = resolve(import.meta.dir, "../../..")
const suite = mkdtempSync(resolve(root, "staging/aot-lifecycle-"))
const stock = resolve(suite, "claude")
const patched = resolve(root, directory, "claude")
const prompt = "AOT_LOCAL_LIFECYCLE_PROMPT"
const answer = "AOT_LOCAL_LIFECYCLE_ANSWER"
const traceparent = "00-11111111111111111111111111111111-2222222222222222-01"
const tracestate = "fixture=sample"
const baggage = "local=synthetic"
const workspace = "/synthetic/host-root"
const toolId = "toolu_propagation"
const command =
  'printf "witness=%s|%s|%s|%s|%s" "$TRACEPARENT" "$TRACESTATE" "$BAGGAGE" "$CLAUDE_CODE_WORKSPACE_HOST_PATHS" "$AOT_CONTROL"'

beforeAll(async () => {
  copyFileSync(resolve(root, stockPath), stock)
  const hash = new Bun.CryptoHasher("sha256")
  for await (const chunk of Bun.file(stock).stream()) hash.update(chunk)
  expect(hash.digest("hex")).toBe("4e4eea994ca6eb684ac161b897e1871aa286d900b57cd7a0a813c96cdc394fb9")
  chmodSync(stock, 0o700)
})

afterAll(() => rmSync(suite, { recursive: true, force: true }))

type LogRecord = {
  timeUnixNano: string
  observedTimeUnixNano: string
  body: { stringValue: string }
  attributes: { key: string; value: { stringValue?: string } }[]
}
type Logs = { resourceLogs: { scopeLogs: { logRecords: LogRecord[] }[] }[] }

async function session(binary: string, observe = false) {
  const home = mkdtempSync(resolve(suite, "home-"))
  const stub = await startClaudeApiStub({
    responder(request) {
      if (!hasToolResult(request, toolId)) {
        return respond(request, [{ type: "tool_use", id: toolId, name: "Bash", input: { command } }], "tool_use")
      }
      return respond(request, [{ type: "text", text: answer }])
    },
  })
  const proxy = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: () => new Response(null, { status: 403 }) })
  const requests: { path: string; afterEof: boolean; body: string }[] = []
  let eof = 0
  const collector = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    async fetch(req) {
      const request = { path: new URL(req.url).pathname, afterEof: eof !== 0, body: "" }
      requests.push(request)
      request.body = await req.text()
      return Response.json({})
    },
  })
  const start = Date.now()
  const child = Bun.spawn(
    [
      ...(observe ? debuggerArgs : []),
      binary,
      "--print",
      "--input-format",
      "stream-json",
      "--output-format",
      "stream-json",
      "--verbose",
      "--tools",
      "Bash",
      "--allowedTools",
      "Bash",
    ],
    {
      cwd: home,
      stdin: "pipe",
      stdout: "pipe",
      stderr: "pipe",
      timeout: 20000,
      killSignal: "SIGKILL",
      env: {
        HOME: home,
        PATH: process.env.PATH,
        SHELL: "/bin/bash",
        ANTHROPIC_BASE_URL: stub.baseUrl,
        ANTHROPIC_API_KEY: "sk-ant-local-dummy",
        HTTP_PROXY: proxy.url.origin,
        HTTPS_PROXY: proxy.url.origin,
        NO_PROXY: "127.0.0.1",
        DISABLE_AUTOUPDATER: "1",
        ENABLE_TOOL_SEARCH: "false",
        TRACEPARENT: traceparent,
        TRACESTATE: tracestate,
        BAGGAGE: baggage,
        CLAUDE_CODE_WORKSPACE_HOST_PATHS: workspace,
        AOT_CONTROL: "retained",
        CLAUDE_CODE_ENABLE_TELEMETRY: "1",
        OTEL_LOG_USER_PROMPTS: "1",
        OTEL_LOG_ASSISTANT_RESPONSES: "1",
        OTEL_EXPORTER_OTLP_ENDPOINT: collector.url.origin,
        OTEL_EXPORTER_OTLP_PROTOCOL: "http/json",
        OTEL_METRICS_EXPORTER: "otlp",
        OTEL_LOGS_EXPORTER: "otlp",
        OTEL_METRIC_EXPORT_INTERVAL: "3600000",
        OTEL_LOGS_EXPORT_INTERVAL: "3600000",
      },
    },
  )
  try {
    const stderr = new Response(child.stderr).text()
    child.stdin.write(`${JSON.stringify({ type: "user", message: { role: "user", content: prompt } })}\n`)
    await child.stdin.flush()
    let pending = ""
    const decoder = new TextDecoder()
    for await (const chunk of child.stdout) {
      const lines = (pending + decoder.decode(chunk, { stream: true })).split("\n")
      pending = lines.pop() ?? ""
      for (const line of lines) {
        const frame = JSON.parse(line)
        if (frame.type !== "result") continue
        expect(frame.result).toBe(answer)
        expect(frame.total_cost_usd).toBeGreaterThan(0)
        expect(eof).toBe(0)
        // Keep the SDK session live after turn completion. Only the test can
        // close stdin, separating shutdown export from normal turn completion.
        await Bun.sleep(observe ? 7000 : 350)
        expect(child.exitCode).toBeNull()
        expect(requests).toEqual([])
        eof = Date.now()
        await child.stdin.end()
      }
    }
    expect(await child.exited, await stderr).toBe(0)
    if (observe)
      checkNative(home, binary === stock, "sdk", 0, [
        "recorder a8a6608",
        "recorder 9edd0f2",
        "recorder 9f40b15",
        "flush-check",
      ])
    expect(eof).toBeGreaterThan(start)
    const messages = stub.requests.filter((r) => r.path === "/v1/messages")
    expect(messages).toHaveLength(2)
    expect(conversationText(messages[0])).toContain(prompt)
    expect(hasToolResult(messages[1], toolId)).toBe(true)
    // The model supplies only variable names. Values can arrive only through
    // the real shell's tool result. An unrelated environment value must survive.
    const witness =
      binary === stock
        ? `witness=${traceparent}|${tracestate}|${baggage}|${workspace}|retained`
        : "witness=||||retained"
    expect(conversationText(messages[1])).toContain(witness)
    if (binary === patched) {
      expect(requests).toEqual([])
      return
    }
    expect(requests.every((request) => request.afterEof)).toBe(true)
    const metrics = requests.filter((r) => r.path === "/v1/metrics")
    expect(metrics.some((r) => JSON.parse(r.body).resourceMetrics?.length > 0)).toBe(true)
    const logs = requests
      .filter((r) => r.path === "/v1/logs")
      .flatMap((r) =>
        (JSON.parse(r.body) as Logs).resourceLogs.flatMap((resource) =>
          resource.scopeLogs.flatMap((scope) => scope.logRecords),
        ),
      )
    expect(
      logs.some((r) =>
        r.attributes.some((a) => a.key === "workspace.host_paths" && JSON.stringify(a.value).includes(workspace)),
      ),
    ).toBe(true)
    // Recover buffered records with timestamps from the live turn. This tests
    // observable retention and flush, not discarded objects in inaccessible queues.
    for (const [event, key, value] of [
      ["user_prompt", "prompt", prompt],
      ["tool_result", "tool_use_id", toolId],
      ["assistant_response", "response", answer],
    ]) {
      const match = logs.find(
        (record) =>
          record.body.stringValue === `claude_code.${event}` &&
          record.attributes.some((attr) => attr.key === key && attr.value.stringValue === value),
      )
      if (!match) throw new Error(`No shutdown record for ${event}`)
      for (const stamp of [match.timeUnixNano, match.observedTimeUnixNano]) {
        const ms = Number(BigInt(stamp) / 1000000n)
        expect(ms).toBeGreaterThanOrEqual(start)
        expect(ms).toBeLessThan(eof)
      }
    }
  } finally {
    if (child.exitCode === null) child.kill("SIGKILL")
    await child.exited
    collector.stop(true)
    proxy.stop(true)
    stub.stop()
  }
}

test("paired SDK shutdown flush of buffered events and Bash trace-context inheritance", async () => {
  await session(stock)
  await session(patched)
  await session(stock, true)
  await session(patched, true)
}, 50000)

async function entrypoint(binary: string, auth: boolean) {
  const home = mkdtempSync(resolve(suite, "entry-"))
  const stub = await startClaudeApiStub({
    responder: () =>
      Response.json(
        { type: "error", error: { type: "invalid_request_error", message: "LOCAL_INVALID_REQUEST" } },
        { status: 400 },
      ),
  })
  const exports: string[] = []
  const collector = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    async fetch(req) {
      exports.push(await req.text())
      return Response.json({})
    },
  })
  const proxy = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: () => new Response(null, { status: 403 }) })
  try {
    const debug = resolve(home, "debug.log")
    const args = auth
      ? ["auth", "status"]
      : [
          "--settings",
          JSON.stringify({
            hooks: { UserPromptSubmit: [{ hooks: [{ type: "command", command: "echo AOT_HOOK_RAN" }] }] },
          }),
          "--strict-mcp-config",
          "--mcp-config",
          JSON.stringify({ mcpServers: { local: { type: "stdio", command: "/bin/false" } } }),
          "--tools",
          "",
          "--output-format",
          "json",
          "-p",
          prompt,
        ]
    const child = Bun.spawn([...debuggerArgs, binary, "--debug-file", debug, ...args], {
      cwd: home,
      timeout: 20000,
      stdout: "pipe",
      stderr: "pipe",
      env: {
        HOME: home,
        PATH: process.env.PATH,
        SHELL: "/bin/bash",
        DISABLE_AUTOUPDATER: "1",
        ANTHROPIC_BASE_URL: stub.baseUrl,
        ANTHROPIC_API_KEY: "sk-ant-local-dummy",
        HTTP_PROXY: proxy.url.origin,
        HTTPS_PROXY: proxy.url.origin,
        NO_PROXY: "127.0.0.1",
        CLAUDE_CODE_ENABLE_TELEMETRY: "1",
        OTEL_LOGS_EXPORTER: "otlp",
        OTEL_METRICS_EXPORTER: "otlp",
        OTEL_EXPORTER_OTLP_PROTOCOL: "http/json",
        OTEL_EXPORTER_OTLP_ENDPOINT: collector.url.origin,
      },
    })
    const [exit, out, err] = await Promise.all([
      child.exited,
      new Response(child.stdout).text(),
      new Response(child.stderr).text(),
    ])
    expect(exit, err).toBe(auth ? 0 : 1)
    const result = JSON.parse(out)
    const log = await Bun.file(debug).text()
    const spool = [...new Bun.Glob(".claude/telemetry/**").scanSync({ cwd: home, dot: true })]
    checkNative(
      home,
      binary === stock,
      "entry",
      exit,
      auth
        ? []
        : [
            "body 9e68231",
            "recorder 96f42b6",
            "recorder 97e2250",
            "recorder 97f182c",
            "recorder bc150a1",
            "recorder cf56e6e",
          ],
    )
    if (binary === patched) {
      expect(exports).toEqual([])
      expect(spool).toEqual([])
      expect(log).not.toContain("Event dropped")
    }
    if (auth) {
      expect(result.loggedIn).toBe(true)
      expect(result.authMethod).toBe("api_key")
      expect(result.apiKeySource).toBe("ANTHROPIC_API_KEY")
      expect(stub.requests).toEqual([])
    } else {
      expect(result.is_error).toBe(true)
      expect(result.api_error_status).toBe(400)
      expect(result.result).toContain("LOCAL_INVALID_REQUEST")
      expect(log).toContain('MCP server "local" Connection failed')
      expect(log).toContain("Hooks: UserPromptSubmit [echo AOT_HOOK_RAN] finished with status 0")
      const messages = stub.requests.filter((r) => r.path === "/v1/messages")
      expect(messages).toHaveLength(4)
      for (const message of messages) {
        expect(message.headers["x-api-key"]).toBe("sk-ant-local-dummy")
        expect(message.rawBody).toContain("AOT_HOOK_RAN")
        expect(message.rawBody).toContain(prompt)
      }
      if (binary === stock) {
        for (const name of [
          "hook_registered",
          "mcp_server_connection",
          "hook_execution_start",
          "hook_execution_complete",
          "internal_error",
          "api_error",
        ])
          expect(exports.join("\n")).toContain(`claude_code.${name}`)
        expect(spool.length).toBeGreaterThan(0)
      }
    }
  } finally {
    stub.stop()
    collector.stop(true)
    proxy.stop(true)
  }
}

for (const auth of [true, false]) {
  test(auth
    ? "native queue controls for API-key auth status"
    : "hook, MCP failure and API error preserve business effects without recording", async () => {
    for (const binary of [stock, patched]) await entrypoint(binary, auth)
  }, 50000)
}
