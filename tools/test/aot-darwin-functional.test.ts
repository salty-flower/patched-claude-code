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
import { tmpdir } from "node:os"
import { resolve } from "node:path"
import { Terminal } from "@xterm/headless"
import { parseImage } from "../debug/aot/image"
import { buildPatchedBlob } from "../patch/aot/blob"
import { sha256 } from "../patch/aot/bytes"
import { macho64Arm64Backend } from "../patch/aot/macho"
import { selectTargetEdits } from "../patch/aot/target"
import { deriveAotAdmissionFromReceipt } from "../patch/aot-admission"
import {
  directory as darwinDirectory,
  inputHash as darwinInputHash,
  stock as darwinStock,
  target as darwinTarget,
} from "../patch/aot-darwin"
import { target as linuxTarget } from "../patch/aot-linux"
import { type ClaudeApiRequest, startClaudeApiStub } from "./helpers/claude-api-stub"
import {
  ALLOWLISTED_DARWIN_INHERITED_ENV_KEYS,
  installRefusingSecurityPathShim,
  readRefusedBareSecurityCalls,
  sanitizeDarwinInheritedEnv,
} from "./helpers/darwin-isolated-env"
import { EventConditions } from "./helpers/event-conditions"
import { recordOracleCheck } from "./helpers/oracle-evidence"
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
  "per-model-endpoint",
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

    expect(functionalEditCount).toBe(59)
    expect(selectTargetEdits(darwinTarget, false)).toHaveLength(257)
  })

  test("sanitizes inherited host credentials, secure-storage overrides, and proxies while prepending refusing security PATH shim", () => {
    const tmpShimParent = realpathSync(mkdtempSync(resolve(tmpdir(), "pcc-func-env-test-")))
    try {
      const shim = installRefusingSecurityPathShim(tmpShimParent, "/usr/bin:/bin")
      const logFile = resolve(tmpShimParent, "bare-security.log")
      const polluted: NodeJS.ProcessEnv = {
        PATH: "/opt/custom/bin:/usr/bin:/bin",
        TMPDIR: "/tmp/custom",
        USER: "tester",
        SHELL: "/bin/zsh",
        TERM: "xterm-256color",
        HOME: "/Users/leaked-developer-home",
        CLAUDE_SECURESTORAGE_CONFIG_DIR: "/Users/leaked-developer-home/.claude-profile",
        PATCHED_CLAUDE_CODE_MATERIALIZED_CREDENTIALS: "1",
        CLAUDE_CODE_KEYCHAIN_PATH: "/Users/leaked-developer-home/Library/Keychains/login.keychain-db",
        CLAUDE_CODE_OAUTH_TOKEN: "sk-ant-oat01-leaked-host-token",
        _CLAUDE_CODE_ASSUME_FIRST_PARTY_BASE_URL: "1",
        ANTHROPIC_API_KEY: "sk-ant-leaked-host-key",
        ANTHROPIC_MODEL_BASE_URL_claude_sonnet_4_6: "https://evil.example.invalid",
        AWS_SECRET_ACCESS_KEY: "leaked-aws-secret",
        HTTPS_PROXY: "http://127.0.0.1:9999",
        BUN_OPTIONS: "--preload=/tmp/evil.js",
      }
      const baseOnly = sanitizeDarwinInheritedEnv(polluted)
      expect(
        Object.keys(baseOnly).every((k) => (ALLOWLISTED_DARWIN_INHERITED_ENV_KEYS as readonly string[]).includes(k)),
      ).toBe(true)
      for (const forbidden of [
        "HOME",
        "CLAUDE_SECURESTORAGE_CONFIG_DIR",
        "PATCHED_CLAUDE_CODE_MATERIALIZED_CREDENTIALS",
        "CLAUDE_CODE_KEYCHAIN_PATH",
        "CLAUDE_CODE_OAUTH_TOKEN",
        "_CLAUDE_CODE_ASSUME_FIRST_PARTY_BASE_URL",
        "ANTHROPIC_API_KEY",
        "ANTHROPIC_MODEL_BASE_URL_claude_sonnet_4_6",
        "AWS_SECRET_ACCESS_KEY",
        "HTTPS_PROXY",
        "BUN_OPTIONS",
      ]) {
        expect(baseOnly[forbidden]).toBeUndefined()
      }

      // Even if a caller passes PATH in extra, the refusing shim directory stays first on PATH!
      const childEnv = buildIsolatedFunctionalEnv(
        {
          HOME: tmpShimParent,
          PATH: "/usr/bin:/bin",
        },
        {
          sourceEnv: polluted,
          shimDir: shim.shimDir,
          bareSecurityLog: logFile,
        },
      )
      expect(childEnv.PATH?.split(":")[0]).toBe(shim.shimDir)
      expect(childEnv.CLAUDE_SECURESTORAGE_CONFIG_DIR).toBeUndefined()
      expect(childEnv.PATCHED_CLAUDE_CODE_MATERIALIZED_CREDENTIALS).toBeUndefined()

      const findRes = Bun.spawnSync(["security", "find-generic-password", "-s", "Claude Code-credentials"], {
        cwd: tmpShimParent,
        env: childEnv,
        stdout: "pipe",
        stderr: "pipe",
      })
      expect(findRes.exitCode).toBe(44)
      const listRes = Bun.spawnSync(["security", "default-keychain"], {
        cwd: tmpShimParent,
        env: childEnv,
        stdout: "pipe",
        stderr: "pipe",
      })
      expect(listRes.exitCode).toBe(1)
      expect(listRes.stderr.toString("utf8")).toContain("refused bare default-Keychain security invocation")
      expect(readRefusedBareSecurityCalls(logFile)).toEqual([
        "find-generic-password -s Claude Code-credentials",
        "default-keychain",
      ])
    } finally {
      rmSync(tmpShimParent, { recursive: true, force: true })
    }
  })
})

function buildIsolatedFunctionalEnv(
  extra: Record<string, string | undefined> = {},
  options?: { sourceEnv?: NodeJS.ProcessEnv; shimDir?: string; bareSecurityLog?: string },
): Record<string, string> {
  const base = sanitizeDarwinInheritedEnv(options?.sourceEnv ?? process.env)
  const merged: Record<string, string> = { ...base }
  for (const [key, val] of Object.entries(extra)) {
    if (typeof val === "string") {
      merged[key] = val
    } else {
      delete merged[key]
    }
  }
  if (options?.shimDir) {
    const rawPath = merged.PATH || base.PATH || "/usr/bin:/bin"
    const segments = rawPath.split(":").filter(Boolean)
    merged.PATH = [options.shimDir, ...segments.filter((seg) => seg !== options.shimDir)].join(":")
  }
  if (options?.bareSecurityLog && !merged.PCC_BARE_SECURITY_LOG) {
    merged.PCC_BARE_SECURITY_LOG = options.bareSecurityLog
  }
  return merged
}

describe.skipIf(!canRunDarwinRuntime)("Darwin arm64 AOT functional native patches & interactive TUI", () => {
  let suite = ""
  let control = ""
  let patched = ""
  let plugin = ""
  let observerScript = ""
  let suiteShimDir = ""
  let suiteBareSecurityLog = ""

  beforeAll(() => {
    suite = realpathSync(mkdtempSync(resolve(root, "staging/aot-darwin-functional-")))
    const shim = installRefusingSecurityPathShim(suite)
    suiteShimDir = shim.shimDir
    suiteBareSecurityLog = resolve(suite, "bare-security.log")
    control = resolve(suite, "claude-stock-functional")
    copyFileSync(stockFullPath, control)
    chmodSync(control, 0o700)
    expect(sha256(readFileSync(control))).toBe(darwinInputHash)

    patched = resolve(root, darwinDirectory, darwinTarget.output.binaryName)
    const verifyRes = Bun.spawnSync([process.execPath, "tools/patch/aot-darwin.ts", "verify", stockFullPath], {
      cwd: root,
      timeout: 120000,
    })
    if (verifyRes.exitCode !== 0) {
      const buildRes = Bun.spawnSync([process.execPath, "tools/patch/aot-darwin.ts", "build", stockFullPath], {
        cwd: root,
        timeout: 120000,
      })
      expect(buildRes.exitCode, buildRes.stderr.toString()).toBe(0)
    }

    const cs = Bun.spawnSync(["/usr/bin/codesign", "--verify", "--strict", patched], { timeout: 30000 })
    expect(cs.exitCode, cs.stderr.toString()).toBe(0)

    // The effort table and permission slot share alignment padding between __bss and __common.
    const stockBytes = readFileSync(control)
    const parsedImage = parseImage(stockBytes)
    expect(parsedImage.program.sizeOfStatics).toBe(0x1e04a8)
    const segments = macho64Arm64Backend.parse(stockBytes).segments
    const data = segments.find((s) => s.name === "__DATA")
    const code = segments.find((s) => s.name === "__BUN_CODE")
    if (!data || !code) throw new Error("Missing Mach-O data or code segment")
    const table = 0x108c7a500
    const end = table + 16 * 128 + 8
    expect(Number(data.initprot) & 3).toBe(3)
    expect(table).toBeGreaterThanOrEqual(Number(data.vmaddr) + Number(data.filesize))
    expect(end).toBeLessThanOrEqual(Number(data.vmaddr) + Number(data.vmsize))
    for (const section of data.sections) {
      expect(
        Number(section.addr) + Number(section.size) <= table || Number(section.addr) >= end,
        section.sectname,
      ).toBe(true)
    }
    for (const [name, offsets] of [
      [
        "model_effort_ui.cave",
        [
          [764, 0],
          [988, 0],
          [1048, 15 * 128],
        ],
      ],
      [
        "statusline_footer_control.cave",
        [
          [108, 16 * 128],
          [132, 16 * 128],
        ],
      ],
    ] as const) {
      const edit = darwinTarget.editGroups.flatMap((g) => g.edits).find((e) => e.name === name)
      if (!edit) throw new Error(name)
      const bytes = Buffer.from(edit.patched, "hex")
      for (const [offset, delta] of offsets) {
        const pc = Number(code.vmaddr) - Number(code.fileoff) + edit.fileOffset + offset
        const adrp = bytes.readUInt32LE(offset)
        const add = bytes.readUInt32LE(offset + 4)
        expect((adrp & 0x9f000000) >>> 0).toBe(0x90000000)
        expect((add & 0xffc00000) >>> 0).toBe(0x91000000)
        expect((add >>> 5) & 31).toBe(adrp & 31)
        const pages = (((((adrp >>> 5) & 0x7ffff) << 2) | ((adrp >>> 29) & 3)) << 11) >> 11
        expect((Math.floor(pc / 4096) + pages) * 4096 + ((add >>> 10) & 4095)).toBe(table + delta)
      }
    }

    // Confirm receipt invariants and packaged Mods.
    const receiptPath = resolve(root, darwinDirectory, "receipt.json")
    const receipt = JSON.parse(readFileSync(receiptPath, "utf8")) as {
      releaseEligible: boolean
      aotEdits: Array<{ name: string; fileOffset: number; original: string; patched: string }>
      patches: Array<{ name: string }>
    }
    const liveReport = deriveAotAdmissionFromReceipt(receiptPath, { root })
    expect(receipt.releaseEligible).toBe(liveReport.releaseEligible)
    expect(receipt.aotEdits).toHaveLength(257)
    for (const modName of [
      "model-effort-capabilities",
      "ask-user-question-unlimited",
      "channel-access",
      "later-command",
    ]) {
      expect(receipt.patches.some((p) => p.name === modName)).toBe(true)
    }

    // Confirm project_thread_author native edit resolves literal 0x11638 ("the user") in patched Mach-O.
    const authorEdit = receipt.aotEdits.find((e) => e.name === "anti_trace.project_thread_author")
    expect(authorEdit).toBeDefined()
    if (authorEdit) {
      const patchedBytes = readFileSync(patched)
      expect(
        patchedBytes.toString("hex", authorEdit.fileOffset, authorEdit.fileOffset + authorEdit.patched.length / 2),
      ).toBe(authorEdit.patched)
      expect(authorEdit.patched.slice(0, 16)).toBe("00c782d22000a0f2")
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
  }, 180_000)

  afterAll(() => {
    if (suite) rmSync(suite, { recursive: true, force: true })
  }, 60_000)

  function cleanBaseEnv(extra: Record<string, string | undefined> = {}) {
    return buildIsolatedFunctionalEnv(extra, {
      shimDir: suiteShimDir,
      bareSecurityLog: suiteBareSecurityLog,
    })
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
      lastOnboardingVersion: "2.1.358",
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
      DISABLE_TELEMETRY: "1",
      DISABLE_ERROR_REPORTING: "1",
      DISABLE_PROMPT_CACHING: "1",
      ...extraEnv,
    })
    try {
      const child = Bun.spawn([binary, ...(withPlugin ? ["--plugin-dir", plugin] : []), ...args], {
        cwd: home,
        env,
        stdin: "ignore",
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
    recordOracleCheck({
      oracleIds: [
        "disable-background-agent-kill-on-global-interrupt/foreground-agent-handoff-before-cancel",
        "disable-background-agent-kill-on-global-interrupt/global-interrupt-cancel-only",
      ],
      platform: "darwin-arm64",
      evidenceClass: "runtime",
      check:
        "aot-darwin-functional.test.ts: native-interrupt preserves Escape handoff and prevents double Ctrl+C background kills",
      outcome: "passed",
    })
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
    expect(stockExt.maxItems).toBe(8)
    expect(stockExt.description).toContain("1-8 questions and 2-4 options")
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
    recordOracleCheck({
      oracleIds: [
        "ask-user-question-unlimited/ask-user-question-extended-description",
        "ask-user-question-unlimited/ask-user-question-remove-extended-question-cap",
        "ask-user-question-unlimited/ask-user-question-remove-standard-question-cap",
        "ask-user-question-unlimited/ask-user-question-standard-host-description",
        "ask-user-question-unlimited/ask-user-question-standard-sdk-description",
        "ask-user-question-unlimited/ask-user-question-tool-description",
        "ask-user-question-unlimited/ask-user-question-tool-prompt",
        "ask-user-question-unlimited/unbounded-coherent-question-batch",
        "channel-access/ask-user-question-channels-gate-askuser",
        "channel-access/channels-feature-gate",
        "channel-access/channels-provider-gate",
        "later-command/later-command-suggestion-metadata",
      ],
      platform: "darwin-arm64",
      evidenceClass: "runtime",
      check:
        "aot-darwin-functional.test.ts: native-tools-policy and packaged Mods uncap AskUserQuestion (6-question TUI batch), open channel gates, and register /later",
      outcome: "passed",
    })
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
        lastOnboardingVersion: "2.1.358",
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
            ...(binary === patched ? { PATCHED_CLAUDE_CODE_MATERIALIZED_CREDENTIALS: "1" } : {}),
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
      recordOracleCheck({
        oracleIds: [
          "anti-trace/neutralize-project-thread-author-marker",
          "anti-trace/require-local-opt-in-for-served-tool-text",
        ],
        platform: "darwin-arm64",
        evidenceClass: "runtime",
        check:
          "aot-darwin-functional.test.ts: native-prompt-privacy gates GrowthBook served WebSearch text strictly on CLAUDE_CODE_ALLOW_SERVED_TOOL_TEXT=1 and verifies project_thread_author Mach-O literal",
        outcome: "passed",
      })
    } finally {
      proxy.stop(true)
    }
  }, 90000)

  // --------------------------------------------------------------------------
  // 3. native-picker-effort (ultracode + custom_model_slots + model-effort-capabilities + model_effort_ui)
  // --------------------------------------------------------------------------
  test("native-picker-effort enables Opus 4.6 ultracode fallback, custom model slots 2..10, and model-effort-capabilities Mod", async () => {
    // 1. Ultracode Opus 4.6 fallback + Haiku negative control
    const [stockUsage, patchedUsage] = await Promise.all([
      runPrint(control, false, ["--model", "claude-opus-4-6", "-p", "/effort"]),
      runPrint(patched, false, ["--model", "claude-opus-4-6", "-p", "/effort"]),
    ])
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
    const restrictEnv = {
      ANTHROPIC_CUSTOM_MODEL_OPTION_2: "provider/slot-two-limited",
      ANTHROPIC_CUSTOM_MODEL_OPTION_2_SUPPORTED_CAPABILITIES: "effort",
    }
    const [stockXhigh, patchedXhigh, patchedRestrict] = await Promise.all([
      runPrint(
        control,
        false,
        ["--model", "claude-opus-4-6", "--effort", "xhigh", "--tools", "", "-p", "hello"],
        xhighEnv,
      ),
      runPrint(
        patched,
        true,
        ["--model", "claude-opus-4-6", "--effort", "xhigh", "--tools", "", "-p", "hello"],
        xhighEnv,
      ),
      runPrint(
        patched,
        true,
        ["--model", "provider/slot-two-limited", "--effort", "xhigh", "--tools", "", "-p", "hello"],
        restrictEnv,
      ),
    ])
    expect(stockXhigh.messages).toEqual([{ model: "claude-opus-4-6", effort: "high" }])
    expect(patchedXhigh.messages).toEqual([{ model: "claude-opus-4-6", effort: "xhigh" }])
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
    const [stockSlotEff, patchedSlotEff, patchedOpusNoLeak, patchedCliBeatsSlot] = await Promise.all([
      runPrint(control, false, ["--model", "provider/custom-effort-2", "--tools", "", "-p", "hello"], effortSlotEnv),
      runPrint(patched, false, ["--model", "provider/custom-effort-2", "--tools", "", "-p", "hello"], effortSlotEnv),
      runPrint(patched, false, ["--model", "claude-opus-4-6", "--tools", "", "-p", "hello"], effortSlotEnv),
      runPrint(
        patched,
        false,
        ["--model", "provider/custom-effort-2", "--effort", "high", "--tools", "", "-p", "hello"],
        effortSlotEnv,
      ),
    ])
    expect(stockSlotEff.messages).toEqual([{ model: "provider/custom-effort-2", effort: "high" }])
    expect(patchedSlotEff.messages).toEqual([{ model: "provider/custom-effort-2", effort: "low" }])
    expect(patchedOpusNoLeak.messages).toEqual([{ model: "claude-opus-4-6", effort: "high" }])
    expect(patchedCliBeatsSlot.messages).toEqual([{ model: "provider/custom-effort-2", effort: "high" }])
    recordOracleCheck({
      oracleIds: [
        "custom-model-slots/append-second-custom-model-option",
        "custom-model-slots/custom-model-slot-applied-effort",
        "custom-model-slots/custom-model-slot-capabilities",
        "custom-model-slots/custom-model-slot-default-effort",
        "custom-model-slots/recognize-second-custom-model-option",
        "custom-model-slots/validate-second-custom-model-option-without-probe",
        "ultracode-opus46-max/ultracode-capability-max-fallback",
        "ultracode-opus46-max/ultracode-help-menu-max-fallback",
        "ultracode-opus46-max/ultracode-model-picker-max-fallback",
        "ultracode-opus46-max/ultracode-model-picker-persist-max-fallback",
        "ultracode-opus46-max/ultracode-thin-client-usage-max-fallback",
        "ultracode-opus46-max/ultracode-usage-hint-max-fallback",
        "ultracode-opus46-max/ultracode-valid-options-max-fallback",
      ],
      platform: "darwin-arm64",
      evidenceClass: "runtime",
      check:
        "aot-darwin-functional.test.ts: native-picker-effort enables Opus 4.6 ultracode fallback, custom model slots 2..10, and model-effort-capabilities Mod",
      outcome: "passed",
    })
  }, 240000)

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

        // Switch to Sonnet 5.6: inline echo, isolated medium default, slider initial index at medium (Left -> low)
        await submit("/model sonnet")
        await waitFor(
          () => viewport().includes("Current model runs with medium effort (model default for claude-sonnet-5-6)"),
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
          () => viewport().includes("Current effort level: low (this session for claude-sonnet-5-6)"),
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
            viewport().includes("with medium effort (model default for claude-sonnet-5-6)"),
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
    recordOracleCheck({
      oracleIds: [
        "model-effort-ui/inline-echo",
        "model-effort-ui/model-echo",
        "model-effort-ui/model-effort-current",
        "model-effort-ui/model-import",
        "model-effort-ui/slider-guard",
        "model-effort-ui/slider-import",
        "model-effort-ui/slider-initial",
        "model-effort-ui/slider-scope",
      ],
      platform: "darwin-arm64",
      evidenceClass: "runtime",
      check:
        "aot-darwin-functional.test.ts: model-effort-ui isolates per-model session effort, guards CLI --effort, scopes slider non-persistently, and reports effort echoes",
      outcome: "passed",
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
      env: cleanBaseEnv({ HOME: suite, ANTHROPIC_API_KEY: apiKey }),
      stdout: "pipe",
      stderr: "pipe",
      timeout: 15000,
    })
    expect(cliResult.exitCode).not.toBe(0)
    expect(cliResult.stderr.toString("utf8")).toContain("unknown option '--hide-builtin-footer'")
    recordOracleCheck({
      oracleIds: [
        "statusline-footer-control/statusline-footer-control-command-length-mount",
        "statusline-footer-control/statusline-footer-control-command-length-update",
        "statusline-footer-control/statusline-json-effort-level",
        "statusline-footer-control/statusline-json-permission-mode",
      ],
      platform: "darwin-arm64",
      evidenceClass: "runtime",
      check:
        "aot-darwin-functional.test.ts: statusline-footer-control emits permission_mode and flat effort_level across mode cycling and null on non-effort models",
      outcome: "passed",
    })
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
    recordOracleCheck({
      oracleIds: [
        "subagent-preserve-tool-results/subagent-preserve-tool-results",
        "transcript-preserve-repl-history/transcript-preserve-repl-history",
      ],
      platform: "darwin-arm64",
      evidenceClass: "runtime",
      check:
        "aot-darwin-functional.test.ts: native-agent-history preserves subagent Read toolUseResult and REPL/virtual rows across interactive PTY session forks",
      outcome: "passed",
    })
  }, 300_000)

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
    recordOracleCheck({
      oracleIds: [
        "thinking-display/thinking-display-interactive-default",
        "thinking-display/thinking-preserve-summary-boundaries",
        "thinking-display/thinking-render-blocks",
        "thinking-display/thinking-render-expanded",
        "thinking-display/thinking-render-live-complete",
      ],
      platform: "darwin-arm64",
      evidenceClass: "runtime",
      check:
        "aot-darwin-functional.test.ts: thinking-display defaults interactive sessions to summarized, renders expanded multiline blocks without blank glyphs, and flushes Read summary boundaries",
      outcome: "passed",
    })
  }, 180000)

  // --------------------------------------------------------------------------
  // 7. Darwin runtime Mod & native equivalence controls (WebSearch model,
  //    account-email omission, local prompt ablation, routing Mods, and AGENTS.md)
  // --------------------------------------------------------------------------
  async function runDirectCli(
    binary: string,
    withPlugin: boolean,
    args: string[],
    env: Record<string, string | undefined>,
    cwd: string,
    timeout = 35000,
  ) {
    const child = Bun.spawn([binary, ...(withPlugin ? ["--plugin-dir", plugin] : []), ...args], {
      cwd,
      env,
      stdin: "ignore",
      stdout: "pipe",
      stderr: "pipe",
      timeout,
    })
    const [out, err, code] = await Promise.all([
      new Response(child.stdout).text(),
      new Response(child.stderr).text(),
      child.exited,
    ])
    return { out, err, code }
  }

  test("WebSearch independent model routing, account-email context omission, and local prompt-ablation admission hold on Darwin Mach-O", async () => {
    function toolResultText(body: ReturnType<typeof requestBody>, id: string): string | null {
      for (const message of body.messages ?? []) {
        if (!Array.isArray(message.content)) continue
        for (const block of message.content as Record<string, unknown>[]) {
          if (block?.type === "tool_result" && block.tool_use_id === id) {
            const content = block.content
            if (typeof content === "string") return content
            if (Array.isArray(content)) {
              return content
                .map((part) =>
                  part && typeof part === "object" && "text" in part && typeof part.text === "string" ? part.text : "",
                )
                .join("")
            }
          }
        }
      }
      return null
    }

    // 1. web-search-model/independent-search-model
    const mainModel = "opencode-go/deepseek-v4.1-flash"
    const searchDone = "DARWIN_WEB_SEARCH_DONE"
    const searchToolId = "toolu_darwin_search_fixture"
    function searchReply(request: ClaudeApiRequest, content: Record<string, unknown>[]) {
      const body = requestBody(request)
      const message = {
        id: "msg_darwin_search_fixture",
        type: "message",
        role: "assistant",
        model: body.model,
        content,
        stop_reason: "end_turn",
        stop_sequence: null,
        usage: { input_tokens: 1, output_tokens: 1 },
      }
      if (!body.stream) return Response.json(message)
      const frames: [string, unknown][] = [
        ["message_start", { type: "message_start", message: { ...message, content: [], stop_reason: null } }],
      ]
      content.forEach((block, index) => {
        const serverTool = block.type === "server_tool_use"
        const toolResult = block.type === "web_search_tool_result"
        frames.push([
          "content_block_start",
          {
            type: "content_block_start",
            index,
            content_block: serverTool ? { ...block, input: {} } : toolResult ? block : { type: "text", text: "" },
          },
        ])
        if (!toolResult) {
          frames.push([
            "content_block_delta",
            {
              type: "content_block_delta",
              index,
              delta: serverTool
                ? { type: "input_json_delta", partial_json: JSON.stringify(block.input) }
                : { type: "text_delta", text: String(block.text ?? "") },
            },
          ])
        }
        frames.push(["content_block_stop", { type: "content_block_stop", index }])
      })
      frames.push(
        ["message_delta", { type: "message_delta", delta: { stop_reason: "end_turn" }, usage: { output_tokens: 1 } }],
        ["message_stop", { type: "message_stop" }],
      )
      return new Response(frames.map(([ev, data]) => `event: ${ev}\ndata: ${JSON.stringify(data)}\n\n`).join(""), {
        headers: { "content-type": "text/event-stream" },
      })
    }

    async function runWebSearchOverride(
      binary: string,
      withPlugin: boolean,
      override: string | undefined,
      label: string,
    ) {
      const { home, configDir } = setupHome(`websearch-${label}-`, {
        claudeJson: { cachedGrowthBookFeatures: { tengu_plum_vx3: false } },
      })
      const searches: ReturnType<typeof requestBody>[] = []
      const searchBetas: string[] = []
      const mains: ReturnType<typeof requestBody>[] = []
      const stub = await startClaudeApiStub({
        responder(request) {
          if (request.path.endsWith("/messages/count_tokens")) return Response.json({ input_tokens: 1 })
          if (!request.path.endsWith("/messages")) return Response.json({})
          const body = requestBody(request)
          if (
            Array.isArray(body.tools) &&
            (body.tools as Record<string, unknown>[]).some((tool) => tool.type === "web_search_20250305")
          ) {
            searchBetas.push(...String(request.headers["anthropic-beta"] ?? "").split(","))
            searches.push(body)
            return searchReply(request, [
              {
                type: "server_tool_use",
                id: "srvtoolu_darwin_search",
                name: "web_search",
                input: { query: "darwin-search-model-fixture" },
              },
              {
                type: "web_search_tool_result",
                tool_use_id: "srvtoolu_darwin_search",
                content: [
                  {
                    type: "web_search_result",
                    url: "https://example.test/darwin-web-search",
                    title: "Darwin search fixture",
                    encrypted_content: "darwin-fixture",
                    page_age: "today",
                  },
                ],
              },
              { type: "text", text: "Darwin search fixture found a result." },
            ])
          }
          const isMain =
            Array.isArray(body.tools) &&
            (body.tools as Record<string, unknown>[]).some((tool) => tool.name === "WebSearch")
          if (isMain && request.rawBody.includes(searchToolId)) {
            mains.push(body)
            return respond(request, [{ type: "text", text: searchDone }])
          }
          if (isMain && request.rawBody.includes("darwin-search-model-fixture")) {
            mains.push(body)
            return respond(
              request,
              [
                {
                  type: "tool_use",
                  id: searchToolId,
                  name: "WebSearch",
                  input: { query: "darwin-search-model-fixture" },
                },
              ],
              "tool_use",
            )
          }
          return respond(request, [{ type: "text", text: "Local fixture" }])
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
        NO_PROXY: "127.0.0.1,localhost",
        ANTHROPIC_SMALL_FAST_MODEL: "darwin-small-fast-fixture",
        ANTHROPIC_DEFAULT_SONNET_MODEL: "gpt-6.1-sol",
        CLAUDE_CODE_MAX_CONTEXT_TOKENS: "200000",
        CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
        CLAUDE_CODE_SKIP_ONBOARDING: "1",
        DISABLE_AUTOUPDATER: "1",
        DISABLE_TELEMETRY: "1",
        ENABLE_TOOL_SEARCH: "false",
        ...(override === undefined ? {} : { CLAUDE_CODE_WEB_SEARCH_MODEL: override }),
      })
      try {
        const res = await runDirectCli(
          binary,
          withPlugin,
          [
            "--model",
            mainModel,
            "--tools",
            "WebSearch",
            "--allowedTools",
            "WebSearch",
            "--print",
            "darwin-search-model-fixture",
          ],
          env,
          home,
        )
        expect(res.code, res.err).toBe(0)
        expect(res.out).toContain(searchDone)
        expect(searches).toHaveLength(1)
        expect(searchBetas.filter((beta) => beta.trim() === "context-1m-2025-08-07")).toHaveLength(
          override?.endsWith("[1m]") ? 1 : 0,
        )
        expect(mains).toHaveLength(2)
        for (const body of mains) expect(body.model).toBe(mainModel)
        return searches[0]?.model
      } finally {
        stub.stop()
        rmSync(home, { recursive: true, force: true })
      }
    }

    expect(await runWebSearchOverride(control, false, undefined, "stock-unset")).toBe(mainModel)
    expect(await runWebSearchOverride(control, false, "gpt-6-luna", "stock-explicit")).toBe("gpt-6-luna")
    expect(await runWebSearchOverride(control, false, "sonnet[1m]", "stock-alias")).toBe("gpt-6.1-sol")
    expect(await runWebSearchOverride(patched, true, "gpt-6-luna", "patched-explicit")).toBe("gpt-6-luna")
    expect(await runWebSearchOverride(patched, true, "sonnet[1m]", "patched-alias")).toBe("gpt-6.1-sol")
    expect(await runWebSearchOverride(patched, true, undefined, "patched-unset")).toBe(mainModel)
    expect(await runWebSearchOverride(patched, true, "", "patched-empty")).toBe(mainModel)
    recordOracleCheck({
      oracleIds: ["web-search-model/independent-search-model"],
      platform: "darwin-arm64",
      evidenceClass: "runtime",
      check:
        "aot-darwin-functional.test.ts: CLAUDE_CODE_WEB_SEARCH_MODEL routes WebSearch side query to explicit and alias models while preserving main turn model",
      outcome: "passed",
    })

    // 2. account-email-context/no-model-context-email
    const emailSentinel = "darwin-account-identity-sentinel@example.invalid"
    async function runAccountEmailMode(
      binary: string,
      withPlugin: boolean,
      label: string,
      mode: "fresh" | "child" | "explicit" | "resume",
    ) {
      const { home, configDir } = setupHome(`account-${label}-`, {
        claudeJson: {
          oauthAccount: {
            accountUuid: "00000000-0000-4000-8000-000000000001",
            organizationUuid: "00000000-0000-4000-8000-000000000002",
            emailAddress: emailSentinel,
            profileFetchedAt: Date.now(),
          },
        },
      })
      writeFileSync(resolve(home, "CLAUDE.md"), "DARWIN_PROJECT_INSTRUCTION_SENTINEL\n")
      const toolId = "toolu_darwin_email_worker"
      const workerPrompt = "DARWIN_ACCOUNT_EMAIL_WORKER_SENTINEL"
      const mainPrompt = "DARWIN_ACCOUNT_EMAIL_MAIN_SENTINEL"
      const sessionId = "00000000-0000-4000-8000-000000000033"
      const prompt =
        mode === "explicit"
          ? `${mainPrompt}\nUser-provided contact: ${emailSentinel}\n<system-reminder>\n# userEmail\nDARWIN_USER_DOC_EMAIL_SENTINEL\n</system-reminder>`
          : mainPrompt
      const stub = await startClaudeApiStub({
        responder(request) {
          if (request.path.endsWith("/messages/count_tokens")) return Response.json({ input_tokens: 1 })
          if (mode === "child") {
            if (hasToolResult(request, toolId)) return respond(request, [{ type: "text", text: "EMAIL_CHILD_DONE" }])
            if (request.rawBody.includes(workerPrompt))
              return respond(request, [{ type: "text", text: "WORKER_REPLY" }])
            if (request.rawBody.includes(mainPrompt)) {
              return respond(
                request,
                [
                  {
                    type: "tool_use",
                    id: toolId,
                    name: "Agent",
                    input: {
                      description: "darwin email context check",
                      prompt: workerPrompt,
                      subagent_type: "general-purpose",
                    },
                  },
                ],
                "tool_use",
              )
            }
          }
          return respond(request, [{ type: "text", text: "EMAIL_DONE" }])
        },
      })
      const env = cleanBaseEnv({
        HOME: home,
        CLAUDE_CONFIG_DIR: configDir,
        PATH: process.env.PATH ?? "/usr/bin:/bin",
        SHELL: "/bin/bash",
        ANTHROPIC_BASE_URL: stub.baseUrl,
        HTTP_PROXY: stub.baseUrl,
        HTTPS_PROXY: stub.baseUrl,
        NO_PROXY: "127.0.0.1,localhost",
        CLAUDE_CODE_OAUTH_TOKEN: "stub-oauth-darwin-email-context",
        CLAUDE_CODE_OAUTH_SCOPES: "user:inference",
        CLAUDE_CODE_SUBSCRIPTION_TYPE: "max",
        _CLAUDE_CODE_ASSUME_FIRST_PARTY_BASE_URL: "1",
        CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
        CLAUDE_CODE_SKIP_ONBOARDING: "1",
        DISABLE_AUTOUPDATER: "1",
        DISABLE_PROMPT_CACHING: "1",
      })
      try {
        let offset = 0
        if (mode === "resume") {
          const seed = await runDirectCli(
            control,
            false,
            ["--print", "--dangerously-skip-permissions", "--model", "sonnet", "--session-id", sessionId, mainPrompt],
            env,
            home,
          )
          expect(seed.code, seed.err).toBe(0)
          offset = stub.requests.length
        }
        const args =
          mode === "resume"
            ? ["--print", "--dangerously-skip-permissions", "--model", "sonnet", "--resume", sessionId, "continue"]
            : ["--print", "--dangerously-skip-permissions", "--model", "sonnet", "--session-id", sessionId, prompt]
        const res = await runDirectCli(binary, withPlugin, args, env, home)
        expect(res.code, res.err).toBe(0)
        const reqs = stub.requests.slice(offset).filter((r) => r.path.endsWith("/messages"))
        const raw = reqs.map((r) => r.rawBody).join("\n")
        if (mode === "explicit") {
          expect(raw).toContain(`User-provided contact: ${emailSentinel}`)
          expect(raw).toContain("DARWIN_USER_DOC_EMAIL_SENTINEL")
          if (withPlugin) expect(raw).not.toContain("The user's email address is")
          else expect(raw).toContain("The user's email address is")
        } else if (withPlugin) {
          expect(raw).not.toContain(emailSentinel)
          expect(raw).not.toContain("# userEmail")
          expect(raw).not.toContain("The user's email address is")
        } else {
          expect(raw).toContain(emailSentinel)
          expect(raw).toContain("# userEmail")
          expect(raw).toContain("The user's email address is")
        }
        if (mode !== "resume") {
          expect(raw).toContain("DARWIN_PROJECT_INSTRUCTION_SENTINEL")
          expect(reqs.some((r) => r.headers.authorization === "Bearer stub-oauth-darwin-email-context")).toBe(true)
        }
        if (mode === "child") {
          expect(raw).toContain(workerPrompt)
        }
        const storedAccount = JSON.parse(readFileSync(resolve(configDir, ".claude.json"), "utf8")).oauthAccount as {
          emailAddress: string
        }
        expect(storedAccount.emailAddress).toBe(emailSentinel)
      } finally {
        stub.stop()
        rmSync(home, { recursive: true, force: true })
      }
    }

    for (const mode of ["fresh", "child", "explicit", "resume"] as const) {
      await runAccountEmailMode(control, false, `stock-${mode}`, mode)
      await runAccountEmailMode(patched, true, `patched-${mode}`, mode)
    }
    recordOracleCheck({
      oracleIds: ["account-email-context/no-model-context-email"],
      platform: "darwin-arm64",
      evidenceClass: "runtime",
      check:
        "aot-darwin-functional.test.ts: account-email-context omits core userEmail across fresh, child, explicit, and resumed turns while preserving login state",
      outcome: "passed",
    })

    // 3. local-prompt-ablation/local-source-admission
    for (const [label, binary, withPlugin] of [
      ["stock", control, false],
      ["patched", patched, true],
    ] as const) {
      const { home, configDir } = setupHome(`ablation-${label}-`)
      const stub = await startClaudeApiStub({ text: "ABLATION_DONE" })
      const env = cleanBaseEnv({
        HOME: home,
        CLAUDE_CONFIG_DIR: configDir,
        PATH: process.env.PATH ?? "/usr/bin:/bin",
        SHELL: "/bin/bash",
        ANTHROPIC_API_KEY: apiKey,
        ANTHROPIC_BASE_URL: stub.baseUrl,
        HTTP_PROXY: stub.baseUrl,
        HTTPS_PROXY: stub.baseUrl,
        NO_PROXY: "127.0.0.1,localhost",
        CLAUDE_CODE_REMOVE_PROMPT_STRINGS: '["short and concise"]',
        CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
        CLAUDE_CODE_SKIP_ONBOARDING: "1",
        DISABLE_AUTOUPDATER: "1",
        DISABLE_PROMPT_CACHING: "1",
      })
      try {
        const res = await runDirectCli(
          binary,
          withPlugin,
          ["--model", "claude-sonnet-4-6", "--tools", "", "-p", "hello"],
          env,
          home,
        )
        expect(res.code, res.err).toBe(0)
        const req = stub.requests.find((r) => r.path.endsWith("/messages"))
        expect(req).toBeDefined()
        expect(req?.rawBody).not.toContain("short and concise")
        expect(req?.rawBody).toContain("Only use emojis")
      } finally {
        stub.stop()
        rmSync(home, { recursive: true, force: true })
      }
    }

    const { home: ablHome, configDir: ablCfg } = setupHome("ablation-env-")
    const ablToolId = "toolu_darwin_ablation_env"
    const ablStub = await startClaudeApiStub({
      responder(request) {
        if (request.path.endsWith("/messages/count_tokens")) return Response.json({ input_tokens: 1 })
        const body = requestBody(request)
        if (hasToolResult(request, ablToolId)) return respond(request, [{ type: "text", text: "ABLATION_ENV_DONE" }])
        if (Array.isArray(body.tools) && (body.tools as Record<string, unknown>[]).some((t) => t.name === "Bash")) {
          return respond(
            request,
            [
              {
                type: "tool_use",
                id: ablToolId,
                name: "Bash",
                input: {
                  command: 'printf "%s" "$CLAUDE_CODE_REMOVE_PROMPT_STRINGS"',
                  description: "Read local ablation env",
                },
              },
            ],
            "tool_use",
          )
        }
        return respond(request, [{ type: "text", text: "unexpected" }])
      },
    })
    try {
      const ablRes = await runDirectCli(
        patched,
        true,
        [
          "--print",
          "--dangerously-skip-permissions",
          "--model",
          "claude-sonnet-4-6",
          "--tools",
          "Bash",
          "--allowedTools",
          "Bash",
          "-p",
          "check",
        ],
        cleanBaseEnv({
          HOME: ablHome,
          CLAUDE_CONFIG_DIR: ablCfg,
          PATH: process.env.PATH ?? "/usr/bin:/bin",
          SHELL: "/bin/bash",
          ANTHROPIC_API_KEY: apiKey,
          ANTHROPIC_BASE_URL: ablStub.baseUrl,
          HTTP_PROXY: ablStub.baseUrl,
          HTTPS_PROXY: ablStub.baseUrl,
          NO_PROXY: "127.0.0.1,localhost",
          CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
          CLAUDE_CODE_SKIP_ONBOARDING: "1",
          DISABLE_AUTOUPDATER: "1",
          DISABLE_PROMPT_CACHING: "1",
        }),
        ablHome,
      )
      expect(ablRes.code, ablRes.err).toBe(0)
      const resultReq = ablStub.requests.find(
        (r) => r.path.endsWith("/messages") && toolResultText(requestBody(r), ablToolId) !== null,
      )
      expect(resultReq).toBeDefined()
      expect(toolResultText(requestBody(resultReq as ClaudeApiRequest), ablToolId)?.startsWith("[]")).toBe(true)
    } finally {
      ablStub.stop()
      rmSync(ablHome, { recursive: true, force: true })
    }
    recordOracleCheck({
      oracleIds: ["local-prompt-ablation/local-source-admission"],
      platform: "darwin-arm64",
      evidenceClass: "runtime",
      check:
        "aot-darwin-functional.test.ts: local-prompt-ablation preserves CLAUDE_CODE_REMOVE_PROMPT_STRINGS deletion and establishes [] local admission when unset",
      outcome: "passed",
    })
  }, 240000)

  test("routing Mods (per-model-endpoint, context-window, signature stripping, 1M alias resume), system-prompt overrides, and built-in AGENTS.md discovery hold on Darwin Mach-O", async () => {
    // 1. per-model-endpoint (create + count_tokens)
    for (const [label, binary, withPlugin] of [
      ["stock", control, false],
      ["patched", patched, true],
    ] as const) {
      const { home, configDir } = setupHome(`endpoint-${label}-`, {
        claudeJson: { customApiKeyResponses: { approved: ["global-key", "model-key", apiKey], rejected: [] } },
      })
      const globalStub = await startClaudeApiStub({ text: "DARWIN_GLOBAL_ENDPOINT" })
      const modelStub = await startClaudeApiStub({ text: "DARWIN_MODEL_ENDPOINT" })
      const env = cleanBaseEnv({
        HOME: home,
        CLAUDE_CONFIG_DIR: configDir,
        PATH: process.env.PATH ?? "/usr/bin:/bin",
        SHELL: "/bin/bash",
        ANTHROPIC_API_KEY: "global-key",
        ANTHROPIC_AUTH_TOKEN: "global-token",
        ANTHROPIC_BASE_URL: globalStub.baseUrl,
        HTTP_PROXY: globalStub.baseUrl,
        HTTPS_PROXY: globalStub.baseUrl,
        NO_PROXY: "127.0.0.1,localhost",
        ANTHROPIC_MODEL_BASE_URL_claude_sonnet_4_6: modelStub.baseUrl,
        ANTHROPIC_MODEL_API_KEY_claude_sonnet_4_6: "model-key",
        ANTHROPIC_MODEL_AUTH_TOKEN_claude_sonnet_4_6: "model-token",
        CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
        CLAUDE_CODE_SKIP_ONBOARDING: "1",
        DISABLE_AUTOUPDATER: "1",
        DISABLE_PROMPT_CACHING: "1",
      })
      try {
        const created = await runDirectCli(
          binary,
          withPlugin,
          ["--model", "claude-sonnet-4-6", "--tools", "", "-p", "hello"],
          env,
          home,
        )
        expect(created.code, created.err).toBe(0)
        expect(created.out.trim()).toBe(label === "stock" ? "DARWIN_GLOBAL_ENDPOINT" : "DARWIN_MODEL_ENDPOINT")
        if (label === "stock") {
          expect(globalStub.requests.length).toBeGreaterThan(0)
          expect(modelStub.requests).toHaveLength(0)
        } else {
          expect(globalStub.requests).toHaveLength(0)
          expect(modelStub.requests[0]?.headers["x-api-key"]).toBe("model-key")
          expect(modelStub.requests[0]?.headers.authorization).toBe("Bearer model-token")
        }

        const counted = await runDirectCli(
          binary,
          withPlugin,
          ["--model", "claude-sonnet-4-6", "--tools", "", "-p", "/context"],
          env,
          home,
        )
        expect(counted.code, counted.err).toBe(0)
        const modelCounts = modelStub.requests.filter((r) => r.path.endsWith("/messages/count_tokens"))
        const globalCounts = globalStub.requests.filter((r) => r.path.endsWith("/messages/count_tokens"))
        if (label === "stock") {
          expect(globalCounts.length).toBeGreaterThan(0)
          expect(modelCounts).toHaveLength(0)
        } else {
          expect(globalCounts).toHaveLength(0)
          expect(modelCounts.length).toBeGreaterThan(0)
        }
      } finally {
        globalStub.stop()
        modelStub.stop()
        rmSync(home, { recursive: true, force: true })
      }
    }

    // 1b. logged-out per-model-endpoint (no OAuth/Keychain, no global API_KEY/AUTH_TOKEN/BASE_URL, refusing security shim)
    {
      const { home, configDir } = setupHome("endpoint-logged-out-")
      const loggedOutBareLog = resolve(home, "bare-security-logged-out.log")
      const tokenStub = await startClaudeApiStub({ text: "DARWIN_LOGGED_OUT_TOKEN_OK" })
      const keyStub = await startClaudeApiStub({ text: "DARWIN_LOGGED_OUT_KEY_OK" })
      const trapStub = await startClaudeApiStub({ text: "DARWIN_UNEXPECTED_TRAP" })
      const loggedOutEnv = buildIsolatedFunctionalEnv(
        {
          HOME: home,
          CLAUDE_CONFIG_DIR: configDir,
          HTTP_PROXY: trapStub.baseUrl,
          HTTPS_PROXY: trapStub.baseUrl,
          NO_PROXY: "127.0.0.1,localhost",
          ANTHROPIC_MODEL_BASE_URL_custom_routed: tokenStub.baseUrl,
          ANTHROPIC_MODEL_AUTH_TOKEN_custom_routed: "darwin-routed-token",
          ANTHROPIC_MODEL_BASE_URL_key_routed: keyStub.baseUrl,
          ANTHROPIC_MODEL_API_KEY_key_routed: "darwin-routed-key",
          CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
          CLAUDE_CODE_SKIP_ONBOARDING: "1",
          DISABLE_AUTOUPDATER: "1",
          DISABLE_PROMPT_CACHING: "1",
        },
        { shimDir: suiteShimDir, bareSecurityLog: loggedOutBareLog },
      )
      try {
        const stockLoggedOut = await runDirectCli(
          control,
          false,
          ["--model", "custom-routed[1m]", "--tools", "", "-p", "hello"],
          loggedOutEnv,
          home,
        )
        expect(stockLoggedOut.code).not.toBe(0)
        expect(`${stockLoggedOut.out}\n${stockLoggedOut.err}`).toContain("Not logged in")
        expect(tokenStub.requests).toHaveLength(0)

        // Reset bare-security log after stock control (stock touches default Keychain; patched must make 0 bare calls)
        rmSync(loggedOutBareLog, { force: true })

        const patchedTokenCreate = await runDirectCli(
          patched,
          true,
          ["--model", "custom-routed[1m]", "--tools", "", "-p", "hello"],
          loggedOutEnv,
          home,
        )
        expect(patchedTokenCreate.code, patchedTokenCreate.err).toBe(0)
        expect(patchedTokenCreate.out.trim()).toBe("DARWIN_LOGGED_OUT_TOKEN_OK")
        expect(tokenStub.requests).toHaveLength(1)
        const firstTokenReq = tokenStub.requests[0]
        if (!firstTokenReq) throw new Error("expected first tokenStub request")
        expect(firstTokenReq.headers.authorization).toBe("Bearer darwin-routed-token")
        expect(firstTokenReq.headers["x-api-key"]).toBeUndefined()
        expect(requestBody(firstTokenReq).model).toBe("custom-routed")

        const patchedTokenCount = await runDirectCli(
          patched,
          true,
          ["--model", "custom-routed[1m]", "--tools", "", "-p", "/context"],
          loggedOutEnv,
          home,
        )
        expect(patchedTokenCount.code, patchedTokenCount.err).toBe(0)
        expect(tokenStub.requests.some((r) => r.path.endsWith("/messages/count_tokens"))).toBe(true)

        const patchedKeyCreate = await runDirectCli(
          patched,
          true,
          ["--model", "key-routed", "--tools", "", "-p", "hello"],
          loggedOutEnv,
          home,
        )
        expect(patchedKeyCreate.code, patchedKeyCreate.err).toBe(0)
        expect(patchedKeyCreate.out.trim()).toBe("DARWIN_LOGGED_OUT_KEY_OK")
        expect(keyStub.requests[0]?.headers["x-api-key"]).toBe("darwin-routed-key")
        expect(keyStub.requests[0]?.headers.authorization).toBeUndefined()

        const patchedKeyCount = await runDirectCli(
          patched,
          true,
          ["--model", "key-routed", "--tools", "", "-p", "/context"],
          loggedOutEnv,
          home,
        )
        expect(patchedKeyCount.code, patchedKeyCount.err).toBe(0)
        expect(keyStub.requests.some((r) => r.path.endsWith("/messages/count_tokens"))).toBe(true)

        const tokenBefore = tokenStub.requests.length
        const keyBefore = keyStub.requests.length
        const unroutedLoggedOut = await runDirectCli(
          patched,
          true,
          ["--model", "claude-sonnet-4-6", "--tools", "", "-p", "hello"],
          { ...loggedOutEnv, NO_PROXY: "" },
          home,
        )
        expect(unroutedLoggedOut.code).not.toBe(0)
        expect(`${unroutedLoggedOut.out}\n${unroutedLoggedOut.err}`).toContain("Not logged in")
        expect(trapStub.requests).toHaveLength(0)
        expect(tokenStub.requests).toHaveLength(tokenBefore)
        expect(keyStub.requests).toHaveLength(keyBefore)
        const shimCalls = readRefusedBareSecurityCalls(loggedOutBareLog)
        expect(shimCalls.length).toBeGreaterThan(0)
        expect(shimCalls.every((c) => c.startsWith("find-generic-password "))).toBe(true)

        // Single-credential tombstoning on live Mach-O: global API_KEY / AUTH_TOKEN must NOT leak across endpoints
        const tokenReqsBeforeTombstone = tokenStub.requests.length
        const keyReqsBeforeTombstone = keyStub.requests.length
        const mixedGlobalEnv = {
          ...loggedOutEnv,
          ANTHROPIC_API_KEY: "global-first-party-key",
          ANTHROPIC_AUTH_TOKEN: "global-first-party-bearer",
          ANTHROPIC_BASE_URL: trapStub.baseUrl,
        }
        const bearerOnlyLive = await runDirectCli(
          patched,
          true,
          ["--model", "custom-routed", "--tools", "", "-p", "hello"],
          mixedGlobalEnv,
          home,
        )
        expect(bearerOnlyLive.code, bearerOnlyLive.err).toBe(0)
        const bearerLiveReq = tokenStub.requests[tokenReqsBeforeTombstone]
        expect(bearerLiveReq?.headers.authorization).toBe("Bearer darwin-routed-token")
        expect(bearerLiveReq?.headers["x-api-key"]).toBeUndefined()

        const apiKeyOnlyLive = await runDirectCli(
          patched,
          true,
          ["--model", "key-routed", "--tools", "", "-p", "hello"],
          mixedGlobalEnv,
          home,
        )
        expect(apiKeyOnlyLive.code, apiKeyOnlyLive.err).toBe(0)
        const apiKeyLiveReq = keyStub.requests[keyReqsBeforeTombstone]
        expect(apiKeyLiveReq?.headers["x-api-key"]).toBe("darwin-routed-key")
        expect(apiKeyLiveReq?.headers.authorization).toBeUndefined()
        expect(trapStub.requests).toHaveLength(0)
      } finally {
        tokenStub.stop()
        keyStub.stop()
        trapStub.stop()
        rmSync(home, { recursive: true, force: true })
      }
    }

    // 2. per-model-context-window + system-prompt-section-overrides
    const stockCtx = await runPrint(control, false, ["--model", "my-custom", "--tools", "", "-p", "/context"], {
      CLAUDE_CODE_MAX_CONTEXT_TOKENS_my_custom: "163840",
    })
    expect(stockCtx.code, stockCtx.err).toBe(0)
    expect(stockCtx.out).toContain("/ 1m ")
    const patchedCtx = await runPrint(patched, true, ["--model", "my-custom", "--tools", "", "-p", "/context"], {
      CLAUDE_CODE_MAX_CONTEXT_TOKENS_my_custom: "163840",
    })
    expect(patchedCtx.code, patchedCtx.err).toBe(0)
    expect(patchedCtx.out).toContain("/ 163.8k ")

    const sectionDigest = "sha256-RplQ8k9Fh8umBDqFnOWcGLSTOYM3VpWZt+1WYfqZX6E="
    const sectionReplacement = "DARWIN_AOT_REVIEWED_SECTION"
    const sectionTurn = await runPrint(
      patched,
      true,
      ["--setting-sources", "user", "--strict-mcp-config", "--tools", "Read", "--allowedTools", "Read", "-p", "hello"],
      {},
      {
        pluginConfigs: {
          "patched-claude-code": {
            options: { sectionId: "lean_body", expectedSha256: sectionDigest, replacement: sectionReplacement },
          },
        },
      },
    )
    expect(sectionTurn.code, sectionTurn.err).toBe(0)
    expect(sectionTurn.rawRequests[0]?.rawBody).toContain(sectionReplacement)

    const sectionMismatch = await runPrint(
      patched,
      true,
      ["--setting-sources", "user", "--strict-mcp-config", "--tools", "Read", "--allowedTools", "Read", "-p", "hello"],
      {},
      {
        pluginConfigs: {
          "patched-claude-code": {
            options: { sectionId: "lean_body", expectedSha256: "sha256-wrong=", replacement: sectionReplacement },
          },
        },
      },
    )
    expect(sectionMismatch.code, sectionMismatch.err).toBe(0)
    expect(sectionMismatch.rawRequests[0]?.rawBody).not.toContain(sectionReplacement)

    // 3. signature-block-custom-endpoint (including prefixed custom gateway path) + resume-1m-model-defaults
    for (const [label, binary, withPlugin, firstParty, expectBlocks, basePathPrefix] of [
      ["stock-custom", control, false, false, true, ""],
      ["patched-custom", patched, true, false, false, ""],
      ["patched-prefixed-custom", patched, true, false, false, "/anthropic"],
      ["patched-firstparty", patched, true, true, true, ""],
    ] as const) {
      const { home, configDir } = setupHome(`sig-${label}-`)
      const projDir = resolve(configDir, "projects", "darwin-routing-sig")
      mkdirSync(projDir, { recursive: true })
      const sessionId = "11111111-1111-4111-8111-111111111111"
      const rows = [
        {
          type: "user",
          uuid: "22222222-2222-4222-8222-222222222222",
          parentUuid: null,
          sessionId,
          timestamp: "2026-05-26T00:00:00.000Z",
          message: { role: "user", content: "hello" },
        },
        {
          type: "assistant",
          uuid: "33333333-3333-4333-8333-333333333333",
          parentUuid: "22222222-2222-4222-8222-222222222222",
          sessionId,
          timestamp: "2026-05-26T00:00:01.000Z",
          requestId: "req_old",
          message: {
            id: "msg_old",
            type: "message",
            role: "assistant",
            model: "claude-opus-4-6",
            content: [
              { type: "thinking", thinking: "private reasoning", signature: "stale-signature" },
              { type: "redacted_thinking", data: "stale-redacted" },
              { type: "text", text: "hello back" },
            ],
            stop_reason: "end_turn",
            stop_sequence: null,
            usage: { input_tokens: 1, output_tokens: 1 },
          },
        },
      ]
      writeFileSync(resolve(projDir, `${sessionId}.jsonl`), `${rows.map((r) => JSON.stringify(r)).join("\n")}\n`)
      const stub = await startClaudeApiStub({ text: "SIG_DONE" })
      try {
        const res = await runDirectCli(
          binary,
          withPlugin,
          ["--print", "--max-turns", "1", "--no-session-persistence", "--resume", sessionId, "continue"],
          cleanBaseEnv({
            HOME: home,
            CLAUDE_CONFIG_DIR: configDir,
            PATH: process.env.PATH ?? "/usr/bin:/bin",
            SHELL: "/bin/bash",
            CLAUDE_CODE_PROJECT_DIR_NAME: "darwin-routing-sig",
            ANTHROPIC_API_KEY: apiKey,
            ANTHROPIC_BASE_URL: `${stub.baseUrl}${basePathPrefix}`,
            HTTP_PROXY: stub.baseUrl,
            HTTPS_PROXY: stub.baseUrl,
            NO_PROXY: "127.0.0.1,localhost",
            ANTHROPIC_DEFAULT_OPUS_MODEL: "claude-opus-4-6[1m]",
            ANTHROPIC_MODEL: "claude-opus-4-6",
            CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
            CLAUDE_CODE_SKIP_ONBOARDING: "1",
            DISABLE_AUTOUPDATER: "1",
            DISABLE_PROMPT_CACHING: "1",
            ...(firstParty ? { _CLAUDE_CODE_ASSUME_FIRST_PARTY_BASE_URL: "1" } : {}),
          }),
          home,
        )
        expect(res.code, res.err).toBe(0)
        const req = stub.requests.find((r) => r.path.endsWith("/messages"))
        expect(req).toBeDefined()
        expect(req?.path).toBe(`${basePathPrefix}/v1/messages`)
        const rawMsgs = JSON.stringify(requestBody(req as ClaudeApiRequest).messages ?? [])
        expect(rawMsgs.includes("stale-signature")).toBe(expectBlocks)
        expect(rawMsgs.includes("stale-redacted")).toBe(expectBlocks)
        const beta = String(req?.headers["anthropic-beta"] ?? "")
        expect(beta.includes("context-1m-2025-08-07")).toBe(withPlugin)
      } finally {
        stub.stop()
        rmSync(home, { recursive: true, force: true })
      }
    }

    // 4. Built-in AGENTS.md discovery ordering on both stock and patched Darwin Mach-O + file_unchanged absence
    for (const [label, binary, withPlugin] of [
      ["stock", control, false],
      ["patched", patched, true],
    ] as const) {
      const agentsHome = realpathSync(mkdtempSync(resolve(tmpdir(), `darwin-agents-${label}-`)))
      const configDir = resolve(agentsHome, ".claude")
      mkdirSync(configDir, { recursive: true })
      writeFileSync(resolve(configDir, "settings.json"), JSON.stringify({ theme: "dark" }))
      const agentsProfile = JSON.stringify({
        hasCompletedOnboarding: true,
        bypassPermissionsModeAccepted: true,
        lastOnboardingVersion: "2.1.358",
        theme: "dark",
        customApiKeyResponses: { approved: [apiKey], rejected: [] },
        projects: { [agentsHome]: { hasTrustDialogAccepted: true } },
      })
      writeFileSync(resolve(agentsHome, ".claude.json"), agentsProfile)
      writeFileSync(resolve(configDir, ".claude.json"), agentsProfile)
      const project = resolve(agentsHome, "workspace")
      const childDir = resolve(project, "src", "feature")
      mkdirSync(childDir, { recursive: true })
      writeFileSync(resolve(agentsHome, "AGENTS.md"), "DARWIN_PARENT_AGENTS_SENTINEL\n")
      writeFileSync(resolve(project, "AGENTS.md"), "DARWIN_PROJECT_AGENTS_SENTINEL\n")
      writeFileSync(resolve(childDir, "AGENTS.md"), "DARWIN_CHILD_AGENTS_SENTINEL\n")
      const stub = await startClaudeApiStub({ text: "AGENTS_DONE" })
      try {
        const res = await runDirectCli(
          binary,
          withPlugin,
          ["--model", "claude-sonnet-4-6", "--tools", "", "-p", "List labels"],
          cleanBaseEnv({
            HOME: agentsHome,
            CLAUDE_CONFIG_DIR: configDir,
            PATH: process.env.PATH ?? "/usr/bin:/bin",
            SHELL: "/bin/bash",
            ANTHROPIC_API_KEY: apiKey,
            ANTHROPIC_BASE_URL: stub.baseUrl,
            HTTP_PROXY: stub.baseUrl,
            HTTPS_PROXY: stub.baseUrl,
            NO_PROXY: "127.0.0.1,localhost",
            CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
            CLAUDE_CODE_SKIP_ONBOARDING: "1",
            DISABLE_AUTOUPDATER: "1",
            DISABLE_PROMPT_CACHING: "1",
          }),
          childDir,
        )
        expect(res.code, res.err).toBe(0)
        const raw = stub.requests.find((r) => r.path.endsWith("/messages"))?.rawBody ?? ""
        const pPos = raw.indexOf("DARWIN_PARENT_AGENTS_SENTINEL")
        const projPos = raw.indexOf("DARWIN_PROJECT_AGENTS_SENTINEL")
        const cPos = raw.indexOf("DARWIN_CHILD_AGENTS_SENTINEL")
        expect(pPos).toBeGreaterThanOrEqual(0)
        expect(projPos).toBeGreaterThan(pPos)
        expect(cPos).toBeGreaterThan(projPos)
      } finally {
        stub.stop()
        rmSync(agentsHome, { recursive: true, force: true })
      }
    }

    const stockBuf = readFileSync(control).toString("latin1")
    const patchedBuf = readFileSync(patched).toString("latin1")
    for (const needle of ["file_unchanged", "Unchanged since last read"]) {
      expect(stockBuf.includes(needle)).toBe(false)
      expect(patchedBuf.includes(needle)).toBe(false)
    }

    recordOracleCheck({
      oracleIds: [
        "per-model-context-window/resolve-model-specific-context-window",
        "per-model-endpoint/disable-default-base-url-guard",
        "per-model-endpoint/inject-per-model-into-beta-count-tokens",
        "per-model-endpoint/inject-per-model-into-beta-create",
        "per-model-endpoint/inject-per-model-into-nonbeta-count-tokens",
        "per-model-endpoint/inject-per-model-into-nonbeta-create",
        "resume-1m-model-defaults/resume-detects-default-1m-after-alias-resolution",
        "signature-block-custom-endpoint/strip-signatures-for-custom-base-url",
        "system-prompt-section-overrides/system-prompt-section-override-bridge",
      ],
      platform: "darwin-arm64",
      evidenceClass: "runtime",
      check:
        "aot-darwin-functional.test.ts: per-model-endpoint, per-model-context-window, signature-block-custom-endpoint, resume-1m-model-defaults, system-prompt-section-overrides, and native AGENTS.md ordering verified on Darwin Mach-O",
      outcome: "passed",
    })
  }, 300_000)

  test("logged-out interactive PTY/TUI completes a turn and /exit with hasCompletedOnboarding: true while hasCompletedOnboarding: false mounts onboarding", async () => {
    const { home, configDir } = setupHome("pty-logged-out-onboarded-", {
      claudeJson: { customApiKeyResponses: { approved: [], rejected: [] } },
    })
    const modelStub = await startClaudeApiStub({ text: "LOGGED_OUT_PTY_OK" })
    const trapStub = await startClaudeApiStub({ text: "UNEXPECTED_PTY_TRAP" })
    const { events, terminal, pty, line, viewport, input } = ptyHarness()
    const env = cleanBaseEnv({
      HOME: home,
      CLAUDE_CONFIG_DIR: configDir,
      PATH: process.env.PATH ?? "/usr/bin:/bin",
      SHELL: "/bin/bash",
      TERM: "xterm-256color",
      HTTP_PROXY: trapStub.baseUrl,
      HTTPS_PROXY: trapStub.baseUrl,
      NO_PROXY: "127.0.0.1,localhost",
      ANTHROPIC_MODEL_BASE_URL_custom_routed: modelStub.baseUrl,
      ANTHROPIC_MODEL_AUTH_TOKEN_custom_routed: "pty-routed-token",
      DISABLE_AUTOUPDATER: "1",
      DISABLE_ERROR_REPORTING: "1",
      CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
    })
    const child = Bun.spawn(
      [
        patched,
        "--plugin-dir",
        plugin,
        "--setting-sources",
        "user",
        "--strict-mcp-config",
        "--tools",
        "",
        "--model",
        "custom-routed[1m]",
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
      await input.waitFor(() => viewport().includes("❯"), "logged-out onboarded initial prompt")
      await Bun.sleep(300)
      await submitPtyText(input, "hello")
      await input.waitFor(
        () =>
          viewport().includes("LOGGED_OUT_PTY_OK") && emptyPrompt(line()) && !viewport().includes("esc to interrupt"),
        "logged-out PTY answer",
      )
      await submitPtyText(input, "/exit")
      expect(await child.exited).toBe(0)
      expect(trapStub.requests).toHaveLength(0)
      const msgReq = modelStub.requests.find((r) => r.path === "/v1/messages")
      expect(msgReq).toBeDefined()
      expect(msgReq?.headers.authorization).toBe("Bearer pty-routed-token")
      expect(msgReq?.headers["x-api-key"]).toBeUndefined()
    } finally {
      if (child.exitCode === null) child.kill("SIGKILL")
      await child.exited.catch(() => {})
      modelStub.stop()
      trapStub.stop()
      pty.close()
      terminal.dispose()
      rmSync(home, { recursive: true, force: true })
    }

    // Verify fresh/post-logout profile (hasCompletedOnboarding: false, no CLAUDE_CODE_SKIP_ONBOARDING) gates on Onboarding UI.
    const { home: freshHome, configDir: freshCfg } = setupHome("pty-logged-out-fresh-", {
      claudeJson: { hasCompletedOnboarding: false, customApiKeyResponses: { approved: [], rejected: [] } },
    })
    const freshPty = ptyHarness()
    const freshChild = Bun.spawn(
      [patched, "--plugin-dir", plugin, "--setting-sources", "user", "--strict-mcp-config", "--model", "custom-routed"],
      {
        terminal: freshPty.pty,
        cwd: freshHome,
        env: cleanBaseEnv({
          HOME: freshHome,
          CLAUDE_CONFIG_DIR: freshCfg,
          PATH: process.env.PATH ?? "/usr/bin:/bin",
          SHELL: "/bin/bash",
          TERM: "xterm-256color",
          ANTHROPIC_MODEL_BASE_URL_custom_routed: "http://127.0.0.1:9",
          ANTHROPIC_MODEL_AUTH_TOKEN_custom_routed: "pty-routed-token",
          DISABLE_AUTOUPDATER: "1",
          DISABLE_ERROR_REPORTING: "1",
          CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
        }),
        timeout: 20000,
        killSignal: "SIGKILL",
      },
    )
    try {
      await freshPty.input.waitFor(
        () => /login method|Claude account|Dark mode|Welcome to Claude Code/i.test(freshPty.viewport()),
        "fresh logged-out onboarding screen",
      )
    } finally {
      if (freshChild.exitCode === null) freshChild.kill("SIGKILL")
      await freshChild.exited.catch(() => {})
      freshPty.pty.close()
      freshPty.terminal.dispose()
      rmSync(freshHome, { recursive: true, force: true })
    }
  }, 60_000)
})
