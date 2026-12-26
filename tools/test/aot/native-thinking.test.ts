import { afterAll, beforeAll, expect, test } from "bun:test"
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { resolve } from "node:path"
import { Terminal } from "@xterm/headless"
import { deriveAotAdmissionFromReceipt } from "../../patch/aot-admission"
import { directory, stock as stockPath } from "../../patch/aot-linux"
import { type ClaudeApiRequest, startClaudeApiStub } from "../helpers/claude-api-stub"
import { EventConditions } from "../helpers/event-conditions"
import { recordOracleCheck } from "../helpers/oracle-evidence"
import { submitPtyText } from "../helpers/pty-input"
import { hasToolResult, requestBody, respond } from "../helpers/workflow-history-stub"
import { editOffset, hx } from "./target-symbols"

type ThinkingRequestBody = {
  model?: string
  stream?: boolean
  thinking?: { type?: string; display?: string }
  tools?: Array<{ name?: string }>
  messages?: Array<{ role?: string; content?: unknown }>
}

const root = resolve(import.meta.dir, "../../..")
const suite = mkdtempSync(resolve(root, "staging/aot-native-thinking-"))
const control = resolve(suite, "claude-stock")
const patched = resolve(root, directory, "claude")
const apiKey = "sk-ant-dummy-local"

// Classifier fixture only: protobuf field path 2 -> 1 -> 8, NOT a cryptographic server signature.
function signature(kind: string): string {
  const text = Buffer.from(kind)
  return Buffer.from([0x12, text.length + 4, 0x0a, text.length + 2, 0x42, text.length, ...text]).toString("base64")
}

const SUMMARY_SIG = signature("summary")
const NARRATION_SIG = signature("narration")

beforeAll(() => {
  copyFileSync(resolve(root, stockPath), control)
  const hash = new Bun.CryptoHasher("sha256")
  hash.update(new Uint8Array(readFileSync(control)))
  expect(hash.digest("hex")).toBe("4e4eea994ca6eb684ac161b897e1871aa286d900b57cd7a0a813c96cdc394fb9")
  chmodSync(control, 0o700)
})

afterAll(() => rmSync(suite, { recursive: true, force: true }))

function makeHome(settings: Record<string, unknown> = {}) {
  const home = mkdtempSync(resolve(suite, "home-"))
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
  writeFileSync(resolve(home, ".claude/settings.json"), JSON.stringify(settings))
  return home
}

function baseEnv(home: string, extraEnv: Record<string, string> = {}) {
  const proxy = "http://127.0.0.1:9"
  return {
    HOME: home,
    PATH: process.env.PATH ?? "",
    SHELL: "/bin/bash",
    TERM: "xterm-256color",
    ANTHROPIC_API_KEY: apiKey,
    HTTP_PROXY: proxy,
    HTTPS_PROXY: proxy,
    NO_PROXY: "127.0.0.1",
    DISABLE_AUTOUPDATER: "1",
    DISABLE_ERROR_REPORTING: "1",
    CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
    ...extraEnv,
  }
}

function ptyHarness(cols = 120, rows = 44) {
  const events = new EventConditions()
  const terminal = new Terminal({ allowProposedApi: true, cols, rows, scrollback: 2000 })
  const row = (n: number) => terminal.buffer.active.getLine(n)?.translateToString(true).replaceAll("\u00a0", " ") ?? ""
  const line = () => row(terminal.buffer.active.baseY + terminal.buffer.active.cursorY)
  const screen = () =>
    Array.from({ length: terminal.buffer.active.length }, (_, i) => row(i))
      .join("\n")
      .trimEnd()
  const viewport = () =>
    Array.from({ length: terminal.rows }, (_, i) => row(terminal.buffer.active.viewportY + i)).join("\n")
  const pty = new Bun.Terminal({
    cols: terminal.cols,
    rows: terminal.rows,
    data(_, bytes) {
      terminal.write(bytes, () => {
        if (/TypeError|ReferenceError|React error #\d+/.test(viewport())) events.fail(new Error("render error"))
        else events.notify()
      })
    },
  })
  const input = {
    line,
    key: async (text: string) => {
      pty.write(text)
    },
    waitFor: (predicate: () => boolean, description: string) => events.waitFor(predicate, description),
  }
  return { events, terminal, pty, screen, viewport, input }
}

function thinkingRequests(requests: ClaudeApiRequest[]) {
  return requests
    .filter((request) => request.path.endsWith("/v1/messages"))
    .map((request) => request.jsonBody as ThinkingRequestBody)
    .filter((body) => Boolean(body?.tools?.some((tool) => tool.name === "Read")))
}

async function captureInteractiveThinkingConfig(
  binary: string,
  options: { settings?: Record<string, unknown>; cliArgs?: string[] } = {},
) {
  const home = makeHome(options.settings ?? {})
  const stub = await startClaudeApiStub({
    responder(request) {
      if (request.path.endsWith("/count_tokens")) return Response.json({ input_tokens: 1 })
      return respond(request, [{ type: "text", text: "THINK_CFG_OK" }])
    },
  })
  const { pty, input, screen, events, terminal } = ptyHarness()
  const child = Bun.spawn(
    [
      binary,
      "--setting-sources",
      "user",
      "--strict-mcp-config",
      "--model",
      "claude-opus-4-6",
      "--tools",
      "Read",
      "--allowedTools",
      "Read",
      ...(options.cliArgs ?? []),
    ],
    {
      terminal: pty,
      cwd: home,
      timeout: 30000,
      killSignal: "SIGKILL",
      env: baseEnv(home, {
        ANTHROPIC_BASE_URL: stub.baseUrl,
        HTTP_PROXY: stub.baseUrl,
        HTTPS_PROXY: stub.baseUrl,
      }),
    },
  )
  void child.exited.then((code) => {
    if (code !== 0) events.fail(new Error(`PTY exited ${code}`))
  })
  try {
    await input.waitFor(() => screen().includes("❯"), "prompt")
    await Bun.sleep(400)
    await submitPtyText(input, "check thinking default")
    await input.waitFor(() => screen().includes("THINK_CFG_OK"), "answer")
    await Bun.sleep(300)
    await submitPtyText(input, "/exit")
    expect(await child.exited).toBe(0)
    const mainRequest = thinkingRequests(stub.requests)[0]
    expect(mainRequest).toBeDefined()
    return mainRequest?.thinking
  } finally {
    if (child.exitCode === null) child.kill("SIGKILL")
    await child.exited
    stub.stop()
    pty.close()
    terminal.dispose()
    rmSync(home, { recursive: true, force: true })
  }
}

async function capturePrintThinkingConfig(binary: string) {
  const home = makeHome({})
  const stub = await startClaudeApiStub({
    responder(request) {
      if (request.path.endsWith("/count_tokens")) return Response.json({ input_tokens: 1 })
      return respond(request, [{ type: "text", text: "PRINT_THINK_OK" }])
    },
  })
  try {
    const proc = Bun.spawn(
      [
        binary,
        "-p",
        "check print thinking default",
        "--setting-sources",
        "user",
        "--strict-mcp-config",
        "--model",
        "claude-opus-4-6",
        "--tools",
        "Read",
      ],
      {
        cwd: home,
        timeout: 30000,
        env: baseEnv(home, {
          ANTHROPIC_BASE_URL: stub.baseUrl,
          HTTP_PROXY: stub.baseUrl,
          HTTPS_PROXY: stub.baseUrl,
        }),
        stdout: "pipe",
        stderr: "pipe",
      },
    )
    const [exitCode, stderr] = await Promise.all([proc.exited, new Response(proc.stderr).text()])
    expect(exitCode, stderr).toBe(0)
    const mainRequest = thinkingRequests(stub.requests)[0]
    expect(mainRequest).toBeDefined()
    return mainRequest?.thinking
  } finally {
    stub.stop()
    rmSync(home, { recursive: true, force: true })
  }
}

function encodeSse(events: ReadonlyArray<readonly [event: string, data: Record<string, unknown>]>): string {
  return events.map(([event, data]) => `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`).join("")
}

function thinkingBlockEvents(
  index: number,
  thinking: string,
  sig: string,
): Array<readonly [string, Record<string, unknown>]> {
  return [
    [
      "content_block_start",
      { type: "content_block_start", index, content_block: { type: "thinking", thinking: "", signature: "" } },
    ],
    ["content_block_delta", { type: "content_block_delta", index, delta: { type: "thinking_delta", thinking } }],
    ["content_block_delta", { type: "content_block_delta", index, delta: { type: "signature_delta", signature: sig } }],
    ["content_block_stop", { type: "content_block_stop", index }],
  ]
}

function toolUseBlockEvents(
  index: number,
  id: string,
  name: string,
  inputObj: Record<string, unknown>,
): Array<readonly [string, Record<string, unknown>]> {
  return [
    [
      "content_block_start",
      { type: "content_block_start", index, content_block: { type: "tool_use", id, name, input: {} } },
    ],
    [
      "content_block_delta",
      {
        type: "content_block_delta",
        index,
        delta: { type: "input_json_delta", partial_json: JSON.stringify(inputObj) },
      },
    ],
    ["content_block_stop", { type: "content_block_stop", index }],
  ]
}

function textBlockEvents(index: number, text: string): Array<readonly [string, Record<string, unknown>]> {
  return [
    ["content_block_start", { type: "content_block_start", index, content_block: { type: "text", text: "" } }],
    ["content_block_delta", { type: "content_block_delta", index, delta: { type: "text_delta", text } }],
    ["content_block_stop", { type: "content_block_stop", index }],
  ]
}

function streamMessage(
  request: ClaudeApiRequest,
  id: string,
  blocks: Array<readonly [string, Record<string, unknown>]>,
  stopReason: "end_turn" | "tool_use",
): Response {
  const model = requestBody(request).model ?? "claude-opus-4-6"
  const body = encodeSse([
    [
      "message_start",
      {
        type: "message_start",
        message: {
          id,
          type: "message",
          role: "assistant",
          model,
          content: [],
          stop_reason: null,
          stop_sequence: null,
          usage: { input_tokens: 1, output_tokens: 1 },
        },
      },
    ],
    ...blocks,
    [
      "message_delta",
      {
        type: "message_delta",
        delta: { stop_reason: stopReason, stop_sequence: null },
        usage: { output_tokens: 10 },
      },
    ],
    ["message_stop", { type: "message_stop" }],
  ])
  return new Response(body, {
    headers: { "content-type": "text/event-stream", "request-id": `req_${id}` },
  })
}

async function runThinkingDisplayScenario(binary: string) {
  const home = makeHome({ permissions: { allow: ["Read"] } })
  const fixtureA = resolve(home, "fixture-a.txt")
  const fixtureB = resolve(home, "fixture-b.txt")
  writeFileSync(fixtureA, "FIXTURE_A_LINE_ONE\n")
  writeFileSync(fixtureB, "FIXTURE_B_LINE_ONE\n")

  const mainRequests: ThinkingRequestBody[] = []
  const stub = await startClaudeApiStub({
    responder(request) {
      if (request.path.endsWith("/count_tokens")) return Response.json({ input_tokens: 1 })
      const body = request.jsonBody as ThinkingRequestBody
      if (!body?.stream || !body?.tools?.some((tool) => tool.name === "Read")) {
        return respond(request, [{ type: "text", text: "Auxiliary reply" }])
      }
      mainRequests.push(body)
      if (!hasToolResult(request, "read_first_1")) {
        return streamMessage(
          request,
          "msg_think_1",
          [
            ...thinkingBlockEvents(0, "R1-THINK-LINE-A\nR1-THINK-LINE-B", SUMMARY_SIG),
            ...thinkingBlockEvents(1, "N1-NARRATION-MARKER", NARRATION_SIG),
            ...thinkingBlockEvents(2, " \n\t ", SUMMARY_SIG),
            ...toolUseBlockEvents(3, "read_first_1", "Read", { file_path: fixtureA }),
          ],
          "tool_use",
        )
      }
      if (!hasToolResult(request, "read_second_2")) {
        return streamMessage(
          request,
          "msg_think_2",
          [
            ...thinkingBlockEvents(0, "R2-BETWEEN-READS-MARKER", SUMMARY_SIG),
            ...toolUseBlockEvents(1, "read_second_2", "Read", { file_path: fixtureB }),
          ],
          "tool_use",
        )
      }
      return streamMessage(request, "msg_think_3", textBlockEvents(0, "THINKING_DONE_MARKER"), "end_turn")
    },
  })

  const { pty, input, screen, viewport, events, terminal } = ptyHarness(120, 48)
  const child = Bun.spawn(
    [
      binary,
      "--setting-sources",
      "user",
      "--strict-mcp-config",
      "--model",
      "claude-opus-4-6",
      "--tools",
      "Read",
      "--allowedTools",
      "Read",
      "--thinking-display",
      "summarized",
    ],
    {
      terminal: pty,
      cwd: home,
      timeout: 45000,
      killSignal: "SIGKILL",
      env: baseEnv(home, {
        ANTHROPIC_BASE_URL: stub.baseUrl,
        HTTP_PROXY: stub.baseUrl,
        HTTPS_PROXY: stub.baseUrl,
      }),
    },
  )
  void child.exited.then((code) => {
    if (code !== 0) events.fail(new Error(`PTY exited ${code}`))
  })

  try {
    await input.waitFor(() => screen().includes("❯"), "prompt")
    await Bun.sleep(400)
    await submitPtyText(input, "inspect fixture twice")
    await input.waitFor(() => screen().includes("THINKING_DONE_MARKER"), "final text")
    await Bun.sleep(500)
    const normalScreen = screen()

    // Toggle Ctrl+O transcript mode and back to ensure native transcript stays healthy.
    pty.write("\x0f")
    await input.waitFor(() => /ctrl\+o|transcript/i.test(viewport()), "transcript view")
    await Bun.sleep(300)
    const transcriptScreen = screen()
    pty.write("\x0f")
    await input.waitFor(() => viewport().includes("❯"), "normal view restored")
    await Bun.sleep(300)

    await submitPtyText(input, "/exit")
    expect(await child.exited).toBe(0)
    return { normalScreen, transcriptScreen, mainRequests }
  } finally {
    if (child.exitCode === null) child.kill("SIGKILL")
    await child.exited
    stub.stop()
    pty.close()
    terminal.dispose()
    rmSync(home, { recursive: true, force: true })
  }
}

async function runLiveCompleteGdbProbe(binary: string) {
  const home = makeHome({})
  const gdbLog = resolve(home, "thinking-complete.gdb.log")
  const gdbScript = resolve(home, "thinking-complete.gdb")
  writeFileSync(
    gdbScript,
    `${[
      "set pagination off",
      "set confirm off",
      "set interactive-mode off",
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
      'printf "AOT live\\n"',
      "continue",
      "end",
      `break *($base+${hx("thinking_clear_probe")})`,
      "commands",
      "silent",
      'printf "AOT complete-clear\\n"',
      "continue",
      "end",
      `break *($base+${hx("thinking_mirror_30s_probe")})`,
      "commands",
      "silent",
      'printf "AOT complete-mirror\\n"',
      "continue",
      "end",
      "continue",
      "if $_isvoid($_exitcode)",
      "call (long)signal(21, 1)",
      "continue",
      "end",
      'printf "AOT exit %d\\n", $_exitcode',
    ].join("\n")}\n`,
  )

  const stub = await startClaudeApiStub({
    responder(request) {
      if (request.path.endsWith("/count_tokens")) return Response.json({ input_tokens: 1 })
      const body = request.jsonBody as ThinkingRequestBody
      if (!body?.stream || !body?.tools?.some((tool) => tool.name === "Read")) {
        return respond(request, [{ type: "text", text: "Auxiliary reply" }])
      }
      return streamMessage(
        request,
        "msg_gdb_complete",
        [...thinkingBlockEvents(0, "GDB-COMPLETE-SUMMARY", SUMMARY_SIG), ...textBlockEvents(1, "GDB_COMPLETE_DONE")],
        "end_turn",
      )
    },
  })

  const { pty, input, screen, events, terminal } = ptyHarness(120, 40)
  const child = Bun.spawn(
    [
      "bash",
      "-c",
      'tty_path=$(tty); exec gdb -nx -batch --return-child-result -iex "set inferior-tty $tty_path" "$@" </dev/null >/dev/null 2>&1',
      "--",
      "-iex",
      `set logging file ${gdbLog}`,
      "-x",
      gdbScript,
      "--args",
      binary,
      "--setting-sources",
      "user",
      "--strict-mcp-config",
      "--model",
      "claude-opus-4-6",
      "--tools",
      "Read",
      "--thinking-display",
      "summarized",
    ],
    {
      terminal: pty,
      cwd: home,
      timeout: 45000,
      killSignal: "SIGKILL",
      env: baseEnv(home, {
        ANTHROPIC_BASE_URL: stub.baseUrl,
        HTTP_PROXY: stub.baseUrl,
        HTTPS_PROXY: stub.baseUrl,
      }),
    },
  )
  void child.exited.then((code) => {
    if (code !== 0) events.fail(new Error(`GDB PTY exited ${code}`))
  })
  try {
    await input.waitFor(() => screen().includes("❯"), "gdb prompt")
    await Bun.sleep(400)
    await submitPtyText(input, "complete one thinking block")
    await input.waitFor(() => screen().includes("GDB_COMPLETE_DONE"), "gdb final text")
    await Bun.sleep(300)
    const renderedScreen = screen()
    await submitPtyText(input, "/exit")
    const exitCode = await child.exited
    const logText = readFileSync(gdbLog, "utf8")
    expect(exitCode, `gdb log:\n${logText}\nscreen:\n${renderedScreen}`).toBe(0)
    return {
      renderedScreen,
      events: logText.split("\n").filter((entry) => entry.startsWith("AOT ")),
    }
  } finally {
    if (child.exitCode === null) child.kill("SIGKILL")
    await child.exited
    stub.stop()
    pty.close()
    terminal.dispose()
    rmSync(home, { recursive: true, force: true })
  }
}

test("interactive default requests summarized thinking when unset while preserving true, false, CLI override, and --print", async () => {
  const stockUnset = await captureInteractiveThinkingConfig(control)
  const patchedUnset = await captureInteractiveThinkingConfig(patched)
  expect(stockUnset?.display).toBe("updates")
  expect(patchedUnset?.display).toBe("summarized")

  const stockTrue = await captureInteractiveThinkingConfig(control, {
    settings: { showThinkingSummaries: true },
  })
  const patchedTrue = await captureInteractiveThinkingConfig(patched, {
    settings: { showThinkingSummaries: true },
  })
  expect(stockTrue?.display).toBe("summarized")
  expect(patchedTrue?.display).toBe("summarized")

  const stockFalse = await captureInteractiveThinkingConfig(control, {
    settings: { showThinkingSummaries: false },
  })
  const patchedFalse = await captureInteractiveThinkingConfig(patched, {
    settings: { showThinkingSummaries: false },
  })
  expect(stockFalse?.display).toBe("updates")
  expect(patchedFalse?.display).toBe("updates")

  const stockExplicitOmitted = await captureInteractiveThinkingConfig(control, {
    cliArgs: ["--thinking-display", "omitted"],
  })
  const patchedExplicitOmitted = await captureInteractiveThinkingConfig(patched, {
    cliArgs: ["--thinking-display", "omitted"],
  })
  expect(patchedExplicitOmitted?.display).toBe(stockExplicitOmitted?.display)
  expect(patchedExplicitOmitted?.display).not.toBe("summarized")

  const stockPrint = await capturePrintThinkingConfig(control)
  const patchedPrint = await capturePrintThinkingConfig(patched)
  expect(patchedPrint?.display).toBe(stockPrint?.display)
  expect(patchedPrint?.display).not.toBe("summarized")
  recordOracleCheck({
    oracleIds: ["thinking-display/thinking-display-interactive-default"],
    platform: "linux-x64",
    evidenceClass: "runtime",
    check:
      "aot/native-thinking.test.ts: interactive default requests summarized thinking when unset while preserving true, false, CLI override, and --print",
    outcome: "passed",
  })
}, 180000)

test("normal interactive PTY renders expanded thinking blocks, omits blank blocks, and preserves summary boundaries across Reads", async () => {
  const stockRun = await runThinkingDisplayScenario(control)
  expect(stockRun.normalScreen).toContain("THINKING_DONE_MARKER")
  expect(stockRun.normalScreen).toContain("N1-NARRATION-MARKER")
  expect(stockRun.normalScreen).not.toContain("R1-THINK-LINE-A")
  expect(stockRun.normalScreen).not.toContain("R1-THINK-LINE-B")
  expect(stockRun.normalScreen).not.toContain("R2-BETWEEN-READS-MARKER")
  // Stock collapses the two Read tool calls across the ordinary thinking summary into one group.
  expect(stockRun.normalScreen).toMatch(/read 2 files/i)

  const patchedRun = await runThinkingDisplayScenario(patched)
  expect(patchedRun.normalScreen).toContain("THINKING_DONE_MARKER")
  expect(patchedRun.normalScreen).toContain("N1-NARRATION-MARKER")
  expect(patchedRun.normalScreen).toContain("R1-THINK-LINE-A")
  expect(patchedRun.normalScreen).toContain("R1-THINK-LINE-B")
  expect(patchedRun.normalScreen).toContain("R2-BETWEEN-READS-MARKER")
  // Patched flushes the Read/Search group on the intervening ordinary thinking summary.
  expect(patchedRun.normalScreen).not.toMatch(/read 2 files/i)

  // Expanded Markdown preserves the line break between R1-THINK-LINE-A and R1-THINK-LINE-B
  // rather than collapsing whitespace onto a single italic line, and keeps R2 between the two Reads.
  const lines = patchedRun.normalScreen.split("\n")
  const lineA = lines.findIndex((entry) => entry.includes("R1-THINK-LINE-A"))
  const lineB = lines.findIndex((entry) => entry.includes("R1-THINK-LINE-B"))
  const readLines = lines.map((entry, idx) => (/read 1 file/i.test(entry) ? idx : -1)).filter((idx) => idx >= 0)
  const betweenLine = lines.findIndex((entry) => entry.includes("R2-BETWEEN-READS-MARKER"))
  expect(lineA).toBeGreaterThanOrEqual(0)
  expect(lineB).toBeGreaterThan(lineA)
  expect(readLines).toHaveLength(2)
  expect(betweenLine).toBeGreaterThan(readLines[0])
  expect(betweenLine).toBeLessThan(readLines[1])

  // Only the two non-blank ordinary summaries get the ∴ glyph; whitespace-only block emits none.
  const glyphCount = patchedRun.normalScreen.split("∴").length - 1
  expect(glyphCount).toBe(2)

  // Signed thinking history sent back to the API remains completely untouched.
  const thirdRequest = patchedRun.mainRequests.at(-1)
  expect(thirdRequest).toBeDefined()
  const assistantBlocks = (thirdRequest?.messages ?? []).flatMap((message) =>
    Array.isArray(message.content) ? (message.content as Array<Record<string, unknown>>) : [],
  )
  const firstThinking = assistantBlocks.find(
    (block) => block.type === "thinking" && block.thinking === "R1-THINK-LINE-A\nR1-THINK-LINE-B",
  )
  const secondThinking = assistantBlocks.find(
    (block) => block.type === "thinking" && block.thinking === "R2-BETWEEN-READS-MARKER",
  )
  expect(firstThinking?.signature).toBe(SUMMARY_SIG)
  expect(secondThinking?.signature).toBe(SUMMARY_SIG)

  // Ctrl+O transcript mode also displays the summaries cleanly without errors.
  expect(patchedRun.transcriptScreen).toContain("R1-THINK-LINE-A")
  expect(patchedRun.transcriptScreen).toContain("R2-BETWEEN-READS-MARKER")
  recordOracleCheck({
    oracleIds: ["thinking-display/thinking-preserve-summary-boundaries"],
    platform: "linux-x64",
    evidenceClass: "runtime",
    check:
      "aot/native-thinking.test.ts: normal interactive PTY renders expanded thinking blocks, omits blank blocks, and preserves summary boundaries across Reads",
    outcome: "passed",
  })
}, 180000)

test("completed ordinary thinking block clears onStreamingThinking via the clear probe instead of the 30s mirror probe", async () => {
  const stockProbe = await runLiveCompleteGdbProbe(control)
  expect(stockProbe.events).toContain("AOT live")
  expect(stockProbe.events).toContain("AOT complete-mirror")
  expect(stockProbe.events).not.toContain("AOT complete-clear")
  expect(stockProbe.events.at(-1)).toBe("AOT exit 0")
  expect(stockProbe.renderedScreen).not.toContain("GDB-COMPLETE-SUMMARY")

  const patchedProbe = await runLiveCompleteGdbProbe(patched)
  expect(patchedProbe.events).toContain("AOT live")
  expect(patchedProbe.events).toContain("AOT complete-clear")
  expect(patchedProbe.events).not.toContain("AOT complete-mirror")
  expect(patchedProbe.events.at(-1)).toBe("AOT exit 0")
  expect(patchedProbe.renderedScreen.split("GDB-COMPLETE-SUMMARY").length - 1).toBe(1)
}, 180000)

test("receipt records all seven additive thinking_display edits and releaseEligible state", async () => {
  const receiptPath = resolve(root, directory, "receipt.json")
  const liveReport = deriveAotAdmissionFromReceipt(receiptPath, { root })
  const receipt = (await Bun.file(receiptPath).json()) as {
    releaseEligible: boolean
    aotEdits: Array<{ name: string; fileOffset: number; original: string; patched: string }>
  }
  expect(receipt.releaseEligible).toBe(liveReport.releaseEligible)
  const thinkingEdits = receipt.aotEdits.filter((edit) => edit.name.startsWith("thinking_display."))
  expect(thinkingEdits).toEqual([
    {
      name: "thinking_display.interactive_default",
      fileOffset: editOffset("thinking_display.interactive_default"),
      original: "06",
      patched: "07",
    },
    {
      name: "thinking_display.render_blocks",
      fileOffset: editOffset("thinking_display.render_blocks"),
      original: "7517",
      patched: "eb17",
    },
    {
      name: "thinking_display.render_expanded_force",
      fileOffset: editOffset("thinking_display.render_expanded_force"),
      original: "0f85af000000",
      patched: "90e9af000000",
    },
    {
      name: "thinking_display.render_expanded_trim_guard",
      fileOffset: editOffset("thinking_display.render_expanded_trim_guard"),
      original: "4d8b8550eed6ff4c89442448498bbde0f2d6ff48897c2440",
      patched: "493b45f80f8473ffffffbffb5a0000e9b700000090909090",
    },
    {
      name: "thinking_display.render_expanded_trim_jump",
      fileOffset: editOffset("thinking_display.render_expanded_trim_jump"),
      original: "bffb5a0000",
      patched: "e935ffffff",
    },
    {
      name: "thinking_display.preserve_summary_boundaries",
      fileOffset: editOffset("thinking_display.preserve_summary_boundaries"),
      original: "488b5010bfe4f44301",
      patched: "e9c000000090909090",
    },
    {
      name: "thinking_display.render_live_complete",
      fileOffset: editOffset("thinking_display.render_live_complete"),
      original: "7426",
      patched: "9090",
    },
  ])
})

async function runHeldDeltaProbe(binary: string) {
  const home = makeHome({})
  const encoder = new TextEncoder()
  let releaseDelta!: () => void
  let deltaSent!: () => void
  const deltaSentPromise = new Promise<void>((resolvePromise) => {
    deltaSent = resolvePromise
  })
  const releasePromise = new Promise<void>((resolvePromise) => {
    releaseDelta = resolvePromise
  })

  const stub = await startClaudeApiStub({
    responder(request) {
      if (request.path.endsWith("/count_tokens")) return Response.json({ input_tokens: 1 })
      const body = request.jsonBody as ThinkingRequestBody
      if (!body?.stream || !body?.tools?.some((tool) => tool.name === "Read")) {
        return respond(request, [{ type: "text", text: "Auxiliary reply" }])
      }
      const model = body.model ?? "claude-opus-4-6"
      const stream = new ReadableStream<Uint8Array>({
        async start(controller) {
          controller.enqueue(
            encoder.encode(
              encodeSse([
                [
                  "message_start",
                  {
                    type: "message_start",
                    message: {
                      id: "msg_held_delta",
                      type: "message",
                      role: "assistant",
                      model,
                      content: [],
                      stop_reason: null,
                      stop_sequence: null,
                      usage: { input_tokens: 1, output_tokens: 1 },
                    },
                  },
                ],
                [
                  "content_block_start",
                  {
                    type: "content_block_start",
                    index: 0,
                    content_block: { type: "thinking", thinking: "", signature: "" },
                  },
                ],
                [
                  "content_block_delta",
                  {
                    type: "content_block_delta",
                    index: 0,
                    delta: { type: "thinking_delta", thinking: "HELD-LIVE-DELTA-MARKER" },
                  },
                ],
              ]),
            ),
          )
          deltaSent()
          await releasePromise
          controller.enqueue(
            encoder.encode(
              encodeSse([
                [
                  "content_block_delta",
                  { type: "content_block_delta", index: 0, delta: { type: "signature_delta", signature: SUMMARY_SIG } },
                ],
                ["content_block_stop", { type: "content_block_stop", index: 0 }],
                ...textBlockEvents(1, "HELD_STREAM_DONE"),
                [
                  "message_delta",
                  {
                    type: "message_delta",
                    delta: { stop_reason: "end_turn", stop_sequence: null },
                    usage: { output_tokens: 10 },
                  },
                ],
                ["message_stop", { type: "message_stop" }],
              ]),
            ),
          )
          controller.close()
        },
      })
      return new Response(stream, {
        headers: { "content-type": "text/event-stream", "request-id": "req_held_delta" },
      })
    },
  })

  const { pty, input, screen, events, terminal } = ptyHarness(120, 40)
  const child = Bun.spawn(
    [
      binary,
      "--setting-sources",
      "user",
      "--strict-mcp-config",
      "--model",
      "claude-opus-4-6",
      "--tools",
      "Read",
      "--thinking-display",
      "summarized",
    ],
    {
      terminal: pty,
      cwd: home,
      timeout: 30000,
      killSignal: "SIGKILL",
      env: baseEnv(home, {
        ANTHROPIC_BASE_URL: stub.baseUrl,
        HTTP_PROXY: stub.baseUrl,
        HTTPS_PROXY: stub.baseUrl,
      }),
    },
  )
  void child.exited.then((code) => {
    if (code !== 0) events.fail(new Error(`PTY exited ${code}`))
  })
  try {
    await input.waitFor(() => screen().includes("❯"), "held-delta prompt")
    await Bun.sleep(300)
    await submitPtyText(input, "hold thinking delta")
    await deltaSentPromise
    await Bun.sleep(600)
    const duringHeldDelta = screen()
    releaseDelta()
    await input.waitFor(() => screen().includes("HELD_STREAM_DONE"), "held-delta completed")
    await Bun.sleep(300)
    const afterComplete = screen()
    await submitPtyText(input, "/exit")
    expect(await child.exited).toBe(0)
    return { duringHeldDelta, afterComplete }
  } finally {
    releaseDelta()
    if (child.exitCode === null) child.kill("SIGKILL")
    await child.exited
    stub.stop()
    pty.close()
    terminal.dispose()
    rmSync(home, { recursive: true, force: true })
  }
}

test("held thinking_delta witnesses blocked live-streaming boundary until content_block_stop completes", async () => {
  const stockRun = await runHeldDeltaProbe(control)
  expect(stockRun.duringHeldDelta).not.toContain("HELD-LIVE-DELTA-MARKER")
  expect(stockRun.duringHeldDelta).not.toContain("∴ Summary")
  expect(stockRun.afterComplete).not.toContain("HELD-LIVE-DELTA-MARKER")

  const patchedRun = await runHeldDeltaProbe(patched)
  expect(patchedRun.duringHeldDelta).not.toContain("HELD-LIVE-DELTA-MARKER")
  expect(patchedRun.duringHeldDelta).not.toContain("∴ Summary")
  expect(patchedRun.afterComplete).toContain("HELD-LIVE-DELTA-MARKER")
}, 120000)
