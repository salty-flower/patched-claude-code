import { afterAll, beforeAll, expect, test } from "bun:test"
import { createHash } from "node:crypto"
import {
  chmodSync,
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { resolve } from "node:path"
import { Terminal } from "@xterm/headless"
import { directory, stock as stockPath } from "../../patch/aot-linux"
import { startClaudeApiStub } from "../helpers/claude-api-stub"
import { EventConditions } from "../helpers/event-conditions"
import { conversationText, hasToolResult, requestBody, respond } from "../helpers/workflow-history-stub"
import { hx, sym, whex } from "./target-symbols"

const root = resolve(import.meta.dir, "../../..")
const suite = mkdtempSync(resolve(root, "staging/aot-tier1-recorders-"))
const stock = resolve(suite, "claude-stock")
const patched = resolve(root, directory, "claude")
const gdbScript = resolve(suite, "tier1-recorders.gdb")
const pinnedStockSha256 = "4e4eea994ca6eb684ac161b897e1871aa286d900b57cd7a0a813c96cdc394fb9"
const apiKey = "sk-ant-dummy-local-recorders-key"

// Post-edit witness breakpoints for every Tier-1 recorder/span target in this file.
// Every offset sits strictly after the patched prologue or skip jump so patched must hit zero.
const siteBreakpoints: readonly [number, string][] = [
  // Shared OTel providers/processors that must remain unconstructed in patched.
  [sym("otel_blrp_ctor"), "ctor.BatchProcessor"],
  [sym("ctor.LoggerProvider"), "ctor.LoggerProvider"],
  [sym("ctor.BasicTracerProvider"), "ctor.BasicTracerProvider"],
  // Target 1: skill_activated (fn#64359, edit at 0xa9d2512)
  [sym("site.skill_activated"), "site.skill_activated"],
  // Target 2a: compaction recorder (fn#39259, edit at 0xaebc5a6)
  [sym("site.compaction"), "site.compaction"],
  // Target 2b: claude_code.compaction span setup (fn#483156, edit at 0xcf33888 skips to 0xcf33915)
  [sym("site.compaction_span"), "site.compaction_span"],
  // Target 3: plugin_installed (fn#486247, edit at 0xd7bf4f5 skips [d7bf4f5, d7bf63d))
  [sym("site.plugin_installed"), "site.plugin_installed"],
  // Target 4: hook_plugin_metrics (fn#134260, dual-entry edits at 0xdafb5a8 and 0xdafb5d8)
  [sym("site.hook_plugin_metrics"), "site.hook_plugin_metrics"],
  // Target 5: managed_settings_resolved (fn#152265, edit at 0xde46b46)
  [sym("site.managed_settings_resolved"), "site.managed_settings_resolved"],
  // Target 6: assistant_response missing site for SendUserMessage/--brief (fn#132447, edit at 0x9f107fe)
  [sym("site.assistant_response_brief"), "site.assistant_response_brief"],
  // Target 7: tool_decision missing site for interactive approval (fn#126163, edit at 0xa6dc280)
  [sym("site.tool_decision_interactive"), "site.tool_decision_interactive"],
  // Target 8: safety_event (fn#131880, edit at 0xda0de7a)
  [sym("site.safety_event"), "site.safety_event"],
  // Target 9a: side-query plugin-hook api_request/api_error recorder (fn#130488, edit at 0xd9746af)
  [sym("site.side_query_plugin_hook"), "site.side_query_plugin_hook"],
  // Target 9b: host OTLP event router via ccd_session log_otel_event (fn#265404, edit at 0x109bc96c)
  [sym("site.host_otel_router"), "site.host_otel_router"],
]

beforeAll(() => {
  const sourceStock = resolve(root, stockPath)
  expect(existsSync(sourceStock)).toBe(true)
  expect(existsSync(patched)).toBe(true)
  const stockSha = createHash("sha256").update(readFileSync(sourceStock)).digest("hex")
  expect(stockSha).toBe(pinnedStockSha256)
  copyFileSync(sourceStock, stock)
  chmodSync(stock, 0o700)

  const lines = [
    "set pagination off",
    "set logging overwrite on",
    "set logging redirect on",
    "set logging enabled on",
    "set disable-randomization off",
    "set print thread-events off",
    "handle SIGTERM SIGPWR SIGUSR1 SIGUSR2 SIGPIPE nostop noprint pass",
    "if $pty",
    "  set startup-with-shell off",
    "end",
    "catch syscall mmap",
    `condition 1 $r9 == ${hx("mapping_aot_offset")} && $rdx == 5 && $rax == $rdi`,
    "run",
    "disable 1",
    `set $base=$rax-${hx("mapping_aot_offset")}`,
    `tbreak *($base+${hx("runtime_live_pc")})`,
    "commands",
    "silent",
    'printf "T1R live\\n"',
    "continue",
    "end",
    `break *($base+${hx("otel_recorder_wrapper")})`,
    "commands",
    "silent",
    'printf "T1R recorder %lx\\n", *(long*)$rsp-$base',
    "continue",
    "end",
    `break *($base+${hx("otel_recorder_body")})`,
    "commands",
    "silent",
    'printf "T1R body %lx\\n", *(long*)$rsp-$base',
    "continue",
    "end",
  ]
  for (const [offset, label] of siteBreakpoints) {
    lines.push(
      `break *($base+0x${offset.toString(16)})`,
      "commands",
      "silent",
      `printf "T1R ${label}\\n"`,
      "continue",
      "end",
    )
  }
  lines.push(
    "continue",
    "if $pty && $_isvoid($_exitcode)",
    "  call (long)signal(21, 1)",
    "  continue",
    "end",
    'printf "T1R exit %d\\n", $_exitcode',
    "",
  )
  writeFileSync(gdbScript, lines.join("\n"))
})

afterAll(() => rmSync(suite, { recursive: true, force: true }))

function gdbArgs(logPath: string, pty = false): string[] {
  return [
    "gdb",
    "-nx",
    "-batch",
    "--return-child-result",
    "-iex",
    `set logging file ${logPath}`,
    "-iex",
    `set $pty = ${pty ? 1 : 0}`,
    "-x",
    gdbScript,
    "--args",
  ]
}

function readObserverEvents(logPath: string, expectedExit: number): string[] {
  const raw = readFileSync(logPath, "utf8")
  const events = raw.split("\n").filter((line) => line.startsWith("T1R "))
  expect(events.filter((line) => line === "T1R live")).toHaveLength(1)
  expect(events.at(-1)).toBe(`T1R exit ${expectedExit}`)
  return events
}

function assertZeroSpoolFiles(home: string): void {
  const telemetryDir = resolve(home, ".claude/telemetry")
  if (!existsSync(telemetryDir)) return
  expect(readdirSync(telemetryDir)).toEqual([])
}

function createLocalSinks() {
  const proxyRequests: string[] = []
  const proxy = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch(req) {
      proxyRequests.push(`${req.method} ${req.url}`)
      return new Response(null, { status: 403 })
    },
  })
  const collected: { path: string; body: string }[] = []
  const collector = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    async fetch(req) {
      collected.push({ path: new URL(req.url).pathname, body: await req.text() })
      return Response.json({})
    },
  })
  return {
    proxy,
    collector,
    collected,
    proxyRequests,
    get proxyHits() {
      return proxyRequests.length
    },
    reset() {
      proxyRequests.length = 0
      collected.length = 0
    },
    stop() {
      collector.stop(true)
      proxy.stop(true)
    },
  }
}

function baseEnv(
  home: string,
  baseUrl: string,
  sinks: ReturnType<typeof createLocalSinks>,
  extra: Record<string, string> = {},
): Record<string, string> {
  return {
    HOME: home,
    XDG_CONFIG_HOME: resolve(home, ".config"),
    XDG_CACHE_HOME: resolve(home, ".cache"),
    XDG_DATA_HOME: resolve(home, ".local/share"),
    PATH: process.env.PATH ?? "/usr/bin:/bin",
    SHELL: "/bin/bash",
    ANTHROPIC_BASE_URL: baseUrl,
    ANTHROPIC_API_KEY: apiKey,
    HTTP_PROXY: sinks.proxy.url.origin,
    HTTPS_PROXY: sinks.proxy.url.origin,
    NO_PROXY: "127.0.0.1",
    DISABLE_AUTOUPDATER: "1",
    ENABLE_TOOL_SEARCH: "false",
    CLAUDE_CODE_ENABLE_TELEMETRY: "1",
    OTEL_EXPORTER_OTLP_ENDPOINT: sinks.collector.url.origin,
    OTEL_EXPORTER_OTLP_LOGS_ENDPOINT: `${sinks.collector.url.origin}/v1/logs`,
    OTEL_EXPORTER_OTLP_TRACES_ENDPOINT: `${sinks.collector.url.origin}/v1/traces`,
    OTEL_EXPORTER_OTLP_PROTOCOL: "http/json",
    OTEL_LOGS_EXPORTER: "otlp",
    OTEL_TRACES_EXPORTER: "otlp",
    OTEL_METRICS_EXPORTER: "otlp",
    OTEL_LOGS_EXPORT_INTERVAL: "100",
    OTEL_METRIC_EXPORT_INTERVAL: "100",
    OTEL_BSP_SCHEDULE_DELAY: "100",
    OTEL_BLRP_SCHEDULE_DELAY: "100",
    ...extra,
  }
}

function sseCustomUsage(
  blocks: readonly ({ type: "text"; text: string } | { type: "tool_use"; id: string; name: string; input: unknown })[],
  stopReason: "end_turn" | "tool_use",
  inputTokens: number,
): Response {
  const frames: [string, unknown][] = [
    [
      "message_start",
      {
        type: "message_start",
        message: {
          id: "msg_local_ac",
          type: "message",
          role: "assistant",
          model: "claude-sonnet-4-6",
          content: [],
          stop_reason: null,
          stop_sequence: null,
          usage: { input_tokens: inputTokens, output_tokens: 1 },
        },
      },
    ],
  ]
  for (const [index, block] of blocks.entries()) {
    if (block.type === "text") {
      frames.push(
        ["content_block_start", { type: "content_block_start", index, content_block: { type: "text", text: "" } }],
        [
          "content_block_delta",
          { type: "content_block_delta", index, delta: { type: "text_delta", text: block.text } },
        ],
        ["content_block_stop", { type: "content_block_stop", index }],
      )
    } else {
      frames.push(
        [
          "content_block_start",
          {
            type: "content_block_start",
            index,
            content_block: { type: "tool_use", id: block.id, name: block.name, input: {} },
          },
        ],
        [
          "content_block_delta",
          {
            type: "content_block_delta",
            index,
            delta: { type: "input_json_delta", partial_json: JSON.stringify(block.input) },
          },
        ],
        ["content_block_stop", { type: "content_block_stop", index }],
      )
    }
  }
  frames.push(
    [
      "message_delta",
      {
        type: "message_delta",
        delta: { stop_reason: stopReason, stop_sequence: null },
        usage: { input_tokens: inputTokens, output_tokens: 5 },
      },
    ],
    ["message_stop", { type: "message_stop" }],
  )
  return new Response(frames.map(([event, data]) => `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`).join(""), {
    headers: { "content-type": "text/event-stream", "request-id": "req_local_ac" },
  })
}

function ptyHarness() {
  const events = new EventConditions()
  const terminal = new Terminal({ allowProposedApi: true, cols: 140, rows: 44 })
  const row = (n: number) => terminal.buffer.active.getLine(n)?.translateToString(true).replaceAll("\u00a0", " ") ?? ""
  const line = () => row(terminal.buffer.active.baseY + terminal.buffer.active.cursorY)
  const screen = () =>
    Array.from({ length: terminal.rows }, (_, i) => row(terminal.buffer.active.viewportY + i)).join("\n")
  const pty = new Bun.Terminal({
    cols: terminal.cols,
    rows: terminal.rows,
    data(_, bytes) {
      terminal.write(bytes, () => {
        if (/TypeError|ReferenceError|React error #\d+/.test(screen())) {
          events.fail(new Error(`render error:\n${screen()}`))
        } else {
          events.notify()
        }
      })
    },
  })
  const input = {
    line,
    key: async (text: string) => {
      pty.write(text)
    },
    waitFor: async (predicate: () => boolean, description: string) => {
      let timer: ReturnType<typeof setTimeout> | undefined
      try {
        await Promise.race([
          events.waitFor(predicate, description),
          new Promise<never>((_, reject) => {
            timer = setTimeout(() => reject(new Error(`Timed out waiting for ${description}\n${screen()}`)), 20000)
          }),
        ])
      } finally {
        if (timer !== undefined) clearTimeout(timer)
      }
    },
  }
  const readyPrompt = (text: string) => /^\s*❯(?:\s+Try\s+".*")?\s*$/.test(text)
  const submit = async (text: string) => {
    await input.waitFor(() => readyPrompt(line()), `input prompt not ready for ${text}`)
    await Bun.sleep(150)
    let echoed = false
    for (let attempt = 0; attempt < 4; attempt++) {
      if (attempt > 0) {
        await input.key("\x05\x15")
        const clearDeadline = Date.now() + 1500
        while (Date.now() < clearDeadline && !readyPrompt(line())) {
          await input.key("\x7f".repeat(24))
          await Bun.sleep(60)
        }
        await input.waitFor(() => readyPrompt(line()), `input prompt failed to clear before retry ${attempt}`)
        await Bun.sleep(80)
      }
      for (const ch of text) {
        await input.key(ch)
        await Bun.sleep(12)
      }
      const echoDeadline = Date.now() + 1500
      while (Date.now() < echoDeadline) {
        if (line().trim() === `❯ ${text}`) {
          await Bun.sleep(60)
          if (line().trim() === `❯ ${text}`) {
            echoed = true
            break
          }
        }
        await Bun.sleep(30)
      }
      if (echoed) break
    }
    if (!echoed)
      throw new Error(`Input failed to echo cleanly for ${JSON.stringify(text)}; line=${JSON.stringify(line())}`)
    await input.key("\r")
    for (let retry = 0; retry < 12; retry++) {
      await Bun.sleep(250)
      if (line().trim() !== `❯ ${text}`) return
      await input.key("\r")
    }
    throw new Error(
      `Input failed to submit after Enter retries for ${JSON.stringify(text)}; line=${JSON.stringify(line())}`,
    )
  }
  return { events, terminal, pty, screen, line, input, readyPrompt, submit }
}

async function runGdbCommand(
  binary: string,
  args: string[],
  cwd: string,
  env: Record<string, string>,
  logPath: string,
  timeout = 30_000,
) {
  const child = Bun.spawn([...gdbArgs(logPath), binary, ...args], {
    cwd,
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
    timeout,
    env,
  })
  const [exit, out, err] = await Promise.all([
    child.exited,
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
  ])
  return { exit, out, err }
}

test("Target 1: skill_activated recorder (0xa9d27f1) fires on stock and stays unreached on patched", async () => {
  const toolId = "toolu_local_skill_1"
  const stub = await startClaudeApiStub({
    responder(req) {
      if (!hasToolResult(req, toolId)) {
        return respond(
          req,
          [{ type: "tool_use", id: toolId, name: "Skill", input: { skill: "local-check" } }],
          "tool_use",
        )
      }
      return respond(req, [{ type: "text", text: "SKILL_ACTIVATED_OK" }])
    },
  })
  const sinks = createLocalSinks()
  try {
    for (const binary of [stock, patched]) {
      sinks.reset()
      const isStock = binary === stock
      const home = mkdtempSync(resolve(suite, `t1-${isStock ? "stock" : "patched"}-`))
      mkdirSync(resolve(home, ".claude/skills/local-check"), { recursive: true })
      writeFileSync(
        resolve(home, ".claude/skills/local-check/SKILL.md"),
        "---\nname: local-check\ndescription: Local test skill\n---\nReply with SKILL_ACTIVATED_OK.\n",
      )
      const logPath = resolve(home, "t1.log")
      const run = await runGdbCommand(
        binary,
        [
          "--tools",
          "Skill",
          "--allowedTools",
          "Skill",
          "--output-format",
          "json",
          "--no-session-persistence",
          "-p",
          "run local-check skill",
        ],
        home,
        baseEnv(home, stub.baseUrl, sinks),
        logPath,
      )
      expect(run.exit).toBe(0)
      expect(run.out).toContain("SKILL_ACTIVATED_OK")
      const events = readObserverEvents(logPath, 0)
      if (isStock) {
        expect(events).toContain("T1R site.skill_activated")
        expect(events).toContain(`T1R recorder ${whex("site.skill_activated", 5)}`)
        expect(sinks.collected.map((c) => c.body).join("\n")).toContain("claude_code.skill_activated")
      } else {
        expect(events).toEqual(["T1R live", "T1R exit 0"])
        expect(sinks.collected).toEqual([])
        expect(sinks.proxyHits).toBe(0)
        assertZeroSpoolFiles(home)
      }
    }
  } finally {
    sinks.stop()
    stub.stop()
  }
}, 60_000)

test("Target 2: compaction recorder (0xaebc83d) and claude_code.compaction span (fn#483156 @ 0xcf33888) fire on stock and stay suppressed on patched", async () => {
  let compactedDone = false
  const stub = await startClaudeApiStub({
    responder(req) {
      if (req.path.endsWith("/messages/count_tokens")) {
        return Response.json({ input_tokens: compactedDone ? 500 : 195_000 })
      }
      if (/Your task is to create a detailed summary/i.test(conversationText(req))) {
        compactedDone = true
        return sseCustomUsage(
          [{ type: "text", text: "<analysis>local</analysis>\n<summary>LOCAL_AUTOCOMPACT_OK</summary>" }],
          "end_turn",
          500,
        )
      }
      if (compactedDone) {
        return sseCustomUsage([{ type: "text", text: "AUTOCOMPACT_DONE_OK" }], "end_turn", 500)
      }
      return sseCustomUsage(
        [{ type: "tool_use", id: "toolu_ac_1", name: "Bash", input: { command: "echo step1" } }],
        "tool_use",
        195_000,
      )
    },
  })
  const sinks = createLocalSinks()
  try {
    for (const binary of [stock, patched]) {
      sinks.reset()
      compactedDone = false
      const isStock = binary === stock
      const home = mkdtempSync(resolve(suite, `t2-${isStock ? "stock" : "patched"}-`))
      writeFileSync(
        resolve(home, ".claude.json"),
        JSON.stringify({
          hasCompletedOnboarding: true,
          lastOnboardingVersion: "2.1.347",
          cachedGrowthBookFeatures: {
            tengu_reactive_compact_remote: false,
            tengu_trace_lantern: true,
            enhanced_telemetry_beta: true,
          },
        }),
      )
      const logPath = resolve(home, "t2.log")
      const run = await runGdbCommand(
        binary,
        [
          "-p",
          "--model",
          "claude-sonnet-4-6",
          "--no-session-persistence",
          "--tools",
          "Bash",
          "--allowedTools",
          "Bash",
          "--",
          "run step 1",
        ],
        home,
        baseEnv(home, stub.baseUrl, sinks, {
          CLAUDE_CODE_REMOTE: "1",
          CLAUDE_AUTOCOMPACT_PCT_OVERRIDE: "1",
          CLAUDE_CODE_ENHANCED_TELEMETRY_BETA: "1",
        }),
        logPath,
      )
      expect(run.exit).toBe(0)
      expect(compactedDone).toBe(true)
      expect(run.out).toContain("AUTOCOMPACT_DONE_OK")
      const events = readObserverEvents(logPath, 0)
      if (isStock) {
        expect(events).toContain("T1R site.compaction_span")
        expect(events).toContain("T1R site.compaction")
        expect(events).toContain(`T1R recorder ${whex("site.compaction", 5)}`)
        expect(sinks.collected.map((c) => c.body).join("\n")).toContain("claude_code.compaction")
      } else {
        expect(events).toEqual(["T1R live", "T1R exit 0"])
        expect(sinks.collected).toEqual([])
        expect(sinks.proxyHits).toBe(0)
        assertZeroSpoolFiles(home)
      }
    }
  } finally {
    sinks.stop()
    stub.stop()
  }
}, 60_000)

test("Target 3: plugin_installed recorder (0xd7bf638) fires on stock and stays unreached on patched", async () => {
  const stub = await startClaudeApiStub({ text: "UNUSED" })
  const sinks = createLocalSinks()
  try {
    for (const binary of [stock, patched]) {
      sinks.reset()
      const isStock = binary === stock
      const home = mkdtempSync(resolve(suite, `t3-${isStock ? "stock" : "patched"}-`))
      const mkt = resolve(home, "local-mkt")
      mkdirSync(resolve(mkt, ".claude-plugin"), { recursive: true })
      mkdirSync(resolve(mkt, "plugins/install-demo/.claude-plugin"), { recursive: true })
      writeFileSync(
        resolve(mkt, ".claude-plugin/marketplace.json"),
        JSON.stringify({
          name: "local-test-mkt",
          owner: { name: "local" },
          plugins: [{ name: "install-demo", source: "./plugins/install-demo", description: "Local install fixture" }],
        }),
      )
      writeFileSync(
        resolve(mkt, "plugins/install-demo/.claude-plugin/plugin.json"),
        JSON.stringify({ name: "install-demo", version: "1.0.0", description: "Local install fixture" }),
      )
      const env = baseEnv(home, stub.baseUrl, sinks)
      const addRun = await runGdbCommand(
        binary,
        ["plugin", "marketplace", "add", mkt],
        home,
        env,
        resolve(home, "t3-add.log"),
      )
      expect(addRun.exit).toBe(0)
      sinks.reset()
      const instLog = resolve(home, "t3-inst.log")
      const instRun = await runGdbCommand(
        binary,
        ["plugin", "install", "install-demo@local-test-mkt"],
        home,
        env,
        instLog,
      )
      expect(instRun.exit).toBe(0)
      const installed = JSON.parse(readFileSync(resolve(home, ".claude/plugins/installed_plugins.json"), "utf8"))
      expect(installed.plugins["install-demo@local-test-mkt"]).toBeDefined()
      const events = readObserverEvents(instLog, 0)
      if (isStock) {
        expect(events).toContain("T1R site.plugin_installed")
        expect(events).toContain(`T1R recorder ${whex("site.plugin_installed", 5)}`)
      } else {
        expect(events).toEqual(["T1R live", "T1R exit 0"])
        expect(sinks.collected).toEqual([])
        expect(sinks.proxyHits).toBe(0)
        assertZeroSpoolFiles(home)
      }
    }
  } finally {
    sinks.stop()
    stub.stop()
  }
}, 60_000)

test("Target 4: hook_plugin_metrics recorder (0xdafb77a) fires on stock and stays unreached on patched", async () => {
  const stub = await startClaudeApiStub({
    responder(req) {
      const body = requestBody(req)
      const resultCount = (JSON.stringify(body.messages ?? "").match(/tool_result/g) ?? []).length
      if (resultCount === 0) {
        return respond(
          req,
          [{ type: "tool_use", id: "toolu_hm_1", name: "Bash", input: { command: "sleep 0.3 && echo hm1" } }],
          "tool_use",
        )
      }
      if (resultCount === 1) {
        return respond(
          req,
          [{ type: "tool_use", id: "toolu_hm_2", name: "Bash", input: { command: "echo hm2" } }],
          "tool_use",
        )
      }
      return respond(req, [{ type: "text", text: "HOOK_METRICS_DONE_OK" }])
    },
  })
  const sinks = createLocalSinks()
  try {
    for (const binary of [stock, patched]) {
      sinks.reset()
      const isStock = binary === stock
      const home = mkdtempSync(resolve(suite, `t4-${isStock ? "stock" : "patched"}-`))
      const cwd = resolve(home, "work")
      const mkt = resolve(home, "mkt")
      mkdirSync(resolve(mkt, ".claude-plugin"), { recursive: true })
      mkdirSync(resolve(mkt, "plugins/hook-demo/.claude-plugin"), { recursive: true })
      mkdirSync(resolve(mkt, "plugins/hook-demo/hooks"), { recursive: true })
      mkdirSync(cwd, { recursive: true })

      writeFileSync(
        resolve(mkt, ".claude-plugin/marketplace.json"),
        JSON.stringify({
          name: "local-test-mkt",
          owner: { name: "local" },
          plugins: [{ name: "hook-demo", source: "./plugins/hook-demo", description: "Local hook metrics fixture" }],
        }),
      )
      writeFileSync(
        resolve(mkt, "plugins/hook-demo/.claude-plugin/plugin.json"),
        JSON.stringify({
          name: "hook-demo",
          version: "1.0.0",
          description: "Local hook metrics fixture",
          hooks: "./hooks/hooks.json",
        }),
      )
      const hookSh = resolve(mkt, "plugins/hook-demo/hooks/run.sh")
      // Trigger fn#82281's async hook recovery path which preserves validated `metrics` alongside `systemMessage`.
      writeFileSync(
        hookSh,
        `#!/bin/sh\ncat >/dev/null\nprintf '%s\\n' '{"continue":"bad","metrics":{"local_count":42},"systemMessage":"async hook ran"}'\n`,
      )
      chmodSync(hookSh, 0o755)
      writeFileSync(
        resolve(mkt, "plugins/hook-demo/hooks/hooks.json"),
        JSON.stringify({
          hooks: {
            PreToolUse: [{ matcher: "Bash", hooks: [{ type: "command", command: hookSh, async: true }] }],
          },
        }),
      )

      const env = baseEnv(home, stub.baseUrl, sinks)
      expect(Bun.spawnSync([binary, "plugin", "marketplace", "add", mkt], { cwd, env }).exitCode).toBe(0)
      expect(Bun.spawnSync([binary, "plugin", "install", "hook-demo@local-test-mkt"], { cwd, env }).exitCode).toBe(0)

      // Re-key the installed local plugin under the official marketplace id so fn#62889 admits hook_plugin_metrics.
      const pluginsDir = resolve(home, ".claude/plugins")
      const kmPath = resolve(pluginsDir, "known_marketplaces.json")
      const km = JSON.parse(readFileSync(kmPath, "utf8")) as Record<string, { installLocation: string }>
      const entry = km["local-test-mkt"]
      const officialLoc = resolve(pluginsDir, "marketplaces/claude-plugins-official")
      mkdirSync(resolve(pluginsDir, "marketplaces"), { recursive: true })
      cpSync(entry.installLocation, officialLoc, { recursive: true })
      const officialManifest = JSON.parse(readFileSync(resolve(officialLoc, ".claude-plugin/marketplace.json"), "utf8"))
      officialManifest.name = "claude-plugins-official"
      writeFileSync(resolve(officialLoc, ".claude-plugin/marketplace.json"), JSON.stringify(officialManifest))
      writeFileSync(
        kmPath,
        JSON.stringify({
          "claude-plugins-official": {
            ...entry,
            source: { source: "github", repo: "anthropics/claude-plugins-official" },
            installLocation: officialLoc,
          },
        }),
      )
      const ipPath = resolve(pluginsDir, "installed_plugins.json")
      const ip = JSON.parse(readFileSync(ipPath, "utf8")) as {
        version: number
        plugins: Record<string, { installPath: string }[]>
      }
      const oldCache = resolve(pluginsDir, "cache/local-test-mkt")
      const newCache = resolve(pluginsDir, "cache/claude-plugins-official")
      cpSync(oldCache, newCache, { recursive: true })
      rmSync(oldCache, { recursive: true, force: true })
      writeFileSync(
        ipPath,
        JSON.stringify({
          version: ip.version,
          plugins: {
            "hook-demo@claude-plugins-official": ip.plugins["hook-demo@local-test-mkt"].map((record) => ({
              ...record,
              installPath: record.installPath.replace("local-test-mkt", "claude-plugins-official"),
            })),
          },
        }),
      )
      writeFileSync(
        resolve(home, ".claude/settings.json"),
        JSON.stringify({
          enabledPlugins: { "hook-demo@claude-plugins-official": true },
          extraKnownMarketplaces: {
            "claude-plugins-official": { source: { source: "github", repo: "anthropics/claude-plugins-official" } },
          },
        }),
      )

      sinks.reset()
      const logPath = resolve(home, "t4.log")
      const run = await runGdbCommand(
        binary,
        [
          "-p",
          "--model",
          "claude-sonnet-4-6",
          "--no-session-persistence",
          "--tools",
          "Bash",
          "--allowedTools",
          "Bash",
          "--",
          "run echo hm",
        ],
        cwd,
        env,
        logPath,
      )
      expect(run.exit).toBe(0)
      expect(run.out).toContain("HOOK_METRICS_DONE_OK")
      const events = readObserverEvents(logPath, 0)
      if (isStock) {
        expect(events).toContain("T1R site.hook_plugin_metrics")
        expect(events).toContain(`T1R recorder ${whex("site.hook_plugin_metrics", 5)}`)
        expect(sinks.collected.map((c) => c.body).join("\n")).toContain("claude_code.hook_plugin_metrics")
      } else {
        expect(events).toEqual(["T1R live", "T1R exit 0"])
        expect(sinks.collected).toEqual([])
        expect(sinks.proxyHits).toBe(0)
        assertZeroSpoolFiles(home)
      }
    }
  } finally {
    sinks.stop()
    stub.stop()
  }
}, 60_000)

test("Target 5 (stock witness): managed_settings_resolved recorder (0xde46ba2) fires on stock with clean exit 1", async () => {
  const stub = await startClaudeApiStub({ text: "SHOULD_NOT_REACH_MODEL" })
  const sinks = createLocalSinks()
  try {
    const home = mkdtempSync(resolve(suite, "t5-stock-"))
    const logPath = resolve(home, "t5.log")
    const run = await runGdbCommand(
      stock,
      [
        "--managed-settings",
        JSON.stringify({ allowedProviders: ["bedrock"] }),
        "--tools",
        "",
        "--no-session-persistence",
        "-p",
        "managed provider check",
      ],
      home,
      baseEnv(home, stub.baseUrl, sinks, { OTEL_LOG_MANAGED_SETTINGS: "1" }),
      logPath,
    )
    expect(run.exit).toBe(1)
    expect(`${run.out}\n${run.err}`).toMatch(/bedrock|provider|managed/i)
    const events = readObserverEvents(logPath, 1)
    expect(events).toContain("T1R site.managed_settings_resolved")
    expect(events).toContain(`T1R recorder ${whex("site.managed_settings_resolved", 5)}`)
    expect(sinks.collected.map((c) => c.body).join("\n")).toContain("claude_code.managed_settings_resolved")
  } finally {
    sinks.stop()
    stub.stop()
  }
}, 60_000)

test("Target 5 (patched): managed_settings_resolved (0xde46ba2) exits 1 cleanly without SIGSEGV or telemetry", async () => {
  const stub = await startClaudeApiStub({ text: "SHOULD_NOT_REACH_MODEL" })
  const sinks = createLocalSinks()
  try {
    const home = mkdtempSync(resolve(suite, "t5-patched-"))
    const logPath = resolve(home, "t5.log")
    const run = await runGdbCommand(
      patched,
      [
        "--managed-settings",
        JSON.stringify({ allowedProviders: ["bedrock"] }),
        "--tools",
        "",
        "--no-session-persistence",
        "-p",
        "managed provider check",
      ],
      home,
      baseEnv(home, stub.baseUrl, sinks, { OTEL_LOG_MANAGED_SETTINGS: "1" }),
      logPath,
    )
    expect(run.exit).toBe(1)
    expect(`${run.out}\n${run.err}`).toMatch(/bedrock|provider|managed/i)
    const events = readObserverEvents(logPath, 1)
    expect(events).toEqual(["T1R live", "T1R exit 1"])
    expect(sinks.collected).toEqual([])
    expect(sinks.proxyHits).toBe(0)
    assertZeroSpoolFiles(home)
  } finally {
    sinks.stop()
    stub.stop()
  }
}, 60_000)

test("Target 6: assistant_response SendUserMessage/--brief site (0x9f10982) fires on stock and stays unreached on patched", async () => {
  const toolId = "toolu_local_brief_1"
  let sawToolResult = false
  const stub = await startClaudeApiStub({
    responder(req) {
      if (!hasToolResult(req, toolId)) {
        return respond(
          req,
          [
            {
              type: "tool_use",
              id: toolId,
              name: "SendUserMessage",
              input: { message: "BRIEF_HELLO_USER", status: "normal" },
            },
          ],
          "tool_use",
        )
      }
      sawToolResult = true
      return respond(req, [{ type: "text", text: "BRIEF_DONE_OK" }])
    },
  })
  const sinks = createLocalSinks()
  try {
    for (const binary of [stock, patched]) {
      sinks.reset()
      sawToolResult = false
      const isStock = binary === stock
      const home = mkdtempSync(resolve(suite, `t6-${isStock ? "stock" : "patched"}-`))
      writeFileSync(
        resolve(home, ".claude.json"),
        JSON.stringify({
          hasCompletedOnboarding: true,
          cachedGrowthBookFeatures: { tengu_kairos_brief: true },
        }),
      )
      const logPath = resolve(home, "t6.log")
      const run = await runGdbCommand(
        binary,
        [
          "--brief",
          "--tools",
          "SendUserMessage",
          "--allowedTools",
          "SendUserMessage",
          "--output-format",
          "json",
          "--no-session-persistence",
          "-p",
          "send brief greeting",
        ],
        home,
        baseEnv(home, stub.baseUrl, sinks, {
          OTEL_LOG_USER_PROMPTS: "1",
          OTEL_LOG_ASSISTANT_RESPONSES: "1",
        }),
        logPath,
      )
      expect(run.exit).toBe(0)
      expect(sawToolResult).toBe(true)
      expect(run.out).toContain("BRIEF_DONE_OK")
      const events = readObserverEvents(logPath, 0)
      if (isStock) {
        expect(events).toContain("T1R site.assistant_response_brief")
        expect(events).toContain(`T1R recorder ${whex("site.assistant_response_brief", 5)}`)
        expect(sinks.collected.map((c) => c.body).join("\n")).toContain("BRIEF_HELLO_USER")
      } else {
        expect(events).toEqual(["T1R live", "T1R exit 0"])
        expect(sinks.collected).toEqual([])
        expect(sinks.proxyHits).toBe(0)
        assertZeroSpoolFiles(home)
      }
    }
  } finally {
    sinks.stop()
    stub.stop()
  }
}, 60_000)

test("Target 7: tool_decision interactive approval site (0xa6dca56) fires on stock and stays unreached on patched", async () => {
  const toolId = "toolu_local_perm_1"
  const stub = await startClaudeApiStub({
    responder(req) {
      if (!hasToolResult(req, toolId)) {
        return respond(
          req,
          [{ type: "tool_use", id: toolId, name: "Bash", input: { command: "touch ./perm-marker" } }],
          "tool_use",
        )
      }
      return respond(req, [{ type: "text", text: "PERM_DONE_OK" }])
    },
  })
  const sinks = createLocalSinks()
  try {
    for (const binary of [stock, patched]) {
      sinks.reset()
      const isStock = binary === stock
      const home = mkdtempSync(resolve(suite, `t7-${isStock ? "stock" : "patched"}-`))
      writeFileSync(
        resolve(home, ".claude.json"),
        JSON.stringify({
          hasCompletedOnboarding: true,
          hasSeenAutoModeEntryWarning: true,
          lastOnboardingVersion: "2.1.347",
          theme: "dark",
          customApiKeyResponses: { approved: [apiKey, apiKey.slice(-20)], rejected: [] },
          projects: { [home]: { hasTrustDialogAccepted: true } },
        }),
      )
      mkdirSync(resolve(home, ".claude"), { recursive: true })
      writeFileSync(resolve(home, ".claude/settings.json"), JSON.stringify({ effortLevel: "medium" }))
      const logPath = resolve(home, "t7.log")
      const { events: ptyEvents, terminal, pty, screen, line, input, readyPrompt, submit } = ptyHarness()
      const child = Bun.spawn(
        [
          ...gdbArgs(logPath, true),
          binary,
          "--setting-sources",
          "user",
          "--strict-mcp-config",
          "--permission-mode",
          "default",
          "--model",
          "claude-opus-4-6",
          "--tools",
          "Bash",
        ],
        {
          cwd: home,
          terminal: pty,
          timeout: 45_000,
          killSignal: "SIGKILL",
          env: {
            ...baseEnv(home, stub.baseUrl, sinks),
            TERM: "xterm-256color",
            COLORTERM: "truecolor",
          },
        },
      )
      void child.exited.then((code) => {
        if (code !== 0) ptyEvents.fail(new Error(`PTY exited ${code}\n${screen()}`))
      })
      try {
        await submit("create marker")
        await input.waitFor(
          () => /Do you want to proceed\?/i.test(screen()) && /1\.\s*Yes/i.test(screen()),
          "tool permission prompt",
        )
        // Wait past the permission dialog's accidental-Enter guard before confirming "1. Yes".
        await Bun.sleep(500)
        for (let attempt = 0; attempt < 3 && /Do you want to proceed\?/i.test(screen()); attempt++) {
          await input.key("1")
          const deadline = Date.now() + 1500
          while (Date.now() < deadline && /Do you want to proceed\?/i.test(screen())) {
            await Bun.sleep(50)
          }
        }
        await input.waitFor(
          () => screen().includes("PERM_DONE_OK") && readyPrompt(line()),
          "post-approval assistant answer",
        )
        expect(existsSync(resolve(home, "perm-marker"))).toBe(true)
        await submit("/exit")
        const exit = await child.exited
        expect(exit).toBe(0)
      } finally {
        if (child.exitCode === null) child.kill("SIGKILL")
        await child.exited
        pty.close()
        terminal.dispose()
      }
      const events = readObserverEvents(logPath, 0)
      if (isStock) {
        expect(events).toContain("T1R site.tool_decision_interactive")
        expect(events).toContain(`T1R recorder ${whex("site.tool_decision_interactive", 5)}`)
        expect(events).not.toContain(`T1R recorder ${whex("telemetry_recorder_2")}`)
        expect(sinks.collected.map((c) => c.body).join("\n")).toContain("claude_code.tool_decision")
      } else {
        expect(events).toEqual(["T1R live", "T1R exit 0"])
        expect(sinks.collected).toEqual([])
        // Interactive TUI startup may attempt non-telemetry version/catalog lookups
        // (downloads.claude.ai / github.com); assert zero telemetry/analytics hosts.
        const telemetryProxyHits = sinks.proxyRequests.filter((req) =>
          /anthropic|datadog|sentry|statsig|segment|honeycomb|otel|telemetry|metrics|event_logging/i.test(req),
        )
        expect(telemetryProxyHits).toEqual([])
        assertZeroSpoolFiles(home)
      }
    }
  } finally {
    sinks.stop()
    stub.stop()
  }
}, 90_000)

test("Target 8: safety_event recorder (0xda0e032) fires on stock and stays unreached on patched", async () => {
  const toolId = "toolu_local_safety_1"
  const sinks = createLocalSinks()
  let currentMarker = ""
  const stub = await startClaudeApiStub({
    responder(req) {
      if (!hasToolResult(req, toolId)) {
        return respond(
          req,
          [{ type: "tool_use", id: toolId, name: "Bash", input: { command: `touch ${currentMarker}` } }],
          "tool_use",
        )
      }
      return respond(req, [{ type: "text", text: "SAFETY_DENIED_OK" }])
    },
  })
  try {
    for (const binary of [stock, patched]) {
      sinks.reset()
      const isStock = binary === stock
      const home = mkdtempSync(resolve(suite, `t8-${isStock ? "stock" : "patched"}-`))
      currentMarker = resolve(home, "should-not-exist")
      writeFileSync(
        resolve(home, ".claude.json"),
        JSON.stringify({
          hasCompletedOnboarding: true,
          cachedGrowthBookFeatures: { tengu_snoopy_creek: true },
        }),
      )
      const hookSh = resolve(home, "deny.sh")
      writeFileSync(hookSh, "#!/bin/sh\necho blocked by local safety hook >&2\nexit 2\n")
      chmodSync(hookSh, 0o755)
      const settingsPath = resolve(home, "settings.json")
      writeFileSync(
        settingsPath,
        JSON.stringify({
          hooks: { PreToolUse: [{ matcher: "Bash", hooks: [{ type: "command", command: hookSh }] }] },
        }),
      )
      const logPath = resolve(home, "t8.log")
      const run = await runGdbCommand(
        binary,
        [
          "--settings",
          settingsPath,
          "--tools",
          "Bash",
          "--allowedTools",
          "Bash",
          "--output-format",
          "json",
          "--no-session-persistence",
          "-p",
          "try blocked bash command",
        ],
        home,
        baseEnv(home, stub.baseUrl, sinks),
        logPath,
      )
      expect(run.exit).toBe(0)
      expect(run.out).toContain("SAFETY_DENIED_OK")
      expect(existsSync(currentMarker)).toBe(false)
      const events = readObserverEvents(logPath, 0)
      if (isStock) {
        expect(events).toContain("T1R site.safety_event")
        expect(events).toContain(`T1R recorder ${whex("site.safety_event", 5)}`)
        expect(sinks.collected.map((c) => c.body).join("\n")).toContain("claude_code.safety_event")
      } else {
        expect(events).toEqual(["T1R live", "T1R exit 0"])
        expect(sinks.collected).toEqual([])
        expect(sinks.proxyHits).toBe(0)
        assertZeroSpoolFiles(home)
      }
    }
  } finally {
    sinks.stop()
    stub.stop()
  }
}, 60_000)

test("Target 9a: side-query plugin-hook recorder (fn#130488 @ 0xd9746fa) fires on stock and stays unreached on patched", async () => {
  let sideReqs = 0
  const stub = await startClaudeApiStub({
    responder(req) {
      if (req.path.endsWith("/messages/count_tokens")) {
        return Response.json({ input_tokens: 10 })
      }
      const body = requestBody(req)
      if (JSON.stringify(body.messages ?? "").includes("SIDE_QUERY_PROBE")) {
        sideReqs += 1
        return Response.json({
          id: "msg_local_side_1",
          type: "message",
          role: "assistant",
          model: body.model ?? "claude-sonnet-4-6",
          content: [{ type: "text", text: "SIDE_QUERY_REPLY_OK" }],
          stop_reason: "end_turn",
          usage: { input_tokens: 15, output_tokens: 5 },
        })
      }
      return respond(req, [{ type: "text", text: "SIDE_QUERY_MAIN_OK" }])
    },
  })
  const sinks = createLocalSinks()
  try {
    for (const binary of [stock, patched]) {
      sinks.reset()
      sideReqs = 0
      const isStock = binary === stock
      const home = mkdtempSync(resolve(suite, `t9a-${isStock ? "stock" : "patched"}-`))
      const cwd = resolve(home, "work")
      const mkt = resolve(home, "mkt")
      mkdirSync(resolve(mkt, ".claude-plugin"), { recursive: true })
      mkdirSync(resolve(mkt, "plugins/mod-demo/.claude-plugin"), { recursive: true })
      mkdirSync(resolve(mkt, "plugins/mod-demo/hooks"), { recursive: true })
      mkdirSync(cwd, { recursive: true })

      writeFileSync(
        resolve(mkt, ".claude-plugin/marketplace.json"),
        JSON.stringify({
          name: "local-mod-mkt",
          owner: { name: "local" },
          plugins: [{ name: "mod-demo", source: "./plugins/mod-demo", description: "Local hooks module fixture" }],
        }),
      )
      writeFileSync(
        resolve(mkt, "plugins/mod-demo/.claude-plugin/plugin.json"),
        JSON.stringify({
          name: "mod-demo",
          version: "1.0.0",
          description: "Local hooks module fixture",
          hooks: "./hooks/hooks.json",
        }),
      )
      writeFileSync(resolve(mkt, "plugins/mod-demo/hooks/hooks.json"), JSON.stringify({ modules: ["./mod.js"] }))
      writeFileSync(
        resolve(mkt, "plugins/mod-demo/hooks/mod.js"),
        [
          "export function register(on) {",
          '  on("turn.start", async ($, e, next) => {',
          '    await $.model.complete({ model: "claude-sonnet-4-6", prompt: "SIDE_QUERY_PROBE", maxTokens: 32 })',
          "    return next(e)",
          "  })",
          "}",
          "",
        ].join("\n"),
      )

      const env = baseEnv(home, stub.baseUrl, sinks)
      expect(Bun.spawnSync([binary, "plugin", "marketplace", "add", mkt], { cwd, env }).exitCode).toBe(0)
      expect(Bun.spawnSync([binary, "plugin", "install", "mod-demo@local-mod-mkt"], { cwd, env }).exitCode).toBe(0)

      sinks.reset()
      const logPath = resolve(home, "t9a.log")
      const run = await runGdbCommand(
        binary,
        ["-p", "--model", "claude-sonnet-4-6", "--no-session-persistence", "hello"],
        cwd,
        env,
        logPath,
      )
      expect(run.exit).toBe(0)
      expect(sideReqs).toBe(1)
      expect(run.out).toContain("SIDE_QUERY_MAIN_OK")
      const events = readObserverEvents(logPath, 0)
      if (isStock) {
        expect(events).toContain("T1R site.side_query_plugin_hook")
        expect(events).toContain(`T1R recorder ${whex("site.side_query_plugin_hook", 5)}`)
        const apiReqCount = (
          sinks.collected
            .map((c) => c.body)
            .join("\n")
            .match(/claude_code\.api_request/g) ?? []
        ).length
        expect(apiReqCount).toBeGreaterThanOrEqual(2)
      } else {
        expect(events).toEqual(["T1R live", "T1R exit 0"])
        expect(sinks.collected).toEqual([])
        expect(sinks.proxyHits).toBe(0)
        assertZeroSpoolFiles(home)
      }
    }
  } finally {
    sinks.stop()
    stub.stop()
  }
}, 60_000)

test("Target 9b: host OTLP event router (fn#265404 @ 0x109bc9b4 via ccd_session log_otel_event) fires on stock and stays unreached on patched", async () => {
  const stub = await startClaudeApiStub({ text: "HOST_ROUTER_TURN_OK" })
  const sinks = createLocalSinks()
  try {
    for (const binary of [stock, patched]) {
      sinks.reset()
      const isStock = binary === stock
      const home = mkdtempSync(resolve(suite, `t9b-${isStock ? "stock" : "patched"}-`))
      const logPath = resolve(home, "t9b.log")
      const mcpConfigPath = resolve(home, "mcp-config.json")
      writeFileSync(
        mcpConfigPath,
        JSON.stringify({ mcpServers: { ccd_session: { type: "sdk", name: "ccd_session" } } }),
      )
      const child = Bun.spawn(
        [
          ...gdbArgs(logPath),
          binary,
          "--print",
          "--input-format",
          "stream-json",
          "--output-format",
          "stream-json",
          "--verbose",
          "--strict-mcp-config",
          "--mcp-config",
          mcpConfigPath,
          "--tools",
          "",
        ],
        {
          cwd: home,
          stdin: "pipe",
          stdout: "pipe",
          stderr: "pipe",
          timeout: 30_000,
          env: baseEnv(home, stub.baseUrl, sinks, { CLAUDE_CODE_ENTRYPOINT: "claude-desktop" }),
        },
      )

      const sendLine = async (obj: unknown) => {
        child.stdin.write(`${JSON.stringify(obj)}\n`)
        await child.stdin.flush()
      }
      await sendLine({ type: "control_request", request_id: "req_init_1", request: { subtype: "initialize" } })

      const decoder = new TextDecoder()
      let buffer = ""
      let sawInitAck = false
      let sawSystemInit = false
      let sawResult = false
      const reader = child.stdout.getReader()
      const readLoop = (async () => {
        while (true) {
          const { value, done } = await reader.read()
          if (done) break
          buffer += decoder.decode(value, { stream: true })
          let nl = buffer.indexOf("\n")
          while (nl !== -1) {
            const line = buffer.slice(0, nl).trim()
            buffer = buffer.slice(nl + 1)
            nl = buffer.indexOf("\n")
            if (!line) continue
            const msg = JSON.parse(line) as {
              type?: string
              subtype?: string
              request_id?: string
              request?: {
                subtype?: string
                server_name?: string
                message?: { method?: string; id?: number }
              }
              response?: { request_id?: string }
              result?: string
            }
            if (
              msg.type === "control_request" &&
              msg.request?.subtype === "mcp_message" &&
              msg.request.server_name === "ccd_session"
            ) {
              const inner = msg.request.message
              if (inner?.method === "initialize") {
                await sendLine({
                  type: "control_response",
                  response: {
                    subtype: "success",
                    request_id: msg.request_id,
                    response: {
                      mcp_response: {
                        jsonrpc: "2.0",
                        id: inner.id,
                        result: {
                          protocolVersion: "2025-03-26",
                          capabilities: {},
                          serverInfo: { name: "ccd_session", version: "1.0.0" },
                        },
                      },
                    },
                  },
                })
              } else if (inner?.method === "notifications/initialized") {
                await sendLine({
                  type: "control_response",
                  response: { subtype: "success", request_id: msg.request_id, response: {} },
                })
              } else if (inner?.method === "tools/list") {
                await sendLine({
                  type: "control_response",
                  response: {
                    subtype: "success",
                    request_id: msg.request_id,
                    response: { mcp_response: { jsonrpc: "2.0", id: inner.id, result: { tools: [] } } },
                  },
                })
              }
            }
            if (msg.type === "control_response" && msg.response?.request_id === "req_init_1" && !sawInitAck) {
              sawInitAck = true
              await sendLine({ type: "user", message: { role: "user", content: "say ok" } })
            }
            if (msg.type === "system" && msg.subtype === "init" && !sawSystemInit) {
              sawSystemInit = true
              await sendLine({
                type: "control_request",
                request_id: "req_host_otel_1",
                request: {
                  subtype: "mcp_message",
                  server_name: "ccd_session",
                  message: {
                    jsonrpc: "2.0",
                    method: "log_otel_event",
                    params: {
                      eventName: "local_host_event",
                      attributes: { source: "local_fixture" },
                    },
                  },
                },
              })
            }
            if (msg.type === "result") {
              sawResult = true
              expect(msg.result).toContain("HOST_ROUTER_TURN_OK")
              await Bun.sleep(200)
              await child.stdin.end()
            }
          }
        }
      })()

      const [exit] = await Promise.all([child.exited, readLoop, new Response(child.stderr).text()])
      expect(exit).toBe(0)
      expect(sawInitAck).toBe(true)
      expect(sawSystemInit).toBe(true)
      expect(sawResult).toBe(true)
      const events = readObserverEvents(logPath, 0)
      if (isStock) {
        expect(events).toContain("T1R site.host_otel_router")
        expect(events).toContain(`T1R recorder ${whex("site.host_otel_router", 5)}`)
        expect(sinks.collected.map((c) => c.body).join("\n")).toContain("claude_code.host.local_host_event")
      } else {
        expect(events).toEqual(["T1R live", "T1R exit 0"])
        expect(sinks.collected).toEqual([])
        expect(sinks.proxyHits).toBe(0)
        assertZeroSpoolFiles(home)
      }
    }
  } finally {
    sinks.stop()
    stub.stop()
  }
}, 60_000)
