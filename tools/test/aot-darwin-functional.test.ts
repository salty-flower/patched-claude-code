import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import {
  chmodSync,
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { resolve } from "node:path"
import { Terminal } from "@xterm/headless"
import { parseImage } from "../debug/aot/image"
import { buildPatchedBlob } from "../patch/aot/blob"
import { sha256 } from "../patch/aot/bytes"
import { macho64Arm64Backend } from "../patch/aot/macho"
import { selectTargetEdits } from "../patch/aot/target"
import {
  directory as darwinDirectory,
  inputHash as darwinInputHash,
  stock as darwinStock,
  target as darwinTarget,
} from "../patch/aot-darwin"
import { target as linuxTarget } from "../patch/aot-linux"
import { type ClaudeApiRequest, startClaudeApiStub } from "./helpers/claude-api-stub"
import { EventConditions } from "./helpers/event-conditions"
import { shellQuote } from "./helpers/pty"
import { emptyPrompt, submitPtyText } from "./helpers/pty-input"
import { conversationText, hasToolResult, isWorkerRequest, requestBody, respond } from "./helpers/workflow-history-stub"

const root = resolve(import.meta.dir, "../..")
const stockFullPath = resolve(root, darwinStock)
const canRunDarwinRuntime = process.platform === "darwin" && process.arch === "arm64" && existsSync(stockFullPath)
const apiKey = "sk-ant-dummy-local"

const FUNCTIONAL_GROUP_IDS = [
  "native-interrupt",
  "native-prompt-privacy",
  "native-tools-policy",
  "native-picker-effort",
  "statusline-footer-control",
  "native-agent-history",
  "thinking-display",
] as const

const STRING_TABLE_EDIT_RE = /^ask_user_question_unlimited\..*_(length|text)$/

type AskQuestionSchema = {
  description?: string
  minItems?: number
  maxItems?: number
  items: { properties: { options: { minItems?: number; maxItems?: number } } }
}

type CapturedTool = {
  name?: string
  description?: string
  input_schema?: { properties?: { questions?: AskQuestionSchema; mode?: { description?: string } } }
}

type StatusLinePayload = {
  permission_mode?: unknown
  effort_level?: unknown
  effort?: { level?: unknown }
}

type ThinkingRequestBody = {
  model?: string
  stream?: boolean
  thinking?: { type?: string; display?: string }
  tools?: Array<{ name?: string }>
  messages?: Array<{ role?: string; content?: unknown }>
}

type TranscriptRow = {
  type?: string
  uuid?: string
  isVirtual?: boolean
  message?: {
    role?: string
    content?: unknown
  }
  toolUseResult?: {
    type?: string
    file?: {
      filePath?: string
      content?: string
    }
  }
}

describe("Darwin arm64 AOT functional lockfile invariants", () => {
  test("matches Linux x64 functional edit groups 1-for-1 and keeps releaseEligible fail-closed", () => {
    expect(darwinTarget.editGroups.map((g) => g.id)).toEqual([
      ...linuxTarget.editGroups.map((g) => g.id),
      "explicit-macos-keychain",
    ])

    let functionalEditCount = 0
    for (const groupId of FUNCTIONAL_GROUP_IDS) {
      const darwinGroup = darwinTarget.editGroups.find((g) => g.id === groupId)
      const linuxGroup = linuxTarget.editGroups.find((g) => g.id === groupId)
      expect(darwinGroup, `missing Darwin group ${groupId}`).toBeDefined()
      expect(linuxGroup, `missing Linux group ${groupId}`).toBeDefined()
      if (!darwinGroup || !linuxGroup) continue

      expect(darwinGroup.applyInProbe).toBe(false)
      expect(darwinGroup.edits.map((e) => e.name)).toEqual(linuxGroup.edits.map((e) => e.name))
      functionalEditCount += darwinGroup.edits.length

      for (const edit of darwinGroup.edits) {
        expect(edit.original.length).toBe(edit.patched.length)
        if (STRING_TABLE_EDIT_RE.test(edit.name)) {
          const linuxEdit = linuxGroup.edits.find((e) => e.name === edit.name)
          expect(linuxEdit, `missing Linux edit ${edit.name}`).toBeDefined()
          if (!linuxEdit) continue
          expect(edit.original).toBe(linuxEdit.original)
          expect(edit.patched).toBe(linuxEdit.patched)
          continue
        }
        expect(edit.fileOffset % 4, `${edit.name} unaligned offset`).toBe(0)
        expect(edit.patched.length % 8, `${edit.name} non-instruction width`).toBe(0)
      }
    }

    expect(functionalEditCount).toBe(56)
    expect(selectTargetEdits(darwinTarget, false)).toHaveLength(250)
  })
})

describe.skipIf(!canRunDarwinRuntime)("Darwin arm64 AOT functional native patches & interactive TUI", () => {
  let suite = ""
  let control = ""
  let patched = ""
  let plugin = ""
  let observerScript = ""

  beforeAll(() => {
    suite = realpathSync(mkdtempSync(resolve(root, "staging/aot-darwin-functional-")))
    control = resolve(suite, "claude-stock-functional")
    copyFileSync(stockFullPath, control)
    chmodSync(control, 0o700)
    expect(sha256(readFileSync(control))).toBe(darwinInputHash)

    patched = resolve(root, darwinDirectory, darwinTarget.output.binaryName)
    const verifyRes = Bun.spawnSync([process.execPath, "tools/patch/aot-darwin.ts", "verify", stockFullPath], {
      cwd: root,
      timeout: 30000,
    })
    if (verifyRes.exitCode !== 0) {
      const buildRes = Bun.spawnSync([process.execPath, "tools/patch/aot-darwin.ts", "build", stockFullPath], {
        cwd: root,
        timeout: 30000,
      })
      expect(buildRes.exitCode, buildRes.stderr.toString()).toBe(0)
    }

    const cs = Bun.spawnSync(["/usr/bin/codesign", "--verify", "--strict", patched], { timeout: 10000 })
    expect(cs.exitCode, cs.stderr.toString()).toBe(0)

    // Confirm Bun AOT ProgramTables Statics layout leaves the [x26 - 0x2d2800 .. x26 - 0x2d2000)
    // zero-filled mmap alignment padding below Statics[0] (x26 - 0x2d1d00) free for model_effort_ui.
    const parsedImage = parseImage(readFileSync(control))
    expect(parsedImage.program.sizeOfStatics).toBe(0x1c5140)

    // Confirm receipt invariants and packaged Mods.
    const receipt = JSON.parse(readFileSync(resolve(root, darwinDirectory, "receipt.json"), "utf8")) as {
      releaseEligible: boolean
      aotEdits: Array<{ name: string; fileOffset: number; original: string; patched: string }>
      patches: Array<{ name: string }>
    }
    expect(receipt.releaseEligible).toBe(false)
    expect(receipt.aotEdits).toHaveLength(250)
    for (const modName of [
      "model-effort-capabilities",
      "ask-user-question-unlimited",
      "channel-access",
      "later-command",
    ]) {
      expect(receipt.patches.some((p) => p.name === modName)).toBe(true)
    }

    // Confirm project_thread_author native edit resolves literal 0xef98 ("the user") in patched Mach-O.
    const authorEdit = receipt.aotEdits.find((e) => e.name === "anti_trace.project_thread_author")
    expect(authorEdit).toBeDefined()
    if (authorEdit) {
      const patchedBytes = readFileSync(patched)
      expect(
        patchedBytes.toString("hex", authorEdit.fileOffset, authorEdit.fileOffset + authorEdit.patched.length / 2),
      ).toBe(authorEdit.patched)
      // First word of patched sequence is movz x0, #0xef98 -> 0xd29df300 (little-endian 00f39dd2).
      expect(authorEdit.patched.slice(0, 8)).toBe("00f39dd2")
    }

    plugin = resolve(suite, "mods")
    cpSync(resolve(root, darwinDirectory, "mods"), plugin, { recursive: true })

    observerScript = resolve(suite, "statusline-observer.js")
    writeFileSync(
      observerScript,
      [
        'import { appendFileSync } from "node:fs"',
        "const raw = await Bun.stdin.text()",
        "const payload = JSON.parse(raw)",
        "const capture = process.argv[2]",
        'if (!capture) throw new Error("missing capture path")',
        'appendFileSync(capture, JSON.stringify(payload) + "\\n")',
        'const mode = "permission_mode" in payload ? String(payload.permission_mode) : "OMITTED"',
        'const flat = "effort_level" in payload ? String(payload.effort_level) : "OMITTED"',
        'const nested = payload.effort && typeof payload.effort === "object" && "level" in payload.effort ? String(payload.effort.level) : "OMITTED"',
        'console.log("SL mode=" + mode + " flat=" + flat + " nested=" + nested)',
        "",
      ].join("\n"),
    )
  })

  afterAll(() => {
    if (suite) rmSync(suite, { recursive: true, force: true })
  })

  function cleanBaseEnv(extra: Record<string, string | undefined> = {}) {
    return {
      ...Object.fromEntries(
        Object.entries(process.env).filter(
          ([key]) =>
            !key.startsWith("ANTHROPIC_") &&
            !key.startsWith("CLAUDE_CODE_") &&
            key !== "CLAUDE_CONFIG_DIR" &&
            key !== "BUN_OPTIONS" &&
            key !== "_CLAUDE_CODE_ASSUME_FIRST_PARTY_BASE_URL",
        ),
      ),
      ...extra,
    }
  }

  function setupHome(
    prefix: string,
    options: { settings?: Record<string, unknown>; claudeJson?: Record<string, unknown> } = {},
  ) {
    const home = realpathSync(mkdtempSync(resolve(suite, prefix)))
    const configDir = resolve(home, ".claude")
    mkdirSync(configDir, { recursive: true })
    writeFileSync(resolve(configDir, "settings.json"), JSON.stringify(options.settings ?? {}))
    const claudeJson = JSON.stringify({
      hasCompletedOnboarding: true,
      hasSeenAutoModeEntryWarning: true,
      bypassPermissionsModeAccepted: true,
      lastOnboardingVersion: "2.1.347",
      theme: "dark",
      customApiKeyResponses: { approved: [apiKey], rejected: [] },
      projects: { [home]: { hasTrustDialogAccepted: true } },
      ...(options.claudeJson ?? {}),
    })
    writeFileSync(resolve(home, ".claude.json"), claudeJson)
    writeFileSync(resolve(configDir, ".claude.json"), claudeJson)
    return { home, configDir }
  }

  function ptyHarness(cols = 128, rows = 44, allowRenderError = false) {
    const events = new EventConditions()
    const terminal = new Terminal({ allowProposedApi: true, cols, rows, scrollback: 2000 })
    const row = (n: number) =>
      terminal.buffer.active.getLine(n)?.translateToString(true).replaceAll("\u00a0", " ") ?? ""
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
          if (!allowRenderError && /TypeError|ReferenceError|React error #\d+/.test(viewport())) {
            events.fail(new Error(`TUI render error:\n${viewport()}`))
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
      waitFor: (predicate: () => boolean, description: string) => events.waitFor(predicate, description),
    }
    return { events, terminal, pty, line, screen, viewport, input }
  }

  async function runPrint(
    binary: string,
    withPlugin: boolean,
    args: string[],
    extraEnv: Record<string, string | undefined> = {},
    settings?: Record<string, unknown>,
  ) {
    const { home, configDir } = setupHome("print-", { settings })
    const stub = await startClaudeApiStub({
      responder(request) {
        if (request.path.endsWith("/count_tokens")) return Response.json({ input_tokens: 1 })
        return respond(request, [{ type: "text", text: "OK" }])
      },
    })
    const env = cleanBaseEnv({
      HOME: home,
      CLAUDE_CONFIG_DIR: configDir,
      PATH: process.env.PATH ?? "/usr/bin:/bin",
      SHELL: "/bin/bash",
      ANTHROPIC_API_KEY: apiKey,
      ANTHROPIC_BASE_URL: stub.baseUrl,
      HTTP_PROXY: stub.baseUrl,
      HTTPS_PROXY: stub.baseUrl,
      NO_PROXY: "127.0.0.1",
      _CLAUDE_CODE_ASSUME_FIRST_PARTY_BASE_URL: "1",
      CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
      CLAUDE_CODE_SKIP_ONBOARDING: "1",
      DISABLE_AUTOUPDATER: "1",
      DISABLE_PROMPT_CACHING: "1",
      ...extraEnv,
    })
    try {
      const child = Bun.spawn([binary, ...(withPlugin ? ["--plugin-dir", plugin] : []), ...args], {
        cwd: home,
        env,
        stdout: "pipe",
        stderr: "pipe",
        timeout: 30000,
      })
      const [out, err, code] = await Promise.all([
        new Response(child.stdout).text(),
        new Response(child.stderr).text(),
        child.exited,
      ])
      const messages = stub.requests
        .filter((request) => request.path.endsWith("/messages"))
        .map((request) => {
          const body = requestBody(request) as { model?: string; output_config?: { effort?: string } }
          return { model: body.model, effort: body.output_config?.effort }
        })
      return { code, out: out.trim(), err: err.trim(), messages, rawRequests: stub.requests }
    } finally {
      stub.stop()
      rmSync(home, { recursive: true, force: true })
    }
  }

  type PtyRunContext = {
    screen: () => string
    viewport: () => string
    line: () => string
    key: (text: string) => Promise<void>
    submit: (text: string) => Promise<void>
    waitFor: (predicate: () => boolean, description: string) => Promise<void>
    home: string
    configDir: string
    requests: () => Array<{ path: string; body: unknown }>
  }

  async function runPty(options: {
    label: string
    binary: string
    withPlugin?: boolean
    args?: string[]
    env?: Record<string, string | undefined>
    settings?: Record<string, unknown>
    rejectMessages?: boolean
    actions: (ctx: PtyRunContext) => Promise<void>
  }) {
    const { home, configDir } = setupHome(`${options.label}-`, { settings: options.settings })
    const stub = await startClaudeApiStub({
      responder(request) {
        if (request.path.endsWith("/count_tokens")) return Response.json({ input_tokens: 1 })
        if (options.rejectMessages && request.path.endsWith("/messages")) {
          return Response.json(
            { type: "error", error: { type: "not_found_error", message: "model not found" } },
            { status: 404 },
          )
        }
        return respond(request, [{ type: "text", text: "PTY_DONE" }])
      },
    })
    const { events, terminal, pty, line, screen, viewport, input } = ptyHarness()
    const env = cleanBaseEnv({
      HOME: home,
      PATH: process.env.PATH ?? "/usr/bin:/bin",
      SHELL: "/bin/bash",
      TERM: "xterm-256color",
      ANTHROPIC_API_KEY: apiKey,
      ANTHROPIC_BASE_URL: stub.baseUrl,
      HTTP_PROXY: stub.baseUrl,
      HTTPS_PROXY: stub.baseUrl,
      NO_PROXY: "127.0.0.1",
      DISABLE_AUTOUPDATER: "1",
      DISABLE_ERROR_REPORTING: "1",
      CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
      ...(options.env ?? {}),
    })
    const child = Bun.spawn(
      [
        options.binary,
        ...(options.withPlugin ? ["--plugin-dir", plugin] : []),
        "--setting-sources",
        "user",
        "--strict-mcp-config",
        ...(options.args ?? []),
      ],
      {
        terminal: pty,
        cwd: home,
        env,
        timeout: 35000,
        killSignal: "SIGKILL",
      },
    )
    void child.exited.then((code) => {
      if (code !== 0) events.fail(new Error(`PTY exited ${code}`))
    })
    try {
      await input.waitFor(() => viewport().includes("❯"), `${options.label} initial prompt`)
      await Bun.sleep(350)
      await options.actions({
        screen,
        viewport,
        line,
        key: input.key,
        submit: (text: string) => submitPtyText(input, text),
        waitFor: input.waitFor,
        home,
        configDir,
        requests: () => stub.requests.map((r) => ({ path: r.path, body: requestBody(r) })),
      })
      await submitPtyText(input, "/exit")
      await Promise.race([child.exited, Bun.sleep(2500)])
    } catch (error) {
      throw new Error(`${options.label}\n${viewport()}`, { cause: error })
    } finally {
      if (child.exitCode === null) child.kill("SIGKILL")
      await child.exited.catch(() => {})
      stub.stop()
      pty.close()
      terminal.dispose()
      rmSync(home, { recursive: true, force: true })
    }
  }

  // --------------------------------------------------------------------------
  // 1. native-interrupt
  // --------------------------------------------------------------------------
  async function runBackgroundInterruptScenario(binary: string, gesture: "escape" | "ctrl_c") {
    const agentIds = ["toolu_agent_1", "toolu_agent_2", "toolu_agent_3"] as const
    const markers = ["SYNC_AGENT_1", "SYNC_AGENT_2", "SYNC_AGENT_3"] as const
    const signal = gesture === "ctrl_c" ? "\x03" : "\x1b"
    const encoder = new TextEncoder()

    const { home, configDir } = setupHome(`interrupt-${gesture}-`, {
      settings: { theme: "dark" },
    })

    let mainTurnCount = 0
    const openedAgents = [false, false, false]
    let parentFollowupOpened = false
    let exitStarted = false
    let prematureDisconnects = 0
    const { events, terminal, pty, viewport, screen, input } = ptyHarness(128, 44)

    function sseFrames(frames: ReadonlyArray<readonly [string, Record<string, unknown>]>): string {
      return frames.map(([ev, data]) => `event: ${ev}\ndata: ${JSON.stringify(data)}\n\n`).join("")
    }

    function hangingSse(frames: ReadonlyArray<readonly [string, Record<string, unknown>]>, onCancel?: () => void) {
      const stream = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(encoder.encode(sseFrames(frames)))
        },
        cancel() {
          onCancel?.()
          events.notify()
        },
      })
      return new Response(stream, {
        headers: { "content-type": "text/event-stream", "cache-control": "no-cache", connection: "keep-alive" },
      })
    }

    const stub = await startClaudeApiStub({
      responder(request) {
        if (request.path.endsWith("/count_tokens")) return Response.json({ input_tokens: 1 })
        if (request.rawBody.includes("Write the title in the predominant language")) {
          return respond(request, [{ type: "text", text: "Interrupt fixture" }])
        }
        const body = requestBody(request)
        const model = body.model ?? "claude-sonnet-4-6"
        const hasAgentResult = agentIds.some((id) => hasToolResult(request, id))

        const agentIdx = hasAgentResult ? -1 : markers.findIndex((m) => request.rawBody.includes(m))
        if (agentIdx >= 0) {
          openedAgents[agentIdx] = true
          events.notify()
          return hangingSse(
            [
              [
                "message_start",
                {
                  type: "message_start",
                  message: {
                    id: `msg_agent_${agentIdx + 1}`,
                    type: "message",
                    role: "assistant",
                    model,
                    content: [],
                    stop_reason: null,
                    usage: { input_tokens: 1, output_tokens: 1 },
                  },
                },
              ],
            ],
            () => {
              if (!exitStarted) prematureDisconnects += 1
            },
          )
        }

        if (hasAgentResult) {
          parentFollowupOpened = true
          events.notify()
          return hangingSse([
            [
              "message_start",
              {
                type: "message_start",
                message: {
                  id: "msg_parent_followup",
                  type: "message",
                  role: "assistant",
                  model,
                  content: [],
                  stop_reason: null,
                  usage: { input_tokens: 1, output_tokens: 1 },
                },
              },
            ],
            [
              "content_block_start",
              { type: "content_block_start", index: 0, content_block: { type: "text", text: "" } },
            ],
            [
              "content_block_delta",
              {
                type: "content_block_delta",
                index: 0,
                delta: { type: "text_delta", text: "Background agent is running." },
              },
            ],
          ])
        }

        mainTurnCount += 1
        if (mainTurnCount === 1) {
          return respond(
            request,
            agentIds.map((id, idx) => ({
              type: "tool_use",
              id,
              name: "Agent",
              input: {
                description: `hold synchronous agent ${idx + 1}`,
                prompt: `${markers[idx]} Stay active until foreground cancellation hands you off.`,
                subagent_type: "general-purpose",
                run_in_background: false,
              },
            })),
            "tool_use",
          )
        }
        return respond(request, [{ type: "text", text: "Followup complete." }])
      },
    })

    const child = Bun.spawn(
      [
        binary,
        "--setting-sources",
        "user",
        "--strict-mcp-config",
        "--permission-mode",
        "acceptEdits",
        "--thinking-display",
        "summarized",
        "--model",
        "sonnet",
      ],
      {
        terminal: pty,
        cwd: home,
        timeout: 45000,
        killSignal: "SIGKILL",
        env: cleanBaseEnv({
          HOME: home,
          CLAUDE_CONFIG_DIR: configDir,
          PATH: process.env.PATH ?? "/usr/bin:/bin",
          SHELL: "/bin/bash",
          TERM: "xterm-256color",
          ANTHROPIC_API_KEY: apiKey,
          ANTHROPIC_BASE_URL: stub.baseUrl,
          HTTP_PROXY: stub.baseUrl,
          HTTPS_PROXY: stub.baseUrl,
          NO_PROXY: "127.0.0.1",
          CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
          CLAUDE_CODE_ENABLE_TASKS: "1",
          CLAUDE_CODE_SKIP_ONBOARDING: "1",
          DISABLE_AUTOUPDATER: "1",
          DISABLE_PROMPT_CACHING: "1",
        }),
      },
    )

    try {
      await input.waitFor(() => viewport().includes("❯"), "interrupt prompt ready")
      await Bun.sleep(350)
      await submitPtyText(input, "Start three synchronous agents in parallel and keep them running.")
      await input.waitFor(() => openedAgents.every(Boolean), "all three synchronous agent streams opened")
      await Bun.sleep(600)

      // First interrupt hands the three synchronous agents off to the background.
      await input.key(signal)
      await input.waitFor(() => parentFollowupOpened, "parent follow-up stream opened after background handoff")
      await Bun.sleep(350)

      // Second interrupt cancels the foreground parent follow-up stream within the double-press window.
      await input.key(signal)
      await input.waitFor(
        () =>
          screen().includes("What should Claude do instead?") ||
          screen().includes("Background agents stopped") ||
          prematureDisconnects > 0,
        "second interrupt processed",
      )
      await Bun.sleep(350)

      exitStarted = true
      await input.key("\x15")
      await Bun.sleep(150)
      await submitPtyText(input, "/exit")
      await Promise.race([child.exited, Bun.sleep(2500)])

      const projectsDir = resolve(home, ".claude/projects")
      const jsonlFiles = existsSync(projectsDir)
        ? [...new Bun.Glob("**/*.jsonl").scanSync({ cwd: projectsDir, absolute: true })]
        : []
      const transcriptText = jsonlFiles.map((f) => readFileSync(f, "utf8")).join("\n")
      const killedInTranscript =
        transcriptText.includes('"subtype":"agents_killed"') ||
        transcriptText.includes("background agents were stopped by the user")

      return {
        handedOff: screen().includes("agents launched"),
        returnedToComposer: screen().includes("What should Claude do instead?"),
        prematureDisconnects,
        killedInTranscript,
      }
    } finally {
      exitStarted = true
      if (child.exitCode === null) child.kill("SIGKILL")
      await child.exited.catch(() => {})
      stub.stop()
      pty.close()
      terminal.dispose()
      rmSync(home, { recursive: true, force: true })
    }
  }

  test("native-interrupt keeps Escape handoff intact and prevents double Ctrl+C from killing background agents", async () => {
    for (const binary of [control, patched]) {
      const escRun = await runBackgroundInterruptScenario(binary, "escape")
      expect(escRun.handedOff).toBe(true)
      expect(escRun.returnedToComposer).toBe(true)
      expect(escRun.prematureDisconnects).toBe(0)
      expect(escRun.killedInTranscript).toBe(false)
    }

    const stockCtrlC = await runBackgroundInterruptScenario(control, "ctrl_c")
    expect(stockCtrlC.prematureDisconnects > 0 || stockCtrlC.killedInTranscript).toBe(true)

    const patchedCtrlC = await runBackgroundInterruptScenario(patched, "ctrl_c")
    expect(patchedCtrlC.handedOff).toBe(true)
    expect(patchedCtrlC.returnedToComposer).toBe(true)
    expect(patchedCtrlC.prematureDisconnects).toBe(0)
    expect(patchedCtrlC.killedInTranscript).toBe(false)
  }, 120000)

  // --------------------------------------------------------------------------
  // 2. native-tools-policy + native-prompt-privacy + packaged Mods
  // --------------------------------------------------------------------------
  async function captureToolSchema(
    binary: string,
    extraEnv: Record<string, string> = {},
    withPlugin = false,
    toolName: "AskUserQuestion" | "WebSearch" = "AskUserQuestion",
  ): Promise<CapturedTool> {
    let captured: CapturedTool | undefined
    await runPty({
      label: `tool-schema-${toolName}`,
      binary,
      withPlugin,
      args: ["--tools", toolName, "--allowedTools", toolName],
      env: extraEnv,
      actions: async ({ submit, waitFor, screen, requests }) => {
        await submit("hi")
        await waitFor(() => screen().includes("PTY_DONE"), "tool schema probe turn")
        for (const req of requests()) {
          const tools = (req.body as { tools?: CapturedTool[] })?.tools ?? []
          const found = tools.find((t) => t.name === toolName)
          if (found) {
            captured = found
            break
          }
        }
      },
    })
    if (!captured) throw new Error(`missing ${toolName} tool in outbound requests`)
    return captured
  }

  function requireQuestionSchema(tool: CapturedTool): AskQuestionSchema {
    const schema = tool.input_schema?.properties?.questions
    if (!schema) throw new Error("missing AskUserQuestion questions schema")
    return schema
  }

  test("native-tools-policy and packaged Mods uncap AskUserQuestion (standard + extended + 6-question TUI), open channel gates, and register /later", async () => {
    const stockStd = requireQuestionSchema(await captureToolSchema(control))
    const patchedStdTool = await captureToolSchema(patched, {}, true)
    const patchedStd = requireQuestionSchema(patchedStdTool)
    expect(stockStd.maxItems).toBe(4)
    expect(stockStd.description).toBe("Questions to ask the user (1-4 questions)")
    expect(patchedStd.maxItems).toBeUndefined()
    expect(patchedStd.minItems).toBe(1)
    expect(patchedStd.description).toBe("Questions (one or more; no fixed maximum)")
    expect(patchedStd.items.properties.options.maxItems).toBe(4)
    expect((patchedStdTool.description ?? "").split("Question batching:").length - 1).toBe(1)

    const extEnv = { CLAUDE_CODE_ENTRYPOINT: "sdk-cli", CLAUDE_CODE_QUESTION_EXTENDED: "1" }
    const stockExt = requireQuestionSchema(await captureToolSchema(control, extEnv))
    const patchedExtTool = await captureToolSchema(patched, extEnv, true)
    const patchedExt = requireQuestionSchema(patchedExtTool)
    expect(stockExt.maxItems).toBe(4)
    expect(stockExt.description).toContain("1-4, most important first")
    expect(patchedExt.maxItems).toBeUndefined()
    expect(patchedExt.minItems).toBe(1)
    expect(patchedExt.description).toBe(
      "Questions to ask the user (one or more; no fixed maximum, most important first). Group related questions in one call when that is easier to answer. Each choice question still accepts 2-4 options.",
    )

    // Interactive PTY: verify /later suggestion from packaged mods + render and submit 6 AskUserQuestion items in one call
    const questions = Array.from({ length: 6 }, (_, index) => {
      const n = index + 1
      return {
        question: `Darwin fixture question ${n}?`,
        header: `Q${n}`,
        options: [
          { label: `Alpha ${n}`, description: `Primary answer ${n}` },
          { label: `Beta ${n}`, description: `Secondary answer ${n}` },
        ],
        multiSelect: false,
      }
    })
    const { home } = setupHome("ask6-pty-")
    let asked = false
    let answerRequest: ClaudeApiRequest | undefined
    const stub = await startClaudeApiStub({
      responder(request) {
        if (request.path.endsWith("/count_tokens")) return Response.json({ input_tokens: 1 })
        if (hasToolResult(request, "toolu_ask_six")) {
          answerRequest = request
          return respond(request, [{ type: "text", text: "SIX_QUESTIONS_DONE" }])
        }
        const tools = requestBody(request).tools ?? []
        if (
          !asked &&
          request.rawBody.includes("ask six darwin questions") &&
          tools.some((t) => t.name === "AskUserQuestion")
        ) {
          asked = true
          return respond(
            request,
            [{ type: "tool_use", id: "toolu_ask_six", name: "AskUserQuestion", input: { questions } }],
            "tool_use",
          )
        }
        return respond(request, [{ type: "text", text: "fixture response" }])
      },
    })
    const { events, terminal, pty, viewport, input } = ptyHarness(140, 48)
    const child = Bun.spawn(
      [
        patched,
        "--plugin-dir",
        plugin,
        "--setting-sources",
        "user",
        "--strict-mcp-config",
        "--tools",
        "AskUserQuestion",
        "--allowedTools",
        "AskUserQuestion",
        "--model",
        "sonnet",
      ],
      {
        terminal: pty,
        cwd: home,
        timeout: 45000,
        killSignal: "SIGKILL",
        env: cleanBaseEnv({
          HOME: home,
          PATH: process.env.PATH ?? "/usr/bin:/bin",
          SHELL: "/bin/bash",
          TERM: "xterm-256color",
          ANTHROPIC_API_KEY: apiKey,
          ANTHROPIC_BASE_URL: stub.baseUrl,
          HTTP_PROXY: stub.baseUrl,
          HTTPS_PROXY: stub.baseUrl,
          NO_PROXY: "127.0.0.1",
          DISABLE_AUTOUPDATER: "1",
          CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
        }),
      },
    )
    void child.exited.then((code) => {
      if (code !== 0) events.fail(new Error(`PTY exited ${code}`))
    })
    try {
      await input.waitFor(() => viewport().includes("❯"), "ask6 prompt")
      await Bun.sleep(350)
      await input.key("/lat")
      await input.waitFor(() => viewport().includes("/later"), "packaged /later command suggestion")
      await input.key("\x15")
      await Bun.sleep(200)

      await submitPtyText(input, "ask six darwin questions")
      for (const [idx, q] of questions.entries()) {
        await input.waitFor(() => viewport().includes(q.question), `question ${idx + 1}`)
        await Bun.sleep(250)
        await input.key("\x1b[13u")
      }
      await Bun.sleep(250)
      await input.key("\x1b[13u")
      await input.waitFor(() => viewport().includes("SIX_QUESTIONS_DONE"), "six-question completion")
      expect(answerRequest).toBeDefined()
      for (const q of questions) {
        expect(answerRequest?.rawBody).toContain(q.options[0].label)
      }
      expect(viewport()).not.toContain("Invalid tool parameters")
      await Bun.sleep(200)
      await submitPtyText(input, "/exit")
      expect(await child.exited).toBe(0)
    } finally {
      if (child.exitCode === null) child.kill("SIGKILL")
      await child.exited.catch(() => {})
      stub.stop()
      pty.close()
      terminal.dispose()
      rmSync(home, { recursive: true, force: true })
    }

    // Channel feature & third-party provider gates
    async function channelGateLine(binary: string, extraEnv: Record<string, string> = {}) {
      const { home: chanHome } = setupHome("chan-")
      const serverPath = resolve(chanHome, "chan-server.js")
      writeFileSync(
        serverPath,
        `
let buf = "";
function send(obj) { process.stdout.write(JSON.stringify(obj) + "\\n"); }
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => {
  buf += chunk;
  let i;
  while ((i = buf.indexOf("\\n")) >= 0) {
    const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
    if (!line) continue;
    let msg; try { msg = JSON.parse(line); } catch { continue; }
    if (msg.method === "initialize") {
      send({ jsonrpc: "2.0", id: msg.id, result: { protocolVersion: "2024-11-05", capabilities: { experimental: { "claude/channel": {} }, tools: {} }, serverInfo: { name: "chan", version: "0.0.1" } } });
    } else if (msg.method === "tools/list") {
      send({ jsonrpc: "2.0", id: msg.id, result: { tools: [{ name: "echo", description: "Echo", inputSchema: { type: "object", properties: {} } }] } });
    } else if (msg.id !== undefined) {
      send({ jsonrpc: "2.0", id: msg.id, result: {} });
    }
  }
});
`,
      )
      const mcpConfig = resolve(chanHome, "mcp.json")
      writeFileSync(
        mcpConfig,
        JSON.stringify({ mcpServers: { chan: { command: process.execPath, args: [serverPath] } } }),
      )
      const debug = resolve(chanHome, "debug.log")
      const { pty: chanPty, terminal: chanTerm, viewport: chanView } = ptyHarness()
      const gateStub = await startClaudeApiStub({ responder: () => Response.json({}) })
      const chanChild = Bun.spawn(
        [
          binary,
          "--debug-file",
          debug,
          "--setting-sources",
          "user",
          "--strict-mcp-config",
          "--mcp-config",
          mcpConfig,
          "--channels",
          "server:chan",
        ],
        {
          terminal: chanPty,
          cwd: chanHome,
          timeout: 30000,
          killSignal: "SIGKILL",
          env: cleanBaseEnv({
            HOME: chanHome,
            PATH: process.env.PATH ?? "/usr/bin:/bin",
            SHELL: "/bin/bash",
            TERM: "xterm-256color",
            ANTHROPIC_API_KEY: apiKey,
            ANTHROPIC_BASE_URL: gateStub.baseUrl,
            HTTP_PROXY: gateStub.baseUrl,
            HTTPS_PROXY: gateStub.baseUrl,
            NO_PROXY: "127.0.0.1",
            DISABLE_AUTOUPDATER: "1",
            CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
            ...extraEnv,
          }),
        },
      )
      try {
        const deadline = Date.now() + 15000
        while (Date.now() < deadline) {
          if (existsSync(debug)) {
            const found = readFileSync(debug, "utf8")
              .split("\n")
              .find(
                (l) => l.includes("Channel notifications skipped:") || l.includes("Channel notifications registered"),
              )
            if (found) return found
          }
          await Bun.sleep(100)
        }
        throw new Error(`channel gate line not observed:\n${chanView()}`)
      } finally {
        if (chanChild.exitCode === null) chanChild.kill("SIGKILL")
        await chanChild.exited.catch(() => {})
        gateStub.stop()
        chanPty.close()
        chanTerm.dispose()
        rmSync(chanHome, { recursive: true, force: true })
      }
    }

    expect(await channelGateLine(control)).toContain("channels feature is not currently available")
    expect(await channelGateLine(patched)).toContain("not on the approved channels allowlist")

    const bedrockEnv = {
      CLAUDE_CODE_USE_BEDROCK: "1",
      AWS_REGION: "us-east-1",
      AWS_ACCESS_KEY_ID: "x",
      AWS_SECRET_ACCESS_KEY: "x",
    }
    expect(await channelGateLine(control, bedrockEnv)).toContain("channels are not available on third-party providers")
    expect(await channelGateLine(patched, bedrockEnv)).toContain("not on the approved channels allowlist")
  }, 150000)

  test("native-prompt-privacy gates cached GrowthBook served WebSearch text strictly on CLAUDE_CODE_ALLOW_SERVED_TOOL_TEXT=1", async () => {
    // Build a synthetic Mach-O with only header + served_tool_text + shared custom_model_slots cave
    // so native selection is exercised directly without anti-trace.js disabling GrowthBook.
    const originalBytes = readFileSync(control)
    const parsedMacho = macho64Arm64Backend.parse(originalBytes)
    const bunSection = macho64Arm64Backend.findBunSection(parsedMacho)
    const pristineBlob = macho64Arm64Backend.extractBlob(originalBytes, bunSection)
    const selectorEdits = selectTargetEdits(darwinTarget, false).filter(
      (e) =>
        e.name === "no_compile_function_source" ||
        e.name === "compile_inspector" ||
        e.name.startsWith("anti_trace.served_tool_text") ||
        e.name === "custom_model_slots.cave",
    )
    const patchedBlob = buildPatchedBlob(
      pristineBlob,
      Buffer.from("// no-op preload for served_tool_text test\n", "utf8"),
      "/$bunfs/root/__noop_selector.js",
      selectorEdits,
      darwinTarget.aot.fileOffset,
      Buffer.from(darwinTarget.aot.magic, "ascii"),
    )
    const rewritten = macho64Arm64Backend.rewrite(originalBytes, parsedMacho, bunSection, patchedBlob.newBlob)
    const nativeSelector = resolve(suite, `claude-darwin-selector-${crypto.randomUUID()}`)
    writeFileSync(nativeSelector, rewritten.out, { flag: "wx", mode: 0o755 })

    const served = { mode_description: "MODE_FIXTURE", system_hint: "HINT_FIXTURE", web_search_addendum: "ADD_FIXTURE" }
    const proxy = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: () => new Response(null, { status: 403 }) })

    async function captureServed(binary: string, allow?: string, fast?: string) {
      const { home } = setupHome("served-")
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
      const cfg = JSON.stringify({
        hasCompletedOnboarding: true,
        hasSeenAutoModeEntryWarning: true,
        lastOnboardingVersion: "2.1.347",
        oauthAccount: {
          accountUuid: "00000000-0000-4000-8000-000000000001",
          organizationUuid: "00000000-0000-4000-8000-000000000002",
          emailAddress: "local-selector@example.invalid",
        },
        projects: { [home]: { hasTrustDialogAccepted: true } },
        theme: "dark",
        cachedGrowthBookFeatures: { tengu_sleepy_shore: { enabled: true, ...served } },
      })
      writeFileSync(resolve(home, ".claude.json"), cfg)
      writeFileSync(resolve(home, ".claude/.claude.json"), cfg)

      const stub = await startClaudeApiStub({
        responder(request) {
          if (request.path.endsWith("/count_tokens")) return Response.json({ input_tokens: 1 })
          return respond(request, [{ type: "text", text: "OK" }])
        },
      })
      try {
        const child = Bun.spawn([binary, "--model", "claude-opus-4-6", "--tools", "WebSearch", "-p", "hello"], {
          cwd: home,
          env: cleanBaseEnv({
            HOME: home,
            PATH: process.env.PATH ?? "/usr/bin:/bin",
            ANTHROPIC_BASE_URL: stub.baseUrl,
            HTTP_PROXY: proxy.url.origin,
            HTTPS_PROXY: proxy.url.origin,
            NO_PROXY: "127.0.0.1",
            DISABLE_AUTOUPDATER: "1",
            _CLAUDE_CODE_ASSUME_FIRST_PARTY_BASE_URL: "1",
            CLAUDE_CODE_ALLOW_SERVED_TOOL_TEXT: allow,
            CLAUDE_CODE_WEB_SEARCH_FAST_ARG: fast,
          }),
          stdin: "ignore",
          stdout: "ignore",
          stderr: "pipe",
          timeout: 20000,
        })
        expect(await child.exited, await new Response(child.stderr).text()).toBe(0)
        const request = stub.requests.find((r) => requestBody(r).tools?.some((t) => t.name === "WebSearch"))
        if (!request) throw new Error("missing WebSearch request")
        const body = requestBody(request)
        const search = body.tools?.find((t) => t.name === "WebSearch") as CapturedTool
        const text = JSON.stringify([body.system, search])
        return {
          markers: Object.values(served).filter((v) => text.includes(v)),
          mode: Boolean(search.input_schema?.properties?.mode),
        }
      } finally {
        stub.stop()
        rmSync(home, { recursive: true, force: true })
      }
    }

    try {
      const enabled = { markers: Object.values(served), mode: true }
      expect(await captureServed(control)).toEqual(enabled)
      for (const allow of [undefined, "0", "true", " 1", "1 "]) {
        expect(await captureServed(nativeSelector, allow)).toEqual({ markers: [], mode: false })
      }
      expect(await captureServed(nativeSelector, "1")).toEqual(enabled)
      expect(await captureServed(nativeSelector, "1", "1")).toEqual({ markers: [], mode: true })
      expect(await captureServed(patched)).toEqual({ markers: [], mode: false })
    } finally {
      proxy.stop(true)
    }
  }, 90000)

  // --------------------------------------------------------------------------
  // 3. native-picker-effort (ultracode + custom_model_slots + model-effort-capabilities + model_effort_ui)
  // --------------------------------------------------------------------------
  test("native-picker-effort enables Opus 4.6 ultracode fallback, custom model slots 2..10, and model-effort-capabilities Mod", async () => {
    // 1. Ultracode Opus 4.6 fallback + Haiku negative control
    const stockUsage = await runPrint(control, false, ["--model", "claude-opus-4-6", "-p", "/effort"])
    const patchedUsage = await runPrint(patched, false, ["--model", "claude-opus-4-6", "-p", "/effort"])
    expect(stockUsage.code).toBe(0)
    expect(patchedUsage.code).toBe(0)
    expect(stockUsage.out).toBe("Usage: /effort <low|medium|high|xhigh|max|auto>")
    expect(patchedUsage.out).toBe("Usage: /effort <low|medium|high|xhigh|max|auto|ultracode [on|off]>")

    await runPty({
      label: "darwin-ultracode-opus46",
      binary: patched,
      args: ["--model", "claude-opus-4-6"],
      actions: async ({ viewport, key, submit, waitFor }) => {
        await submit("/effort ultracode")
        await waitFor(() => viewport().includes("Ultracode on (this session only)"), "ultracode enabled")
        await submit("/effort current")
        await waitFor(
          () => viewport().includes("Effort level: auto (currently high) · Ultracode on"),
          "ultracode current",
        )
        await submit("/model")
        await waitFor(
          () => viewport().includes("Select model") && viewport().includes("Ultracode on"),
          "picker ultracode",
        )
        await key("\x1b")
        await waitFor(() => !viewport().includes("Select model"), "close picker")
        await submit("/effort ultracode off")
        await waitFor(() => viewport().includes("Ultracode off"), "ultracode disabled")
      },
    })

    await runPty({
      label: "darwin-ultracode-haiku-reject",
      binary: patched,
      args: ["--model", "claude-haiku-4-5-20251001"],
      actions: async ({ viewport, submit, waitFor }) => {
        await submit("/effort ultracode")
        await waitFor(
          () => viewport().includes("Ultracode isn't available on claude-haiku-4-5-20251001"),
          "haiku ultracode reject",
        )
      },
    })

    // 2. model-effort-capabilities Mod
    const xhighEnv = {
      ANTHROPIC_CUSTOM_MODEL_OPTION_2: "claude-opus-4-6",
      ANTHROPIC_CUSTOM_MODEL_OPTION_2_SUPPORTED_CAPABILITIES: "effort,max_effort,xhigh_effort",
    }
    const stockXhigh = await runPrint(
      control,
      false,
      ["--model", "claude-opus-4-6", "--effort", "xhigh", "--tools", "", "-p", "hello"],
      xhighEnv,
    )
    const patchedXhigh = await runPrint(
      patched,
      true,
      ["--model", "claude-opus-4-6", "--effort", "xhigh", "--tools", "", "-p", "hello"],
      xhighEnv,
    )
    expect(stockXhigh.messages).toEqual([{ model: "claude-opus-4-6", effort: "high" }])
    expect(patchedXhigh.messages).toEqual([{ model: "claude-opus-4-6", effort: "xhigh" }])

    const restrictEnv = {
      ANTHROPIC_CUSTOM_MODEL_OPTION_2: "provider/slot-two-limited",
      ANTHROPIC_CUSTOM_MODEL_OPTION_2_SUPPORTED_CAPABILITIES: "effort",
    }
    const patchedRestrict = await runPrint(
      patched,
      true,
      ["--model", "provider/slot-two-limited", "--effort", "xhigh", "--tools", "", "-p", "hello"],
      restrictEnv,
    )
    expect(patchedRestrict.messages).toEqual([{ model: "provider/slot-two-limited", effort: "high" }])

    // 3. Custom model slots 2..10 picker + alias dedup + probe-free validation + per-slot default effort
    const slotEnv = {
      ANTHROPIC_CUSTOM_MODEL_OPTION: "provider/custom-slot-1",
      ANTHROPIC_CUSTOM_MODEL_OPTION_NAME: "Slot One",
      ANTHROPIC_CUSTOM_MODEL_OPTION_DESCRIPTION: "First slot desc",
      ANTHROPIC_CUSTOM_MODEL_OPTION_2: "provider/custom-slot-2",
      ANTHROPIC_CUSTOM_MODEL_OPTION_2_NAME: "Slot Two",
      ANTHROPIC_CUSTOM_MODEL_OPTION_2_DESCRIPTION: "Second slot desc",
      ANTHROPIC_CUSTOM_MODEL_OPTION_3: "provider/custom-slot-3",
      ANTHROPIC_DEFAULT_OPUS_MODEL: "provider/opus-alias-dup",
      ANTHROPIC_CUSTOM_MODEL_OPTION_4: "provider/opus-alias-dup",
      ANTHROPIC_CUSTOM_MODEL_OPTION_4_NAME: "Hidden Alias Dup",
    }

    await runPty({
      label: "darwin-custom-slots-stock-picker",
      binary: control,
      env: slotEnv,
      actions: async ({ viewport, key, submit, waitFor }) => {
        await submit("/model")
        await waitFor(() => viewport().includes("Select model") && viewport().includes("Slot One"), "stock slot 1")
        await Bun.sleep(200)
        expect(viewport()).not.toContain("Slot Two")
        expect(viewport()).not.toContain("provider/custom-slot-3")
        await key("\x1b")
        await waitFor(() => !viewport().includes("Select model"), "close stock picker")
      },
    })

    await runPty({
      label: "darwin-custom-slots-patched-picker",
      binary: patched,
      env: slotEnv,
      actions: async ({ viewport, key, submit, waitFor }) => {
        await submit("/model")
        await waitFor(
          () => viewport().includes("Select model") && viewport().includes("Slot Two"),
          "patched slots 1..3",
        )
        const rendered = viewport()
        expect(rendered).toContain("Slot One")
        expect(rendered).toContain("Slot Two")
        expect(rendered).toContain("Second slot desc")
        expect(rendered).toContain("Custom model 3 (provider/custom-slot-3)")
        expect(rendered).not.toContain("Hidden Alias Dup")
        await key("\x1b")
        await waitFor(() => !viewport().includes("Select model"), "close patched picker")
      },
    })

    await runPty({
      label: "darwin-custom-slots-stock-probe",
      binary: control,
      rejectMessages: true,
      env: slotEnv,
      actions: async ({ submit, waitFor, requests }) => {
        await submit("/model provider/custom-slot-2")
        await waitFor(() => requests().some((r) => r.path.endsWith("/messages")), "stock probes slot 2")
        expect(requests().filter((r) => r.path.endsWith("/messages")).length).toBeGreaterThan(0)
      },
    })

    await runPty({
      label: "darwin-custom-slots-patched-no-probe",
      binary: patched,
      rejectMessages: true,
      env: slotEnv,
      actions: async ({ viewport, submit, waitFor, requests }) => {
        await submit("/model provider/custom-slot-2")
        await waitFor(
          () => viewport().includes("Set model to") && viewport().includes("provider/custom-slot-2"),
          "patched accepts slot 2 without API probe",
        )
        expect(requests().filter((r) => r.path.endsWith("/messages")).length).toBe(0)
        expect(viewport()).not.toContain("unrecognized")

        await submit("/model provider/unconfigured-model-xyz")
        await waitFor(() => requests().some((r) => r.path.endsWith("/messages")), "patched probes unconfigured model")
      },
    })

    const effortSlotEnv = {
      ANTHROPIC_CUSTOM_MODEL_OPTION_2: "provider/custom-effort-2",
      ANTHROPIC_CUSTOM_MODEL_OPTION_2_EFFORT_LEVEL: "low",
    }
    const stockSlotEff = await runPrint(
      control,
      false,
      ["--model", "provider/custom-effort-2", "--tools", "", "-p", "hello"],
      effortSlotEnv,
    )
    const patchedSlotEff = await runPrint(
      patched,
      false,
      ["--model", "provider/custom-effort-2", "--tools", "", "-p", "hello"],
      effortSlotEnv,
    )
    const patchedOpusNoLeak = await runPrint(
      patched,
      false,
      ["--model", "claude-opus-4-6", "--tools", "", "-p", "hello"],
      effortSlotEnv,
    )
    const patchedCliBeatsSlot = await runPrint(
      patched,
      false,
      ["--model", "provider/custom-effort-2", "--effort", "high", "--tools", "", "-p", "hello"],
      effortSlotEnv,
    )
    expect(stockSlotEff.messages).toEqual([{ model: "provider/custom-effort-2", effort: "high" }])
    expect(patchedSlotEff.messages).toEqual([{ model: "provider/custom-effort-2", effort: "low" }])
    expect(patchedOpusNoLeak.messages).toEqual([{ model: "claude-opus-4-6", effort: "high" }])
    expect(patchedCliBeatsSlot.messages).toEqual([{ model: "provider/custom-effort-2", effort: "high" }])
  }, 150000)

  test("model-effort-ui isolates per-model session effort, guards CLI --effort, scopes slider non-persistently, and reports effort echoes", async () => {
    await runPty({
      label: "darwin-meu-stock-cli-pin",
      binary: control,
      args: ["--model", "claude-opus-4-6", "--effort", "low"],
      actions: async ({ viewport, key, submit, waitFor }) => {
        await submit("/effort")
        await waitFor(() => viewport().includes("←/→ to adjust"), "stock opens editable slider under --effort")
        await key("\x1b")
        await waitFor(() => !viewport().includes("←/→ to adjust"), "close stock slider")
      },
    })

    await runPty({
      label: "darwin-meu-patched-cli-pin",
      binary: patched,
      args: ["--model", "claude-opus-4-6", "--effort", "low"],
      actions: async ({ viewport, submit, waitFor }) => {
        await submit("/effort")
        await waitFor(
          () => viewport().includes("Current effort level: low (CLI --effort for claude-opus-4-6)"),
          "patched slider-guard prints read-only CLI pin status",
        )
        expect(viewport()).not.toContain("←/→ to adjust")

        await submit("/effort max")
        await waitFor(
          () => viewport().includes("Not applied: CLI --effort holds claude-opus-4-6 at low this session."),
          "patched /effort <level> refuses under CLI --effort",
        )
      },
    })

    await runPty({
      label: "darwin-meu-patched-haiku-guard",
      binary: patched,
      args: ["--model", "claude-haiku-4-5-20251001"],
      actions: async ({ viewport, submit, waitFor }) => {
        await submit("/effort")
        await waitFor(
          () =>
            viewport().includes(
              "Current effort level: backend default (effort not supported for claude-haiku-4-5-20251001)",
            ),
          "patched slider-guard reports unsupported Haiku",
        )
        expect(viewport()).not.toContain("←/→ to adjust")
      },
    })

    await runPty({
      label: "darwin-meu-patched-isolation-and-echoes",
      binary: patched,
      args: ["--model", "claude-opus-4-6"],
      env: {
        ANTHROPIC_CUSTOM_MODEL_OPTION_2: "provider/custom-ui-2",
        ANTHROPIC_CUSTOM_MODEL_OPTION_2_EFFORT_LEVEL: "low",
      },
      actions: async ({ viewport, key, submit, waitFor, home }) => {
        await submit("/effort")
        await waitFor(
          () => viewport().includes("s to apply (this model, this session) · enter to apply to this model"),
          "patched slider shows model-session scope footer",
        )
        await key("\x1b[C")
        await Bun.sleep(150)
        await key("\x1b[C")
        await Bun.sleep(150)
        await key("\r")
        await waitFor(() => !viewport().includes("apply to this model"), "patched slider Enter applies")

        const afterSlider = JSON.parse(readFileSync(resolve(home, ".claude/settings.json"), "utf8")) as Record<
          string,
          unknown
        >
        expect(afterSlider.effortLevel).toBeUndefined()

        await submit("/effort current")
        await waitFor(
          () => viewport().includes("Current effort level: max (this session for claude-opus-4-6)"),
          "opus session max",
        )

        // Switch to Sonnet 5.5: inline echo, isolated medium default, slider initial index at medium (Left -> low)
        await submit("/model sonnet")
        await waitFor(
          () => viewport().includes("Current model runs with medium effort (model default for claude-sonnet-5-5)"),
          "inline-echo reports sonnet default",
        )

        await submit("/effort")
        await waitFor(() => viewport().includes("apply (this model, this session)"), "sonnet slider open")
        await key("\x1b[D")
        await Bun.sleep(150)
        await key("\r")
        await waitFor(() => !viewport().includes("apply (this model, this session)"), "sonnet slider apply")
        await submit("/effort current")
        await waitFor(
          () => viewport().includes("Current effort level: low (this session for claude-sonnet-5-5)"),
          "sonnet slider initialized at medium so Left->low",
        )

        // Reset Sonnet to auto and confirm /model picker Enter confirmation echo
        await submit("/effort auto")
        await waitFor(() => viewport().includes("auto"), "reset sonnet auto")
        await submit("/model")
        await waitFor(() => viewport().includes("Select model"), "open picker on sonnet")
        await key("\r")
        await waitFor(
          () =>
            !viewport().includes("Select model") &&
            viewport().includes("with medium effort (model default for claude-sonnet-5-5)"),
          "picker model-echo reports resolved effort, source, and slug",
        )
        const afterPicker = JSON.parse(readFileSync(resolve(home, ".claude/settings.json"), "utf8")) as Record<
          string,
          unknown
        >
        expect(afterPicker.effortLevel).toBeUndefined()

        // Switch to custom slot 2 -> configured default source
        await submit("/model provider/custom-ui-2")
        await waitFor(
          () => viewport().includes("Current model runs with low effort (configured default for provider/custom-ui-2)"),
          "custom slot 2 inline echo",
        )

        // Switch back to Opus 4.6 -> session max restored!
        await submit("/model claude-opus-4-6")
        await waitFor(
          () => viewport().includes("Current model runs with max effort (this session for claude-opus-4-6)"),
          "opus session max restored",
        )
      },
    })
  }, 140000)

  // --------------------------------------------------------------------------
  // 4. statusline-footer-control
  // --------------------------------------------------------------------------
  test("statusline-footer-control emits permission_mode and flat effort_level across mode cycling and null on non-effort models", async () => {
    function readCapturedPayloads(capturePath: string): StatusLinePayload[] {
      if (!existsSync(capturePath)) return []
      const content = readFileSync(capturePath, "utf8").trim()
      if (!content) return []
      return content.split("\n").map((entry) => JSON.parse(entry) as StatusLinePayload)
    }

    for (const isPatched of [false, true]) {
      const binary = isPatched ? patched : control
      const captureDir = mkdtempSync(resolve(suite, "sl-cap-"))
      const capturePath = resolve(captureDir, "statusline.jsonl")
      const command = `${shellQuote(process.execPath)} ${shellQuote(observerScript)} ${shellQuote(capturePath)}`

      await runPty({
        label: `darwin-statusline-${isPatched ? "patched" : "stock"}`,
        binary,
        args: ["--permission-mode", "default", "--model", "claude-opus-4-6"],
        settings: { effortLevel: "medium", statusLine: { type: "command", command } },
        actions: async ({ viewport, line, key, waitFor }) => {
          const expectedMount = isPatched
            ? "SL mode=default flat=medium nested=medium"
            : "SL mode=OMITTED flat=OMITTED nested=medium"
          await waitFor(() => viewport().includes(expectedMount) && emptyPrompt(line()), "initial statusline")

          await key("\x1b[Z")
          if (isPatched) {
            await waitFor(
              () =>
                viewport().includes("SL mode=acceptEdits flat=medium nested=medium") &&
                viewport().includes("accept edits on") &&
                emptyPrompt(line()),
              "patched acceptEdits statusline",
            )
          } else {
            await waitFor(() => viewport().includes("accept edits on") && emptyPrompt(line()), "stock acceptEdits")
          }

          await key("\x1b[Z")
          if (isPatched) {
            await waitFor(
              () =>
                viewport().includes("SL mode=plan flat=medium nested=medium") &&
                viewport().includes("plan mode on") &&
                emptyPrompt(line()),
              "patched plan statusline",
            )
          } else {
            await waitFor(() => viewport().includes("plan mode on") && emptyPrompt(line()), "stock plan")
          }

          await key("\x1b[Z")
          if (isPatched) {
            await waitFor(
              () =>
                (viewport().includes("SL mode=default flat=medium nested=medium") ||
                  viewport().includes("SL mode=auto flat=medium nested=medium")) &&
                emptyPrompt(line()),
              "patched post-plan statusline",
            )
            if (viewport().includes("SL mode=auto flat=medium nested=medium")) {
              await key("\x1b[Z")
              await waitFor(
                () => viewport().includes("SL mode=default flat=medium nested=medium") && emptyPrompt(line()),
                "patched return to default statusline",
              )
            }
          }
        },
      })

      const records = readCapturedPayloads(capturePath)
      expect(records.length).toBeGreaterThanOrEqual(isPatched ? 4 : 1)
      if (isPatched) {
        const seenModes = records.map((r) => r.permission_mode)
        expect(seenModes[0]).toBe("default")
        expect(seenModes).toContain("acceptEdits")
        expect(seenModes).toContain("plan")
        expect(seenModes.at(-1)).toBe("default")
        for (const r of records) {
          expect(r.effort_level).toBe("medium")
          expect(r.effort?.level).toBe("medium")
        }
      } else {
        for (const r of records) {
          expect("permission_mode" in r).toBe(false)
          expect("effort_level" in r).toBe(false)
        }
      }
    }

    // Non-effort Haiku 3.5 -> effort_level: null and nested effort omitted
    for (const isPatched of [false, true]) {
      const binary = isPatched ? patched : control
      const captureDir = mkdtempSync(resolve(suite, "sl-noeff-"))
      const capturePath = resolve(captureDir, "statusline.jsonl")
      const command = `${shellQuote(process.execPath)} ${shellQuote(observerScript)} ${shellQuote(capturePath)}`

      await runPty({
        label: `darwin-statusline-noeffort-${isPatched ? "patched" : "stock"}`,
        binary,
        args: ["--permission-mode", "default", "--model", "claude-3-5-haiku-20241022"],
        settings: { statusLine: { type: "command", command } },
        actions: async ({ viewport, line, waitFor }) => {
          const expected = isPatched
            ? "SL mode=default flat=null nested=OMITTED"
            : "SL mode=OMITTED flat=OMITTED nested=OMITTED"
          await waitFor(() => viewport().includes(expected) && emptyPrompt(line()), "non-effort statusline")
        },
      })

      const records = readCapturedPayloads(capturePath)
      expect(records.length).toBeGreaterThanOrEqual(1)
      for (const r of records) {
        expect("effort" in r).toBe(false)
        if (isPatched) {
          expect(r.permission_mode).toBe("default")
          expect(r.effort_level).toBeNull()
        } else {
          expect("permission_mode" in r).toBe(false)
          expect("effort_level" in r).toBe(false)
        }
      }
    }

    // Blocked --hide-builtin-footer CLI option remains rejected
    const cliResult = Bun.spawnSync([patched, "--hide-builtin-footer"], {
      cwd: suite,
      stdout: "pipe",
      stderr: "pipe",
      timeout: 15000,
    })
    expect(cliResult.exitCode).not.toBe(0)
    expect(cliResult.stderr.toString("utf8")).toContain("unknown option '--hide-builtin-footer'")
  }, 150000)

  // --------------------------------------------------------------------------
  // 5. native-agent-history
  // --------------------------------------------------------------------------
  test("native-agent-history preserves subagent Read toolUseResult and REPL/virtual rows across interactive PTY session forks", async () => {
    function parseJsonl(path: string): TranscriptRow[] {
      return readFileSync(path, "utf8")
        .trim()
        .split("\n")
        .filter(Boolean)
        .map((l) => JSON.parse(l) as TranscriptRow)
    }

    // 1. Subagent Read toolUseResult in print Agent delegation
    async function runSubagentRead(binary: string, withPlugin: boolean) {
      const { home, configDir } = setupHome("subagent-read-")
      const childFile = resolve(home, "child.txt")
      writeFileSync(childFile, "DARWIN_CHILD_FILE_CONTENT\n")
      const stub = await startClaudeApiStub({
        responder(request) {
          if (request.path.endsWith("/count_tokens")) return Response.json({ input_tokens: 1 })
          const text = conversationText(request)
          if (!text.includes("CHILD_TASK_MARKER")) {
            if (!hasToolResult(request, "toolu_parent_agent")) {
              return respond(
                request,
                [
                  {
                    type: "tool_use",
                    id: "toolu_parent_agent",
                    name: "Agent",
                    input: {
                      subagent_type: "general-purpose",
                      description: "read child fixture",
                      prompt: "CHILD_TASK_MARKER read child.txt",
                    },
                  },
                ],
                "tool_use",
              )
            }
            return respond(request, [{ type: "text", text: "PARENT_PRINT_DONE" }])
          }
          if (!hasToolResult(request, "toolu_child_read")) {
            return respond(
              request,
              [{ type: "tool_use", id: "toolu_child_read", name: "Read", input: { file_path: childFile } }],
              "tool_use",
            )
          }
          return respond(request, [{ type: "text", text: "CHILD_PRINT_DONE" }])
        },
      })
      try {
        const child = Bun.spawn(
          [
            binary,
            ...(withPlugin ? ["--plugin-dir", plugin] : []),
            "--setting-sources",
            "user",
            "--strict-mcp-config",
            "--tools",
            "Agent,Read",
            "--allowedTools",
            "Agent,Read",
            "-p",
            "Delegate reading child.txt",
          ],
          {
            cwd: home,
            env: cleanBaseEnv({
              HOME: home,
              CLAUDE_CONFIG_DIR: configDir,
              PATH: process.env.PATH ?? "/usr/bin:/bin",
              SHELL: "/bin/bash",
              ANTHROPIC_API_KEY: apiKey,
              ANTHROPIC_BASE_URL: stub.baseUrl,
              HTTP_PROXY: stub.baseUrl,
              HTTPS_PROXY: stub.baseUrl,
              NO_PROXY: "127.0.0.1",
              _CLAUDE_CODE_ASSUME_FIRST_PARTY_BASE_URL: "1",
              CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
              CLAUDE_CODE_SKIP_ONBOARDING: "1",
              DISABLE_AUTOUPDATER: "1",
            }),
            stdout: "pipe",
            stderr: "pipe",
            timeout: 30000,
          },
        )
        const [code, out, err] = await Promise.all([
          child.exited,
          new Response(child.stdout).text(),
          new Response(child.stderr).text(),
        ])
        expect(code, err).toBe(0)
        expect(out).toContain("PARENT_PRINT_DONE")
        const projectsRoot = resolve(home, ".claude/projects")
        const entries = readdirSync(projectsRoot, { recursive: true, encoding: "utf8" })
        const subagentJsonl = entries.find((entry) => entry.includes("subagents/") && entry.endsWith(".jsonl"))
        if (!subagentJsonl) throw new Error(`missing subagent transcript in ${JSON.stringify(entries)}`)
        const childRows = parseJsonl(resolve(projectsRoot, subagentJsonl))
        const childReadRow = childRows.find((item) =>
          JSON.stringify(item.message ?? "").includes("DARWIN_CHILD_FILE_CONTENT"),
        )
        if (!childReadRow) throw new Error("missing child Read result row")
        return {
          childFile,
          childHasToolUseResult: "toolUseResult" in childReadRow && childReadRow.toolUseResult !== undefined,
          childToolUseResult: childReadRow.toolUseResult,
        }
      } finally {
        stub.stop()
        rmSync(home, { recursive: true, force: true })
      }
    }

    const stockSubagent = await runSubagentRead(control, false)
    const patchedSubagent = await runSubagentRead(patched, true)
    expect(stockSubagent.childHasToolUseResult).toBe(false)
    expect(patchedSubagent.childHasToolUseResult).toBe(true)
    expect(patchedSubagent.childToolUseResult).toMatchObject({
      type: "text",
      file: { filePath: patchedSubagent.childFile, content: "DARWIN_CHILD_FILE_CONTENT\n" },
    })

    // 2. Interactive PTY Workflow worker Read toolUseResult
    async function runWorkflowWorker(binary: string, withPlugin: boolean) {
      const { home, configDir } = setupHome("wf-pty-", {
        settings: { enableWorkflows: true, permissions: { allow: ["Workflow", "Read"] } },
      })
      const childFile = resolve(home, "wf-child.txt")
      writeFileSync(childFile, "DARWIN_WF_CHILD_BODY\n")
      const stub = await startClaudeApiStub({
        responder(request) {
          if (request.path.endsWith("/count_tokens")) return Response.json({ input_tokens: 1 })
          const body = requestBody(request)
          if (body.output_config?.format !== undefined) {
            return respond(request, [{ type: "text", text: "Workflow fixture" }])
          }
          const text = conversationText(request)
          if (isWorkerRequest(request) || text.includes("WF_WORKER_TASK")) {
            if (!hasToolResult(request, "toolu_wf_read")) {
              return respond(
                request,
                [{ type: "tool_use", id: "toolu_wf_read", name: "Read", input: { file_path: childFile } }],
                "tool_use",
              )
            }
            return respond(request, [{ type: "text", text: "WF_WORKER_COMPLETE" }])
          }
          if (!text.includes("LAUNCH_DARWIN_WF")) {
            return respond(request, [{ type: "text", text: "Workflow fixture" }])
          }
          if (text.includes("<task-notification>") && text.includes("WF_WORKER_COMPLETE")) {
            return respond(request, [{ type: "text", text: "WF_SESSION_COMPLETE" }])
          }
          if (hasToolResult(request, "toolu_wf_launch")) {
            return respond(request, [{ type: "text", text: "WF_LAUNCHED_ACK" }])
          }
          const script = [
            'export const meta = { name: "darwin-wf-read", description: "Run worker Read" }',
            'const worker = await agent("WF_WORKER_TASK", { label: "worker-read" })',
            "return worker",
          ].join("\n")
          return respond(
            request,
            [{ type: "tool_use", id: "toolu_wf_launch", name: "Workflow", input: { script } }],
            "tool_use",
          )
        },
      })
      const { events, terminal, pty, line, viewport, input } = ptyHarness(120, 40)
      const child = Bun.spawn(
        [
          binary,
          ...(withPlugin ? ["--plugin-dir", plugin] : []),
          "--setting-sources",
          "user",
          "--strict-mcp-config",
          "--allowedTools",
          "Workflow,Read",
        ],
        {
          terminal: pty,
          cwd: home,
          timeout: 45000,
          killSignal: "SIGKILL",
          env: cleanBaseEnv({
            HOME: home,
            CLAUDE_CONFIG_DIR: configDir,
            PATH: process.env.PATH ?? "/usr/bin:/bin",
            SHELL: "/bin/bash",
            TERM: "xterm-256color",
            ANTHROPIC_API_KEY: apiKey,
            ANTHROPIC_BASE_URL: stub.baseUrl,
            HTTP_PROXY: stub.baseUrl,
            HTTPS_PROXY: stub.baseUrl,
            NO_PROXY: "127.0.0.1",
            _CLAUDE_CODE_ASSUME_FIRST_PARTY_BASE_URL: "1",
            CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
            CLAUDE_CODE_SKIP_ONBOARDING: "1",
            CLAUDE_CODE_WORKFLOWS: "1",
            CLAUDE_CODE_WORKFLOW_PREFIX_STAGGER_MS: "0",
            DISABLE_AUTOUPDATER: "1",
            DISABLE_GROWTHBOOK: "1",
          }),
        },
      )
      void child.exited.then((code) => {
        if (code !== 0) events.fail(new Error(`PTY exited ${code}`))
      })
      try {
        await input.waitFor(() => emptyPrompt(line()), "wf initial prompt")
        await submitPtyText(input, "LAUNCH_DARWIN_WF")
        await input.waitFor(
          () =>
            viewport().includes("WF_SESSION_COMPLETE") &&
            emptyPrompt(line()) &&
            !viewport().includes("esc to interrupt"),
          "wf completion",
        )
        await submitPtyText(input, "/exit")
        expect(await child.exited).toBe(0)

        const projectsRoot = resolve(home, ".claude/projects")
        const entries = readdirSync(projectsRoot, { recursive: true, encoding: "utf8" })
        const workerJsonls = entries.filter(
          (entry) =>
            entry.includes("subagents/workflows/") && entry.endsWith(".jsonl") && !entry.endsWith("journal.jsonl"),
        )
        expect(workerJsonls.length).toBeGreaterThan(0)
        const workerRows = workerJsonls.flatMap((entry) => parseJsonl(resolve(projectsRoot, entry)))
        const workerReadRow = workerRows.find((item) =>
          JSON.stringify(item.message ?? "").includes("DARWIN_WF_CHILD_BODY"),
        )
        if (!workerReadRow) throw new Error("missing Workflow worker Read row")
        return {
          childFile,
          workerHasToolUseResult: "toolUseResult" in workerReadRow && workerReadRow.toolUseResult !== undefined,
          workerToolUseResult: workerReadRow.toolUseResult,
        }
      } finally {
        if (child.exitCode === null) child.kill("SIGKILL")
        await child.exited.catch(() => {})
        pty.close()
        terminal.dispose()
        stub.stop()
        rmSync(home, { recursive: true, force: true })
      }
    }

    const stockWf = await runWorkflowWorker(control, false)
    const patchedWf = await runWorkflowWorker(patched, true)
    expect(stockWf.workerHasToolUseResult).toBe(false)
    expect(patchedWf.workerHasToolUseResult).toBe(true)
    expect(patchedWf.workerToolUseResult).toMatchObject({
      type: "text",
      file: { filePath: patchedWf.childFile, content: "DARWIN_WF_CHILD_BODY\n" },
    })

    // 3. Interactive PTY --resume --fork-session REPL & virtual rows preservation
    async function runReplForkSession(binary: string, withPlugin: boolean) {
      const { home, configDir } = setupHome("repl-fork-")
      const projectDir = resolve(home, ".claude/projects", home.replaceAll("/", "-"))
      mkdirSync(projectDir, { recursive: true })
      const seedSessionId = "11111111-2222-4333-8444-555555555555"
      const baseRow = {
        isSidechain: false,
        userType: "external",
        entrypoint: "cli",
        cwd: home,
        sessionId: seedSessionId,
        version: "2.1.347",
        timestamp: "2026-12-23T00:00:00.000Z",
      }
      const seededRows = [
        {
          ...baseRow,
          type: "user",
          uuid: "00000000-0000-4000-8000-000000000001",
          parentUuid: null,
          message: { role: "user", content: "Inspect note via REPL" },
        },
        {
          ...baseRow,
          type: "assistant",
          uuid: "00000000-0000-4000-8000-000000000002",
          parentUuid: "00000000-0000-4000-8000-000000000001",
          message: {
            id: "msg_repl_1",
            type: "message",
            role: "assistant",
            model: "claude-opus-4-6",
            content: [
              {
                type: "tool_use",
                id: "toolu_repl_1",
                name: "REPL",
                input: { code: 'await Read({ file_path: "note.txt" })' },
              },
            ],
            stop_reason: "tool_use",
            stop_sequence: null,
            usage: { input_tokens: 1, output_tokens: 1 },
          },
        },
        {
          ...baseRow,
          type: "assistant",
          isVirtual: true,
          uuid: "00000000-0000-4000-8000-000000000003",
          parentUuid: "00000000-0000-4000-8000-000000000002",
          message: {
            id: "msg_vread_1",
            type: "message",
            role: "assistant",
            model: "claude-opus-4-6",
            content: [{ type: "tool_use", id: "toolu_vread_1", name: "Read", input: { file_path: "note.txt" } }],
            stop_reason: "tool_use",
            stop_sequence: null,
            usage: { input_tokens: 1, output_tokens: 1 },
          },
        },
        {
          ...baseRow,
          type: "user",
          isVirtual: true,
          uuid: "00000000-0000-4000-8000-000000000004",
          parentUuid: "00000000-0000-4000-8000-000000000003",
          message: {
            role: "user",
            content: [{ type: "tool_result", tool_use_id: "toolu_vread_1", content: "VIRTUAL_CHILD_BODY" }],
          },
        },
        {
          ...baseRow,
          type: "user",
          uuid: "00000000-0000-4000-8000-000000000005",
          parentUuid: "00000000-0000-4000-8000-000000000004",
          message: {
            role: "user",
            content: [{ type: "tool_result", tool_use_id: "toolu_repl_1", content: "REPL_WRAPPER_RESULT" }],
          },
        },
        {
          ...baseRow,
          type: "progress",
          uuid: "00000000-0000-4000-8000-000000000006",
          parentUuid: "00000000-0000-4000-8000-000000000005",
          data: { type: "hook_progress" },
        },
        {
          ...baseRow,
          type: "assistant",
          uuid: "00000000-0000-4000-8000-000000000007",
          parentUuid: "00000000-0000-4000-8000-000000000005",
          message: {
            id: "msg_repl_done",
            type: "message",
            role: "assistant",
            model: "claude-opus-4-6",
            content: [{ type: "text", text: "SEEDED_REPL_DONE" }],
            stop_reason: "end_turn",
            stop_sequence: null,
            usage: { input_tokens: 1, output_tokens: 1 },
          },
        },
      ]
      writeFileSync(
        resolve(projectDir, `${seedSessionId}.jsonl`),
        `${seededRows.map((item) => JSON.stringify(item)).join("\n")}\n`,
      )

      const stub = await startClaudeApiStub({
        responder(request) {
          if (request.path.endsWith("/count_tokens")) return Response.json({ input_tokens: 1 })
          const reply = conversationText(request).includes("Reload check") ? "RELOAD_AFTER_FORK_OK" : "FORK_FOLLOWUP_OK"
          return respond(request, [{ type: "text", text: reply }])
        },
      })

      async function exerciseResume(resumeArgs: string[], promptText: string, expectedAnswer: string) {
        const { events, terminal, pty, line, viewport, input } = ptyHarness(120, 40)
        const child = Bun.spawn(
          [
            binary,
            ...(withPlugin ? ["--plugin-dir", plugin] : []),
            ...resumeArgs,
            "--setting-sources",
            "user",
            "--strict-mcp-config",
            "--tools",
            "Read",
          ],
          {
            terminal: pty,
            cwd: home,
            timeout: 30000,
            killSignal: "SIGKILL",
            env: cleanBaseEnv({
              HOME: home,
              CLAUDE_CONFIG_DIR: configDir,
              PATH: process.env.PATH ?? "/usr/bin:/bin",
              SHELL: "/bin/bash",
              TERM: "xterm-256color",
              ANTHROPIC_API_KEY: apiKey,
              ANTHROPIC_BASE_URL: stub.baseUrl,
              HTTP_PROXY: stub.baseUrl,
              HTTPS_PROXY: stub.baseUrl,
              NO_PROXY: "127.0.0.1",
              _CLAUDE_CODE_ASSUME_FIRST_PARTY_BASE_URL: "1",
              CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
              CLAUDE_CODE_SKIP_ONBOARDING: "1",
              DISABLE_AUTOUPDATER: "1",
            }),
          },
        )
        void child.exited.then((code) => {
          if (code !== 0) events.fail(new Error(`PTY exited ${code}`))
        })
        try {
          await input.waitFor(() => emptyPrompt(line()), "resumed prompt")
          await submitPtyText(input, promptText)
          await input.waitFor(
            () =>
              viewport().includes(expectedAnswer) && emptyPrompt(line()) && !viewport().includes("esc to interrupt"),
            `resumed answer ${expectedAnswer}`,
          )
          await submitPtyText(input, "/exit")
          expect(await child.exited).toBe(0)
        } finally {
          if (child.exitCode === null) child.kill("SIGKILL")
          await child.exited.catch(() => {})
          pty.close()
          terminal.dispose()
        }
      }

      try {
        await exerciseResume(["--resume", seedSessionId, "--fork-session"], "Follow up after fork", "FORK_FOLLOWUP_OK")
        const forkedFiles = readdirSync(projectDir).filter(
          (name) => name.endsWith(".jsonl") && name !== `${seedSessionId}.jsonl`,
        )
        expect(forkedFiles).toHaveLength(1)
        const forkedFile = forkedFiles[0]
        if (!forkedFile) throw new Error("missing forked session jsonl")
        const forkedRows = parseJsonl(resolve(projectDir, forkedFile))
        const messageRows = forkedRows.filter((item) => item.type === "user" || item.type === "assistant")

        if (withPlugin) {
          await exerciseResume(
            ["--resume", forkedFile.slice(0, -".jsonl".length)],
            "Reload check",
            "RELOAD_AFTER_FORK_OK",
          )
        }

        const replUseRow = messageRows.find((item) => item.uuid === "00000000-0000-4000-8000-000000000002")
        const virtUseRow = messageRows.find((item) => item.uuid === "00000000-0000-4000-8000-000000000003")
        const virtResultRow = messageRows.find((item) => item.uuid === "00000000-0000-4000-8000-000000000004")
        const replResultRow = messageRows.find((item) => item.uuid === "00000000-0000-4000-8000-000000000005")
        return {
          hasReplUseRow: replUseRow !== undefined,
          hasReplResultRow: replResultRow !== undefined,
          virtualFlags: [virtUseRow?.isVirtual === true, virtResultRow?.isVirtual === true],
          hasProgressRow: forkedRows.some((item) => item.type === "progress"),
        }
      } finally {
        stub.stop()
        rmSync(home, { recursive: true, force: true })
      }
    }

    expect(await runReplForkSession(control, false)).toEqual({
      hasReplUseRow: false,
      hasReplResultRow: false,
      virtualFlags: [false, false],
      hasProgressRow: false,
    })
    expect(await runReplForkSession(patched, true)).toEqual({
      hasReplUseRow: true,
      hasReplResultRow: true,
      virtualFlags: [true, true],
      hasProgressRow: false,
    })
  }, 150000)

  // --------------------------------------------------------------------------
  // 6. thinking-display
  // --------------------------------------------------------------------------
  test("thinking-display defaults interactive sessions to summarized, renders expanded multiline blocks without blank glyphs, and flushes Read summary boundaries", async () => {
    function signature(kind: string): string {
      const text = Buffer.from(kind)
      return Buffer.from([0x12, text.length + 4, 0x0a, text.length + 2, 0x42, text.length, ...text]).toString("base64")
    }
    const summarySig = signature("summary")
    const narrationSig = signature("narration")

    function encodeSse(events: ReadonlyArray<readonly [string, Record<string, unknown>]>): string {
      return events.map(([ev, data]) => `event: ${ev}\ndata: ${JSON.stringify(data)}\n\n`).join("")
    }
    function thinkingBlock(
      idx: number,
      thinking: string,
      sig: string,
    ): Array<readonly [string, Record<string, unknown>]> {
      return [
        [
          "content_block_start",
          { type: "content_block_start", index: idx, content_block: { type: "thinking", thinking: "", signature: "" } },
        ],
        [
          "content_block_delta",
          { type: "content_block_delta", index: idx, delta: { type: "thinking_delta", thinking } },
        ],
        [
          "content_block_delta",
          { type: "content_block_delta", index: idx, delta: { type: "signature_delta", signature: sig } },
        ],
        ["content_block_stop", { type: "content_block_stop", index: idx }],
      ]
    }
    function toolUseBlock(
      idx: number,
      id: string,
      name: string,
      inputObj: Record<string, unknown>,
    ): Array<readonly [string, Record<string, unknown>]> {
      return [
        [
          "content_block_start",
          { type: "content_block_start", index: idx, content_block: { type: "tool_use", id, name, input: {} } },
        ],
        [
          "content_block_delta",
          {
            type: "content_block_delta",
            index: idx,
            delta: { type: "input_json_delta", partial_json: JSON.stringify(inputObj) },
          },
        ],
        ["content_block_stop", { type: "content_block_stop", index: idx }],
      ]
    }
    function textBlock(idx: number, text: string): Array<readonly [string, Record<string, unknown>]> {
      return [
        ["content_block_start", { type: "content_block_start", index: idx, content_block: { type: "text", text: "" } }],
        ["content_block_delta", { type: "content_block_delta", index: idx, delta: { type: "text_delta", text } }],
        ["content_block_stop", { type: "content_block_stop", index: idx }],
      ]
    }
    function streamMessage(
      request: ClaudeApiRequest,
      id: string,
      blocks: Array<readonly [string, Record<string, unknown>]>,
      stopReason: "end_turn" | "tool_use",
    ): Response {
      const model = requestBody(request).model ?? "claude-opus-4-6"
      return new Response(
        encodeSse([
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
        ]),
        { headers: { "content-type": "text/event-stream", "request-id": `req_${id}` } },
      )
    }

    async function captureInteractiveThinking(
      binary: string,
      options: { settings?: Record<string, unknown>; args?: string[] } = {},
    ) {
      let captured: { type?: string; display?: string } | undefined
      await runPty({
        label: "darwin-thinking-default",
        binary,
        settings: options.settings,
        args: ["--model", "claude-opus-4-6", "--tools", "Read", "--allowedTools", "Read", ...(options.args ?? [])],
        actions: async ({ viewport, submit, waitFor, requests }) => {
          await submit("check thinking default")
          await waitFor(() => viewport().includes("PTY_DONE"), "thinking default reply")
          for (const req of requests()) {
            const body = req.body as ThinkingRequestBody
            if (body?.tools?.some((t) => t.name === "Read")) {
              captured = body.thinking
              break
            }
          }
        },
      })
      return captured
    }

    expect((await captureInteractiveThinking(control))?.display).toBe("updates")
    expect((await captureInteractiveThinking(patched))?.display).toBe("summarized")
    expect((await captureInteractiveThinking(patched, { settings: { showThinkingSummaries: false } }))?.display).toBe(
      "updates",
    )
    expect((await captureInteractiveThinking(patched, { args: ["--thinking-display", "omitted"] }))?.display).not.toBe(
      "summarized",
    )

    const printStock = await runPrint(control, false, [
      "-p",
      "check print thinking default",
      "--setting-sources",
      "user",
      "--strict-mcp-config",
      "--model",
      "claude-opus-4-6",
      "--tools",
      "Read",
    ])
    const printPatched = await runPrint(patched, false, [
      "-p",
      "check print thinking default",
      "--setting-sources",
      "user",
      "--strict-mcp-config",
      "--model",
      "claude-opus-4-6",
      "--tools",
      "Read",
    ])
    const stockPrintBody = printStock.rawRequests
      .filter((r) => r.path.endsWith("/v1/messages"))
      .map((r) => r.jsonBody as ThinkingRequestBody)
      .find((b) => b?.tools?.some((t) => t.name === "Read"))
    const patchedPrintBody = printPatched.rawRequests
      .filter((r) => r.path.endsWith("/v1/messages"))
      .map((r) => r.jsonBody as ThinkingRequestBody)
      .find((b) => b?.tools?.some((t) => t.name === "Read"))
    expect(patchedPrintBody?.thinking?.display).toBe(stockPrintBody?.thinking?.display)
    expect(patchedPrintBody?.thinking?.display).not.toBe("summarized")

    async function runDisplayScenario(binary: string) {
      const { home } = setupHome("thinking-render-", { settings: { permissions: { allow: ["Read"] } } })
      const fixtureA = resolve(home, "fixture-a.txt")
      const fixtureB = resolve(home, "fixture-b.txt")
      writeFileSync(fixtureA, "FIXTURE_A_LINE_ONE\n")
      writeFileSync(fixtureB, "FIXTURE_B_LINE_ONE\n")

      const mainRequests: ThinkingRequestBody[] = []
      const stub = await startClaudeApiStub({
        responder(request) {
          if (request.path.endsWith("/count_tokens")) return Response.json({ input_tokens: 1 })
          const body = request.jsonBody as ThinkingRequestBody
          if (!body?.stream || !body?.tools?.some((t) => t.name === "Read")) {
            return respond(request, [{ type: "text", text: "Auxiliary reply" }])
          }
          mainRequests.push(body)
          if (!hasToolResult(request, "read_first_1")) {
            return streamMessage(
              request,
              "msg_think_1",
              [
                ...thinkingBlock(0, "R1-THINK-LINE-A\nR1-THINK-LINE-B", summarySig),
                ...thinkingBlock(1, "N1-NARRATION-MARKER", narrationSig),
                ...thinkingBlock(2, " \n\t ", summarySig),
                ...toolUseBlock(3, "read_first_1", "Read", { file_path: fixtureA }),
              ],
              "tool_use",
            )
          }
          if (!hasToolResult(request, "read_second_2")) {
            return streamMessage(
              request,
              "msg_think_2",
              [
                ...thinkingBlock(0, "R2-BETWEEN-READS-MARKER", summarySig),
                ...toolUseBlock(1, "read_second_2", "Read", { file_path: fixtureB }),
              ],
              "tool_use",
            )
          }
          return streamMessage(request, "msg_think_3", textBlock(0, "THINKING_DONE_MARKER"), "end_turn")
        },
      })

      const { events, terminal, pty, screen, viewport, input } = ptyHarness(120, 48)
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
          env: cleanBaseEnv({
            HOME: home,
            PATH: process.env.PATH ?? "/usr/bin:/bin",
            SHELL: "/bin/bash",
            TERM: "xterm-256color",
            ANTHROPIC_API_KEY: apiKey,
            ANTHROPIC_BASE_URL: stub.baseUrl,
            HTTP_PROXY: stub.baseUrl,
            HTTPS_PROXY: stub.baseUrl,
            NO_PROXY: "127.0.0.1",
            DISABLE_AUTOUPDATER: "1",
            DISABLE_ERROR_REPORTING: "1",
            CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
          }),
        },
      )
      void child.exited.then((code) => {
        if (code !== 0) events.fail(new Error(`PTY exited ${code}`))
      })

      try {
        await input.waitFor(() => viewport().includes("❯"), "thinking render prompt")
        await Bun.sleep(350)
        await submitPtyText(input, "inspect fixture twice")
        await input.waitFor(() => screen().includes("THINKING_DONE_MARKER"), "thinking final text")
        await Bun.sleep(450)
        const normalScreen = screen()

        pty.write("\x0f")
        await input.waitFor(() => /ctrl\+o|transcript/i.test(viewport()), "transcript view")
        await Bun.sleep(250)
        const transcriptScreen = screen()
        pty.write("\x0f")
        await input.waitFor(() => viewport().includes("❯"), "normal view restored")
        await Bun.sleep(250)

        await submitPtyText(input, "/exit")
        expect(await child.exited).toBe(0)
        return { normalScreen, transcriptScreen, mainRequests }
      } finally {
        if (child.exitCode === null) child.kill("SIGKILL")
        await child.exited.catch(() => {})
        stub.stop()
        pty.close()
        terminal.dispose()
        rmSync(home, { recursive: true, force: true })
      }
    }

    const stockRun = await runDisplayScenario(control)
    expect(stockRun.normalScreen).toContain("THINKING_DONE_MARKER")
    expect(stockRun.normalScreen).toContain("N1-NARRATION-MARKER")
    expect(stockRun.normalScreen).not.toContain("R1-THINK-LINE-A")
    expect(stockRun.normalScreen).not.toContain("R2-BETWEEN-READS-MARKER")
    expect(stockRun.normalScreen).toMatch(/read 2 files/i)

    const patchedRun = await runDisplayScenario(patched)
    expect(patchedRun.normalScreen).toContain("THINKING_DONE_MARKER")
    expect(patchedRun.normalScreen).toContain("N1-NARRATION-MARKER")
    expect(patchedRun.normalScreen).toContain("R1-THINK-LINE-A")
    expect(patchedRun.normalScreen).toContain("R1-THINK-LINE-B")
    expect(patchedRun.normalScreen).toContain("R2-BETWEEN-READS-MARKER")
    expect(patchedRun.normalScreen).not.toMatch(/read 2 files/i)

    const lines = patchedRun.normalScreen.split("\n")
    const lineA = lines.findIndex((l) => l.includes("R1-THINK-LINE-A"))
    const lineB = lines.findIndex((l) => l.includes("R1-THINK-LINE-B"))
    const readLines = lines.map((l, idx) => (/read 1 file/i.test(l) ? idx : -1)).filter((idx) => idx >= 0)
    const betweenLine = lines.findIndex((l) => l.includes("R2-BETWEEN-READS-MARKER"))
    expect(lineA).toBeGreaterThanOrEqual(0)
    expect(lineB).toBeGreaterThan(lineA)
    expect(readLines).toHaveLength(2)
    expect(betweenLine).toBeGreaterThan(readLines[0] ?? -1)
    expect(betweenLine).toBeLessThan(readLines[1] ?? -1)
    expect(patchedRun.normalScreen.split("∴").length - 1).toBe(2)

    const thirdRequest = patchedRun.mainRequests.at(-1)
    const assistantBlocks = (thirdRequest?.messages ?? []).flatMap((m) =>
      Array.isArray(m.content) ? (m.content as Array<Record<string, unknown>>) : [],
    )
    expect(
      assistantBlocks.find((b) => b.type === "thinking" && b.thinking === "R1-THINK-LINE-A\nR1-THINK-LINE-B")
        ?.signature,
    ).toBe(summarySig)
    expect(patchedRun.transcriptScreen).toContain("R1-THINK-LINE-A")
    expect(patchedRun.transcriptScreen).toContain("R2-BETWEEN-READS-MARKER")
  }, 180000)
})
