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
      ...(observe ? debuggerArgs() : []),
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

async function entrypoint(binary: string, scenario: "status" | 400 | 401) {
  const auth = scenario === "status"
  const denied = scenario === 401
  const error = denied
    ? { type: "authentication_error", message: "LOCAL_AUTH_DENIED" }
    : { type: "invalid_request_error", message: "LOCAL_INVALID_REQUEST" }
  const home = mkdtempSync(resolve(suite, "entry-"))
  const stub = await startClaudeApiStub({
    responder: () => Response.json({ type: "error", error }, { status: denied ? 401 : 400 }),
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
    const child = Bun.spawn([...debuggerArgs(), binary, "--debug-file", debug, ...args], {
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
        ...(denied ? { CLAUDE_CODE_MAX_RETRIES: "1" } : {}),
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
            denied ? "recorder cf57057" : "recorder bc150a1",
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
      expect(result.api_error_status).toBe(scenario)
      expect(result.result).toContain(error.message)
      if (denied) expect(result.result).toContain("Failed to authenticate")
      expect(log).toContain('MCP server "local" Connection failed')
      expect(log).toContain("Hooks: UserPromptSubmit [echo AOT_HOOK_RAN] finished with status 0")
      const messages = stub.requests.filter((r) => r.path === "/v1/messages")
      expect(messages).toHaveLength(denied ? 2 : 4)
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
          denied ? "api_retries_exhausted" : "internal_error",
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

for (const scenario of ["status", 400, 401] as const) {
  test(scenario === "status"
    ? "native queue controls for API-key auth status"
    : `hook, MCP failure and HTTP ${scenario} preserve business effects without recording`, async () => {
    for (const binary of [stock, patched]) await entrypoint(binary, scenario)
  }, 50000)
}

// The early analytics queue is reachable even in workers that never start a batch processor.
const workers = [
  {
    args: ["--daemon-worker", "heartbeat"],
    exit: 0,
    message: "heartbeat worker started",
    witnesses: ["settings-builder", "feature-builder"],
  },
  {
    args: ["--daemon-worker", "remoteControl"],
    exit: 78,
    message: "worker kind 'remoteControl' is not available",
    witnesses: ["settings-builder", "feature-builder"],
  },
  { args: ["--bg-spare"], exit: 2, message: "missing claim sock path", witnesses: ["settings-builder"] },
  { args: ["--attach-serve"], exit: 1, message: "argument missing", witnesses: ["feature-builder"] },
  {
    args: ["--claude-in-chrome-mcp"],
    exit: 0,
    message: "Claude in Chrome",
    witnesses: ["settings-builder", "dispatch"],
  },
  {
    args: ["--chrome-native-host"],
    exit: 0,
    message: "Socket server listening for connections",
    witnesses: ["feature-builder"],
  },
]

async function workerRun(binary: string, worker: (typeof workers)[number]) {
  const home = mkdtempSync(resolve(suite, "worker-"))
  const mcp = worker.args[0] === "--claude-in-chrome-mcp"
  const heartbeat = worker.args[1] === "heartbeat"
  const input = resolve(home, "input")
  const init = {
    jsonrpc: "2.0",
    id: 101,
    method: "initialize",
    params: { protocolVersion: "2025-03-26", capabilities: {}, clientInfo: { name: "local", version: "1" } },
  }
  await Bun.write(input, mcp ? `${JSON.stringify(init)}\n` : heartbeat ? '{"config":{}}\n' : "")
  const requests: string[] = []
  const receiver = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch(req) {
      requests.push(req.url)
      return new Response(null, { status: 403 })
    },
  })
  const browserDir =
    worker.args[0] === "--chrome-native-host" ? mkdtempSync("/tmp/claude-mcp-browser-bridge-") : undefined
  try {
    const child = Bun.spawn([...debuggerArgs(), binary, ...worker.args], {
      cwd: home,
      stdin: Bun.file(input),
      stdout: "pipe",
      stderr: "pipe",
      timeout: 12000,
      killSignal: "SIGKILL",
      env: {
        HOME: home,
        PATH: process.env.PATH,
        SHELL: "/bin/bash",
        DISABLE_AUTOUPDATER: "1",
        USER: browserDir?.slice("/tmp/claude-mcp-browser-bridge-".length) ?? `fixture-${crypto.randomUUID()}`,
        ANTHROPIC_API_KEY: "sk-ant-local-dummy",
        ANTHROPIC_BASE_URL: receiver.url.origin,
        HTTP_PROXY: receiver.url.origin,
        HTTPS_PROXY: receiver.url.origin,
        NO_PROXY: "127.0.0.1",
        CLAUDE_CODE_ENABLE_TELEMETRY: "1",
        OTEL_LOGS_EXPORTER: "otlp",
        OTEL_METRICS_EXPORTER: "otlp",
        OTEL_EXPORTER_OTLP_PROTOCOL: "http/json",
        OTEL_EXPORTER_OTLP_ENDPOINT: receiver.url.origin,
      },
    })
    const stderr = new Response(child.stderr).text()
    let out = ""
    let terminated = false
    for await (const chunk of child.stdout) {
      out += Buffer.from(chunk).toString()
      if (heartbeat && !terminated && out.includes(worker.message)) {
        // Only signal the debugger's single direct inferior once the worker is ready.
        const children = await Bun.file(`/proc/${child.pid}/task/${child.pid}/children`).text()
        expect(children.trim()).toMatch(/^[1-9]\d+$/)
        process.kill(Number(children), "SIGTERM")
        terminated = true
      }
    }
    const err = await stderr
    const exit = await child.exited
    expect(exit, err).toBe(worker.exit)
    expect(terminated).toBe(heartbeat)
    expect(out + err).toContain(worker.message)
    if (mcp) {
      const frame = JSON.parse(out)
      expect(frame.id).toBe(init.id)
      expect(frame.result.protocolVersion).toBe(init.params.protocolVersion)
      expect(frame.result.capabilities.tools).toBeDefined()
    }
    checkNative(home, binary === stock, "worker", exit, worker.witnesses)
    if (binary === patched) {
      expect(requests).toEqual([])
      expect(out + err).not.toContain("Event dropped")
      expect([...new Bun.Glob(".claude/telemetry/**").scanSync({ cwd: home, dot: true })]).toEqual([])
    }
  } finally {
    receiver.stop(true)
    if (browserDir) rmSync(browserDir, { recursive: true, force: true })
  }
}

for (const worker of workers) {
  test(`early analytics queue on ${worker.args.join(" ")} startup and exit`, async () => {
    for (const binary of [stock, patched]) await workerRun(binary, worker)
  }, 30000)
}

test("async analytics on local logout and MCP list with and without a sink", async () => {
  const proxy = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: () => new Response(null, { status: 403 }) })
  try {
    for (const action of ["logout", "list", "pending"] as const) {
      for (const binary of [stock, patched]) {
        const home = mkdtempSync(resolve(suite, "transition-"))
        const credentials = resolve(home, ".claude/.credentials.json")
        await Bun.write(
          resolve(home, ".claude.json"),
          JSON.stringify({
            oauthAccount: { accountUuid: "fake", emailAddress: "test@example.invalid" },
          }),
        )
        await Bun.write(
          credentials,
          JSON.stringify({
            claudeAiOauth: {
              accessToken: "dummy",
              refreshToken: "dummy",
              expiresAt: Date.now() + 3600000,
              scopes: ["user:inference"],
            },
          }),
        )
        const logout = action === "logout"
        const args = logout ? ["auth", "logout"] : ["mcp", "list"]
        const child = Bun.spawn(
          [...debuggerArgs("native.log", action === "pending" ? "pending" : undefined), binary, ...args],
          {
            cwd: home,
            stdout: "pipe",
            stderr: "pipe",
            timeout: 15000,
            env: {
              PATH: process.env.PATH,
              HOME: home,
              SHELL: "/bin/bash",
              ANTHROPIC_BASE_URL: proxy.url.origin,
              HTTP_PROXY: proxy.url.origin,
              HTTPS_PROXY: proxy.url.origin,
              NO_PROXY: "127.0.0.1",
              DISABLE_AUTOUPDATER: "1",
              CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
            },
          },
        )
        const [exit, out, err] = await Promise.all([
          child.exited,
          new Response(child.stdout).text(),
          new Response(child.stderr).text(),
        ])
        expect(exit, err).toBe(0)
        expect(out).toContain(
          logout
            ? "Logged out on this computer, but Anthropic didn't confirm the login was revoked"
            : "No MCP servers configured",
        )
        expect(await Bun.file(credentials).exists()).toBe(!logout)
        checkNative(home, binary === stock, "transition", exit, [
          ...(logout
            ? ["argument a78976a", "argument a7897af"]
            : [
                "argument 94cfb1b",
                "argument 94cfb46",
                "argument 10c0b6dc",
                "argument 10c0b6f9",
                "argument 905e8a1",
                "argument 905e8c9",
              ]),
          ...(action === "pending"
            ? ["async no-sink", "argument 8f5ce2d", "append 8f5ce4e 0 1", "append 8f5ce4e 1 2"]
            : ["argument 8f5ce78"]),
        ])
      }
    }
  } finally {
    proxy.stop(true)
  }
}, 90000)
