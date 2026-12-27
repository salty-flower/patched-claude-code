import { afterAll, beforeAll, expect, test } from "bun:test"
import { chmodSync, copyFileSync, cpSync, mkdirSync, mkdtempSync, rmSync, symlinkSync } from "node:fs"
import { resolve } from "node:path"
import { Terminal } from "@xterm/headless"
import { directory, stock as stockPath } from "../../patch/aot-linux"
import { startClaudeApiStub } from "../helpers/claude-api-stub"
import { EventConditions } from "../helpers/event-conditions"
import { emptyPrompt } from "../helpers/pty-input"
import { conversationText, hasToolResult, respond } from "../helpers/workflow-history-stub"
import { checkNative, debuggerArgs } from "./native-observer"
import { whex } from "./target-symbols"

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
const frameTimingLog = "/synthetic/frame-timing.log"
const frameTimingSample = "1"
const toolId = "toolu_propagation"
const command =
  'printf "witness=%s|%s|%s|%s|%s|%s|%s" "$TRACEPARENT" "$TRACESTATE" "$BAGGAGE" "$CLAUDE_CODE_WORKSPACE_HOST_PATHS" "$CLAUDE_CODE_FRAME_TIMING_LOG" "$CLAUDE_CODE_FRAME_TIMING_SAMPLE_EVERY" "$AOT_CONTROL"'

beforeAll(async () => {
  copyFileSync(resolve(root, stockPath), stock)
  const hash = new Bun.CryptoHasher("sha256")
  for await (const chunk of Bun.file(stock).stream()) hash.update(chunk)
  expect(hash.digest("hex")).toBe("b4867406bbf4053e627d466a46dde08b509962e4f0cd240deefc08ed440617d5")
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
      ...(observe ? debuggerArgs("native.log", "analytics") : []),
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
        CLAUDE_CODE_FRAME_TIMING_LOG: frameTimingLog,
        CLAUDE_CODE_FRAME_TIMING_SAMPLE_EVERY: frameTimingSample,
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
      checkNative(
        home,
        binary === stock,
        "sdk",
        0,
        [
          `recorder ${whex("telemetry_recorder_1")}`,
          `recorder ${whex("telemetry_recorder_2")}`,
          `recorder ${whex("telemetry_recorder_3")}`,
          "flush-check",
          "wrapper-body",
          "sink-attached",
          "dispatch",
        ],
        [
          "attach-sink-entry",
          `wrapper-entry ${whex("telemetry_wrapper_caller_1")}`,
          `wrapper-entry ${whex("telemetry_wrapper_caller_2")}`,
          `wrapper-entry ${whex("telemetry_wrapper_caller_3")}`,
        ],
      )
    expect(eof).toBeGreaterThan(start)
    const messages = stub.requests.filter((r) => r.path === "/v1/messages")
    expect(messages).toHaveLength(2)
    expect(conversationText(messages[0])).toContain(prompt)
    expect(hasToolResult(messages[1], toolId)).toBe(true)
    // The model supplies only variable names. Values can arrive only through
    // the real shell's tool result. An unrelated environment value must survive.
    const witness =
      binary === stock
        ? `witness=${traceparent}|${tracestate}|${baggage}|${workspace}|${frameTimingLog}|${frameTimingSample}|retained`
        : "witness=||||||retained"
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
    const child = Bun.spawn([...debuggerArgs("native.log", "analytics"), binary, "--debug-file", debug, ...args], {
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
        ? ["wrapper-body", "sink-attached"]
        : [
            "wrapper-body",
            "sink-attached",
            `body ${whex("entry_body_1")}`,
            `recorder ${whex("entry_recorder_1")}`,
            `recorder ${whex("entry_recorder_2")}`,
            `recorder ${whex("entry_recorder_3")}`,
            denied ? `recorder ${whex("entry_denied_recorder")}` : `recorder ${whex("entry_allowed_recorder")}`,
            `recorder ${whex("entry_refusal_recorder")}`,
            `argument ${whex("feature_bad_builder")}`,
            `argument ${whex("feature_bad_second_probe")}`,
          ],
      auth
        ? ["attach-sink-entry"]
        : ["attach-sink-entry", ...(!denied ? [`wrapper-entry ${whex("entry_wrapper_caller")}`] : [])],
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
      // Invalid requests exhaust the default Opus fallback chain. Authentication failures stay on the first model.
      const models = denied ? ["claude-opus-5-6"] : ["claude-opus-5-6", "claude-opus-5-5", "claude-opus-5"]
      expect(messages.map((message) => JSON.parse(message.rawBody).model)).toEqual(
        models.flatMap((model) => Array(denied ? 2 : 4).fill(model)),
      )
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
        checkNative(
          home,
          binary === stock,
          "transition",
          exit,
          [
            "async-body",
            ...(action === "pending"
              ? [
                  "async no-sink",
                  `argument ${whex("analytics_async_allocation")}`,
                  `append ${whex("async_queue_caller")} 0 1`,
                  `append ${whex("async_queue_caller")} 1 2`,
                ]
              : ["sink-attached", `argument ${whex("analytics_async_dispatch")}`]),
          ],
          logout
            ? ["attach-sink-entry", `async-entry ${whex("logout_async_entry_caller")}`]
            : [
                "attach-sink-entry",
                `async-entry ${whex("mcp_list_async_entry_caller_1")}`,
                `async-entry ${whex("mcp_list_async_entry_caller_2")}`,
              ],
        )
      }
    }
  } finally {
    proxy.stop(true)
  }
}, 90000)

test("chokepoint controls for delegation, function-hook and resume analytics turns", async () => {
  const initialWitnesses = [
    "wrapper-body",
    "pending-allocation",
    "early-queue",
    "sink-attached",
    "dispatch",
    "feature-builder",
    "settings-builder",
    `argument ${whex("feature_bad_builder")}`,
    `argument ${whex("feature_bad_second_probe")}`,
    `recorder ${whex("privacy_delegated_recorder")}`,
    `recorder ${whex("telemetry_recorder_3")}`,
  ]
  const resumeWitnesses = [
    "wrapper-body",
    "pending-allocation",
    "early-queue",
    "sink-attached",
    "dispatch",
    "feature-builder",
    "settings-builder",
  ]

  const fnPlugin = resolve(suite, "open-fnhook")
  const brokenFnPlugin = resolve(suite, "open-broken-fnhook")
  await Bun.write(
    resolve(fnPlugin, ".claude-plugin/plugin.json"),
    JSON.stringify({ name: "open-fn-witness", version: "0.0.1", description: "Function hook witness" }),
  )
  await Bun.write(resolve(fnPlugin, "hooks/hooks.json"), JSON.stringify({ modules: ["./register.js"] }))
  await Bun.write(
    resolve(fnPlugin, "hooks/register.js"),
    `export function register(on) { on("prompt.compose", async () => {}) }`,
  )
  cpSync(fnPlugin, brokenFnPlugin, { recursive: true })
  await Bun.write(resolve(brokenFnPlugin, "hooks/register.js"), "export const wrongEntry = true")

  const workerPrompt = "AOT_OPEN_WORKER_PROMPT"
  const workerAnswer = "AOT_OPEN_WORKER_ANSWER"
  const stub = await startClaudeApiStub({
    text: answer,
    responder(request) {
      const worker = conversationText(request).includes(workerPrompt) && !conversationText(request).includes(prompt)
      if (!worker && !hasToolResult(request, "toolu_open_delegate")) {
        return respond(
          request,
          [
            {
              type: "tool_use",
              id: "toolu_open_delegate",
              name: "Agent",
              input: { subagent_type: "general-purpose", description: "local check", prompt: workerPrompt },
            },
          ],
          "tool_use",
        )
      }
      return respond(request, [{ type: "text", text: worker ? workerAnswer : answer }])
    },
  })
  const proxy = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: () => new Response(null, { status: 403 }) })
  const collectorRequests: string[] = []
  const collector = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    async fetch(req) {
      collectorRequests.push(new URL(req.url).pathname)
      await req.text()
      return Response.json({})
    },
  })
  try {
    for (const binary of [stock, patched]) {
      collectorRequests.length = 0
      const home = mkdtempSync(resolve(suite, "open-"))
      const env = {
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
        CLAUDE_CODE_ENABLE_TELEMETRY: "1",
        OTEL_EXPORTER_OTLP_ENDPOINT: collector.url.origin,
        OTEL_EXPORTER_OTLP_PROTOCOL: "http/json",
        OTEL_METRICS_EXPORTER: "otlp",
        OTEL_LOGS_EXPORTER: "otlp",
      }
      const debug1 = resolve(home, "debug-initial.log")
      const first = Bun.spawn(
        [
          ...debuggerArgs("native.log", "analytics"),
          binary,
          "--debug-file",
          debug1,
          "--plugin-dir",
          fnPlugin,
          "--plugin-dir",
          brokenFnPlugin,
          "--tools",
          "Agent",
          "--allowedTools",
          "Agent",
          "--effort",
          "high",
          "--output-format",
          "json",
          "-p",
          prompt,
        ],
        { cwd: home, stdout: "pipe", stderr: "pipe", timeout: 25000, env },
      )
      const [exit1, out1, err1] = await Promise.all([
        first.exited,
        new Response(first.stdout).text(),
        new Response(first.stderr).text(),
      ])
      expect(exit1, err1).toBe(0)
      const res1 = JSON.parse(out1)
      expect(res1.result).toBe(answer)
      checkNative(home, binary === stock, "open-initial", exit1, initialWitnesses, [
        "attach-sink-entry",
        `wrapper-entry ${whex("delegation_wrapper_caller_1")}`,
        `wrapper-entry ${whex("delegation_wrapper_caller_2")}`,
        `wrapper-entry ${whex("delegation_wrapper_caller_3")}`,
      ])

      const debug2 = resolve(home, "debug-resume.log")
      const second = Bun.spawn(
        [
          ...debuggerArgs("native.log", "analytics"),
          binary,
          "--debug-file",
          debug2,
          "--resume",
          res1.session_id,
          "--tools",
          "",
          "--output-format",
          "json",
          "-p",
          "AOT_OPEN_RESUME",
        ],
        { cwd: home, stdout: "pipe", stderr: "pipe", timeout: 25000, env },
      )
      const [exit2, out2, err2] = await Promise.all([
        second.exited,
        new Response(second.stdout).text(),
        new Response(second.stderr).text(),
      ])
      expect(exit2, err2).toBe(0)
      const res2 = JSON.parse(out2)
      expect(res2.session_id).toBe(res1.session_id)
      checkNative(home, binary === stock, "open-resume", exit2, resumeWitnesses, [
        "attach-sink-entry",
        `wrapper-entry ${whex("function_hook_wrapper_caller_1")}`,
        `wrapper-entry ${whex("function_hook_wrapper_caller_2")}`,
        `wrapper-entry ${whex("function_hook_wrapper_caller_3")}`,
      ])

      if (binary === patched) {
        expect(collectorRequests).toEqual([])
        expect(await Bun.file(debug1).text()).not.toContain("Event dropped")
        expect(await Bun.file(debug2).text()).not.toContain("Event dropped")
      } else {
        expect(collectorRequests.length).toBeGreaterThan(0)
      }
    }
  } finally {
    collector.stop(true)
    proxy.stop(true)
    stub.stop()
  }
}, 90000)

test("async analytics callers across mcp get, unknown command, rejected SDK URL and continue", async () => {
  const stub = await startClaudeApiStub({ text: answer })
  const proxy = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: () => new Response(null, { status: 403 }) })
  try {
    const cases = [
      {
        name: "mcp-get-sink",
        mode: undefined,
        args: ["mcp", "get", "absent"],
        exit: 1,
        output: 'No MCP server named "absent"',
        witnesses: ["async-body", "sink-attached", `argument ${whex("analytics_async_dispatch")}`],
        tier2: [
          "attach-sink-entry",
          `async-entry ${whex("async_caller_mcp_get")}`,
          `async-entry ${whex("async_caller_unknown_command")}`,
        ],
      },
      {
        name: "mcp-get-pending",
        mode: "pending" as const,
        args: ["mcp", "get", "absent"],
        exit: 1,
        output: 'No MCP server named "absent"',
        witnesses: [
          "async-body",
          "async no-sink",
          `argument ${whex("analytics_async_allocation")}`,
          `append ${whex("async_queue_caller")} 0 1`,
          `append ${whex("async_queue_caller")} 1 2`,
        ],
        tier2: [
          "attach-sink-entry",
          `async-entry ${whex("async_caller_mcp_get")}`,
          `async-entry ${whex("async_caller_unknown_command")}`,
        ],
      },
      {
        name: "unknown-command",
        mode: undefined,
        args: ["plugni"],
        exit: 1,
        output: 'unknown command "plugni"',
        witnesses: ["async-body", "sink-attached", `argument ${whex("analytics_async_dispatch")}`],
        tier2: ["attach-sink-entry", `async-entry ${whex("async_caller_rejected_sdk_url")}`],
      },
      {
        name: "sdk-url-rejected",
        mode: undefined,
        args: [
          "--print",
          "--input-format",
          "stream-json",
          "--output-format",
          "stream-json",
          "--sdk-url",
          "ws://example.invalid/sdk",
        ],
        exit: 1,
        output: "sdk-url",
        witnesses: ["async-body", "sink-attached", `argument ${whex("analytics_async_dispatch")}`],
        tier2: ["attach-sink-entry", `async-entry ${whex("async_caller_continue")}`],
      },
    ]
    for (const item of cases) {
      for (const binary of [stock, patched]) {
        const home = mkdtempSync(resolve(suite, `async-${item.name}-`))
        const child = Bun.spawn([...debuggerArgs("native.log", item.mode), binary, ...item.args], {
          cwd: home,
          stdin: "ignore",
          stdout: "pipe",
          stderr: "pipe",
          timeout: 15000,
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
            CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
          },
        })
        const [exit, out, err] = await Promise.all([
          child.exited,
          new Response(child.stdout).text(),
          new Response(child.stderr).text(),
        ])
        expect(exit, err).toBe(item.exit)
        expect((out + err).toLowerCase()).toContain(item.output.toLowerCase())
        checkNative(home, binary === stock, "transition", exit, item.witnesses, item.tier2)
        if (binary === patched) expect(out + err).not.toContain("Event dropped")
      }
    }

    for (const binary of [stock, patched]) {
      const home = mkdtempSync(resolve(suite, "continue-"))
      const env = {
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
        CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
      }
      for (const [step, tier2] of [
        [
          "empty",
          [
            "attach-sink-entry",
            `wrapper-entry ${whex("async_caller_wrapper_empty")}`,
            `wrapper-entry ${whex("async_caller_wrapper_seeded")}`,
          ],
        ],
        ["seeded", ["attach-sink-entry", `wrapper-entry ${whex("async_caller_wrapper_empty")}`]],
      ] as const) {
        const debug = resolve(home, `debug-${step}.log`)
        const child = Bun.spawn(
          [
            ...debuggerArgs("native.log", "analytics"),
            binary,
            "--debug-file",
            debug,
            "--continue",
            "--tools",
            "",
            "--output-format",
            "json",
            "-p",
            `continue-${step}`,
          ],
          { cwd: home, stdin: "ignore", stdout: "pipe", stderr: "pipe", timeout: 20000, env },
        )
        const [exit, out, err] = await Promise.all([
          child.exited,
          new Response(child.stdout).text(),
          new Response(child.stderr).text(),
        ])
        expect(exit, err).toBe(0)
        expect(JSON.parse(out).result).toBe(answer)
        checkNative(
          home,
          binary === stock,
          "transition",
          exit,
          ["wrapper-body", "sink-attached", "dispatch"],
          [...tier2],
        )
        if (binary === patched) expect(await Bun.file(debug).text()).not.toContain("Event dropped")
      }
    }
  } finally {
    proxy.stop(true)
    stub.stop()
  }
}, 90000)

test("inline pending queue controls for untrusted project permission modes and plugin hooks", async () => {
  const hookPlugin = resolve(suite, "inline-cmd-hook")
  mkdirSync(resolve(hookPlugin, ".claude-plugin"), { recursive: true })
  mkdirSync(resolve(hookPlugin, "hooks"), { recursive: true })
  await Bun.write(
    resolve(hookPlugin, ".claude-plugin/plugin.json"),
    JSON.stringify({ name: "inline-cmd-hook", version: "0.0.1", description: "Command hook witness" }),
  )
  await Bun.write(
    resolve(hookPlugin, "hooks/hooks.json"),
    JSON.stringify({
      hooks: { UserPromptSubmit: [{ hooks: [{ type: "command", command: "echo AOT_INLINE_PLUGIN_HOOK" }] }] },
    }),
  )
  const malformedPlugin = resolve(suite, "inline-malformed-plugin")
  mkdirSync(resolve(malformedPlugin, ".claude-plugin"), { recursive: true })
  await Bun.write(resolve(malformedPlugin, ".claude-plugin/plugin.json"), "{ invalid json")

  const stub = await startClaudeApiStub({ text: answer })
  const proxy = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: () => new Response(null, { status: 403 }) })
  try {
    for (const defaultMode of ["bypassPermissions", "auto"] as const) {
      for (const binary of [stock, patched]) {
        const home = mkdtempSync(resolve(suite, `inline-${defaultMode}-`))
        const project = resolve(home, "project")
        mkdirSync(resolve(project, ".claude"), { recursive: true })
        await Bun.write(resolve(project, ".claude/settings.json"), JSON.stringify({ permissions: { defaultMode } }))
        const debug = resolve(project, "debug.log")
        const withPlugins = defaultMode === "bypassPermissions"
        const child = Bun.spawn(
          [
            ...debuggerArgs("native.log", "pending"),
            binary,
            "--debug-file",
            debug,
            ...(withPlugins ? ["--plugin-dir", hookPlugin, "--plugin-dir", malformedPlugin] : []),
            "--tools",
            "",
            "--output-format",
            "json",
            "-p",
            prompt,
          ],
          {
            cwd: project,
            stdin: "ignore",
            stdout: "pipe",
            stderr: "pipe",
            timeout: 20000,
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
        expect(JSON.parse(out).result).toBe(answer)
        const lastMessage = stub.requests.filter((r) => r.path === "/v1/messages").at(-1)
        expect(lastMessage?.rawBody).toContain(prompt)
        if (withPlugins) expect(lastMessage?.rawBody).toContain("AOT_INLINE_PLUGIN_HOOK")
        checkNative(
          project,
          binary === stock,
          "transition",
          exit,
          withPlugins
            ? [
                "sink-attached",
                `inline-had-sink ${whex("inline_nosink_2")}`,
                `append ${whex("inline_queue_caller_1")} 0 1`,
                `inline-had-sink ${whex("inline_nosink_5")}`,
                `append ${whex("inline_queue_caller_2")} 1 2`,
                `inline-had-sink ${whex("inline_nosink_3")}`,
                `append ${whex("inline_queue_caller_3")} 2 3`,
                `inline-had-sink ${whex("inline_nosink_4")}`,
                `append ${whex("inline_queue_caller_4")} 3 4`,
              ]
            : [
                "sink-attached",
                `inline-had-sink ${whex("inline_nosink_1")}`,
                `append ${whex("inline_queue_caller_5")} 0 1`,
              ],
          withPlugins
            ? [
                "attach-sink-entry",
                `inline-null-sink ${whex("inline_nosink_2")}`,
                `queue-entry ${whex("inline_queue_caller_1")}`,
                `inline-null-sink ${whex("inline_nosink_5")}`,
                `queue-entry ${whex("inline_queue_caller_2")}`,
                `inline-null-sink ${whex("inline_nosink_3")}`,
                `queue-entry ${whex("inline_queue_caller_3")}`,
                `inline-null-sink ${whex("inline_nosink_4")}`,
                `queue-entry ${whex("inline_queue_caller_4")}`,
              ]
            : [
                "attach-sink-entry",
                `inline-null-sink ${whex("inline_nosink_1")}`,
                `queue-entry ${whex("inline_queue_caller_5")}`,
              ],
        )
        if (binary === patched) expect(await Bun.file(debug).text()).not.toContain("Event dropped")
      }
    }
  } finally {
    proxy.stop(true)
    stub.stop()
  }
}, 90000)

test("direct recorder controls for API refusal, skipped plugins, beta tracing prompt/tool and PTY logout", async () => {
  const proxy = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: () => new Response(null, { status: 403 }) })
  const exports: string[] = []
  const collector = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    async fetch(req) {
      exports.push(await req.text())
      return Response.json({})
    },
  })
  const refusalStub = await startClaudeApiStub({
    responder: (req) => respond(req, [], "refusal"),
  })
  const okStub = await startClaudeApiStub({ text: answer })
  const ptyRoot = mkdtempSync("/tmp/aot-pty-logout-")
  const ptyStock = resolve(ptyRoot, "claude")
  copyFileSync(stock, ptyStock)
  chmodSync(ptyStock, 0o700)
  try {
    const otelEnv = (home: string, baseUrl: string) => ({
      HOME: home,
      PATH: process.env.PATH,
      SHELL: "/bin/bash",
      ANTHROPIC_BASE_URL: baseUrl,
      ANTHROPIC_API_KEY: "sk-ant-local-dummy",
      HTTP_PROXY: proxy.url.origin,
      HTTPS_PROXY: proxy.url.origin,
      NO_PROXY: "127.0.0.1",
      DISABLE_AUTOUPDATER: "1",
      ENABLE_TOOL_SEARCH: "false",
      CLAUDE_CODE_ENABLE_TELEMETRY: "1",
      OTEL_EXPORTER_OTLP_ENDPOINT: collector.url.origin,
      OTEL_EXPORTER_OTLP_PROTOCOL: "http/json",
      OTEL_METRICS_EXPORTER: "otlp",
      OTEL_LOGS_EXPORTER: "otlp",
    })

    // 1. Streaming stop_reason: "refusal" recorder and refusal wrapper callers.
    for (const binary of [stock, patched]) {
      exports.length = 0
      const home = mkdtempSync(resolve(suite, "refusal-"))
      const debug = resolve(home, "debug.log")
      const child = Bun.spawn(
        [
          ...debuggerArgs("native.log", "analytics"),
          binary,
          "--debug-file",
          debug,
          "--tools",
          "",
          "--output-format",
          "json",
          "-p",
          prompt,
        ],
        {
          cwd: home,
          stdin: "ignore",
          stdout: "pipe",
          stderr: "pipe",
          timeout: 20000,
          env: otelEnv(home, refusalStub.baseUrl),
        },
      )
      const [exit, out, err] = await Promise.all([
        child.exited,
        new Response(child.stdout).text(),
        new Response(child.stderr).text(),
      ])
      expect(exit, err).toBe(1)
      expect(JSON.parse(out)).toMatchObject({ stop_reason: "refusal", safety_stops: 2 })
      checkNative(
        home,
        binary === stock,
        "refusal",
        exit,
        [
          `argument ${whex("refusal_streaming_site")}`,
          `argument ${whex("refusal_wrapper_builder")}`,
          `argument ${whex("refusal_streaming_recorder")}`,
          `recorder ${whex("refusal_streaming_recorder", 5)}`,
          "wrapper-body",
          "sink-attached",
        ],
        ["attach-sink-entry", `wrapper-entry ${whex("refusal_wrapper_caller")}`],
      )
      if (binary === stock) {
        expect(exports.join("\n")).toContain("claude_code.api_refusal")
      } else {
        expect(exports).toEqual([])
        expect(await Bun.file(debug).text()).not.toContain("Event dropped")
      }
    }

    // 2. Direct body plugin_skipped, second hook_registered, and beta tracing system_prompt + tool.
    const cmdHookPlugin = resolve(suite, "beta-cmd-hook")
    mkdirSync(resolve(cmdHookPlugin, ".claude-plugin"), { recursive: true })
    mkdirSync(resolve(cmdHookPlugin, "hooks"), { recursive: true })
    await Bun.write(
      resolve(cmdHookPlugin, ".claude-plugin/plugin.json"),
      JSON.stringify({ name: "beta-cmd-hook", version: "0.0.1", description: "Plugin hook witness" }),
    )
    await Bun.write(
      resolve(cmdHookPlugin, "hooks/hooks.json"),
      JSON.stringify({
        hooks: { UserPromptSubmit: [{ hooks: [{ type: "command", command: "echo AOT_BETA_HOOK_OK" }] }] },
      }),
    )
    for (const binary of [stock, patched]) {
      exports.length = 0
      const home = mkdtempSync(resolve(suite, "beta-"))
      await Bun.write(
        resolve(home, ".claude.json"),
        JSON.stringify({ cachedGrowthBookFeatures: { tengu_trace_lantern: true } }),
      )
      const debug = resolve(home, "debug.log")
      const child = Bun.spawn(
        [
          ...debuggerArgs("native.log", "analytics"),
          binary,
          "--debug-file",
          debug,
          "--plugin-dir",
          cmdHookPlugin,
          "--settings",
          JSON.stringify({
            enabledPlugins: {
              "missing-plugin@missing-market": true,
              "disabled-plugin@missing-market": false,
            },
          }),
          "--tools",
          "Bash",
          "--output-format",
          "json",
          "-p",
          prompt,
        ],
        {
          cwd: home,
          stdin: "ignore",
          stdout: "pipe",
          stderr: "pipe",
          timeout: 20000,
          env: {
            ...otelEnv(home, okStub.baseUrl),
            ENABLE_BETA_TRACING_DETAILED: "1",
            BETA_TRACING_ENDPOINT: collector.url.origin,
            OTEL_LOG_USER_PROMPTS: "1",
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
      checkNative(home, binary === stock, "beta-tracing", exit, [
        `argument ${whex("plugin_skipped_builder")}`,
        `argument ${whex("plugin_skipped_body")}`,
        `body ${whex("plugin_skipped_body", 5)}`,
        `argument ${whex("hook_registered_second_site")}`,
        `body ${whex("hook_registered_second_site", 5)}`,
        `argument ${whex("beta_tracing_builder")}`,
        `argument ${whex("beta_tracing_system_prompt")}`,
        `recorder ${whex("beta_tracing_system_prompt", 5)}`,
        `argument ${whex("beta_tracing_tool")}`,
        `body ${whex("beta_tracing_tool", 5)}`,
        `constructor ${whex("provider_constructor_caller_1")}`,
        `constructor ${whex("provider_constructor_caller_2")}`,
      ])
      if (binary === stock) {
        const payload = exports.join("\n")
        for (const event of ["plugin_skipped", "hook_registered", "system_prompt", "tool"]) {
          expect(payload).toContain(`claude_code.${event}`)
        }
      } else {
        expect(exports).toEqual([])
        expect(await Bun.file(debug).text()).not.toContain("Event dropped")
      }
    }

    // 3. Interactive PTY Shift+Tab mode cycle + /logout under wrapper-wide pty-analytics observation.
    for (const binary of [ptyStock, patched]) {
      exports.length = 0
      const home = mkdtempSync(resolve(ptyRoot, "home-"))
      mkdirSync(resolve(home, ".claude"), { recursive: true })
      await Bun.write(
        resolve(home, ".claude.json"),
        JSON.stringify({
          hasCompletedOnboarding: true,
          lastOnboardingVersion: "2.1.358",
          theme: "dark",
          oauthAccount: { accountUuid: "fake", emailAddress: "test@example.invalid" },
          projects: { [home]: { hasTrustDialogAccepted: true } },
        }),
      )
      const credentials = resolve(home, ".claude/.credentials.json")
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
      const cond = new EventConditions()
      const terminal = new Terminal({ allowProposedApi: true, cols: 100, rows: 32 })
      const row = (n: number) =>
        terminal.buffer.active.getLine(n)?.translateToString(true).replaceAll("\u00a0", " ") ?? ""
      const screen = () => Array.from({ length: 32 }, (_, i) => row(terminal.buffer.active.viewportY + i)).join("\n")
      const line = () => row(terminal.buffer.active.baseY + terminal.buffer.active.cursorY)
      const pty = new Bun.Terminal({
        cols: 100,
        rows: 32,
        data(_, bytes) {
          terminal.write(bytes, () => cond.notify())
        },
      })
      const child = Bun.spawn(
        [...debuggerArgs("native.log", "pty-analytics"), binary, "--setting-sources", "user", "--strict-mcp-config"],
        {
          terminal: pty,
          cwd: home,
          timeout: 25000,
          killSignal: "SIGKILL",
          env: {
            HOME: home,
            PATH: process.env.PATH,
            SHELL: "/bin/bash",
            TERM: "xterm-256color",
            ANTHROPIC_BASE_URL: okStub.baseUrl,
            HTTP_PROXY: proxy.url.origin,
            HTTPS_PROXY: proxy.url.origin,
            NO_PROXY: "127.0.0.1",
            DISABLE_AUTOUPDATER: "1",
            CLAUDE_CODE_ENABLE_TELEMETRY: "1",
            OTEL_EXPORTER_OTLP_ENDPOINT: collector.url.origin,
            OTEL_EXPORTER_OTLP_PROTOCOL: "http/json",
            OTEL_METRICS_EXPORTER: "otlp",
            OTEL_LOGS_EXPORTER: "otlp",
          },
        },
      )
      try {
        await cond.waitFor(() => emptyPrompt(line()), "interactive prompt")
        pty.write("\x1b[Z")
        await cond.waitFor(
          () => screen().includes("manual mode on") || screen().includes("accept edits on"),
          "Shift+Tab permission mode cycle",
        )
        pty.write("/logout")
        await cond.waitFor(() => line().includes("/logout"), "typed /logout")
        pty.write("\r")
        const exit = await child.exited
        expect(exit).toBe(0)
        expect(await Bun.file(credentials).exists()).toBe(false)
        checkNative(
          home,
          binary === ptyStock,
          "pty-logout",
          exit,
          [
            "wrapper-body",
            "sink-attached",
            "dispatch",
            `argument ${whex("mention_parse_builder")}`,
            `argument ${whex("mention_first_probe")}`,
            `recorder ${whex("mention_first_probe", 5)}`,
            `argument ${whex("logout_slash_builder")}`,
            `argument ${whex("logout_slash_second_probe")}`,
            `argument ${whex("auth_builder")}`,
            `argument ${whex("auth_second_probe")}`,
            `recorder ${whex("auth_second_probe", 5)}`,
          ],
          [
            "attach-sink-entry",
            `queue-entry ${whex("queue_caller_logout")}`,
            `wrapper-entry ${whex("wrapper_caller_logout_1")}`,
            `wrapper-entry ${whex("wrapper_caller_logout_2")}`,
          ],
        )
        if (binary === ptyStock) {
          const payload = exports.join("\n")
          expect(payload).toContain("claude_code.permission_mode_changed")
          expect(payload).toContain("claude_code.auth")
        } else {
          expect(exports).toEqual([])
        }
      } finally {
        pty.close()
      }
    }
  } finally {
    rmSync(ptyRoot, { recursive: true, force: true })
    okStub.stop()
    refusalStub.stop()
    collector.stop(true)
    proxy.stop(true)
  }
}, 120000)

test("non-streaming refusal fallback, at_mention, inline raw API body recorders and outbound traceparent helpers", async () => {
  const proxy = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: () => new Response(null, { status: 403 }) })
  const exports: string[] = []
  const collector = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    async fetch(req) {
      exports.push(await req.text())
      return Response.json({})
    },
  })
  const nonStreamRefusalStub = await startClaudeApiStub({
    responder(req) {
      const body = JSON.parse(req.rawBody)
      if (body.stream) {
        return new Response("", {
          status: 200,
          headers: { "content-type": "text/event-stream", "request-id": "req_empty_sse" },
        })
      }
      return Response.json(
        {
          id: "msg_nonstream_refusal",
          type: "message",
          role: "assistant",
          model: body.model ?? "claude-sonnet-4-6",
          content: [],
          stop_reason: "refusal",
          stop_sequence: null,
          usage: { input_tokens: 12, output_tokens: 1 },
        },
        { headers: { "request-id": "req_nonstream_refusal" } },
      )
    },
  })
  const okStub = await startClaudeApiStub({ text: answer })
  const mcpTraceparents: (string | null)[] = []
  const mcpStub = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    async fetch(req) {
      mcpTraceparents.push(req.headers.get("traceparent"))
      const body = req.method === "POST" ? await req.json().catch(() => null) : null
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
          result: { content: [{ type: "text", text: "AOT_MCP_PONG" }] },
        })
      }
      return new Response(null, { status: 202 })
    },
  })
  const mcpToolStub = await startClaudeApiStub({
    responder(req) {
      if (!hasToolResult(req, "toolu_mcp_ping")) {
        return respond(
          req,
          [{ type: "tool_use", id: "toolu_mcp_ping", name: "mcp__tplocal__ping", input: {} }],
          "tool_use",
        )
      }
      return respond(req, [{ type: "text", text: answer }])
    },
  })
  try {
    const baseOtelEnv = (home: string, baseUrl: string) => ({
      HOME: home,
      PATH: process.env.PATH,
      SHELL: "/bin/bash",
      ANTHROPIC_BASE_URL: baseUrl,
      ANTHROPIC_API_KEY: "sk-ant-local-dummy",
      HTTP_PROXY: proxy.url.origin,
      HTTPS_PROXY: proxy.url.origin,
      NO_PROXY: "127.0.0.1",
      DISABLE_AUTOUPDATER: "1",
      ENABLE_TOOL_SEARCH: "false",
      CLAUDE_CODE_ENABLE_TELEMETRY: "1",
      OTEL_EXPORTER_OTLP_ENDPOINT: collector.url.origin,
      OTEL_EXPORTER_OTLP_PROTOCOL: "http/json",
      OTEL_METRICS_EXPORTER: "otlp",
      OTEL_LOGS_EXPORTER: "otlp",
    })

    // 1. Non-streaming stop_reason: "refusal" fallback under wrapper-wide $analytics.
    for (const binary of [stock, patched]) {
      exports.length = 0
      const home = mkdtempSync(resolve(suite, "nonstream-refusal-"))
      const debug = resolve(home, "debug.log")
      const child = Bun.spawn(
        [
          ...debuggerArgs("native.log", "analytics"),
          binary,
          "--debug-file",
          debug,
          "--tools",
          "",
          "--output-format",
          "json",
          "-p",
          prompt,
        ],
        {
          cwd: home,
          stdin: "ignore",
          stdout: "pipe",
          stderr: "pipe",
          timeout: 25000,
          env: baseOtelEnv(home, nonStreamRefusalStub.baseUrl),
        },
      )
      const [exit, out, err] = await Promise.all([
        child.exited,
        new Response(child.stdout).text(),
        new Response(child.stderr).text(),
      ])
      expect(exit, err).toBe(1)
      expect(JSON.parse(out)).toMatchObject({ stop_reason: "refusal", safety_stops: 2 })
      expect(await Bun.file(resolve(home, "native.log")).text()).toContain("local refusal counter fallback")
      checkNative(
        home,
        binary === stock,
        "nonstream-refusal",
        exit,
        [
          "wrapper-body",
          "sink-attached",
          `argument ${whex("refusal_nonstreaming_builder")}`,
          `argument ${whex("refusal_nonstreaming_payload_store")}`,
          `argument ${whex("refusal_nonstreaming_recorder")}`,
          `recorder ${whex("refusal_streaming_recorder", 5)}`,
        ],
        [
          "attach-sink-entry",
          `queue-entry ${whex("nonstreaming_refusal_queue_caller")}`,
          `wrapper-entry ${whex("nonstreaming_refusal_wrapper_caller")}`,
        ],
      )
      if (binary === stock) {
        expect(exports.join("\n")).toContain("claude_code.api_refusal")
      } else {
        expect(exports).toEqual([])
        expect(await Bun.file(debug).text()).not.toContain("Event dropped")
      }
    }

    // 2. @mention and inline OTEL_LOG_RAW_API_BODIES=true under wrapper-wide $analytics.
    const mentionCanary = "AOT_MENTIONED_FILE_CANARY"
    for (const binary of [stock, patched]) {
      exports.length = 0
      const beforeReqs = okStub.requests.length
      const home = mkdtempSync(resolve(suite, "mention-raw-"))
      await Bun.write(resolve(home, "sample.txt"), `${mentionCanary}\n`)
      const debug = resolve(home, "debug.log")
      const child = Bun.spawn(
        [
          ...debuggerArgs("native.log", "analytics"),
          binary,
          "--debug-file",
          debug,
          "--tools",
          "",
          "--output-format",
          "json",
          "-p",
          "inspect @sample.txt",
        ],
        {
          cwd: home,
          stdin: "ignore",
          stdout: "pipe",
          stderr: "pipe",
          timeout: 25000,
          env: {
            ...baseOtelEnv(home, okStub.baseUrl),
            OTEL_LOG_RAW_API_BODIES: "true",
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
      const turnMessages = okStub.requests.slice(beforeReqs).filter((r) => r.path === "/v1/messages")
      expect(turnMessages).toHaveLength(1)
      expect(turnMessages[0].rawBody).toContain(mentionCanary)
      checkNative(
        home,
        binary === stock,
        "mention-raw",
        exit,
        [
          "wrapper-body",
          "sink-attached",
          `argument ${whex("mention_second_probe")}`,
          `argument ${whex("mention_third_probe")}`,
          `recorder ${whex("mention_third_probe", 5)}`,
          `argument ${whex("raw_api_bodies_inline")}`,
          `recorder ${whex("raw_api_bodies_inline", 5)}`,
        ],
        [
          "attach-sink-entry",
          `wrapper-entry ${whex("mention_wrapper_caller_1")}`,
          `wrapper-entry ${whex("mention_wrapper_caller_2")}`,
          `wrapper-entry ${whex("mention_wrapper_caller_3")}`,
        ],
      )
      if (binary === stock) {
        const payload = exports.join("\n")
        expect(payload).toContain("claude_code.at_mention")
        expect(payload).toContain(mentionCanary)
      } else {
        expect(exports).toEqual([])
        expect(await Bun.file(debug).text()).not.toContain("Event dropped")
      }
    }

    // 3. Outbound W3C traceparent helpers across loopback HTTP MCP tool execution.
    for (const binary of [stock, patched]) {
      exports.length = 0
      mcpTraceparents.length = 0
      const beforeReqs = mcpToolStub.requests.length
      const home = mkdtempSync(resolve(suite, "mcp-traceparent-"))
      await Bun.write(
        resolve(home, ".claude.json"),
        JSON.stringify({ cachedGrowthBookFeatures: { tengu_trace_lantern: true, enhanced_telemetry_beta: true } }),
      )
      const debug = resolve(home, "debug.log")
      const child = Bun.spawn(
        [
          ...debuggerArgs("native.log"),
          binary,
          "--debug-file",
          debug,
          "--strict-mcp-config",
          "--mcp-config",
          JSON.stringify({ mcpServers: { tplocal: { type: "http", url: `${mcpStub.url.origin}/mcp` } } }),
          "--allowedTools",
          "mcp__tplocal__ping",
          "--output-format",
          "json",
          "-p",
          "call ping",
        ],
        {
          cwd: home,
          stdin: "ignore",
          stdout: "pipe",
          stderr: "pipe",
          timeout: 25000,
          env: {
            ...baseOtelEnv(home, mcpToolStub.baseUrl),
            CLAUDE_CODE_ENHANCED_TELEMETRY_BETA: "1",
            ENABLE_BETA_TRACING_DETAILED: "1",
            BETA_TRACING_ENDPOINT: collector.url.origin,
            OTEL_TRACES_EXPORTER: "otlp",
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
      const turnMessages = mcpToolStub.requests.slice(beforeReqs).filter((r) => r.path === "/v1/messages")
      expect(turnMessages).toHaveLength(2)
      expect(conversationText(turnMessages[1])).toContain("AOT_MCP_PONG")
      expect(mcpTraceparents.length).toBeGreaterThanOrEqual(4)
      if (binary === patched) {
        expect(mcpTraceparents.every((h) => h === null)).toBe(true)
        expect(turnMessages.every((m) => m.headers.traceparent === undefined)).toBe(true)
        expect(exports).toEqual([])
        expect(await Bun.file(debug).text()).not.toContain("Event dropped")
      }
      checkNative(home, binary === stock, "mcp-traceparent", exit, [
        `argument ${whex("trace_mcp_caller")}`,
        `argument ${whex("trace_mcp_helper")}`,
      ])
    }
  } finally {
    mcpToolStub.stop()
    mcpStub.stop(true)
    okStub.stop()
    nonStreamRefusalStub.stop()
    collector.stop(true)
    proxy.stop(true)
  }
}, 120000)

test("async MCP config mutations and duplicate-plugin inline pending queue controls", async () => {
  const stub = await startClaudeApiStub({ text: answer })
  const proxy = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: () => new Response(null, { status: 403 }) })
  try {
    // 1. Async choke-point controls across mcp add, add-json, remove and reset-project-choices.
    const steps = [
      {
        name: "add",
        args: ["mcp", "add", "srv1", "--", "/bin/true"],
        output: "Added stdio MCP server srv1",
        witnesses: [
          "async-body",
          "async no-sink",
          `argument ${whex("analytics_async_allocation")}`,
          `append ${whex("async_queue_caller")} 0 1`,
        ],
        tier2: ["attach-sink-entry", `async-entry ${whex("async_mcp_add_caller")}`],
      },
      {
        name: "add-json",
        args: ["mcp", "add-json", "srv2", '{"type":"stdio","command":"/bin/true"}'],
        output: "Added stdio MCP server srv2",
        witnesses: [
          "async-body",
          "async no-sink",
          `argument ${whex("analytics_async_allocation")}`,
          `append ${whex("async_queue_caller")} 0 1`,
          `append ${whex("async_queue_caller")} 1 2`,
        ],
        tier2: ["attach-sink-entry", `async-entry ${whex("async_mcp_add_json_caller")}`],
      },
      {
        name: "remove",
        args: ["mcp", "remove", "srv1"],
        output: 'Removed MCP server "srv1"',
        witnesses: [
          "async-body",
          "async no-sink",
          `argument ${whex("analytics_async_allocation")}`,
          `append ${whex("async_queue_caller")} 0 1`,
          `append ${whex("async_queue_caller")} 1 2`,
        ],
        tier2: ["attach-sink-entry", `async-entry ${whex("async_mcp_remove_caller")}`],
      },
      {
        name: "reset-project-choices",
        args: ["mcp", "reset-project-choices"],
        output: "Project-scoped (.mcp.json) server approvals and rejections",
        witnesses: [
          "async-body",
          "async no-sink",
          `argument ${whex("analytics_async_allocation")}`,
          `append ${whex("async_queue_caller")} 0 1`,
          `append ${whex("async_queue_caller")} 1 2`,
        ],
        tier2: ["attach-sink-entry", `async-entry ${whex("async_mcp_reset_caller")}`],
      },
    ] as const
    for (const binary of [stock, patched]) {
      const home = mkdtempSync(resolve(suite, "mcp-mutations-"))
      for (const step of steps) {
        const child = Bun.spawn([...debuggerArgs("native.log", "pending"), binary, ...step.args], {
          cwd: home,
          stdin: "ignore",
          stdout: "pipe",
          stderr: "pipe",
          timeout: 15000,
          env: {
            HOME: home,
            PATH: process.env.PATH,
            SHELL: "/bin/bash",
            HTTP_PROXY: proxy.url.origin,
            HTTPS_PROXY: proxy.url.origin,
            NO_PROXY: "127.0.0.1",
            DISABLE_AUTOUPDATER: "1",
            CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
          },
        })
        const [exit, out, err] = await Promise.all([
          child.exited,
          new Response(child.stdout).text(),
          new Response(child.stderr).text(),
        ])
        expect(exit, err).toBe(0)
        expect(out + err).toContain(step.output)
        checkNative(home, binary === stock, "transition", exit, [...step.witnesses], [...step.tier2])
        if (binary === patched) expect(out + err).not.toContain("Event dropped")
      }
      const config = await Bun.file(resolve(home, ".claude.json")).json()
      const projects = Object.values(config.projects ?? {}) as { mcpServers?: Record<string, { command?: string }> }[]
      expect(projects).toHaveLength(1)
      expect(projects[0].mcpServers?.srv1).toBeUndefined()
      expect(projects[0].mcpServers?.srv2?.command).toBe("/bin/true")
    }

    // 2. Inline pending-queue caller on duplicate --plugin-dir collision.
    const dup1 = resolve(suite, "dup-plugin-1")
    const dup2 = resolve(suite, "dup-plugin-2")
    for (const dir of [dup1, dup2]) {
      mkdirSync(resolve(dir, ".claude-plugin"), { recursive: true })
      await Bun.write(
        resolve(dir, ".claude-plugin/plugin.json"),
        JSON.stringify({ name: "dup-collision-plugin", version: "0.0.1", description: "Collision witness" }),
      )
    }
    for (const binary of [stock, patched]) {
      const home = mkdtempSync(resolve(suite, "dup-inline-"))
      const debug = resolve(home, "debug.log")
      const child = Bun.spawn(
        [
          ...debuggerArgs("native.log", "pending-tail"),
          binary,
          "--debug-file",
          debug,
          "--plugin-dir",
          dup1,
          "--plugin-dir",
          dup2,
          "--tools",
          "",
          "--output-format",
          "json",
          "-p",
          prompt,
        ],
        {
          cwd: home,
          stdin: "ignore",
          stdout: "pipe",
          stderr: "pipe",
          timeout: 20000,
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
      expect(JSON.parse(out).result).toBe(answer)
      checkNative(
        home,
        binary === stock,
        "transition",
        exit,
        [
          "sink-attached",
          `inline-had-sink ${whex("inline_nosink_6")}`,
          `append ${whex("inline_queue_caller_6")} 0 1`,
          `append ${whex("inline_queue_caller_6")} 1 2`,
        ],
        [
          "attach-sink-entry",
          `inline-null-sink ${whex("inline_nosink_6")}`,
          `queue-entry ${whex("inline_queue_caller_6")}`,
        ],
      )
      if (binary === patched) expect(await Bun.file(debug).text()).not.toContain("Event dropped")
    }
  } finally {
    proxy.stop(true)
    stub.stop()
  }
}, 120000)

test("installed marketplace enabledPlugins loads cleanly across print and plan-mode stream-json Agent SDK turns without plugin_loaded telemetry", async () => {
  const proxy = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: () => new Response(null, { status: 403 }) })
  const exports: string[] = []
  const collector = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    async fetch(req) {
      exports.push(await req.text())
      return Response.json({})
    },
  })
  const okStub = await startClaudeApiStub({ text: answer })
  const mktRoot = resolve(suite, "local-mkt")
  mkdirSync(resolve(mktRoot, ".claude-plugin"), { recursive: true })
  mkdirSync(resolve(mktRoot, "plugins/demo-plugin/.claude-plugin"), { recursive: true })
  await Bun.write(
    resolve(mktRoot, ".claude-plugin/marketplace.json"),
    JSON.stringify({
      name: "local-mkt",
      owner: { name: "Fixture" },
      plugins: [{ name: "demo-plugin", source: "./plugins/demo-plugin" }],
    }),
  )
  await Bun.write(
    resolve(mktRoot, "plugins/demo-plugin/.claude-plugin/plugin.json"),
    JSON.stringify({
      name: "demo-plugin",
      version: "1.0.0",
      description: "Installed marketplace plugin witness",
    }),
  )
  const marketplaceSettings = {
    extraKnownMarketplaces: {
      "local-mkt": { source: { source: "directory", path: mktRoot } },
    },
    enabledPlugins: {
      "demo-plugin@local-mkt": true,
    },
  }

  try {
    const baseEnv = (home: string) => ({
      HOME: home,
      PATH: process.env.PATH,
      SHELL: "/bin/bash",
      TERM: "dumb",
      ANTHROPIC_BASE_URL: okStub.baseUrl,
      ANTHROPIC_API_KEY: "sk-ant-local-dummy",
      HTTP_PROXY: proxy.url.origin,
      HTTPS_PROXY: proxy.url.origin,
      NO_PROXY: "127.0.0.1",
      DISABLE_AUTOUPDATER: "1",
      ENABLE_TOOL_SEARCH: "false",
      CLAUDE_CODE_ENABLE_TELEMETRY: "1",
      OTEL_EXPORTER_OTLP_ENDPOINT: collector.url.origin,
      OTEL_EXPORTER_OTLP_PROTOCOL: "http/json",
      OTEL_METRICS_EXPORTER: "otlp",
      OTEL_LOGS_EXPORTER: "otlp",
    })

    // 1. Paired stock vs patched -p --output-format json with installed marketplace plugin enabled.
    // Stock emits claude_code.plugin_loaded from the marketplace path and patched exits 0 silently.
    for (const binary of [stock, patched]) {
      exports.length = 0
      const home = mkdtempSync(resolve(suite, "mkt-print-"))
      mkdirSync(resolve(home, ".claude"), { recursive: true })
      await Bun.write(resolve(home, ".claude/settings.json"), JSON.stringify(marketplaceSettings))
      await Bun.write(
        resolve(home, ".claude.json"),
        JSON.stringify({
          hasCompletedOnboarding: true,
          projects: { [home]: { hasTrustDialogAccepted: true } },
        }),
      )
      const debug = resolve(home, "debug.log")
      const child = Bun.spawn([binary, "--debug-file", debug, "--tools", "", "--output-format", "json", "-p", prompt], {
        cwd: home,
        stdin: "ignore",
        stdout: "pipe",
        stderr: "pipe",
        timeout: 20000,
        env: baseEnv(home),
      })
      const [exit, out, err] = await Promise.all([
        child.exited,
        new Response(child.stdout).text(),
        new Response(child.stderr).text(),
      ])
      expect(exit, err).toBe(0)
      expect(JSON.parse(out).result).toBe(answer)
      if (binary === stock) {
        expect(exports.join("\n")).toContain("claude_code.plugin_loaded")
      } else {
        expect(exports).toEqual([])
        expect(await Bun.file(debug).text()).not.toContain("Event dropped")
      }
    }

    // 2. Agent SDK plan-mode stream-json control handshake + turn (exact Paseo L3 permission-router approver path)
    // with packaged Mods symlinked and installed marketplace enabledPlugins active.
    exports.length = 0
    const sdkHome = mkdtempSync(resolve(suite, "mkt-sdk-plan-"))
    const sdkMods = resolve(sdkHome, "mods")
    cpSync(resolve(root, directory, "mods"), sdkMods, { recursive: true })
    mkdirSync(resolve(sdkHome, ".claude/skills"), { recursive: true })
    symlinkSync(sdkMods, resolve(sdkHome, ".claude/skills/patched-claude-code"))
    await Bun.write(resolve(sdkHome, ".claude/settings.json"), JSON.stringify(marketplaceSettings))
    await Bun.write(
      resolve(sdkHome, ".claude.json"),
      JSON.stringify({
        hasCompletedOnboarding: true,
        projects: { [sdkHome]: { hasTrustDialogAccepted: true } },
      }),
    )
    const sdkDebug = resolve(sdkHome, "debug.log")
    const sdkChild = Bun.spawn(
      [
        patched,
        "--debug-file",
        sdkDebug,
        "--input-format",
        "stream-json",
        "--output-format",
        "stream-json",
        "--verbose",
        "--permission-mode",
        "plan",
        "--tools",
        "Read,Glob,Grep",
        "--disallowedTools",
        "mcp__*",
      ],
      {
        cwd: sdkHome,
        stdin: "pipe",
        stdout: "pipe",
        stderr: "pipe",
        timeout: 25000,
        killSignal: "SIGKILL",
        env: baseEnv(sdkHome),
      },
    )

    const reader = sdkChild.stdout.getReader()
    const decoder = new TextDecoder()
    let buffer = ""
    const events: Array<Record<string, unknown>> = []
    const readUntil = async (predicate: (event: Record<string, unknown>) => boolean) => {
      for (;;) {
        const newline = buffer.indexOf("\n")
        if (newline >= 0) {
          const line = buffer.slice(0, newline).trim()
          buffer = buffer.slice(newline + 1)
          if (line.length > 0) {
            const parsed = JSON.parse(line) as Record<string, unknown>
            events.push(parsed)
            if (predicate(parsed)) return parsed
          }
          continue
        }
        const chunk = await reader.read()
        if (chunk.done) throw new Error(`unexpected stdout EOF; seen events: ${JSON.stringify(events)}`)
        buffer += decoder.decode(chunk.value, { stream: true })
      }
    }

    sdkChild.stdin.write(
      `${JSON.stringify({ type: "control_request", request_id: "req_init", request: { subtype: "initialize" } })}\n`,
    )
    await sdkChild.stdin.flush()
    const initResp = await readUntil((event) => event.type === "control_response")
    expect((initResp.response as { subtype?: string } | undefined)?.subtype).toBe("success")

    sdkChild.stdin.write(`${JSON.stringify({ type: "user", message: { role: "user", content: prompt } })}\n`)
    await sdkChild.stdin.flush()
    const resultEvent = await readUntil((event) => event.type === "result")
    expect(resultEvent.subtype).toBe("success")
    expect(resultEvent.result).toBe(answer)

    sdkChild.stdin.end()
    reader.releaseLock()
    const [sdkExit, sdkErr] = await Promise.all([sdkChild.exited, new Response(sdkChild.stderr).text()])
    expect(sdkExit, sdkErr).toBe(0)
    expect(exports).toEqual([])
    expect(await Bun.file(sdkDebug).text()).not.toContain("Event dropped")

    // 3. Interactive rendered PTY/TUI turn and /exit with installed marketplace enabledPlugins active.
    exports.length = 0
    const tuiHome = mkdtempSync(resolve(suite, "mkt-tui-"))
    const writableMods = resolve(tuiHome, "mods")
    cpSync(resolve(root, directory, "mods"), writableMods, { recursive: true })
    mkdirSync(resolve(tuiHome, ".claude"), { recursive: true })
    await Bun.write(resolve(tuiHome, ".claude/settings.json"), JSON.stringify(marketplaceSettings))
    await Bun.write(
      resolve(tuiHome, ".claude.json"),
      JSON.stringify({
        hasCompletedOnboarding: true,
        hasSeenAutoModeEntryWarning: true,
        lastOnboardingVersion: "2.1.358",
        customApiKeyResponses: { approved: ["sk-ant-local-dummy"], rejected: [] },
        theme: "dark",
        projects: { [tuiHome]: { hasTrustDialogAccepted: true } },
      }),
    )
    const cond = new EventConditions()
    const terminal = new Terminal({ allowProposedApi: true, cols: 100, rows: 32 })
    const row = (n: number) =>
      terminal.buffer.active.getLine(n)?.translateToString(true).replaceAll("\u00a0", " ") ?? ""
    const screen = () => Array.from({ length: 32 }, (_, i) => row(terminal.buffer.active.viewportY + i)).join("\n")
    const line = () => row(terminal.buffer.active.baseY + terminal.buffer.active.cursorY)
    const pty = new Bun.Terminal({
      cols: 100,
      rows: 32,
      data(_, bytes) {
        terminal.write(bytes, () => cond.notify())
      },
    })
    const tuiChild = Bun.spawn(
      [patched, "--plugin-dir", writableMods, "--setting-sources", "user", "--strict-mcp-config", "--tools", ""],
      {
        terminal: pty,
        cwd: tuiHome,
        timeout: 25000,
        killSignal: "SIGKILL",
        env: {
          ...baseEnv(tuiHome),
          TERM: "xterm-256color",
        },
      },
    )
    try {
      await cond.waitFor(() => emptyPrompt(line()), "marketplace TUI prompt")
      await Bun.sleep(250)
      pty.write(`${prompt}\r`)
      await cond.waitFor(() => screen().includes(answer), "marketplace TUI answer")
      expect(screen()).not.toMatch(/TypeError|ReferenceError|React error #\d+/)
      await cond.waitFor(() => emptyPrompt(line()), "marketplace TUI post-turn prompt")
      pty.write("/exit")
      await cond.waitFor(() => line().includes("/exit"), "typed /exit")
      await Bun.sleep(150)
      pty.write("\r")
      expect(await tuiChild.exited).toBe(0)
      expect(exports).toEqual([])
    } finally {
      if (tuiChild.exitCode === null) tuiChild.kill("SIGKILL")
      await tuiChild.exited.catch(() => {})
      pty.close()
      terminal.dispose()
    }
  } finally {
    proxy.stop(true)
    collector.stop(true)
    okStub.stop()
  }
}, 60000)
