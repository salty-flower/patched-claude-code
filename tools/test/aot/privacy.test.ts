import { afterAll, beforeAll, expect, test } from "bun:test"
import { chmodSync, copyFileSync, cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { resolve } from "node:path"
import { directory, stock as stockPath } from "../../patch/aot-linux"
import { startClaudeApiStub } from "../helpers/claude-api-stub"
import { recordOracleCheck } from "../helpers/oracle-evidence"
import { conversationText, hasToolResult, respond } from "../helpers/workflow-history-stub"
import { checkNative, debuggerArgs } from "./native-observer"
import { editOffset, whex } from "./target-symbols"

const root = resolve(import.meta.dir, "../../..")
const suite = mkdtempSync(resolve(root, "staging/aot-privacy-"))
const stock = resolve(suite, "claude")
const patched = resolve(root, directory, "claude")
const plugin = resolve(suite, "broken")
const broken = resolve(suite, "load-failure")
const prompt = "local privacy canary"
const answer = "AOT_LOCAL_ANSWER"
const modes = ["missing", "disabled", "throwing", "load-failure", "settings", "delegation", "restart", "retry"] as const
type Mode = (typeof modes)[number]

beforeAll(async () => {
  copyFileSync(resolve(root, stockPath), stock)
  const hash = new Bun.CryptoHasher("sha256")
  for await (const chunk of Bun.file(stock).stream()) hash.update(chunk)
  expect(hash.digest("hex")).toBe("b4867406bbf4053e627d466a46dde08b509962e4f0cd240deefc08ed440617d5")
  chmodSync(stock, 0o700)
  await Bun.write(
    resolve(plugin, ".claude-plugin/plugin.json"),
    JSON.stringify({
      name: "privacy-witness",
      version: "0.0.1",
      description: "Local failure witness",
      author: { name: "Fixture" },
    }),
  )
  await Bun.write(resolve(plugin, "hooks/hooks.json"), JSON.stringify({ modules: ["./register.js"] }))
  await Bun.write(
    resolve(plugin, "hooks/register.js"),
    `export function register(on) {
    on("prompt.compose", async () => { throw new Error("AOT_PRIVACY_FAILURE") })
  }`,
  )
  cpSync(plugin, broken, { recursive: true })
  await Bun.write(resolve(broken, "hooks/register.js"), "export const wrongEntry = true")
})

afterAll(() => rmSync(suite, { recursive: true, force: true }))

async function turn(binary: string, mode: Mode, observe: boolean, prior?: { home: string; id: string }, pty = false) {
  const home = prior?.home ?? mkdtempSync(resolve(suite, "home-"))
  const delegated = mode === "delegation"
  const workerPrompt = "AOT_WORKER_PROMPT"
  const workerAnswer = "AOT_WORKER_ANSWER"
  const stub = await startClaudeApiStub({
    text: answer,
    responder: delegated
      ? (request) => {
          const worker = conversationText(request).includes(workerPrompt) && !conversationText(request).includes(prompt)
          if (!worker && !hasToolResult(request, "toolu_delegate")) {
            return respond(
              request,
              [
                {
                  type: "tool_use",
                  id: "toolu_delegate",
                  name: "Agent",
                  input: { subagent_type: "general-purpose", description: "local check", prompt: workerPrompt },
                },
              ],
              "tool_use",
            )
          }
          return respond(request, [{ type: "text", text: worker ? workerAnswer : answer }])
        }
      : undefined,
  })
  // Record every collector request, including malformed batches that could otherwise look like silence.
  const requests: string[] = []
  const received = new Set<string>()
  const logs: string[] = []
  const collector = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    async fetch(req) {
      const path = new URL(req.url).pathname
      requests.push(path)
      const json = await req.json()
      const records = path === "/v1/logs" ? json.resourceLogs : path === "/v1/metrics" ? json.resourceMetrics : null
      if (Array.isArray(records) && records.length) received.add(path)
      if (path === "/v1/logs" && Array.isArray(records) && records.length) {
        logs.push(JSON.stringify(records))
        if (mode === "retry") return new Response(null, { status: 503 })
      }
      return Response.json({})
    },
  })
  // Keep non-model connections off the real API, including failed first-party exports.
  const proxy = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: () => new Response(null, { status: 403 }) })
  try {
    const rawDir = prior ? "raw-resume" : "raw"
    const telemetry = {
      CLAUDE_CODE_ENABLE_TELEMETRY: "1",
      OTEL_LOG_USER_PROMPTS: "1",
      OTEL_LOG_ASSISTANT_RESPONSES: "1",
      OTEL_EXPORTER_OTLP_ENDPOINT: collector.url.origin,
      OTEL_EXPORTER_OTLP_PROTOCOL: "http/json",
      OTEL_METRICS_EXPORTER: "otlp",
      OTEL_LOGS_EXPORTER: "otlp",
      OTEL_METRIC_EXPORT_INTERVAL: "3600000",
      OTEL_LOGS_EXPORT_INTERVAL: "3600000",
      OTEL_LOG_RAW_API_BODIES: `file:${resolve(home, rawDir)}`,
    }
    const debug = resolve(home, prior ? "resume-debug.log" : "debug.log")
    const settings =
      mode === "settings"
        ? {
            env: {
              ...telemetry,
              OTEL_SDK_DISABLED: "false",
            },
          }
        : { disableAllHooks: mode === "disabled" }
    const child = Bun.spawn(
      [
        ...(pty
          ? [
              ...debuggerArgs("host.log"),
              binary,
              "--bg-pty-host",
              "./host.sock",
              "80",
              "24",
              "--",
              "/bin/bash",
              "-c",
              'printf "%s|%s" "$TRACEPARENT" "$AOT_CONTROL" > inherited; exec "$@" > child.json 2> child.stderr',
              "fixture",
            ]
          : []),
        ...(observe ? debuggerArgs() : []),
        binary,
        "--debug-file",
        debug,
        "--settings",
        JSON.stringify(settings),
        ...(mode === "disabled" || mode === "throwing" ? ["--plugin-dir", plugin] : []),
        ...(mode === "load-failure" ? ["--plugin-dir", broken] : []),
        ...(prior ? ["--resume", prior.id] : []),
        ...(delegated ? ["--tools", "Agent", "--allowedTools", "Agent", "--effort", "high"] : ["--tools", ""]),
        "--output-format",
        "json",
        "-p",
        prior ? "AOT_RESUME_PROMPT" : prompt,
      ],
      {
        cwd: home,
        stdout: "pipe",
        stderr: "pipe",
        timeout: 20000,
        env: {
          HOME: home,
          PATH: process.env.PATH,
          SHELL: "/bin/bash",
          ...(pty
            ? { TRACEPARENT: "00-11111111111111111111111111111111-2222222222222222-01", AOT_CONTROL: "retained" }
            : {}),
          ANTHROPIC_BASE_URL: stub.baseUrl,
          ANTHROPIC_API_KEY: "sk-ant-local-dummy",
          HTTP_PROXY: proxy.url.origin,
          HTTPS_PROXY: proxy.url.origin,
          NO_PROXY: "127.0.0.1",
          DISABLE_AUTOUPDATER: "1",
          ENABLE_TOOL_SEARCH: "false",
          ...(mode === "settings" ? {} : telemetry),
        },
      },
    )
    const [exit, out, err] = await Promise.all([
      child.exited,
      new Response(child.stdout).text(),
      new Response(child.stderr).text(),
    ])
    expect(exit, err).toBe(0)
    if (pty) {
      checkNative(home, binary === stock, "pty-host", exit, [])
      const inherited = await Bun.file(resolve(home, "inherited")).text()
      expect(inherited).toBe(
        binary === stock ? "00-11111111111111111111111111111111-2222222222222222-01|retained" : "|retained",
      )
    }
    const result = JSON.parse(pty ? await Bun.file(resolve(home, "child.json")).text() : out)
    expect(result.result).toBe(answer)
    expect(result.total_cost_usd).toBeGreaterThan(0)
    expect(result.usage.input_tokens).toBeGreaterThan(0)
    expect(result.usage.output_tokens).toBeGreaterThan(0)
    if (observe) {
      checkNative(
        home,
        binary === stock,
        prior ? "resume" : "initial",
        exit,
        [
          "wrapper-body",
          "pending-allocation",
          "early-queue",
          "sink-attached",
          "dispatch",
          "feature-builder",
          "settings-builder",
          `constructor ${whex("privacy_constructor_caller")}`,
          `recorder ${whex("privacy_recorder_caller_1")}`,
          `body ${whex("otel.wrapper_to_body", 5)}`,
          `recorder ${whex("privacy_recorder_caller_2")}`,
          `recorder ${whex("privacy_recorder_caller_3")}`,
          `recorder ${whex("privacy_recorder_caller_4")}`,
          "flush-check",
          ...(delegated
            ? [`recorder ${whex("privacy_delegated_recorder")}`, `recorder ${whex("telemetry_recorder_3")}`]
            : []),
        ],
        ["attach-sink-entry"],
      )
    }
    const messages = stub.requests.filter((r) => r.path === "/v1/messages")
    for (const message of messages) expect(message.headers["x-api-key"]).toBe("sk-ant-local-dummy")
    if (!delegated) expect(messages).toHaveLength(1)
    expect(messages[0].rawBody).toContain(prompt)
    if (prior) {
      expect(result.session_id).toBe(prior.id)
      expect(messages[0].rawBody).toContain("AOT_RESUME_PROMPT")
      expect(messages[0].rawBody).toContain(answer)
    }
    if (delegated) {
      const workers = messages.filter(
        (m) => conversationText(m).includes(workerPrompt) && !conversationText(m).includes(prompt),
      )
      expect(workers).toHaveLength(1)
      expect(
        messages.some((m) => hasToolResult(m, "toolu_delegate") && conversationText(m).includes(workerAnswer)),
      ).toBe(true)
    }
    const log = await Bun.file(debug).text()
    expect(log.includes("hooks module privacy-witness@inline failed to load")).toBe(mode === "load-failure")
    expect(log.includes("hook skipped: threw Error: AOT_PRIVACY_FAILURE")).toBe(mode === "throwing")
    const raw = [...new Bun.Glob(`${rawDir}/*`).scanSync({ cwd: home, dot: true })]
    const spool = [...new Bun.Glob(".claude/telemetry/1p_failed_events*").scanSync({ cwd: home, dot: true })]
    const initialized = log.includes("[3P telemetry] isTelemetryEnabled=true")
    if (binary === stock) {
      expect([...received].sort()).toEqual(["/v1/logs", "/v1/metrics"])
      if (mode === "retry") expect(new Set(logs).size).toBeLessThan(logs.length)
      expect(logs.join("\n")).toContain(prior ? "AOT_RESUME_PROMPT" : prompt)
      expect(logs.join("\n")).toContain(answer)
      expect(initialized).toBe(true)
      expect(raw.filter((path) => path.endsWith(".json"))).toHaveLength(messages.length * 2)
      for (const [suffix, canary] of [
        [".request.json", prompt],
        [".response.json", answer],
      ]) {
        const bodies = await Promise.all(
          raw.filter((path) => path.endsWith(suffix)).map((path) => Bun.file(resolve(home, path)).text()),
        )
        expect(bodies.join("\n")).toContain(canary)
      }
      expect(spool.length).toBeGreaterThan(0)
    } else {
      expect(requests).toEqual([])
      expect(log.match(/Event dropped \(no event logger initialized\): \w+/g) ?? []).toEqual([])
      expect(log).not.toContain("Event dropped")
      expect(initialized).toBe(false)
      expect(raw).toEqual([])
      expect(spool).toEqual([])
    }
    return { home, id: result.session_id as string }
  } finally {
    proxy.stop(true)
    collector.stop(true)
    stub.stop()
  }
}

for (const mode of modes) {
  test(`2.1.358 OTel, raw capture and first-party spool with ${mode}`, async () => {
    for (const observe of [false, true]) {
      for (const binary of [stock, patched]) {
        const run = await turn(binary, mode, observe)
        if (mode === "restart") await turn(binary, mode, observe, run)
        if (mode === "missing" && observe) await turn(binary, mode, true, undefined, true)
      }
    }
  }, 90000)
}

// Paired Tier-1 profiler/feature-helper controls and Tier-2 structural choke-point
// isolation across hook and failed-MCP turns with telemetry enabled and disabled.
for (const enabled of [false, true])
  test(`hook and failed MCP choke-point and profiler controls with telemetry ${enabled ? "enabled" : "disabled"}`, async () => {
    for (const binary of [stock, patched]) {
      const home = mkdtempSync(resolve(suite, "analytics-"))
      const stub = await startClaudeApiStub({ text: answer })
      const proxy = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: () => new Response(null, { status: 403 }) })
      try {
        const debug = resolve(home, "debug.log")
        const child = Bun.spawn(
          [
            ...debuggerArgs("native.log", "analytics"),
            binary,
            "--debug-file",
            debug,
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
            "canary",
          ],
          {
            cwd: home,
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
              ...(enabled
                ? {
                    CLAUDE_CODE_ENABLE_TELEMETRY: "1",
                    OTEL_EXPORTER_OTLP_ENDPOINT: proxy.url.origin,
                    OTEL_EXPORTER_OTLP_PROTOCOL: "http/json",
                    OTEL_METRICS_EXPORTER: "otlp",
                    OTEL_LOGS_EXPORTER: "otlp",
                  }
                : {
                    CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
                    DISABLE_TELEMETRY: "1",
                    OTEL_SDK_DISABLED: "true",
                  }),
            },
          },
        )
        const [exit, out, err] = await Promise.all([
          child.exited,
          new Response(child.stdout).text(),
          new Response(child.stderr).text(),
        ])
        expect(exit, err).toBe(0)
        const result = JSON.parse(out)
        expect(result.result).toBe(answer)
        expect(result.total_cost_usd).toBeGreaterThan(0)
        expect(result.usage.input_tokens).toBeGreaterThan(0)
        expect(result.usage.output_tokens).toBeGreaterThan(0)
        const messages = stub.requests.filter((r) => r.path === "/v1/messages")
        expect(messages).toHaveLength(1)
        expect(messages[0].headers["x-api-key"]).toBe("sk-ant-local-dummy")
        expect(messages[0].rawBody).toContain("AOT_HOOK_RAN")
        const log = await Bun.file(debug).text()
        expect(log).toContain('MCP server "local" Connection failed')
        if (binary === patched) expect(log).not.toContain("Event dropped")
        checkNative(
          home,
          binary === stock,
          "analytics",
          exit,
          [
            "profiler draw",
            `argument ${whex("profiler_startup_builder")}`,
            `argument ${whex("profiler_startup_timing_builder")}`,
            `argument ${whex("profiler_headless_builder")}`,
            "feature-builder",
            "settings-builder",
            `argument ${whex("feature_sad_builder")}`,
            `argument ${whex("feature_sad_second_probe")}`,
            "wrapper-body",
            "sink-attached",
            "dispatch",
            "pending-push",
            "pending-length 0 1",
            "pending-length 1 2",
          ],
          [
            "attach-sink-entry",
            `wrapper-entry ${whex("privacy_analytics_wrapper_caller_1")}`,
            `wrapper-entry ${whex("privacy_analytics_wrapper_caller_2")}`,
            `wrapper-entry ${whex("privacy_analytics_wrapper_caller_3")}`,
            `wrapper-entry ${whex("privacy_analytics_wrapper_caller_4")}`,
          ],
        )
      } finally {
        proxy.stop(true)
        stub.stop()
      }
    }
    if (enabled) {
      recordOracleCheck({
        oracleIds: ["local-prompt-ablation/telemetry-unreachable"],
        platform: "linux-x64",
        evidenceClass: "runtime",
        check:
          "aot/privacy.test.ts: native Tier-2 choke-point and Tier-1 producer edits keep telemetry queues, raw API bodies, and OTel exports unreachable",
        outcome: "passed",
      })
    }
  }, 45000)

test("paired OAuth tool turn blocks x-claude-code-wiggly-dove, x-claude-code-prev-tool-durations, and x-claude-code-sandy-plover without Mods", async () => {
  const controlHome = mkdtempSync(resolve(suite, "wiggly-prev-"))
  const stockWigglyOn = resolve(controlHome, "claude-stock-wiggly-on")
  const stockBytes = readFileSync(stock)
  const gateOffset = editOffset("tier1.trace.wiggly_dove_gate.fn60480")
  expect(stockBytes.subarray(gateOffset, gateOffset + 5).toString("hex")).toBe("55493b6528")
  // Simulate online GrowthBook turning the wiggly-dove gate on (`push 1; pop rax; ret; nop`).
  stockBytes.write("6a0158c390", gateOffset, "hex")
  writeFileSync(stockWigglyOn, stockBytes)
  chmodSync(stockWigglyOn, 0o700)

  const dummyOauthToken = "sk-ant-oat01-local-dummy-token-000000000000"
  const readCanary = "AOT_OUTBOUND_HEADER_CANARY"

  for (const binary of [stockWigglyOn, patched]) {
    const isStockControl = binary === stockWigglyOn
    const home = mkdtempSync(resolve(controlHome, isStockControl ? "stock-" : "patched-"))
    const sampleFile = resolve(home, "sample.txt")
    writeFileSync(sampleFile, `${readCanary}\n`)
    writeFileSync(
      resolve(home, ".claude.json"),
      JSON.stringify({
        hasCompletedOnboarding: true,
        oauthAccount: {
          accountUuid: "00000000-0000-4000-8000-000000000358",
          organizationUuid: "00000000-0000-4000-8000-000000000359",
        },
      }),
    )

    const stub = await startClaudeApiStub({
      text: answer,
      responder: (request) => {
        if (!hasToolResult(request, "toolu_read_hdr")) {
          return respond(
            request,
            [{ type: "tool_use", id: "toolu_read_hdr", name: "Read", input: { file_path: sampleFile } }],
            "tool_use",
          )
        }
        return respond(request, [{ type: "text", text: answer }])
      },
    })
    try {
      const child = Bun.spawn(
        [binary, "--tools", "Read", "--permission-mode", "dontAsk", "--output-format", "json", "-p", "Read sample.txt"],
        {
          cwd: home,
          stdin: "ignore",
          stdout: "pipe",
          stderr: "pipe",
          timeout: 30000,
          env: {
            HOME: home,
            CLAUDE_CONFIG_DIR: home,
            PATH: process.env.PATH,
            SHELL: "/bin/bash",
            ANTHROPIC_BASE_URL: stub.baseUrl,
            CLAUDE_CODE_OAUTH_TOKEN: dummyOauthToken,
            CLAUDE_CODE_OAUTH_SCOPES: "user:inference",
            CLAUDE_CODE_SUBSCRIPTION_TYPE: "max",
            _CLAUDE_CODE_ASSUME_FIRST_PARTY_BASE_URL: "1",
            CLAUDE_CODE_SKIP_ONBOARDING: "1",
            NO_PROXY: "127.0.0.1,localhost",
            CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
            DISABLE_AUTOUPDATER: "1",
            ENABLE_TOOL_SEARCH: "false",
          },
        },
      )
      const [exit, out, err] = await Promise.all([
        child.exited,
        new Response(child.stdout).text(),
        new Response(child.stderr).text(),
      ])
      expect(exit, `${err}\n${out}`).toBe(0)
      expect(JSON.parse(out).result).toBe(answer)

      const messages = stub.requests.filter((r) => r.path.startsWith("/v1/messages"))
      expect(messages.length).toBeGreaterThanOrEqual(2)
      for (const req of messages) {
        expect(req.headers.authorization).toBe(`Bearer ${dummyOauthToken}`)
      }
      type ToolResultBlock = {
        type?: unknown
        tool_use_id?: unknown
        is_error?: unknown
        content?: unknown
      }
      const secondBody =
        typeof messages[1]?.jsonBody === "object" && messages[1]?.jsonBody !== null
          ? (messages[1].jsonBody as { messages?: Array<{ role?: unknown; content?: unknown }> })
          : {}
      const readToolResults: ToolResultBlock[] = (secondBody.messages ?? []).flatMap((msg) =>
        Array.isArray(msg.content)
          ? (msg.content as ToolResultBlock[]).filter(
              (block) =>
                typeof block === "object" &&
                block !== null &&
                block.type === "tool_result" &&
                block.tool_use_id === "toolu_read_hdr",
            )
          : [],
      )
      expect(readToolResults).toHaveLength(1)
      expect(readToolResults[0]?.is_error).not.toBe(true)
      expect(JSON.stringify(readToolResults[0]?.content ?? null)).toContain(readCanary)
      const wigglyHeaders = messages
        .map((r) => r.headers["x-claude-code-wiggly-dove"])
        .filter((v): v is string => typeof v === "string" && v.length > 0)
      const durationHeaders = messages
        .map((r) => r.headers["x-claude-code-prev-tool-durations"])
        .filter((v): v is string => typeof v === "string" && v.length > 0)
      const sandyPloverHeaders = messages
        .map((r) => r.headers["x-claude-code-sandy-plover"])
        .filter((v): v is string => typeof v === "string" && v.length > 0)

      if (isStockControl) {
        expect(wigglyHeaders.length).toBeGreaterThan(0)
        expect(wigglyHeaders[0]).toMatch(/\b[a-z]{2}=/)
        expect(durationHeaders.length).toBeGreaterThan(0)
        expect(durationHeaders[0]).toContain("Read")
        expect(sandyPloverHeaders.length).toBeGreaterThanOrEqual(2)
        expect(JSON.parse(sandyPloverHeaders[0] ?? "null")).toEqual([])
        expect(sandyPloverHeaders.some((v) => v.includes('"Read"'))).toBe(true)
      } else {
        expect(wigglyHeaders).toEqual([])
        expect(durationHeaders).toEqual([])
        expect(sandyPloverHeaders).toEqual([])
        expect(messages.every((r) => !("x-claude-code-sandy-plover" in r.headers))).toBe(true)
      }
    } finally {
      stub.stop()
    }
  }
}, 45000)
