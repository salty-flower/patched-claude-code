import { afterAll, beforeAll, expect, test } from "bun:test"
import {
  chmodSync,
  closeSync,
  constants,
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readFileSync,
  renameSync,
  rmSync,
  watch,
  writeFileSync,
} from "node:fs"
import { basename, resolve } from "node:path"
import { Terminal } from "@xterm/headless"
import { directory, stock as stockPath } from "../../patch/aot-linux"
import { startClaudeApiStub } from "../helpers/claude-api-stub"
import { EventConditions } from "../helpers/event-conditions"
import { emptyPrompt } from "../helpers/pty-input"
import { conversationText, hasToolResult, respond } from "../helpers/workflow-history-stub"
import { hx, sym } from "./target-symbols"

const root = resolve(import.meta.dir, "../../..")
const suite = mkdtempSync(resolve(root, "staging/aot-tier1-"))
const stock = resolve(suite, "claude-stock")
const patched = resolve(root, directory, "claude")
const gdbScript = resolve(suite, "tier1-observe.gdb")
const apiKey = "sk-ant-dummy-local"
const answer = "AOT_TIER1_SURFACE_OK"

const tier1Breakpoints: readonly [number, string][] = [
  // Surface 2: OTel providers, metric readers, span/log processors, setMeter, and claude_code.* spans
  [sym("ctor.MeterProvider"), "ctor.MeterProvider"],
  [sym("ctor.PeriodicExportingMetricReader"), "ctor.PeriodicExportingMetricReader"],
  [sym("ctor.BasicTracerProvider"), "ctor.BasicTracerProvider"],
  [sym("otel_blrp_ctor"), "ctor.BatchProcessor"],
  [sym("ctor.SimpleSpanProcessor"), "ctor.SimpleSpanProcessor"],
  [sym("ctor.LoggerProvider"), "ctor.LoggerProvider"],
  [sym("metrics.setMeter"), "metrics.setMeter"],
  [sym("span.bash_subprocess"), "span.bash_subprocess"],
  [sym("span.interaction"), "span.interaction"],
  [sym("span.llm_request"), "span.llm_request"],
  [sym("span.tool_execution"), "span.tool_execution"],
  [sym("span.tool"), "span.tool"],
  [sym("span.hook"), "span.hook"],
  // Surface 3: Local profilers (startup, query, Perfetto, frame-timing, startup-timing, GC, CPU, diagnostics)
  [sym("profiler.startup_checkpoint"), "profiler.startup_checkpoint"],
  [sym("profiler.startup_report_writer"), "profiler.startup_report_writer"],
  [sym("profiler.perfetto_init"), "profiler.perfetto_init"],
  [sym("profiler.frame_timing_path"), "profiler.frame_timing_path"],
  [sym("profiler.diagnostics_log"), "profiler.diagnostics_log"],
  [sym("profiler.gc_timer_init"), "profiler.gc_timer_init"],
  [sym("profiler.gc_count_init"), "profiler.gc_count_init"],
  [sym("profiler.thread_cpu_init"), "profiler.thread_cpu_init"],
  [sym("profiler.startup_timing_emit"), "profiler.startup_timing_emit"],
  [sym("profiler.query_start"), "profiler.query_start"],
  [sym("profiler.query_checkpoint"), "profiler.query_checkpoint"],
  [sym("profiler.query_report_logger"), "profiler.query_report_logger"],
  [sym("profiler.query_report_getter"), "profiler.query_report_getter"],
  // Surface 4: Outbound W3C/env/API/MCP/query/subprocess trace propagation
  [sym("trace.w3c_extract"), "trace.w3c_extract"],
  [sym("trace.w3c_inject"), "trace.w3c_inject"],
  [sym("trace.extract_env_context"), "trace.extract_env_context"],
  [sym("trace.should_propagate"), "trace.should_propagate"],
  [sym("trace.get_current_traceparent"), "trace.get_current_traceparent"],
  [sym("trace.get_active_traceparent"), "trace.get_active_traceparent"],
  [sym("trace.get_trace_headers"), "trace.get_trace_headers"],
  [sym("trace.api_propagate_branch"), "trace.api_propagate_branch"],
  [sym("trace.query_metadata_traceparent"), "trace.query_metadata_traceparent"],
  [sym("trace.subprocess_tracker"), "trace.subprocess_tracker"],
  [sym("trace_mcp_caller"), "trace.mcp_caller"],
  [sym("trace_mcp_helper"), "trace.mcp_helper"],
  // Surface 5: Exporters (Prometheus, console, BigQuery, Datadog), 1p_failed_events. spool/replay, error dispatchers
  [sym("ctor.PrometheusExporter"), "ctor.PrometheusExporter"],
  [sym("exporter.wrap_console"), "exporter.wrap_console"],
  [sym("exporter.console_wrapper_fn"), "exporter.console_wrapper_fn"],
  [sym("exporter.bigquery_builder"), "exporter.bigquery_builder"],
  [sym("spool.init_1p"), "spool.init_1p"],
  [sym("spool.flush_queued_1p"), "spool.flush_queued_1p"],
  [sym("spool.export_1p"), "spool.export_1p"],
  [sym("spool.shutdown_1p"), "spool.shutdown_1p"],
  [sym("spool.write_failed"), "spool.write_failed"],
  [sym("spool.replay_failed"), "spool.replay_failed"],
  [sym("spool.send_1p_batch"), "spool.send_1p_batch"],
  [sym("exporter.datadog_gate"), "exporter.datadog_gate"],
  [sym("exporter.datadog_flush"), "exporter.datadog_flush"],
  [sym("exporter.datadog_send"), "exporter.datadog_send"],
  [sym("error.attach_sink"), "error.attach_sink"],
  [sym("error.log_error"), "error.log_error"],
]

beforeAll(async () => {
  copyFileSync(resolve(root, stockPath), stock)
  const hash = new Bun.CryptoHasher("sha256")
  for await (const chunk of Bun.file(stock).stream()) hash.update(chunk)
  expect(hash.digest("hex")).toBe("4e4eea994ca6eb684ac161b897e1871aa286d900b57cd7a0a813c96cdc394fb9")
  chmodSync(stock, 0o700)

  const lines = [
    "set pagination off",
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
    'printf "T1 live\\n"',
    "continue",
    "end",
    "if $force_query_profile",
    `  tbreak *($base+${hx("profiler_query_fold_end")})`,
    "  commands",
    "  silent",
    `  set *(long*)($r13-${hx("profiler_query_flag_disp")})=7`,
    '  printf "T1 forced_query_profile\\n"',
    "  continue",
    "  end",
    "end",
  ]
  for (const [offset, label] of tier1Breakpoints) {
    lines.push(
      `break *($base+0x${offset.toString(16)})`,
      "commands",
      "silent",
      `printf "T1 ${label}\\n"`,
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
    'printf "T1 exit %d\\n", $_exitcode',
    "",
  )
  writeFileSync(gdbScript, lines.join("\n"))
})

afterAll(() => rmSync(suite, { recursive: true, force: true }))

function tier1GdbArgs(logPath: string, opts: { forceQueryProfile?: boolean; pty?: boolean } = {}): string[] {
  return [
    "gdb",
    "-nx",
    "-batch",
    "--return-child-result",
    "-iex",
    `set logging file ${logPath}`,
    "-iex",
    `set $force_query_profile = ${opts.forceQueryProfile ? 1 : 0}`,
    "-iex",
    `set $pty = ${opts.pty ? 1 : 0}`,
    "-x",
    gdbScript,
    "--args",
  ]
}

function readTier1Events(logPath: string, expectedExit: number): string[] {
  const raw = readFileSync(logPath, "utf8")
  const events = raw.split("\n").filter((line) => line.startsWith("T1 "))
  expect(events.filter((line) => line === "T1 live")).toHaveLength(1)
  expect(events.at(-1)).toBe(`T1 exit ${expectedExit}`)
  return events
}

function allocateLoopbackPort(): number {
  const listener = Bun.listen({
    hostname: "127.0.0.1",
    port: 0,
    socket: {
      data() {},
    },
  })
  const { port } = listener
  listener.stop(true)
  return port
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
            timer = setTimeout(() => reject(new Error(`Timed out waiting for ${description}\n${screen()}`)), 18000)
          }),
        ])
      } finally {
        if (timer !== undefined) clearTimeout(timer)
      }
    },
  }
  const submit = async (text: string) => {
    await input.waitFor(() => emptyPrompt(line()), `input prompt not ready for ${text}`)
    await Bun.sleep(150)
    let echoed = false
    for (let attempt = 0; attempt < 4; attempt++) {
      if (attempt > 0 || !emptyPrompt(line())) {
        await input.key("\x05\x15")
        const clearDeadline = Date.now() + 1500
        while (Date.now() < clearDeadline && !emptyPrompt(line())) {
          await input.key("\x7f".repeat(24))
          await Bun.sleep(60)
        }
        await input.waitFor(() => emptyPrompt(line()), `input prompt failed to clear before retry ${attempt}`)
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
    for (let retry = 0; retry < 4; retry++) {
      await Bun.sleep(250)
      if (line().trim() !== `❯ ${text}`) return
      await input.key("\r")
    }
  }
  return { events, terminal, pty, screen, line, input, submit }
}

function stageSpoolBatch(home: string, seed: string) {
  const config = resolve(home, ".claude.json")
  const debug = resolve(home, ".claude/debug")
  const queue = resolve(home, ".claude/telemetry")
  mkdirSync(debug, { recursive: true })
  mkdirSync(queue, { recursive: true })
  const name = basename(seed)
  const initial = resolve(queue, name)
  copyFileSync(seed, initial)
  expect(Bun.spawnSync(["mkfifo", config]).exitCode).toBe(0)
  const fifo = openSync(config, constants.O_RDWR | constants.O_NONBLOCK)
  writeFileSync(fifo, "{}")
  const regular = resolve(home, "config-ready")
  writeFileSync(regular, "{}")
  let stagedPath = ""
  const observer = watch(debug, (_, file) => {
    if (stagedPath || !file?.endsWith(".txt")) return
    const id = file.slice(0, -4)
    stagedPath = resolve(queue, name.replace(name.split(".")[1], id))
    renameSync(initial, stagedPath)
    renameSync(regular, config)
    closeSync(fifo)
  })
  return {
    close() {
      observer.close()
      if (!stagedPath) closeSync(fifo)
    },
    get path() {
      return stagedPath
    },
  }
}

test("paired OTel claude_code.* metrics, spans, and provider/reader/processor constructors stay unconstructed in patched", async () => {
  const toolId = "toolu_tier1_otel_bash"
  const stockBytes = readFileSync(stock)
  const bashFlagWord = stockBytes.readUInt32LE(sym("string_table_bash_flag_base") + 4 * 0x2a53)
  const bashFlagOffset = sym("string_table_encoding_base") + (bashFlagWord >>> 7)
  const bashSubprocessFlag = stockBytes.toString("utf8", bashFlagOffset, bashFlagOffset + (bashFlagWord & 127))
  const stub = await startClaudeApiStub({
    responder(req) {
      if (!hasToolResult(req, toolId)) {
        return respond(
          req,
          [{ type: "tool_use", id: toolId, name: "Bash", input: { command: "printf AOT_OTEL_BASH_OK" } }],
          "tool_use",
        )
      }
      return respond(req, [{ type: "text", text: answer }])
    },
  })
  const proxy = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: () => new Response(null, { status: 403 }) })
  const collected: { path: string; body: string }[] = []
  const collector = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    async fetch(req) {
      collected.push({ path: new URL(req.url).pathname, body: await req.text() })
      return Response.json({})
    },
  })
  try {
    for (const binary of [stock, patched]) {
      collected.length = 0
      const home = mkdtempSync(resolve(suite, "otel-"))
      writeFileSync(
        resolve(home, ".claude.json"),
        JSON.stringify({
          hasCompletedOnboarding: true,
          cachedGrowthBookFeatures: {
            tengu_trace_lantern: true,
            enhanced_telemetry_beta: true,
            [bashSubprocessFlag]: true,
          },
        }),
      )
      const logPath = resolve(home, "tier1.log")
      const child = Bun.spawn(
        [
          ...tier1GdbArgs(logPath),
          binary,
          "--settings",
          JSON.stringify({
            hooks: { UserPromptSubmit: [{ hooks: [{ type: "command", command: "echo AOT_TIER1_HOOK" }] }] },
          }),
          "--tools",
          "Bash",
          "--allowedTools",
          "Bash",
          "--output-format",
          "json",
          "-p",
          "run local bash control",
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
            ANTHROPIC_BASE_URL: stub.baseUrl,
            ANTHROPIC_API_KEY: apiKey,
            HTTP_PROXY: proxy.url.origin,
            HTTPS_PROXY: proxy.url.origin,
            NO_PROXY: "127.0.0.1",
            DISABLE_AUTOUPDATER: "1",
            ENABLE_TOOL_SEARCH: "false",
            CLAUDE_CODE_ENABLE_TELEMETRY: "1",
            CLAUDE_CODE_ENHANCED_TELEMETRY_BETA: "1",
            ENABLE_BETA_TRACING_DETAILED: "1",
            BETA_TRACING_ENDPOINT: collector.url.origin,
            OTEL_EXPORTER_OTLP_ENDPOINT: collector.url.origin,
            OTEL_EXPORTER_OTLP_PROTOCOL: "http/json",
            OTEL_METRICS_EXPORTER: "otlp",
            OTEL_TRACES_EXPORTER: "otlp",
            OTEL_LOGS_EXPORTER: "otlp",
            OTEL_METRIC_EXPORT_INTERVAL: "100",
            OTEL_LOGS_EXPORT_INTERVAL: "100",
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

      const events = readTier1Events(logPath, 0)
      if (binary === stock) {
        for (const witness of [
          "T1 ctor.MeterProvider",
          "T1 ctor.PeriodicExportingMetricReader",
          "T1 ctor.BasicTracerProvider",
          "T1 ctor.BatchProcessor",
          "T1 ctor.LoggerProvider",
          "T1 metrics.setMeter",
          "T1 span.interaction",
          "T1 span.hook",
          "T1 span.llm_request",
          "T1 span.tool",
          "T1 span.tool_execution",
          "T1 span.bash_subprocess",
        ]) {
          expect(events).toContain(witness)
        }
        const metricPayloads = collected
          .filter((r) => r.path === "/v1/metrics")
          .map((r) => r.body)
          .join("\n")
        expect(metricPayloads).toContain("claude_code.session.count")
        expect(metricPayloads).toContain("claude_code.token.usage")
        expect(metricPayloads).toContain("claude_code.cost.usage")
        const tracePayloads = collected
          .filter((r) => r.path === "/v1/traces")
          .map((r) => r.body)
          .join("\n")
        expect(tracePayloads).toContain("claude_code.interaction")
        expect(tracePayloads).toContain("claude_code.hook")
        expect(tracePayloads).toContain("claude_code.llm_request")
        expect(tracePayloads).toContain("claude_code.tool.blocked_on_user")
        expect(tracePayloads).toContain("claude_code.tool.execution")
        expect(tracePayloads).toContain("claude_code.tool")
      } else {
        expect(events).toEqual(["T1 live", "T1 exit 0"])
        expect(collected).toEqual([])
      }
    }
  } finally {
    collector.stop(true)
    proxy.stop(true)
    stub.stop()
  }
}, 90000)

test("paired local profilers (startup, Perfetto, diagnostics, GC/CPU, PTY frame-timing, and GDB-forced query profiler) stay inert in patched", async () => {
  const stub = await startClaudeApiStub({
    responder(req) {
      if (req.path.endsWith("/count_tokens")) return Response.json({ input_tokens: 1 })
      return respond(req, [{ type: "text", text: answer }])
    },
  })
  const proxy = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: () => new Response(null, { status: 403 }) })
  try {
    // 1. Headless local profilers: PROFILE_STARTUP, PERFETTO_TRACE, DIAGNOSTICS_FILE, startup/turn timing, GC/CPU profilers.
    for (const binary of [stock, patched]) {
      const home = mkdtempSync(resolve(suite, "profilers-"))
      const perfettoPath = resolve(home, "perfetto-trace.json")
      const diagPath = resolve(home, "diagnostics.jsonl")
      const debugPath = resolve(home, "debug.log")
      const logPath = resolve(home, "tier1.log")
      const child = Bun.spawn(
        [
          ...tier1GdbArgs(logPath),
          binary,
          "--debug-file",
          debugPath,
          "--print",
          "--input-format",
          "stream-json",
          "--output-format",
          "stream-json",
          "--verbose",
          "--tools",
          "",
        ],
        {
          cwd: home,
          stdin: "pipe",
          stdout: "pipe",
          stderr: "pipe",
          timeout: 30000,
          env: {
            HOME: home,
            PATH: process.env.PATH,
            SHELL: "/bin/bash",
            ANTHROPIC_BASE_URL: stub.baseUrl,
            ANTHROPIC_API_KEY: apiKey,
            HTTP_PROXY: proxy.url.origin,
            HTTPS_PROXY: proxy.url.origin,
            NO_PROXY: "127.0.0.1",
            DISABLE_AUTOUPDATER: "1",
            CLAUDE_CODE_ENABLE_TELEMETRY: "1",
            OTEL_METRICS_EXPORTER: "none",
            OTEL_LOGS_EXPORTER: "none",
            OTEL_TRACES_EXPORTER: "none",
            CLAUDE_CODE_PROFILE_STARTUP: "1",
            CLAUDE_CODE_PERFETTO_TRACE: perfettoPath,
            CLAUDE_CODE_DIAGNOSTICS_FILE: diagPath,
            CLAUDE_CODE_EMIT_STARTUP_TIMING: "1",
            CLAUDE_CODE_PER_TURN_TIMING: "1",
            CLAUDE_CODE_COUNT_GARBAGE_COLLECTIONS: "1",
            CLAUDE_CODE_GC_TIMER_FOR_THIS_PROCESS: "1",
            CLAUDE_CODE_THREAD_CPU_ONE_IN: "1",
          },
        },
      )
      const stderrPromise = new Response(child.stderr).text()
      child.stdin.write(
        `${JSON.stringify({ type: "user", message: { role: "user", content: "local profiler control" } })}\n`,
      )
      await child.stdin.flush()
      let sawResult = false
      let pending = ""
      const decoder = new TextDecoder()
      for await (const chunk of child.stdout) {
        const lines = (pending + decoder.decode(chunk, { stream: true })).split("\n")
        pending = lines.pop() ?? ""
        for (const line of lines) {
          if (!line.trim()) continue
          const frame = JSON.parse(line)
          if (frame.type !== "result") continue
          expect(frame.result).toBe(answer)
          sawResult = true
          await Bun.sleep(300)
          await child.stdin.end()
        }
      }
      expect(await child.exited, await stderrPromise).toBe(0)
      expect(sawResult).toBe(true)

      const startupPerfFiles = [
        ...new Bun.Glob(".claude/startup-perf/*.txt").scanSync({ cwd: home, dot: true, absolute: true }),
      ]
      const debugText = existsSync(debugPath) ? readFileSync(debugPath, "utf8") : ""
      const events = readTier1Events(logPath, 0)
      if (binary === stock) {
        expect(startupPerfFiles.length).toBeGreaterThan(0)
        // External 2.1.347 dead-code-eliminates feature('PERFETTO_TRACING') file writes, leaving fn#71551's env read + debug log.
        expect(debugText).toContain(`[Perfetto] initializePerfettoTracing called, env value: ${perfettoPath}`)
        for (const witness of [
          "T1 profiler.startup_checkpoint",
          "T1 profiler.startup_report_writer",
          "T1 profiler.perfetto_init",
          "T1 profiler.gc_timer_init",
          "T1 profiler.gc_count_init",
          "T1 profiler.thread_cpu_init",
          "T1 profiler.startup_timing_emit",
        ]) {
          expect(events).toContain(witness)
        }
      } else {
        expect(startupPerfFiles).toEqual([])
        expect(existsSync(perfettoPath)).toBe(false)
        expect(existsSync(diagPath)).toBe(false)
        expect(debugText).not.toContain("[Perfetto]")
        expect(events).toEqual(["T1 live", "T1 exit 0"])
      }
    }

    // 2. Interactive PTY TUI control for CLAUDE_CODE_FRAME_TIMING_LOG / CLAUDE_CODE_FRAME_TIMING_SAMPLE_EVERY.
    for (const binary of [stock, patched]) {
      const home = mkdtempSync(resolve(suite, "frame-timing-"))
      writeFileSync(
        resolve(home, ".claude.json"),
        JSON.stringify({
          hasCompletedOnboarding: true,
          hasSeenAutoModeEntryWarning: true,
          lastOnboardingVersion: "2.1.347",
          customApiKeyResponses: { approved: [apiKey], rejected: [] },
          projects: { [home]: { hasTrustDialogAccepted: true } },
          theme: "dark",
        }),
      )
      mkdirSync(resolve(home, ".claude"), { recursive: true })
      writeFileSync(resolve(home, ".claude/settings.json"), JSON.stringify({ effortLevel: "medium" }))
      const frameLogPath = resolve(home, "frame-timing.jsonl")
      const logPath = resolve(home, "tier1-pty.log")
      const { events: ptyEvents, pty, input, screen, line, terminal, submit } = ptyHarness()
      const child = Bun.spawn(
        [
          ...tier1GdbArgs(logPath, { pty: true }),
          binary,
          "--setting-sources",
          "user",
          "--strict-mcp-config",
          "--permission-mode",
          "default",
          "--model",
          "claude-opus-4-6",
        ],
        {
          cwd: home,
          terminal: pty,
          timeout: 35000,
          killSignal: "SIGKILL",
          env: {
            HOME: home,
            PATH: process.env.PATH ?? "",
            SHELL: "/bin/bash",
            TERM: "xterm-256color",
            ANTHROPIC_API_KEY: apiKey,
            ANTHROPIC_BASE_URL: stub.baseUrl,
            HTTP_PROXY: proxy.url.origin,
            HTTPS_PROXY: proxy.url.origin,
            NO_PROXY: "127.0.0.1",
            DISABLE_AUTOUPDATER: "1",
            DISABLE_ERROR_REPORTING: "1",
            CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
            CLAUDE_CODE_FRAME_TIMING_LOG: frameLogPath,
            CLAUDE_CODE_FRAME_TIMING_SAMPLE_EVERY: "1",
          },
        },
      )
      void child.exited.then((code) => {
        if (code !== 0) ptyEvents.fail(new Error(`PTY exited ${code}\n${screen()}`))
      })
      try {
        await input.waitFor(
          () => emptyPrompt(line()),
          `${binary === stock ? "stock" : "patched"} TUI initial prompt render`,
        )
        await Bun.sleep(150)
        for (
          let attempt = 0;
          attempt < 4 && !(screen().includes("accept edits on") && emptyPrompt(line()));
          attempt++
        ) {
          await input.key("\x1b[Z")
          const deadline = Date.now() + 1500
          while (Date.now() < deadline && !(screen().includes("accept edits on") && emptyPrompt(line()))) {
            await Bun.sleep(40)
          }
        }
        await input.waitFor(
          () => screen().includes("accept edits on") && emptyPrompt(line()),
          `${binary === stock ? "stock" : "patched"} acceptEdits mode switch`,
        )
        await submit("/exit")
        expect(await child.exited).toBe(0)
      } finally {
        if (child.exitCode === null) child.kill("SIGKILL")
        await child.exited
        pty.close()
        terminal.dispose()
      }

      const events = readTier1Events(logPath, 0)
      if (binary === stock) {
        expect(events).toContain("T1 profiler.frame_timing_path")
        expect(existsSync(frameLogPath)).toBe(true)
        expect(readFileSync(frameLogPath, "utf8").trim().length).toBeGreaterThan(0)
      } else {
        expect(events).toEqual(["T1 live", "T1 exit 0"])
        expect(existsSync(frameLogPath)).toBe(false)
      }
    }

    // 3. CLAUDE_CODE_PROFILE_QUERY static constant-folding proof + paired GDB-forced interactive REPL turn control.
    const stockBytes = readFileSync(stock)
    // movq $0x6, -0x2a93e8(%r13) at 0x93b0d01..0x93b0d0c folds PROFILE_QUERY to false upstream.
    expect(stockBytes.subarray(sym("profiler_query_fold_start"), sym("profiler_query_fold_end")).toString("hex")).toBe(
      "49c785186cd5ff06000000",
    )
    for (const binary of [stock, patched]) {
      const home = mkdtempSync(resolve(suite, "query-profile-"))
      writeFileSync(
        resolve(home, ".claude.json"),
        JSON.stringify({
          hasCompletedOnboarding: true,
          hasSeenAutoModeEntryWarning: true,
          lastOnboardingVersion: "2.1.347",
          customApiKeyResponses: { approved: [apiKey], rejected: [] },
          projects: { [home]: { hasTrustDialogAccepted: true } },
          theme: "dark",
        }),
      )
      mkdirSync(resolve(home, ".claude"), { recursive: true })
      writeFileSync(resolve(home, ".claude/settings.json"), JSON.stringify({ effortLevel: "medium" }))
      const debugPath = resolve(home, "debug.log")
      const logPath = resolve(home, "tier1-query.log")
      const { events: ptyEvents, pty, input, screen, line, terminal, submit } = ptyHarness()
      const child = Bun.spawn(
        [
          ...tier1GdbArgs(logPath, { forceQueryProfile: true, pty: true }),
          binary,
          "--debug-file",
          debugPath,
          "--setting-sources",
          "user",
          "--strict-mcp-config",
          "--permission-mode",
          "default",
          "--model",
          "claude-opus-4-6",
          "--tools",
          "",
        ],
        {
          cwd: home,
          terminal: pty,
          timeout: 35000,
          killSignal: "SIGKILL",
          env: {
            HOME: home,
            PATH: process.env.PATH ?? "",
            SHELL: "/bin/bash",
            TERM: "xterm-256color",
            ANTHROPIC_BASE_URL: stub.baseUrl,
            ANTHROPIC_API_KEY: apiKey,
            HTTP_PROXY: proxy.url.origin,
            HTTPS_PROXY: proxy.url.origin,
            NO_PROXY: "127.0.0.1",
            DISABLE_AUTOUPDATER: "1",
            DISABLE_ERROR_REPORTING: "1",
            CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
            CLAUDE_CODE_PROFILE_QUERY: "1",
          },
        },
      )
      void child.exited.then((code) => {
        if (code !== 0) ptyEvents.fail(new Error(`PTY exited ${code}\n${screen()}`))
      })
      try {
        await input.waitFor(
          () => emptyPrompt(line()),
          `${binary === stock ? "stock" : "patched"} query-profile initial prompt`,
        )
        await submit("hi")
        await input.waitFor(
          () => screen().includes(answer) && emptyPrompt(line()),
          `${binary === stock ? "stock" : "patched"} query-profile answer`,
        )
        await submit("/exit")
        expect(await child.exited).toBe(0)
      } finally {
        if (child.exitCode === null) child.kill("SIGKILL")
        await child.exited
        pty.close()
        terminal.dispose()
      }

      const events = readTier1Events(logPath, 0)
      const uniqueEvents = [...new Set(events)]
      expect(uniqueEvents).toContain("T1 forced_query_profile")
      const debugText = existsSync(debugPath) ? readFileSync(debugPath, "utf8") : ""
      if (binary === stock) {
        expect(uniqueEvents).toContain("T1 profiler.query_checkpoint")
        expect(uniqueEvents).toContain("T1 profiler.query_report_getter")
        expect(debugText).toContain("QUERY PROFILING REPORT")
      } else {
        expect(events).toEqual(["T1 live", "T1 forced_query_profile", "T1 exit 0"])
        expect(debugText).not.toContain("QUERY PROFILING REPORT")
      }
    }
  } finally {
    proxy.stop(true)
    stub.stop()
  }
}, 120000)

test("paired outbound trace propagation blocks traceparent, tracestate, and baggage across API, HTTP MCP, and Bash subprocesses", async () => {
  const inboundTraceId = "4bf92f3577b34da6a3ce929d0e0e4736"
  const inboundTraceparent = `00-${inboundTraceId}-00f067aa0ba902b7-01`
  const inboundTracestate = "vendor=tier1canary"
  const inboundBaggage = "acct=tier1canary"
  const mcpToolId = "toolu_tier1_mcp_ping"
  const bashToolId = "toolu_tier1_bash_trace"

  const mcpHeaders: { traceparent: string | null; tracestate: string | null; baggage: string | null }[] = []
  const mcpServer = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    async fetch(req) {
      mcpHeaders.push({
        traceparent: req.headers.get("traceparent"),
        tracestate: req.headers.get("tracestate"),
        baggage: req.headers.get("baggage"),
      })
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

  const apiStub = await startClaudeApiStub({
    responder(req) {
      if (!hasToolResult(req, mcpToolId)) {
        return respond(req, [{ type: "tool_use", id: mcpToolId, name: "mcp__tplocal__ping", input: {} }], "tool_use")
      }
      if (!hasToolResult(req, bashToolId)) {
        return respond(
          req,
          [
            {
              type: "tool_use",
              id: bashToolId,
              name: "Bash",
              input: { command: 'printf "trace_env=%s|%s|%s" "$TRACEPARENT" "$TRACESTATE" "$BAGGAGE"' },
            },
          ],
          "tool_use",
        )
      }
      return respond(req, [{ type: "text", text: answer }])
    },
  })
  const collector = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: () => Response.json({}) })
  const proxy = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: () => new Response(null, { status: 403 }) })
  try {
    for (const binary of [stock, patched]) {
      mcpHeaders.length = 0
      const beforeApi = apiStub.requests.length
      const home = mkdtempSync(resolve(suite, "trace-prop-"))
      writeFileSync(
        resolve(home, ".claude.json"),
        JSON.stringify({
          hasCompletedOnboarding: true,
          cachedGrowthBookFeatures: { tengu_trace_lantern: true, enhanced_telemetry_beta: true },
        }),
      )
      const logPath = resolve(home, "tier1-trace.log")
      const child = Bun.spawn(
        [
          ...tier1GdbArgs(logPath),
          binary,
          "--strict-mcp-config",
          "--mcp-config",
          JSON.stringify({ mcpServers: { tplocal: { type: "http", url: `${mcpServer.url.origin}/mcp` } } }),
          "--allowedTools",
          "mcp__tplocal__ping,Bash",
          "--output-format",
          "json",
          "-p",
          "ping mcp and inspect shell env",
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
            ANTHROPIC_BASE_URL: apiStub.baseUrl,
            ANTHROPIC_API_KEY: apiKey,
            HTTP_PROXY: proxy.url.origin,
            HTTPS_PROXY: proxy.url.origin,
            NO_PROXY: "127.0.0.1",
            DISABLE_AUTOUPDATER: "1",
            ENABLE_TOOL_SEARCH: "false",
            TRACEPARENT: inboundTraceparent,
            TRACESTATE: inboundTracestate,
            BAGGAGE: inboundBaggage,
            CLAUDE_CODE_PROPAGATE_TRACEPARENT: "1",
            CLAUDE_CODE_ENABLE_TELEMETRY: "1",
            CLAUDE_CODE_ENHANCED_TELEMETRY_BETA: "1",
            ENABLE_BETA_TRACING_DETAILED: "1",
            BETA_TRACING_ENDPOINT: collector.url.origin,
            OTEL_EXPORTER_OTLP_ENDPOINT: collector.url.origin,
            OTEL_EXPORTER_OTLP_PROTOCOL: "http/json",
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

      const turnRequests = apiStub.requests.slice(beforeApi).filter((r) => r.path === "/v1/messages")
      expect(turnRequests).toHaveLength(3)
      expect(conversationText(turnRequests[1])).toContain("AOT_MCP_PONG")
      expect(mcpHeaders.length).toBeGreaterThanOrEqual(3)

      const events = readTier1Events(logPath, 0)
      if (binary === stock) {
        expect(turnRequests.some((r) => r.headers.traceparent?.includes(inboundTraceId))).toBe(true)
        expect(mcpHeaders.some((h) => h.traceparent?.includes(inboundTraceId))).toBe(true)
        expect(conversationText(turnRequests[2])).toMatch(
          new RegExp(`trace_env=00-${inboundTraceId}-[0-9a-f]{16}-01\\|${inboundTracestate}\\|${inboundBaggage}`),
        )
        for (const witness of [
          "T1 trace.extract_env_context",
          "T1 trace.w3c_extract",
          "T1 trace.w3c_inject",
          "T1 trace.should_propagate",
          "T1 trace.api_propagate_branch",
          "T1 trace.mcp_caller",
          "T1 trace.mcp_helper",
        ]) {
          expect(events).toContain(witness)
        }
      } else {
        expect(events).toEqual(["T1 live", "T1 exit 0"])
        for (const req of turnRequests) {
          expect(req.headers.traceparent).toBeUndefined()
          expect(req.headers.tracestate).toBeUndefined()
          expect(req.headers.baggage).toBeUndefined()
        }
        for (const h of mcpHeaders) {
          expect(h.traceparent).toBeNull()
          expect(h.tracestate).toBeNull()
          expect(h.baggage).toBeNull()
        }
        expect(conversationText(turnRequests[2])).toContain("trace_env=||")
      }
    }
  } finally {
    proxy.stop(true)
    collector.stop(true)
    apiStub.stop()
    mcpServer.stop(true)
  }
}, 90000)

test("paired console and Prometheus exporters emit telemetry on stock and stay unconstructed in patched", async () => {
  const consoleToolId = "toolu_tier1_console_bash"
  const consoleStub = await startClaudeApiStub({
    responder(req) {
      if (!hasToolResult(req, consoleToolId)) {
        return respond(
          req,
          [{ type: "tool_use", id: consoleToolId, name: "Bash", input: { command: "printf AOT_CONSOLE_BASH_OK" } }],
          "tool_use",
        )
      }
      return respond(req, [{ type: "text", text: answer }])
    },
  })
  const stub = await startClaudeApiStub({ text: answer })
  const proxy = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: () => new Response(null, { status: 403 }) })
  try {
    // 1. Console exporter control in plain-text -p mode (formatted json/stream-json strips 'console' upstream).
    for (const binary of [stock, patched]) {
      const home = mkdtempSync(resolve(suite, "console-exp-"))
      writeFileSync(
        resolve(home, ".claude.json"),
        JSON.stringify({
          hasCompletedOnboarding: true,
          cachedGrowthBookFeatures: { tengu_trace_lantern: true, enhanced_telemetry_beta: true },
        }),
      )
      const debugPath = resolve(home, "debug.log")
      const logPath = resolve(home, "tier1-console.log")
      const child = Bun.spawn(
        [
          ...tier1GdbArgs(logPath),
          binary,
          "--debug-file",
          debugPath,
          "--tools",
          "Bash",
          "--allowedTools",
          "Bash",
          "-p",
          "console exporter control",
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
            ANTHROPIC_BASE_URL: consoleStub.baseUrl,
            ANTHROPIC_API_KEY: apiKey,
            HTTP_PROXY: proxy.url.origin,
            HTTPS_PROXY: proxy.url.origin,
            NO_PROXY: "127.0.0.1",
            DISABLE_AUTOUPDATER: "1",
            ENABLE_TOOL_SEARCH: "false",
            CLAUDE_CODE_ENABLE_TELEMETRY: "1",
            CLAUDE_CODE_ENHANCED_TELEMETRY_BETA: "1",
            OTEL_METRICS_EXPORTER: "console",
            OTEL_TRACES_EXPORTER: "console",
            OTEL_LOGS_EXPORTER: "console",
            OTEL_METRIC_EXPORT_INTERVAL: "100",
            OTEL_LOGS_EXPORT_INTERVAL: "100",
          },
        },
      )
      const [exit, out, err] = await Promise.all([
        child.exited,
        new Response(child.stdout).text(),
        new Response(child.stderr).text(),
      ])
      expect(exit, err).toBe(0)
      const debugText = existsSync(debugPath) ? readFileSync(debugPath, "utf8") : ""
      const events = readTier1Events(logPath, 0)
      if (binary === stock) {
        expect(events).toContain("T1 exporter.wrap_console")
        expect(events).toContain("T1 exporter.console_wrapper_fn")
        expect(debugText).toContain("=== Resource Attributes ===")
        expect(out).toContain("claude_code.")
        expect(out).toContain(answer)
      } else {
        expect(events).toEqual(["T1 live", "T1 exit 0"])
        expect(debugText).not.toContain("=== Resource Attributes ===")
        expect(out.trim()).toBe(answer)
      }
    }

    // 2. Prometheus exporter control (OTEL_METRICS_EXPORTER=prometheus on loopback port).
    for (const binary of [stock, patched]) {
      const home = mkdtempSync(resolve(suite, "prom-exp-"))
      writeFileSync(resolve(home, ".claude.json"), JSON.stringify({ hasCompletedOnboarding: true }))
      const promPort = allocateLoopbackPort()
      const logPath = resolve(home, "tier1-prom.log")
      const child = Bun.spawn(
        [
          ...tier1GdbArgs(logPath),
          binary,
          "--print",
          "--input-format",
          "stream-json",
          "--output-format",
          "stream-json",
          "--verbose",
          "--tools",
          "",
        ],
        {
          cwd: home,
          stdin: "pipe",
          stdout: "pipe",
          stderr: "pipe",
          timeout: 30000,
          env: {
            HOME: home,
            PATH: process.env.PATH,
            SHELL: "/bin/bash",
            ANTHROPIC_BASE_URL: stub.baseUrl,
            ANTHROPIC_API_KEY: apiKey,
            HTTP_PROXY: proxy.url.origin,
            HTTPS_PROXY: proxy.url.origin,
            NO_PROXY: "127.0.0.1",
            DISABLE_AUTOUPDATER: "1",
            CLAUDE_CODE_ENABLE_TELEMETRY: "1",
            OTEL_METRICS_EXPORTER: "prometheus",
            OTEL_EXPORTER_PROMETHEUS_HOST: "127.0.0.1",
            OTEL_EXPORTER_PROMETHEUS_PORT: String(promPort),
          },
        },
      )
      let promStatus = 0
      let promBody = ""
      try {
        const stderrPromise = new Response(child.stderr).text()
        child.stdin.write(`${JSON.stringify({ type: "user", message: { role: "user", content: "prom control" } })}\n`)
        await child.stdin.flush()
        let pending = ""
        const decoder = new TextDecoder()
        for await (const chunk of child.stdout) {
          const lines = (pending + decoder.decode(chunk, { stream: true })).split("\n")
          pending = lines.pop() ?? ""
          for (const line of lines) {
            if (!line.trim()) continue
            const frame = JSON.parse(line)
            if (frame.type !== "result") continue
            expect(frame.result).toBe(answer)
            const metricsUrl = `http://127.0.0.1:${promPort}/metrics`
            if (binary === stock) {
              for (let attempt = 0; attempt < 25; attempt++) {
                const res = await fetch(metricsUrl).catch(() => null)
                if (res) {
                  promStatus = res.status
                  promBody = await res.text()
                  break
                }
                await Bun.sleep(100)
              }
            } else {
              await Bun.sleep(300)
              const res = await fetch(metricsUrl).catch(() => null)
              expect(res).toBeNull()
            }
            await child.stdin.end()
          }
        }
        expect(await child.exited, await stderrPromise).toBe(0)
      } finally {
        if (child.exitCode === null) child.kill("SIGKILL")
        await child.exited
      }
      const events = readTier1Events(logPath, 0)
      if (binary === stock) {
        expect(events).toContain("T1 ctor.MeterProvider")
        expect(promStatus).toBe(200)
        expect(promBody).toContain("# HELP")
        expect(promBody).toContain("claude_code")
      } else {
        expect(events).toEqual(["T1 live", "T1 exit 0"])
      }
    }
  } finally {
    proxy.stop(true)
    stub.stop()
    consoleStub.stop()
  }
}, 90000)

test("paired 1p_failed_events. spool writer, startup replayer, and error-reporting dispatchers stay inert in patched", async () => {
  const errStub = await startClaudeApiStub({
    responder: () =>
      Response.json(
        { type: "error", error: { type: "invalid_request_error", message: "LOCAL_TIER1_INVALID_REQUEST" } },
        { status: 400 },
      ),
  })
  const okStub = await startClaudeApiStub({ text: answer })
  let tunnels = 0
  const proxy = Bun.listen({
    hostname: "127.0.0.1",
    port: 0,
    socket: {
      data(socket, bytes) {
        if (bytes.toString().startsWith("CONNECT api.anthropic.com:443 ")) tunnels++
        socket.end("HTTP/1.1 403 Forbidden\r\nContent-Length: 0\r\nConnection: close\r\n\r\n")
      },
    },
  })
  const proxyUrl = `http://127.0.0.1:${proxy.port}`
  try {
    // Stage 1: Failing 500 API turn triggers logError/attachErrorLogSink + 1P failed-batch spool persistence on stock.
    let stockSpoolSeed = ""
    for (const binary of [stock, patched]) {
      tunnels = 0
      const home = mkdtempSync(resolve(suite, "spool-write-"))
      const logPath = resolve(home, "tier1-spool-write.log")
      const child = Bun.spawn(
        [...tier1GdbArgs(logPath), binary, "--tools", "", "--output-format", "json", "-p", "trigger 500 error"],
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
            ANTHROPIC_BASE_URL: errStub.baseUrl,
            ANTHROPIC_API_KEY: apiKey,
            HTTP_PROXY: proxyUrl,
            HTTPS_PROXY: proxyUrl,
            NO_PROXY: "127.0.0.1",
            DISABLE_AUTOUPDATER: "1",
          },
        },
      )
      const [exit, out, err] = await Promise.all([
        child.exited,
        new Response(child.stdout).text(),
        new Response(child.stderr).text(),
      ])
      expect(exit).toBe(1)
      expect(out + err).toContain("LOCAL_TIER1_INVALID_REQUEST")

      const spoolFiles = [
        ...new Bun.Glob(".claude/telemetry/1p_failed_events.*.json").scanSync({ cwd: home, dot: true, absolute: true }),
      ]
      const events = readTier1Events(logPath, 1)
      if (binary === stock) {
        expect(tunnels).toBeGreaterThan(0)
        expect(spoolFiles).toHaveLength(1)
        stockSpoolSeed = spoolFiles[0]
        const uniqueEvents = [...new Set(events)]
        for (const witness of [
          "T1 spool.init_1p",
          "T1 spool.flush_queued_1p",
          "T1 spool.replay_failed",
          "T1 error.log_error",
          "T1 exporter.bigquery_builder",
          "T1 exporter.datadog_gate",
        ]) {
          expect(uniqueEvents).toContain(witness)
        }
      } else {
        expect(tunnels).toBe(0)
        expect(spoolFiles).toEqual([])
        expect(events).toEqual(["T1 live", "T1 exit 1"])
      }
    }

    expect(stockSpoolSeed.length).toBeGreaterThan(0)
    const seedBytes = readFileSync(stockSpoolSeed)

    // Stage 2: Seeded 1p_failed_events.<bootstrap-uuid>.*.json batch replays on stock startup and stays untouched on patched.
    for (const binary of [stock, patched]) {
      tunnels = 0
      const home = mkdtempSync(resolve(suite, "spool-replay-"))
      const staged = stageSpoolBatch(home, stockSpoolSeed)
      const logPath = resolve(home, "tier1-spool-replay.log")
      try {
        const child = Bun.spawn(
          [
            ...tier1GdbArgs(logPath),
            binary,
            "--debug",
            "--session-id",
            basename(stockSpoolSeed).split(".")[1],
            "--tools",
            "",
            "--output-format",
            "json",
            "-p",
            "replay control",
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
              ANTHROPIC_BASE_URL: okStub.baseUrl,
              ANTHROPIC_API_KEY: apiKey,
              HTTP_PROXY: proxyUrl,
              HTTPS_PROXY: proxyUrl,
              NO_PROXY: "127.0.0.1",
              DISABLE_AUTOUPDATER: "1",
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

        const events = readTier1Events(logPath, 0)
        expect(existsSync(staged.path)).toBe(true)
        expect(readFileSync(staged.path).equals(seedBytes)).toBe(true)
        if (binary === stock) {
          expect(tunnels).toBeGreaterThan(0)
          const uniqueEvents = [...new Set(events)]
          expect(uniqueEvents).toContain("T1 spool.init_1p")
          expect(uniqueEvents).toContain("T1 spool.flush_queued_1p")
          expect(uniqueEvents).toContain("T1 spool.replay_failed")
        } else {
          expect(tunnels).toBe(0)
          expect(events).toEqual(["T1 live", "T1 exit 0"])
        }
      } finally {
        staged.close()
      }
    }
  } finally {
    proxy.stop(true)
    okStub.stop()
    errStub.stop()
  }
}, 90000)
