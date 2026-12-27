import { afterAll, beforeAll, expect, test } from "bun:test"
import {
  chmodSync,
  copyFileSync,
  cpSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { resolve } from "node:path"
import { Terminal } from "@xterm/headless"
import { directory, stock } from "../../patch/aot-linux"
import { startClaudeApiStub } from "../helpers/claude-api-stub"
import { EventConditions } from "../helpers/event-conditions"
import { emptyPrompt, submitPtyText } from "../helpers/pty-input"
import {
  conversationText,
  hasToolResult,
  isWorkerRequest,
  requestBody,
  respond,
} from "../helpers/workflow-history-stub"

const root = resolve(import.meta.dir, "../../..")
const suite = realpathSync(mkdtempSync(resolve(tmpdir(), "aot-agent-history-")))
const control = resolve(suite, "claude")
const patched = resolve(root, directory, "claude")
const plugin = resolve(suite, "plugin")
const pty = resolve(root, "tools/test/background-agent-interrupt-pty.ts")
const apiKey = "sk-ant-dummy-local"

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

beforeAll(() => {
  copyFileSync(resolve(root, stock), control)
  const hash = new Bun.CryptoHasher("sha256")
  hash.update(new Uint8Array(readFileSync(control)))
  expect(hash.digest("hex")).toBe("b4867406bbf4053e627d466a46dde08b509962e4f0cd240deefc08ed440617d5")
  chmodSync(control, 0o700)
  cpSync(resolve(root, directory, "mods"), plugin, { recursive: true })
})
afterAll(() => rmSync(suite, { recursive: true, force: true }))

function makeHome(prefix: string, settings: Record<string, unknown> = {}) {
  const home = realpathSync(mkdtempSync(resolve(suite, prefix)))
  const configDir = resolve(home, ".claude")
  mkdirSync(configDir, { recursive: true })
  writeFileSync(resolve(configDir, "settings.json"), JSON.stringify(settings))
  const claudeJson = JSON.stringify({
    hasCompletedOnboarding: true,
    lastOnboardingVersion: "2.1.358",
    bypassPermissionsModeAccepted: true,
    theme: "dark",
    customApiKeyResponses: { approved: [apiKey], rejected: [] },
    projects: { [home]: { hasTrustDialogAccepted: true } },
  })
  writeFileSync(resolve(home, ".claude.json"), claudeJson)
  writeFileSync(resolve(configDir, ".claude.json"), claudeJson)
  return home
}

function baseEnv(home: string, stubUrl: string, extra: Record<string, string> = {}) {
  return {
    HOME: home,
    CLAUDE_CONFIG_DIR: resolve(home, ".claude"),
    PATH: process.env.PATH ?? "",
    SHELL: "/bin/bash",
    TERM: "xterm-256color",
    ANTHROPIC_API_KEY: apiKey,
    ANTHROPIC_BASE_URL: stubUrl,
    HTTP_PROXY: stubUrl,
    HTTPS_PROXY: stubUrl,
    NO_PROXY: "127.0.0.1",
    _CLAUDE_CODE_ASSUME_FIRST_PARTY_BASE_URL: "1",
    DISABLE_AUTOUPDATER: "1",
    DISABLE_ERROR_REPORTING: "1",
    CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
    CLAUDE_CODE_SKIP_ONBOARDING: "1",
    ...extra,
  }
}

function parseJsonl(path: string): TranscriptRow[] {
  return readFileSync(path, "utf8")
    .trim()
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line) as TranscriptRow)
}

function ptySession() {
  const events = new EventConditions()
  const terminal = new Terminal({ allowProposedApi: true, cols: 120, rows: 40 })
  const row = (n: number) => terminal.buffer.active.getLine(n)?.translateToString(true).replaceAll("\u00a0", " ") ?? ""
  const line = () => row(terminal.buffer.active.baseY + terminal.buffer.active.cursorY)
  const screen = () =>
    Array.from({ length: terminal.rows }, (_, i) => row(terminal.buffer.active.viewportY + i)).join("\n")
  const ptyHandle = new Bun.Terminal({
    cols: terminal.cols,
    rows: terminal.rows,
    data(_, bytes) {
      terminal.write(bytes, () => {
        if (/TypeError|ReferenceError|React error #\d+/.test(screen())) events.fail(new Error("render error"))
        else events.notify()
      })
    },
  })
  const input = {
    line,
    key: async (text: string) => {
      ptyHandle.write(text)
    },
    waitFor: (predicate: () => boolean, description: string) => events.waitFor(predicate, description),
  }
  return { events, terminal, ptyHandle, line, screen, input }
}

function runInterrupt(binary: string, interrupt: "escape" | "ctrl_c") {
  const result = Bun.spawnSync([process.execPath, pty, "--binary", binary, "--interrupt", interrupt], {
    cwd: root,
    timeout: 65000,
    stdout: "pipe",
    stderr: "pipe",
  })
  return {
    code: result.exitCode,
    output: `${result.stdout.toString()}\n${result.stderr.toString()}`,
  }
}

async function runPrintSubagentRead(binary: string, withPlugin: boolean) {
  const home = makeHome("subagent-print-")
  const childFile = resolve(home, "child.txt")
  writeFileSync(childFile, "CHILD_FILE_CONTENT\n")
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
        env: baseEnv(home, stub.baseUrl),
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
    const parentJsonl = entries.find((entry) => !entry.includes("subagents/") && entry.endsWith(".jsonl"))
    if (!subagentJsonl || !parentJsonl) throw new Error(`missing transcripts in ${JSON.stringify(entries)}`)
    const childRows = parseJsonl(resolve(projectsRoot, subagentJsonl))
    const parentRows = parseJsonl(resolve(projectsRoot, parentJsonl))
    const childReadRow = childRows.find((item) => JSON.stringify(item.message ?? "").includes("CHILD_FILE_CONTENT"))
    if (!childReadRow) throw new Error("missing child Read result row")
    const parentAgentRow = parentRows.find((item) => item.toolUseResult !== undefined)
    return {
      childFile,
      childHasToolUseResult: "toolUseResult" in childReadRow && childReadRow.toolUseResult !== undefined,
      childToolUseResult: childReadRow.toolUseResult,
      parentHasToolUseResult: parentAgentRow !== undefined,
    }
  } finally {
    stub.stop()
  }
}

async function runPtyWorkflowWorkerAndHistoryCheck(binary: string, withPlugin: boolean) {
  const home = makeHome("workflow-pty-", {
    enableWorkflows: true,
    permissions: { allow: ["Workflow", "Read"] },
  })
  const childFile = resolve(home, "wf-child.txt")
  writeFileSync(childFile, "WORKFLOW_CHILD_READ_BODY\n")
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
      if (!text.includes("FIRST_HUMAN_GOAL")) {
        return respond(request, [{ type: "text", text: "Workflow fixture" }])
      }
      if (!text.includes("SECOND_HUMAN_TRIGGER")) {
        return respond(request, [{ type: "text", text: "FIRST_TURN_ACK" }])
      }
      if (text.includes("<task-notification>") && text.includes("WF_WORKER_COMPLETE")) {
        return respond(request, [{ type: "text", text: "WF_SESSION_COMPLETE" }])
      }
      if (hasToolResult(request, "toolu_wf_launch")) {
        return respond(request, [{ type: "text", text: "WF_LAUNCHED_ACK" }])
      }
      const script = [
        'export const meta = { name: "history-and-read", description: "Run worker Read with requested history window" }',
        'const worker = await agent("WF_WORKER_TASK", { label: "worker-read", userHistoryTurns: 2 })',
        "return worker",
      ].join("\n")
      return respond(
        request,
        [{ type: "tool_use", id: "toolu_wf_launch", name: "Workflow", input: { script } }],
        "tool_use",
      )
    },
  })
  const { events, terminal, ptyHandle, line, screen, input } = ptySession()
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
      terminal: ptyHandle,
      cwd: home,
      timeout: 45000,
      killSignal: "SIGKILL",
      env: baseEnv(home, stub.baseUrl, {
        CLAUDE_CODE_WORKFLOWS: "1",
        CLAUDE_CODE_WORKFLOW_PREFIX_STAGGER_MS: "0",
        DISABLE_GROWTHBOOK: "1",
      }),
    },
  )
  void child.exited.then((code) => events.fail(new Error(`PTY exited ${code}`)))
  try {
    await input.waitFor(() => emptyPrompt(line()), "initial Workflow PTY prompt")
    await submitPtyText(input, "FIRST_HUMAN_GOAL preserve alpha constraint")
    await input.waitFor(
      () => screen().includes("FIRST_TURN_ACK") && emptyPrompt(line()) && !screen().includes("esc to interrupt"),
      "first human turn ack",
    )
    await submitPtyText(input, "SECOND_HUMAN_TRIGGER launch workflow worker")
    await input.waitFor(
      () => screen().includes("WF_SESSION_COMPLETE") && emptyPrompt(line()) && !screen().includes("esc to interrupt"),
      "workflow worker completion in PTY",
    )
    await submitPtyText(input, "/exit")
    expect(await child.exited).toBe(0)

    const projectsRoot = resolve(home, ".claude/projects")
    const entries = readdirSync(projectsRoot, { recursive: true, encoding: "utf8" })
    const workerJsonls = entries.filter(
      (entry) => entry.includes("subagents/workflows/") && entry.endsWith(".jsonl") && !entry.endsWith("journal.jsonl"),
    )
    expect(workerJsonls.length).toBeGreaterThan(0)
    const workerRows = workerJsonls.flatMap((entry) => parseJsonl(resolve(projectsRoot, entry)))
    const workerReadRow = workerRows.find((item) =>
      JSON.stringify(item.message ?? "").includes("WORKFLOW_CHILD_READ_BODY"),
    )
    if (!workerReadRow) throw new Error("missing Workflow worker Read row")

    const workerRequest = stub.requests.find(
      (request) => isWorkerRequest(request) && conversationText(request).includes("WF_WORKER_TASK"),
    )
    if (!workerRequest) throw new Error("missing Workflow worker API request")
    const workerPromptText = conversationText(workerRequest)

    const workflowTool = stub.requests
      .flatMap((request) => requestBody(request).tools ?? [])
      .find((tool) => tool.name === "Workflow")

    return {
      childFile,
      workerHasToolUseResult: "toolUseResult" in workerReadRow && workerReadRow.toolUseResult !== undefined,
      workerToolUseResult: workerReadRow.toolUseResult,
      workerSawFirstTurn: workerPromptText.includes("FIRST_HUMAN_GOAL"),
      workerSawSecondTurn: workerPromptText.includes("SECOND_HUMAN_TRIGGER"),
      workflowDescriptionMentionsUserHistoryTurns: (workflowTool?.description ?? "").includes("userHistoryTurns"),
    }
  } catch (error) {
    throw new Error(`${binary} plugin=${withPlugin}\n${screen()}`, { cause: error })
  } finally {
    if (child.exitCode === null) child.kill("SIGKILL")
    await child.exited
    ptyHandle.close()
    terminal.dispose()
    stub.stop()
  }
}

async function runPtyReplForkSession(binary: string, withPlugin: boolean) {
  const home = makeHome("repl-fork-")
  const projectDir = resolve(home, ".claude/projects", home.replace(/[^a-zA-Z0-9]/g, "-"))
  mkdirSync(projectDir, { recursive: true })
  const seedSessionId = "11111111-2222-4333-8444-555555555555"
  const baseRow = {
    isSidechain: false,
    userType: "external",
    entrypoint: "cli",
    cwd: home,
    sessionId: seedSessionId,
    version: "2.1.358",
    timestamp: "2026-12-19T00:00:00.000Z",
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
      const text = conversationText(request)
      const reply = text.includes("Reload check after fork") ? "RELOAD_AFTER_FORK_OK" : "FORK_FOLLOWUP_OK"
      return respond(request, [{ type: "text", text: reply }])
    },
  })

  async function exerciseResumePty(resumeArgs: string[], promptText: string, expectedAnswer: string) {
    const { events, terminal, ptyHandle, line, screen, input } = ptySession()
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
        terminal: ptyHandle,
        cwd: home,
        timeout: 30000,
        killSignal: "SIGKILL",
        env: baseEnv(home, stub.baseUrl),
      },
    )
    void child.exited.then((code) => events.fail(new Error(`PTY exited ${code}`)))
    try {
      await input.waitFor(() => emptyPrompt(line()), "resumed PTY prompt")
      await submitPtyText(input, promptText)
      await input.waitFor(
        () => screen().includes(expectedAnswer) && emptyPrompt(line()) && !screen().includes("esc to interrupt"),
        `resumed answer ${expectedAnswer}`,
      )
      await submitPtyText(input, "/exit")
      expect(await child.exited).toBe(0)
    } catch (error) {
      throw new Error(`${binary} args=${resumeArgs.join(" ")}\n${screen()}`, { cause: error })
    } finally {
      if (child.exitCode === null) child.kill("SIGKILL")
      await child.exited
      ptyHandle.close()
      terminal.dispose()
    }
  }

  try {
    await exerciseResumePty(["--resume", seedSessionId, "--fork-session"], "Follow up after fork", "FORK_FOLLOWUP_OK")
    const forkedFiles = readdirSync(projectDir).filter(
      (name) => name.endsWith(".jsonl") && name !== `${seedSessionId}.jsonl`,
    )
    expect(forkedFiles).toHaveLength(1)
    const forkedFile = forkedFiles[0]
    const forkedSessionId = forkedFile.slice(0, -".jsonl".length)
    const forkedRows = parseJsonl(resolve(projectDir, forkedFile))
    const messageRows = forkedRows.filter((item) => item.type === "user" || item.type === "assistant")

    if (withPlugin) {
      await exerciseResumePty(["--resume", forkedSessionId], "Reload check after fork", "RELOAD_AFTER_FORK_OK")
    }

    const replUseRow = messageRows.find((item) => item.uuid === "00000000-0000-4000-8000-000000000002")
    const virtUseRow = messageRows.find((item) => item.uuid === "00000000-0000-4000-8000-000000000003")
    const virtResultRow = messageRows.find((item) => item.uuid === "00000000-0000-4000-8000-000000000004")
    const replResultRow = messageRows.find((item) => item.uuid === "00000000-0000-4000-8000-000000000005")
    const hasProgressRow = forkedRows.some((item) => item.type === "progress")

    return {
      hasReplUseRow: replUseRow !== undefined,
      hasReplResultRow: replResultRow !== undefined,
      virtualFlags: [virtUseRow?.isVirtual === true, virtResultRow?.isVirtual === true],
      hasProgressRow,
    }
  } finally {
    stub.stop()
  }
}

test("Escape keeps the native foreground handoff in stock and patched", () => {
  for (const binary of [control, patched]) {
    const run = runInterrupt(binary, "escape")
    expect(run.code, run.output).toBe(0)
    expect(run.output).toContain("ok: Esc handed off three synchronous agents")
  }
}, 140000)

test("double Ctrl+C leaves background agents connected only in the patched binary", () => {
  const stockRun = runInterrupt(control, "ctrl_c")
  expect(stockRun.code, stockRun.output).not.toBe(0)
  expect(stockRun.output).toMatch(/Background agents stopped|killed a background agent/)
  const patchedRun = runInterrupt(patched, "ctrl_c")
  expect(patchedRun.code, patchedRun.output).toBe(0)
  expect(patchedRun.output).toContain("ok: Ctrl+C handed off three synchronous agents")
}, 140000)

test("subagent Read toolUseResult is preserved in print Agent and interactive PTY Workflow workers while workflow-history remains single-turn", async () => {
  const stockPrint = await runPrintSubagentRead(control, false)
  const patchedPrint = await runPrintSubagentRead(patched, true)
  expect(stockPrint.parentHasToolUseResult).toBe(true)
  expect(stockPrint.childHasToolUseResult).toBe(false)
  expect(patchedPrint.parentHasToolUseResult).toBe(true)
  expect(patchedPrint.childHasToolUseResult).toBe(true)
  expect(patchedPrint.childToolUseResult).toMatchObject({
    type: "text",
    file: {
      filePath: patchedPrint.childFile,
      content: "CHILD_FILE_CONTENT\n",
    },
  })

  const stockWorkflow = await runPtyWorkflowWorkerAndHistoryCheck(control, false)
  const patchedWorkflow = await runPtyWorkflowWorkerAndHistoryCheck(patched, true)
  expect(stockWorkflow.workerHasToolUseResult).toBe(false)
  expect(patchedWorkflow.workerHasToolUseResult).toBe(true)
  expect(patchedWorkflow.workerToolUseResult).toMatchObject({
    type: "text",
    file: {
      filePath: patchedWorkflow.childFile,
      content: "WORKFLOW_CHILD_READ_BODY\n",
    },
  })

  // Witness for native-required workflow-history rows: fn#120829 drops userHistoryTurns and fn#120558 relays only the latest human turn.
  for (const run of [stockWorkflow, patchedWorkflow]) {
    expect(run.workflowDescriptionMentionsUserHistoryTurns).toBe(false)
    expect(run.workerSawFirstTurn).toBe(false)
    expect(run.workerSawSecondTurn).toBe(true)
  }
}, 140000)

test("interactive PTY session fork preserves REPL wrappers and virtual child flags only in the patched binary", async () => {
  const stockFork = await runPtyReplForkSession(control, false)
  expect(stockFork).toEqual({
    hasReplUseRow: false,
    hasReplResultRow: false,
    virtualFlags: [false, false],
    hasProgressRow: false,
  })

  const patchedFork = await runPtyReplForkSession(patched, true)
  expect(patchedFork).toEqual({
    hasReplUseRow: true,
    hasReplResultRow: true,
    virtualFlags: [true, true],
    hasProgressRow: false,
  })
}, 120000)
