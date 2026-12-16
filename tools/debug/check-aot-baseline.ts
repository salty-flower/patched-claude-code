#!/usr/bin/env bun
// Characterize the two Linux fixtures. These assertions deliberately expect OTel export.
import { strict as assert } from "node:assert"
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs"
import { resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { directory, stock } from "../patch/aot-linux"

const staging = fileURLToPath(new URL("../../staging/", import.meta.url))
const inputs = [
  ["original", "4e4eea994ca6eb684ac161b897e1871aa286d900b57cd7a0a813c96cdc394fb9"],
  ["probe", "7fc1ea86a96f6e69cfe360e0b2901fc3e27d6e75239021bf7c49b9ca5b0fdcf1"],
] as const
const fileModes = ["otel-files", "otel-stale", "otel-refusal", "otel-disabled", "otel-retry"] as const
const consentModes = ["otel-user", "otel-both", "otel-explicit-off"] as const
const modes = [
  "control",
  "mod",
  "bare",
  "disabled",
  "otel",
  "otel-quiet",
  "otel-disable",
  ...consentModes,
  ...fileModes,
] as const
type Mode = (typeof modes)[number]
const marker = "COMPOSE_WITNESS_347"
const answer = "LOCAL_STUB_347_OK"

function reply(model: string, stream: boolean) {
  const message = {
    id: "msg_test347",
    type: "message",
    role: "assistant",
    model,
    content: [],
    stop_reason: null,
    stop_sequence: null,
    usage: { input_tokens: 12, output_tokens: 0 },
  }
  if (!stream) return Response.json({ ...message, content: [{ type: "text", text: answer }], stop_reason: "end_turn" })
  const events = [
    { type: "message_start", message },
    { type: "content_block_start", index: 0, content_block: { type: "text", text: "" } },
    { type: "content_block_delta", index: 0, delta: { type: "text_delta", text: answer } },
    { type: "content_block_stop", index: 0 },
    { type: "message_delta", delta: { stop_reason: "end_turn", stop_sequence: null }, usage: { output_tokens: 5 } },
    { type: "message_stop" },
  ]
  return new Response(events.map((e) => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join(""), {
    headers: { "Content-Type": "text/event-stream" },
  })
}

async function check(binary: string, label: string, mode: Mode, plugin: string) {
  const otel = mode.startsWith("otel")
  const files = fileModes.some((name) => name === mode)
  const consent = consentModes.some((name) => name === mode)
  const disabled = mode === "disabled" || mode === "otel-disabled"
  const withPlugin = disabled || mode === "mod" || mode === "bare" || mode === "otel-refusal" || mode === "otel-stale"
  const prompt = mode === "otel-refusal" ? "refuse test" : "local test"
  const interval = files || consent ? "3600000" : "100"
  const home = mkdtempSync(resolve(staging, "aot-check-"))
  const systems: boolean[] = []
  const telemetry = new Set<string>()
  const logBatches: string[] = []
  let loggedPrompt = false
  let loggedAnswer = false
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    async fetch(req) {
      if (req.method !== "POST") return new Response(null, { status: 403 })
      const path = new URL(req.url).pathname
      if (path === "/v1/messages") {
        const body = await req.json()
        systems.push(JSON.stringify(body.system ?? []).includes(marker))
        return reply(body.model, body.stream)
      }
      if (path === "/v1/logs" || path === "/v1/metrics") {
        const body = await req.json()
        const batch = path === "/v1/logs" ? body.resourceLogs : body.resourceMetrics
        if (Array.isArray(batch) && batch.length) {
          telemetry.add(path)
          if (path === "/v1/logs") {
            const payload = JSON.stringify(batch)
            loggedPrompt ||= payload.includes(prompt)
            loggedAnswer ||= payload.includes(answer)
            logBatches.push(new Bun.CryptoHasher("sha256").update(payload).digest("hex"))
          }
        }
        if (mode === "otel-retry" && path === "/v1/logs") return new Response(null, { status: 503 })
        return Response.json({})
      }
      return new Response(null, { status: 404 })
    },
  })
  try {
    const local = server.url.origin
    const child = Bun.spawn(
      [
        "timeout",
        "-k",
        "2",
        "20",
        "strace",
        "-f",
        "-qq",
        "-e",
        "trace=connect",
        "-o",
        "connections",
        binary,
        ...(mode === "bare" ? ["--bare"] : []),
        ...(disabled ? ["--settings", '{"disableAllHooks":true}'] : []),
        ...(withPlugin ? ["--plugin-dir", plugin] : []),
        ...(mode === "otel-stale" ? ["--debug-file", resolve(home, "debug.log")] : []),
        "--tools",
        "",
        "-p",
        prompt,
      ],
      {
        cwd: home,
        stdout: "pipe",
        stderr: "pipe",
        env: {
          HOME: home,
          PATH: process.env.PATH,
          SHELL: "/bin/bash",
          ANTHROPIC_BASE_URL: local,
          ANTHROPIC_API_KEY: "sk-ant-local-dummy",
          HTTP_PROXY: local,
          HTTPS_PROXY: local,
          NO_PROXY: "127.0.0.1",
          DISABLE_AUTOUPDATER: "1",
          DISABLE_ERROR_REPORTING: "1",
          ...(mode === "otel-disable" ? { DISABLE_TELEMETRY: "1" } : {}),
          ...(otel
            ? {
                CLAUDE_CODE_ENABLE_TELEMETRY: "1",
                OTEL_EXPORTER_OTLP_ENDPOINT: local,
                OTEL_EXPORTER_OTLP_PROTOCOL: "http/json",
                OTEL_METRICS_EXPORTER: "otlp",
                OTEL_LOGS_EXPORTER: "otlp",
                OTEL_METRIC_EXPORT_INTERVAL: interval,
                OTEL_LOGS_EXPORT_INTERVAL: interval,
              }
            : {}),
          ...(files ? { OTEL_LOG_RAW_API_BODIES: `file:${resolve(home, "raw")}` } : {}),
          ...(consent ? { OTEL_LOG_USER_PROMPTS: "1" } : {}),
          ...(mode === "otel-both" ? { OTEL_LOG_ASSISTANT_RESPONSES: "1" } : {}),
          ...(mode === "otel-explicit-off" ? { OTEL_LOG_ASSISTANT_RESPONSES: "0" } : {}),
          ...(!otel || mode === "otel-quiet" ? { CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1" } : {}),
        },
      },
    )
    const [exit, out, err] = await Promise.all([
      child.exited,
      new Response(child.stdout).text(),
      new Response(child.stderr).text(),
    ])
    const connects = readFileSync(resolve(home, "connections"), "utf8")
      .split("\n")
      .filter((s) => s.includes("AF_INET"))
    assert(
      connects.length &&
        connects.every((s) => s.includes('inet_addr("127.0.0.1")') && s.includes(`htons(${server.port})`)),
      "Missing stub connection or unexpected IP connection",
    )
    assert.equal(exit, 0, err)
    if (mode === "otel-refusal") assert.match(out, /STALE_BEFORE_REQUEST/)
    else assert.equal(out.trim(), answer)
    assert.equal(err.includes("__FLASH_347_PRELOAD_OK__"), label === "probe")
    assert.deepEqual(systems, mode === "otel-refusal" ? [] : [mode === "mod"])
    assert.deepEqual([...telemetry].sort(), otel ? ["/v1/logs", "/v1/metrics"] : [])
    if (mode === "otel-stale")
      assert.match(readFileSync(resolve(home, "debug.log"), "utf8"), /hook skipped: threw Error: STALE_SECTION_WITNESS/)
    if (mode === "otel-retry") assert(new Set(logBatches).size < logBatches.length, "No repeated log batch")
    if (consent || mode === "otel") {
      assert.equal(loggedPrompt, consent)
      assert.equal(loggedAnswer, consent && mode !== "otel-explicit-off")
    }
    const raw = [...new Bun.Glob("raw/*.json").scanSync(home)]
    assert.equal(raw.length, files && mode !== "otel-refusal" ? 2 : 0)
    if (raw.length) {
      for (const [suffix, text] of [
        [".request.json", prompt],
        [".response.json", answer],
      ] as const) {
        const file = raw.find((name) => name.endsWith(suffix))
        assert(file && readFileSync(resolve(home, file), "utf8").includes(text), suffix)
      }
    }
    console.log(
      JSON.stringify({
        label,
        mode,
        requests: systems.length,
        composed: systems[0],
        telemetry: [...telemetry].sort(),
        loggedPrompt,
        loggedAnswer,
        raw: raw.length,
      }),
    )
  } finally {
    server.stop(true)
    rmSync(home, { recursive: true, force: true })
  }
}

const originalOnly = Bun.argv[2] === "--original-only"
assert.equal(Bun.argv.length, originalOnly ? 3 : 2, "Usage: bun tools/debug/check-aot-baseline.ts [--original-only]")
const temp = mkdtempSync(resolve(staging, "aot-baseline-"))
const plugin = resolve(temp, "plugin")
try {
  mkdirSync(plugin)
  mkdirSync(resolve(plugin, ".claude-plugin"))
  mkdirSync(resolve(plugin, "hooks"))
  await Bun.write(
    resolve(plugin, ".claude-plugin/plugin.json"),
    JSON.stringify({
      name: "compose-witness",
      version: "0.0.1",
      description: "Local composition witness",
      author: { name: "Local test fixture" },
    }),
  )
  await Bun.write(resolve(plugin, "hooks/hooks.json"), JSON.stringify({ modules: ["./register.js"] }))
  for (const [label, expected] of inputs) {
    if (originalOnly && label === "probe") break
    const binary = resolve(temp, label)
    const source = label === "original" ? stock : `${directory}/claude.probe`
    copyFileSync(resolve(import.meta.dir, "../..", source), binary)
    const hash = new Bun.CryptoHasher("sha256")
    for await (const chunk of Bun.file(binary).stream()) hash.update(chunk)
    assert.equal(hash.digest("hex"), expected, label)
    chmodSync(binary, 0o700)
    for (const mode of modes) {
      const handler =
        mode === "otel-refusal"
          ? 'on("prompt.submit", async () => ({ drop: "STALE_BEFORE_REQUEST" }))'
          : `on("prompt.compose", async ($, event, next) => {
            const result = await next(event)
            ${mode === "otel-stale" ? 'if (result.sections[0].id !== "stale-id") throw new Error("STALE_SECTION_WITNESS")' : ""}
            return { ...result, sections: [...result.sections, { id: "compose-witness", scope: "session", text: "${marker}" }] }
          })`
      await Bun.write(resolve(plugin, "hooks/register.js"), `export function register(on) { ${handler} }`)
      await check(binary, label, mode, plugin)
    }
  }
} finally {
  rmSync(temp, { recursive: true, force: true })
}
