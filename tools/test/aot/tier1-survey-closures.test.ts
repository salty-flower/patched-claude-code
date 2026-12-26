import { afterAll, beforeAll, expect, test } from "bun:test"
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { resolve } from "node:path"
import { Terminal } from "@xterm/headless"
import { deriveAotAdmissionFromReceipt } from "../../patch/aot-admission"
import { directory, inputHash, stock as stockPath } from "../../patch/aot-linux"
import { startClaudeApiStub } from "../helpers/claude-api-stub"
import { EventConditions } from "../helpers/event-conditions"
import { emptyPrompt } from "../helpers/pty-input"
import { editOffset, hx, sym } from "./target-symbols"

const root = resolve(import.meta.dir, "../../..")
const suite = mkdtempSync(resolve(root, "staging/aot-tier1-surveys-"))
const stock = resolve(suite, "claude-stock")
const patched = resolve(root, directory, "claude")
const receiptPath = resolve(root, directory, "receipt.json")
const gdbScript = resolve(suite, "tier1-surveys.gdb")
const answer = "AOT_TIER1_SURVEY_OK"

type SurveySiteSpec = {
  site: number
  label: string
  editName: string
  editOffset: number
  original: string
  patched: string
}

const allSurveySites: readonly SurveySiteSpec[] = [
  {
    site: sym("survey_feedback_body_1"),
    label: "survey.106c1c8c",
    editName: "otel-recorder-body-fn252388-106c1c02",
    editOffset: editOffset("otel-recorder-body-fn252388-106c1c02"),
    original: "4157535648",
    patched: "418d460ac3",
  },
  {
    site: sym("survey_feedback_body_2"),
    label: "survey.106c1d3e",
    editName: "otel-recorder-body-fn252389-106c1c9e",
    editOffset: editOffset("otel-recorder-body-fn252389-106c1c9e"),
    original: "4157534883",
    patched: "418d460ac3",
  },
  {
    site: sym("survey_feedback_body_3"),
    label: "survey.106ca72a",
    editName: "otel-recorder-body-fn252435-106ca426",
    editOffset: editOffset("otel-recorder-body-fn252435-106ca426"),
    original: "4157535756",
    patched: "418d460ac3",
  },
  {
    site: sym("survey_feedback_body_4"),
    label: "survey.106cb228",
    editName: "otel-recorder-body-fn252438-106cb1c0",
    editOffset: editOffset("otel-recorder-body-fn252438-106cb1c0"),
    original: "4157535548",
    patched: "418d460ac3",
  },
  {
    site: sym("survey_feedback_body_5"),
    label: "survey.106cb2b2",
    editName: "otel-recorder-body-fn252439-106cb238",
    editOffset: editOffset("otel-recorder-body-fn252439-106cb238"),
    original: "4157535548",
    patched: "418d460ac3",
  },
  {
    site: sym("survey_feedback_body_6"),
    label: "survey.106cb32a",
    editName: "otel-recorder-body-fn252440-106cb2c2",
    editOffset: editOffset("otel-recorder-body-fn252440-106cb2c2"),
    original: "4157535548",
    patched: "418d460ac3",
  },
  {
    site: sym("survey_caller_1"),
    label: "survey.107901fc",
    editName: "otel-recorder-caller-fn255756-10790008",
    editOffset: editOffset("otel-recorder-caller-fn255756-10790008"),
    original: "488b442420",
    patched: "e9f4010000",
  },
  {
    site: sym("survey_caller_2"),
    label: "survey.1079048a",
    editName: "otel-recorder-caller-fn255757-1079026b",
    editOffset: editOffset("otel-recorder-caller-fn255757-1079026b"),
    original: "488b542410",
    patched: "e91f020000",
  },
  {
    site: sym("survey_transcript_prompt_body"),
    label: "survey.10790983",
    editName: "otel-recorder-body-fn255759-10790806",
    editOffset: editOffset("otel-recorder-body-fn255759-10790806"),
    original: "498b701049",
    patched: "418d460ac3",
  },
  {
    site: sym("survey_caller_3"),
    label: "survey.107917a6",
    editName: "otel-recorder-body-fn255765-1079166c",
    editOffset: editOffset("otel-recorder-body-fn255765-1079166c"),
    original: "498b501049",
    patched: "418d460ac3",
  },
  {
    site: sym("survey_caller_arm1"),
    label: "survey.10791906",
    editName: "otel-recorder-caller-fn255766-arm1-107917f9",
    editOffset: editOffset("otel-recorder-caller-fn255766-arm1-107917f9"),
    original: "488b442418",
    patched: "e90d010000",
  },
  {
    site: sym("survey_caller_arm2"),
    label: "survey.10791ac7",
    editName: "otel-recorder-caller-fn255766-arm2-10791926",
    editOffset: editOffset("otel-recorder-caller-fn255766-arm2-10791926"),
    original: "488b442418",
    patched: "e9a1010000",
  },
  {
    site: sym("survey_body_7"),
    label: "survey.107923bc",
    editName: "otel-recorder-body-fn255774-10792148",
    editOffset: editOffset("otel-recorder-body-fn255774-10792148"),
    original: "498b701041",
    patched: "418d460ac3",
  },
  {
    site: sym("survey_body_8"),
    label: "survey.10792672",
    editName: "otel-recorder-body-fn255775-107923ce",
    editOffset: editOffset("otel-recorder-body-fn255775-107923ce"),
    original: "498b501041",
    patched: "418d460ac3",
  },
  {
    site: sym("survey_body_9"),
    label: "survey.107928f8",
    editName: "otel-recorder-body-fn255776-10792684",
    editOffset: editOffset("otel-recorder-body-fn255776-10792684"),
    original: "498b701041",
    patched: "418d460ac3",
  },
  {
    site: sym("survey_pty_main_prompt"),
    label: "survey.107f69c7",
    editName: "otel-recorder-body-fn258423-107f6954",
    editOffset: editOffset("otel-recorder-body-fn258423-107f6954"),
    original: "498b781049",
    patched: "418d460ac3",
  },
  {
    site: sym("survey_claude_vscode_notification"),
    label: "survey.109bd1d7",
    editName: "otel-recorder-caller-fn265412-109bd137",
    editOffset: editOffset("otel-recorder-caller-fn265412-109bd137"),
    original: "498b952013d3ff",
    patched: "e9a00000009090",
  },
]

const postGuardProbes: readonly [number, string][] = [
  [sym("otel_blrp_ctor"), "ctor.BatchProcessor"],
  [sym("ctor.LoggerProvider"), "ctor.LoggerProvider"],
  [sym("otel_recorder_wrapper"), "otel.recorder_wrapper"],
  [sym("otel.wrapper_to_body"), "otel.wrapper_to_body"],
  [sym("analytics_sink_attached"), "tier2.sink_attached"],
]

beforeAll(async () => {
  copyFileSync(resolve(root, stockPath), stock)
  const hash = new Bun.CryptoHasher("sha256")
  for await (const chunk of Bun.file(stock).stream()) hash.update(chunk)
  expect(hash.digest("hex")).toBe(inputHash)
  chmodSync(stock, 0o700)

  const lines = [
    "set pagination off",
    "set startup-with-shell off",
    "set logging overwrite on",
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
    'printf "S1 live\\n"',
    "continue",
    "end",
    "if $clamp_post_compact",
    `  tbreak *($base+${hx("survey_clamp_pc")})`,
    "  commands",
    "  silent",
    `  set *(long*)($r13-${hx("survey_clamp_flag_disp")})=0x3ff0000000000000`,
    "  continue",
    "  end",
    "end",
    "if $force_transcript_ask",
    `  break *($base+${hx("survey_force_transcript_ask_pc")})`,
    "  commands",
    "  silent",
    "  set $rax=7",
    "  set $pc=*(unsigned long*)$rsp",
    "  set $rsp=$rsp+8",
    '  printf "S1 forced_transcript_ask\\n"',
    "  continue",
    "  end",
    "end",
  ]

  for (const { site, label } of allSurveySites) {
    lines.push(
      `break *($base+0x${site.toString(16)})`,
      "commands",
      "silent",
      `printf "S1 ${label}\\n"`,
      "continue",
      "end",
    )
  }
  for (const [offset, label] of postGuardProbes) {
    lines.push(
      `break *($base+0x${offset.toString(16)})`,
      "commands",
      "silent",
      `printf "S1 ${label}\\n"`,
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
    'printf "S1 exit %d\\n", $_exitcode',
    "",
  )
  writeFileSync(gdbScript, lines.join("\n"))
})

afterAll(() => rmSync(suite, { recursive: true, force: true }))

type GdbOpts = {
  pty?: boolean
  clampPostCompact?: boolean
  forceTranscriptAsk?: boolean
}

function surveyGdbArgs(logPath: string, opts: GdbOpts = {}): string[] {
  return [
    "gdb",
    "-nx",
    "-batch",
    "--return-child-result",
    "-iex",
    `set logging file ${logPath}`,
    "-iex",
    `set $pty = ${opts.pty ? 1 : 0}`,
    "-iex",
    `set $clamp_post_compact = ${opts.clampPostCompact ? 1 : 0}`,
    "-iex",
    `set $force_transcript_ask = ${opts.forceTranscriptAsk ? 1 : 0}`,
    "-x",
    gdbScript,
    "--args",
  ]
}

function readSurveyEvents(logPath: string, expectedExit: number): string[] {
  const raw = readFileSync(logPath, "utf8")
  const events = raw.split("\n").filter((line) => line.startsWith("S1 "))
  expect(events.filter((line) => line === "S1 live")).toHaveLength(1)
  expect(events.at(-1)).toBe(`S1 exit ${expectedExit}`)
  return events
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
  return { terminal, pty, screen, line, input }
}

async function waitForOtlpLog(
  collected: readonly { path: string; body: string }[],
  expectedSubstring: string,
  timeoutMs = 8000,
): Promise<void> {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    if (collected.some((r) => r.path === "/v1/logs" && r.body.includes(expectedSubstring))) {
      return
    }
    await Bun.sleep(50)
  }
  throw new Error(`Timed out waiting for OTLP /v1/logs containing ${JSON.stringify(expectedSubstring)}`)
}

async function submitPrompt(input: ReturnType<typeof ptyHarness>["input"], text: string): Promise<void> {
  if (!text || /[\r\n]/.test(text) || text.includes("\x1b")) {
    throw new Error("PTY submission must be one nonempty line without escapes")
  }
  await input.waitFor(() => emptyPrompt(input.line()), `input prompt not ready for ${text}`)
  await Bun.sleep(120)

  let echoed = false
  for (let attempt = 0; attempt < 4; attempt++) {
    if (attempt > 0 || !emptyPrompt(input.line())) {
      await input.key("\x05\x15")
      const clearDeadline = Date.now() + 1500
      while (Date.now() < clearDeadline && !emptyPrompt(input.line())) {
        await input.key("\x7f".repeat(24))
        await Bun.sleep(60)
      }
      await input.waitFor(() => emptyPrompt(input.line()), `input prompt failed to clear before retry ${attempt}`)
      await Bun.sleep(80)
    }

    for (const ch of text) {
      await input.key(ch)
      await Bun.sleep(12)
    }

    const echoDeadline = Date.now() + 1500
    while (Date.now() < echoDeadline) {
      if (input.line().trim() === `❯ ${text}`) {
        await Bun.sleep(60)
        if (input.line().trim() === `❯ ${text}`) {
          echoed = true
          break
        }
      }
      await Bun.sleep(30)
    }
    if (echoed) break
  }

  if (!echoed) {
    throw new Error(`Input failed to echo cleanly for ${JSON.stringify(text)}; line=${JSON.stringify(input.line())}`)
  }

  await input.key("\r")
  for (let retry = 0; retry < 4; retry++) {
    await Bun.sleep(250)
    if (input.line().trim() !== `❯ ${text}`) return
    await input.key("\r")
  }
}

// Stage offline mock Pro OAuth credentials without ANTHROPIC_API_KEY so
// isPolicyLimitsEligible() returns false and isPolicyAllowed('allow_product_feedback')
// fails open offline while all /v1/messages calls stay on loopback.
function stageMockOAuthHome(home: string, extraConfig: Record<string, unknown> = {}) {
  mkdirSync(resolve(home, ".claude"), { recursive: true })
  writeFileSync(
    resolve(home, ".claude/.credentials.json"),
    JSON.stringify({
      claudeAiOauth: {
        accessToken: "sk-ant-oat01-local-dummy-token",
        refreshToken: "rt-local-dummy",
        expiresAt: 4102444800000,
        scopes: ["user:inference", "user:profile"],
        subscriptionType: "pro",
      },
    }),
  )
  writeFileSync(resolve(home, ".claude/settings.json"), JSON.stringify({ effortLevel: "medium" }))
  writeFileSync(
    resolve(home, ".claude.json"),
    JSON.stringify({
      hasCompletedOnboarding: true,
      hasSeenAutoModeEntryWarning: true,
      lastOnboardingVersion: "2.1.347",
      oauthAccount: {
        accountUuid: "00000000-0000-4000-8000-000000000001",
        organizationUuid: "00000000-0000-4000-8000-000000000002",
        emailAddress: "local-survey@example.invalid",
      },
      projects: { [home]: { hasTrustDialogAccepted: true } },
      theme: "dark",
      ...extraConfig,
    }),
  )
}

function surveyEnv(
  home: string,
  apiBaseUrl: string,
  proxyOrigin: string,
  collectorOrigin: string,
  extra: Record<string, string> = {},
): Record<string, string> {
  return {
    HOME: home,
    PATH: process.env.PATH ?? "",
    SHELL: "/bin/bash",
    TERM: "xterm-256color",
    LANG: "C.UTF-8",
    ANTHROPIC_BASE_URL: apiBaseUrl,
    HTTP_PROXY: proxyOrigin,
    HTTPS_PROXY: proxyOrigin,
    NO_PROXY: "127.0.0.1",
    DISABLE_AUTOUPDATER: "1",
    _CLAUDE_CODE_ASSUME_FIRST_PARTY_BASE_URL: "1",
    CLAUDE_CODE_ENABLE_TELEMETRY: "1",
    CLAUDE_CODE_ENABLE_FEEDBACK_SURVEY_FOR_OTEL: "1",
    OTEL_EXPORTER_OTLP_ENDPOINT: collectorOrigin,
    OTEL_EXPORTER_OTLP_PROTOCOL: "http/json",
    OTEL_LOGS_EXPORTER: "otlp",
    OTEL_LOGS_EXPORT_INTERVAL: "100",
    OTEL_METRICS_EXPORTER: "none",
    OTEL_TRACES_EXPORTER: "none",
    ...extra,
  }
}

test("all 17 feedback_survey recorder sites, pre-construction edits, offline gate bytes, and releaseEligible hold", async () => {
  const stockBytes = readFileSync(stock)
  const patchedBytes = readFileSync(patched)
  const liveReport = deriveAotAdmissionFromReceipt(receiptPath, { root })
  const receipt = (await Bun.file(receiptPath).json()) as {
    releaseEligible: boolean
    aotEdits: { name: string; fileOffset: number; original: string; patched: string }[]
  }
  expect(receipt.releaseEligible).toBe(liveReport.releaseEligible)

  for (const spec of allSurveySites) {
    // Every target site in stock is a 5-byte E8 call to OTelRecorderWrapper 0x9586390.
    expect(stockBytes[spec.site]).toBe(0xe8)
    const target = spec.site + 5 + stockBytes.readInt32LE(spec.site + 1)
    expect(target).toBe(sym("otel_recorder_wrapper"))

    const byteLen = spec.original.length / 2
    expect(stockBytes.subarray(spec.editOffset, spec.editOffset + byteLen).toString("hex")).toBe(spec.original)
    expect(patchedBytes.subarray(spec.editOffset, spec.editOffset + byteLen).toString("hex")).toBe(spec.patched)
    expect(receipt.aotEdits).toContainEqual({
      name: spec.editName,
      fileOffset: spec.editOffset,
      original: spec.original,
      patched: spec.patched,
    })
  }

  // Binary proofs for offline-blocked gates documented in 2026-12-20-aot-local-tier1-surveys.md:
  // 1. fn#252387 (memory survey shouldShowTranscriptPrompt at 0x106c1be0) folds "external" !== "ant" to `return false`.
  expect(stockBytes.subarray(sym("survey_memory_fold_site"), sym("survey_memory_fold_site") + 5).toString("hex")).toBe(
    "418d4606c3",
  )
  // 2. DEFAULT_PLUGIN_FEEDBACK_SURVEY_CONFIG (0xa33f365) initializes probability (+0x18) to tagged int 0 (0x60(%r13)).
  expect(
    stockBytes.subarray(sym("survey_feedback_config_site"), sym("survey_feedback_config_site") + 8).toString("hex"),
  ).toBe("498b7d6048897e18")
  // 3. useLongContextSurvey (0xa560d1c) exits immediately when offline GrowthBook leaves probability === undefined ($0xa).
  expect(
    stockBytes.subarray(sym("survey_long_context_site"), sym("survey_long_context_site") + 6).toString("hex"),
  ).toBe("4883fb0a7409")
  // 4. claude-vscode log_event registration (0x109be02a) and mcp_message dispatch (0x10a62ef7) both gate on 0x8d5a0b8
  // (CLAUDE_CODE_ENTRYPOINT === "claude-vscode" && !CLAUDE_CODE_CHILD_SESSION && !CLAUDECODE).
  expect(
    sym("survey_vscode_registration_site") + 5 + stockBytes.readInt32LE(sym("survey_vscode_registration_site") + 1),
  ).toBe(sym("survey_vscode_gate"))
  expect(sym("survey_vscode_dispatch_site") + 5 + stockBytes.readInt32LE(sym("survey_vscode_dispatch_site") + 1)).toBe(
    sym("survey_vscode_gate"),
  )
})

test("paired SDK claude-vscode host-proxied survey notification closes 109bd1d7 naturally", async () => {
  const stub = await startClaudeApiStub({ text: answer })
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
      const home = mkdtempSync(resolve(suite, "sdk-vscode-"))
      stageMockOAuthHome(home)
      const logPath = resolve(home, "survey-sdk.log")
      const mcpConfigPath = resolve(home, "mcp-config.json")
      writeFileSync(
        mcpConfigPath,
        JSON.stringify({ mcpServers: { "claude-vscode": { type: "sdk", name: "claude-vscode" } } }),
      )
      const child = Bun.spawn(
        [
          ...surveyGdbArgs(logPath),
          binary,
          "--print",
          "--setting-sources",
          "user",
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
          timeout: 30000,
          env: surveyEnv(home, stub.baseUrl, proxy.url.origin, collector.url.origin, {
            CLAUDE_CODE_ENTRYPOINT: "claude-vscode",
          }),
        },
      )
      const stderrPromise = new Response(child.stderr).text()
      const sendLine = async (payload: unknown) => {
        child.stdin.write(`${JSON.stringify(payload)}\n`)
        await child.stdin.flush()
      }
      await sendLine({
        type: "control_request",
        request_id: "init_1",
        request: { subtype: "initialize" },
      })

      let sawInitAck = false
      let sawExperimentGates = false
      let sawSystemInit = false
      let sentLogEvent = false
      let sawResult = false
      let sawLogAck = false
      let closingStdin = false
      let pending = ""
      const decoder = new TextDecoder()
      for await (const chunk of child.stdout) {
        const lines = (pending + decoder.decode(chunk, { stream: true })).split("\n")
        pending = lines.pop() ?? ""
        for (const rawLine of lines) {
          if (!rawLine.trim()) continue
          const frame = JSON.parse(rawLine)
          if (frame.type === "control_response" && frame.response?.request_id === "init_1" && !sawInitAck) {
            sawInitAck = true
            await sendLine({ type: "user", message: { role: "user", content: "sdk survey control" } })
          } else if (frame.type === "control_request" && frame.request?.subtype === "mcp_message") {
            const msg = frame.request.message
            if (msg?.id === undefined) {
              if (msg?.method === "experiment_gates") sawExperimentGates = true
              await sendLine({
                type: "control_response",
                response: { subtype: "success", request_id: frame.request_id, response: {} },
              })
            } else {
              const result =
                msg.method === "initialize"
                  ? {
                      protocolVersion: "2024-11-05",
                      capabilities: { tools: {} },
                      serverInfo: { name: "claude-vscode", version: "1.0.0" },
                    }
                  : msg.method === "tools/list"
                    ? { tools: [] }
                    : {}
              await sendLine({
                type: "control_response",
                response: {
                  subtype: "success",
                  request_id: frame.request_id,
                  response: { mcp_response: { jsonrpc: "2.0", id: msg.id, result } },
                },
              })
            }
          } else if (frame.type === "system" && frame.subtype === "init" && !sawSystemInit) {
            sawSystemInit = true
            expect(frame.mcp_servers).toContainEqual({ name: "claude-vscode", status: "connected", source: "sdk" })
          } else if (frame.type === "result" && !sawResult) {
            expect(frame.result).toBe(answer)
            sawResult = true
          } else if (frame.type === "control_response" && frame.response?.request_id === "log_1") {
            expect(frame.response.subtype).toBe("success")
            sawLogAck = true
          }

          if (sawExperimentGates && sawSystemInit && !sentLogEvent) {
            sentLogEvent = true
            await sendLine({
              type: "control_request",
              request_id: "log_1",
              request: {
                subtype: "mcp_message",
                server_name: "claude-vscode",
                message: {
                  jsonrpc: "2.0",
                  method: "log_event",
                  params: {
                    eventName: "tengu_feedback_survey_event",
                    eventData: {
                      event_type: "appeared",
                      appearance_id: "sdk-vscode-app-1",
                      survey_type: "session",
                      time_since_session_start_ms: 1000,
                      user_turn_count: 1,
                    },
                  },
                },
              },
            })
          }

          if (sawResult && sawLogAck && !closingStdin) {
            closingStdin = true
            if (binary === stock) {
              await waitForOtlpLog(collected, "sdk-vscode-app-1")
            } else {
              await Bun.sleep(350)
            }
            await child.stdin.end()
          }
        }
      }

      expect(await child.exited, await stderrPromise).toBe(0)
      expect(sawInitAck).toBe(true)
      expect(sawExperimentGates).toBe(true)
      expect(sawSystemInit).toBe(true)
      expect(sentLogEvent).toBe(true)
      expect(sawResult).toBe(true)
      expect(sawLogAck).toBe(true)

      const events = readSurveyEvents(logPath, 0)
      if (binary === stock) {
        expect(events).toContain("S1 survey.109bd1d7")
        expect(events).toContain("S1 otel.recorder_wrapper")
        expect(events).toContain("S1 otel.wrapper_to_body")
        expect(events).toContain("S1 ctor.BatchProcessor")
        expect(events).toContain("S1 ctor.LoggerProvider")
        const logBodies = collected
          .filter((r) => r.path === "/v1/logs")
          .map((r) => r.body)
          .join("\n")
        expect(logBodies).toContain("feedback_survey")
        expect(logBodies).toContain("sdk-vscode-app-1")
      } else {
        expect(events).toEqual(["S1 live", "S1 exit 0"])
        expect(collected).toEqual([])
      }
    }
  } finally {
    collector.stop(true)
    proxy.stop(true)
    stub.stop()
  }
}, 90000)

test("paired interactive PTY main survey closes 107f69c7, 107901fc, 1079048a, 107917a6, 10791906, and 10791ac7 naturally", async () => {
  const stub = await startClaudeApiStub({ text: answer })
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
    // 1. Natural paired controls for followup_submitted (107f69c7, 107901fc, 107917a6, 10791ac7),
    // followup_skipped (10791906), and abandoned (1079048a).
    for (const mode of ["followup_submit", "followup_skip", "abandon"] as const) {
      for (const binary of [stock, patched]) {
        collected.length = 0
        const home = mkdtempSync(resolve(suite, `main-${mode}-`))
        stageMockOAuthHome(
          home,
          mode.startsWith("followup")
            ? {
                cachedGrowthBookFeatures: {
                  tengu_juniper_vale: { enabled: true, maxChars: 500, autoDismissAfterMs: 30000 },
                },
              }
            : {},
        )
        const logPath = resolve(home, "survey-main.log")
        const { pty, input, screen, line, terminal } = ptyHarness()
        const child = Bun.spawn(
          [
            ...surveyGdbArgs(logPath, { pty: true }),
            binary,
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
            timeout: 30000,
            killSignal: "SIGKILL",
            env: surveyEnv(home, stub.baseUrl, proxy.url.origin, collector.url.origin, {
              CLAUDE_FORCE_DISPLAY_SURVEY: "1",
            }),
          },
        )
        try {
          if (binary === stock) {
            await input.waitFor(
              () =>
                screen().includes("How is Claude doing") && screen().includes("? for shortcuts") && emptyPrompt(line()),
              "stock survey",
            )
            if (mode === "abandon") {
              await submitPrompt(input, "hi")
              await input.waitFor(() => screen().includes(answer) && emptyPrompt(line()), "stock abandon answer")
              await waitForOtlpLog(collected, "abandoned")
            } else {
              await input.key("1")
              await input.waitFor(() => screen().includes("esc to undo"), "stock undo window start")
              await input.waitFor(() => !screen().includes("esc to undo"), "stock undo window commit")
              await input.waitFor(() => screen().includes("esc to skip"), "stock followup box")
              if (mode === "followup_submit") {
                await input.key("too verbose\r")
                await waitForOtlpLog(collected, "followup_submitted")
              } else {
                await input.key("\x1b")
                await waitForOtlpLog(collected, "followup_skipped")
              }
              await Bun.sleep(150)
              await submitPrompt(input, "hi")
              await input.waitFor(() => screen().includes(answer) && emptyPrompt(line()), "stock post-survey answer")
            }
          } else {
            await input.waitFor(
              () => screen().includes("? for shortcuts") && emptyPrompt(line()),
              "patched initial prompt",
            )
            expect(screen()).not.toContain("How is Claude doing")
            await submitPrompt(input, "hi")
            await input.waitFor(() => screen().includes(answer) && emptyPrompt(line()), "patched answer")
          }
          await Bun.sleep(250)
          await submitPrompt(input, "/exit")
          expect(await child.exited).toBe(0)
        } finally {
          pty.close()
          if (child.exitCode === null) child.kill("SIGKILL")
          await child.exited
          terminal.dispose()
        }

        const events = readSurveyEvents(logPath, 0)
        if (binary === stock) {
          const logBodies = collected
            .filter((r) => r.path === "/v1/logs")
            .map((r) => r.body)
            .join("\n")
          expect(events).toContain("S1 survey.107f69c7")
          expect(logBodies).toContain("feedback_survey")
          if (mode === "followup_submit") {
            expect(events).toContain("S1 survey.107901fc")
            expect(events).toContain("S1 survey.107917a6")
            expect(events).toContain("S1 survey.10791ac7")
            expect(logBodies).toContain("followup_submitted")
          } else if (mode === "followup_skip") {
            expect(events).toContain("S1 survey.107901fc")
            expect(events).toContain("S1 survey.107917a6")
            expect(events).toContain("S1 survey.10791906")
            expect(logBodies).toContain("followup_skipped")
          } else {
            expect(events).toContain("S1 survey.1079048a")
            expect(logBodies).toContain("abandoned")
          }
        } else {
          expect(events).toEqual(["S1 live", "S1 exit 0"])
          expect(collected).toEqual([])
        }
      }
    }
  } finally {
    collector.stop(true)
    proxy.stop(true)
    stub.stop()
  }
}, 180000)

test("paired interactive PTY main survey transcript prompt closes 10790983 under GDB-forced shouldShowTranscriptPrompt", async () => {
  const stub = await startClaudeApiStub({ text: answer })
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
      const home = mkdtempSync(resolve(suite, "main-transcript-"))
      stageMockOAuthHome(home)
      const logPath = resolve(home, "survey-transcript.log")
      const { pty, input, screen, line, terminal } = ptyHarness()
      const child = Bun.spawn(
        [
          ...surveyGdbArgs(logPath, { pty: true, forceTranscriptAsk: true }),
          binary,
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
          timeout: 30000,
          killSignal: "SIGKILL",
          env: surveyEnv(home, stub.baseUrl, proxy.url.origin, collector.url.origin, {
            CLAUDE_FORCE_DISPLAY_SURVEY: "1",
          }),
        },
      )
      try {
        if (binary === stock) {
          await input.waitFor(
            () =>
              screen().includes("How is Claude doing") && screen().includes("? for shortcuts") && emptyPrompt(line()),
            "survey open",
          )
          await input.key("1")
          await input.waitFor(() => screen().includes("esc to undo"), "undo start")
          await input.waitFor(() => !screen().includes("esc to undo"), "undo commit")
          await input.waitFor(
            () => screen().includes("Can Anthropic look at your session transcript"),
            "transcript share prompt open",
          )
          await waitForOtlpLog(collected, "transcript_prompt_appeared")
          await input.key("n")
          await Bun.sleep(150)
          await submitPrompt(input, "hi")
          await input.waitFor(() => screen().includes(answer) && emptyPrompt(line()), "stock transcript answer")
        } else {
          await input.waitFor(
            () => screen().includes("? for shortcuts") && emptyPrompt(line()),
            "patched transcript initial prompt",
          )
          expect(screen()).not.toContain("How is Claude doing")
          await submitPrompt(input, "hi")
          await input.waitFor(() => screen().includes(answer) && emptyPrompt(line()), "patched transcript answer")
        }
        await Bun.sleep(250)
        await submitPrompt(input, "/exit")
        expect(await child.exited).toBe(0)
      } finally {
        pty.close()
        if (child.exitCode === null) child.kill("SIGKILL")
        await child.exited
        terminal.dispose()
      }

      const events = readSurveyEvents(logPath, 0)
      const uniqueEvents = [...new Set(events)]
      if (binary === stock) {
        expect(uniqueEvents).toContain("S1 forced_transcript_ask")
        expect(uniqueEvents).toContain("S1 survey.107f69c7")
        expect(uniqueEvents).toContain("S1 survey.107901fc")
        expect(uniqueEvents).toContain("S1 survey.10790983")
        const logBodies = collected
          .filter((r) => r.path === "/v1/logs")
          .map((r) => r.body)
          .join("\n")
        expect(logBodies).toContain("transcript_prompt_appeared")
      } else {
        expect(uniqueEvents).toEqual(["S1 live", "S1 exit 0"])
        expect(collected).toEqual([])
      }
    }
  } finally {
    collector.stop(true)
    proxy.stop(true)
    stub.stop()
  }
}, 120000)

test("paired interactive PTY post-compact survey closes 106cb228, 106cb2b2, and 106cb32a", async () => {
  const stub = await startClaudeApiStub({ text: answer })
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
    for (const mode of ["respond", "abandon"] as const) {
      for (const binary of [stock, patched]) {
        collected.length = 0
        const home = mkdtempSync(resolve(suite, `post-compact-${mode}-`))
        stageMockOAuthHome(home, {
          cachedGrowthBookFeatures: { tengu_post_compact_survey: true },
        })
        const logPath = resolve(home, "survey-compact.log")
        const { pty, input, screen, line, terminal } = ptyHarness()
        const child = Bun.spawn(
          [
            ...surveyGdbArgs(logPath, { pty: true, clampPostCompact: true }),
            binary,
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
            env: surveyEnv(home, stub.baseUrl, proxy.url.origin, collector.url.origin),
          },
        )
        try {
          await input.waitFor(
            () => screen().includes("? for shortcuts") && emptyPrompt(line()),
            "compact initial prompt",
          )
          await submitPrompt(input, "first message")
          await input.waitFor(() => screen().includes(answer) && emptyPrompt(line()), "compact first turn")
          await submitPrompt(input, "/compact")

          if (binary === stock) {
            await input.waitFor(() => /1:\s*Bad/.test(screen()) && emptyPrompt(line()), "post-compact survey open")
            if (mode === "respond") {
              await input.key("1")
              await input.waitFor(() => screen().includes("esc to undo"), "post-compact undo start")
              await input.waitFor(() => !screen().includes("esc to undo"), "post-compact undo commit")
              await waitForOtlpLog(collected, "responded")
            } else {
              await submitPrompt(input, "after compact")
              await input.waitFor(() => emptyPrompt(line()), "post-compact abandon turn")
              await waitForOtlpLog(collected, "abandoned")
            }
          } else {
            await input.waitFor(
              () => /Compacted|Conversation compacted/i.test(screen()) && emptyPrompt(line()),
              "patched natural compact complete",
            )
            expect(screen()).not.toMatch(/1:\s*Bad/)
            await submitPrompt(input, "after compact")
            await input.waitFor(() => emptyPrompt(line()), "patched post-compact turn")
          }

          await submitPrompt(input, "/exit")
          expect(await child.exited).toBe(0)
        } finally {
          pty.close()
          if (child.exitCode === null) child.kill("SIGKILL")
          await child.exited
          terminal.dispose()
        }

        const events = readSurveyEvents(logPath, 0)
        if (binary === stock) {
          const logBodies = collected
            .filter((r) => r.path === "/v1/logs")
            .map((r) => r.body)
            .join("\n")
          expect(events).toContain("S1 survey.106cb228")
          expect(logBodies).toContain("post_compact")
          if (mode === "respond") {
            expect(events).toContain("S1 survey.106cb2b2")
            expect(logBodies).toContain("responded")
          } else {
            expect(events).toContain("S1 survey.106cb32a")
            expect(logBodies).toContain("abandoned")
          }
        } else {
          expect(events).toEqual(["S1 live", "S1 exit 0"])
          expect(collected).toEqual([])
        }
      }
    }
  } finally {
    collector.stop(true)
    proxy.stop(true)
    stub.stop()
  }
}, 180000)
