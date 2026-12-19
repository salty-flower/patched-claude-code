import { afterAll, beforeAll, expect, test } from "bun:test"
import { chmodSync, copyFileSync, cpSync, mkdtempSync, rmSync } from "node:fs"
import { resolve } from "node:path"
import { report } from "../../debug/aot-image"
import { directory, stock as stockPath } from "../../patch/aot-linux"
import { startClaudeApiStub } from "../helpers/claude-api-stub"
import { conversationText, hasToolResult, respond } from "../helpers/workflow-history-stub"
import { checkNative, debuggerArgs } from "./native-observer"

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
  expect(hash.digest("hex")).toBe("4e4eea994ca6eb684ac161b897e1871aa286d900b57cd7a0a813c96cdc394fb9")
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
      checkNative(home, binary === stock, prior ? "resume" : "initial", exit, [
        "pending-allocation",
        "early-queue",
        "dispatch",
        "feature-builder",
        "settings-builder",
        "constructor b235c21",
        "recorder cf43643",
        "body 95863ad",
        "recorder 9aba86c",
        "recorder 9febe39",
        "recorder 9febfce",
        "flush-check",
        ...(mode === "throwing" || mode === "load-failure" ? ["argument 95155f6", "argument 9515639"] : []),
        ...(mode === "throwing" ? ["argument a0d4f7f", "argument a0d4fcf"] : []),
        ...(prior
          ? [
              "argument 963b99d",
              "argument 963b9ac",
              "argument 963d923",
              "argument 963d9ce",
              "argument 975331d",
              "argument 9753359",
              "argument 97c2e8e",
              "argument 97c3102",
              "argument 98373be",
              "argument 98374df",
              "argument 9adcae4",
              "argument 9adcbe1",
              "argument b006e7f",
              "argument b006e92",
            ]
          : []),
        ...(delegated
          ? [
              "recorder ac25d9a",
              "recorder 9f40b15",
              "argument 9af57f7",
              "argument 9af580d",
              "argument 9c27bfd",
              "argument 9c27c2f",
              "argument 9c2d04f",
              "argument 9c2d078",
              "argument 9f1c0b6",
              "argument 9f1c291",
              "argument 9f1eeba",
              "argument 9f1f7fb",
              "argument ab45204",
              "argument ab455a2",
              "argument ac25854",
              "argument ac25987",
            ]
          : []),
      ])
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
  test(`2.1.347 OTel, raw capture and first-party spool with ${mode}`, async () => {
    for (const observe of [false, true]) {
      for (const binary of [stock, patched]) {
        const run = await turn(binary, mode, observe)
        if (mode === "restart") await turn(binary, mode, observe, run)
        if (mode === "missing" && observe) await turn(binary, mode, true, undefined, true)
      }
    }
  }, 90000)
}

let inlineProbes: string | undefined
async function inlineQueueProbes() {
  if (inlineProbes) return inlineProbes
  const image = report(Buffer.from(await Bun.file(stock).arrayBuffer()), true)
  const allocations = image.calls.flatMap(({ pending, sites }) =>
    pending && sites?.[0].inlineFrame ? [pending.call] : [],
  )
  expect(new Set(allocations).size).toBe(179)
  inlineProbes = allocations.map((pc) => `argument ${pc}\n`).join("")
  return inlineProbes
}

// Disabling nonessential traffic on stock exposes the two replay builders.
// Keep this independent of the exporter-positive matrix above.
for (const enabled of [false, true])
  test(`hook and failed MCP analytics builders with telemetry ${enabled ? "enabled" : "disabled"}`, async () => {
    const rows = (await Bun.file(resolve(root, "docs/records/2026-12-17-aot-analytics.tsv")).text())
      .trim()
      .split("\n")
      .slice(1)
    expect(rows).toHaveLength(52)
    const witnesses = rows.flatMap((row) => {
      const [pc, , builder] = row.split("\t")
      if (enabled && (pc === "9d025b7" || pc === "9d028bb")) return []
      return [`argument ${builder}`, `argument ${(Number.parseInt(pc, 16) - 5).toString(16)}`, `wrapper ${pc}`]
    })
    for (const binary of [stock, patched]) {
      const home = mkdtempSync(resolve(suite, "analytics-"))
      await Bun.write(resolve(home, "pending.gdb"), await inlineQueueProbes())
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
        checkNative(home, binary === stock, "analytics", exit, [
          "profiler draw",
          "argument 8cc8f96",
          "argument 9a76f0f",
          "argument a087ded",
          "wrapper 9a76f35",
          "wrapper a0882ed",
          "pending-push",
          "pending-length 0 1",
          "pending-length 1 2",
          ...witnesses,
          ...(enabled
            ? ["argument a9804a5", "argument a9804c2", "wrapper 8ae81f9", "argument 9fe99ad", "wrapper 9fe99d8"]
            : []),
        ])
      } finally {
        proxy.stop(true)
        stub.stop()
      }
    }
  }, 45000)
