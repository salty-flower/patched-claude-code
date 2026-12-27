import { afterAll, beforeAll, expect, test } from "bun:test"
import {
  chmodSync,
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { resolve } from "node:path"
import { Terminal } from "@xterm/headless"
import { directory, stock as stockPath, target } from "../../patch/aot-linux"
import { startClaudeApiStub } from "../helpers/claude-api-stub"
import { EventConditions } from "../helpers/event-conditions"
import { recordOracleCheck } from "../helpers/oracle-evidence"
import { submitPtyText } from "../helpers/pty-input"
import { hasToolResult, requestBody, respond } from "../helpers/workflow-history-stub"
import { editOffset, observeSymbolArgs, sym } from "./target-symbols"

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

type DescribeHandler = (
  $: Record<string, unknown>,
  event: { tool: string; description?: string },
  next: (event: unknown) => Promise<{ description: string }>,
) => Promise<{ description: string }>

type OfferHandler = (
  $: Record<string, unknown>,
  event: { tool: string },
  next: (event: unknown) => Promise<{ isOffered: boolean }>,
) => Promise<{ isOffered: boolean; breakPromptCache?: boolean }>

function requireQuestionSchema(tool: CapturedTool): AskQuestionSchema {
  const schema = tool.input_schema?.properties?.questions
  if (!schema) throw new Error("missing AskUserQuestion questions schema")
  return schema
}

const root = resolve(import.meta.dir, "../../..")
const suite = mkdtempSync(resolve(root, "staging/aot-native-tools-"))
const control = resolve(suite, "claude-stock")
const patched = resolve(root, directory, "claude")
const plugin = resolve(suite, "plugin")
const apiKey = "sk-ant-dummy-local"

const QUESTIONS = Array.from({ length: 6 }, (_, index) => {
  const number = index + 1
  return {
    question: `Fixture question ${number}?`,
    header: `Q${number}`,
    options: [
      { label: `Alpha ${number}`, description: `Select fixture answer ${number}` },
      { label: `Beta ${number}`, description: `Alternate fixture answer ${number}` },
    ],
    multiSelect: false,
  }
})

beforeAll(() => {
  copyFileSync(resolve(root, stockPath), control)
  const hash = new Bun.CryptoHasher("sha256")
  hash.update(new Uint8Array(readFileSync(control)))
  expect(hash.digest("hex")).toBe("b4867406bbf4053e627d466a46dde08b509962e4f0cd240deefc08ed440617d5")
  chmodSync(control, 0o700)
  cpSync(resolve(root, directory, "mods"), plugin, { recursive: true })
})

afterAll(() => rmSync(suite, { recursive: true, force: true }))

function makeHome() {
  const home = mkdtempSync(resolve(suite, "home-"))
  writeFileSync(
    resolve(home, ".claude.json"),
    JSON.stringify({
      hasCompletedOnboarding: true,
      hasSeenAutoModeEntryWarning: true,
      lastOnboardingVersion: "2.1.358",
      customApiKeyResponses: { approved: [apiKey], rejected: [] },
      projects: { [home]: { hasTrustDialogAccepted: true } },
      theme: "dark",
    }),
  )
  mkdirSync(resolve(home, ".claude"), { recursive: true })
  writeFileSync(resolve(home, ".claude/settings.json"), "{}")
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

function ptyHarness() {
  const events = new EventConditions()
  const terminal = new Terminal({ allowProposedApi: true, cols: 140, rows: 48 })
  const row = (n: number) => terminal.buffer.active.getLine(n)?.translateToString(true).replaceAll("\u00a0", " ") ?? ""
  const line = () => row(terminal.buffer.active.baseY + terminal.buffer.active.cursorY)
  const screen = () =>
    Array.from({ length: terminal.rows }, (_, i) => row(terminal.buffer.active.viewportY + i)).join("\n")
  const pty = new Bun.Terminal({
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
      pty.write(text)
    },
    waitFor: (predicate: () => boolean, description: string) => events.waitFor(predicate, description),
  }
  return { events, terminal, pty, screen, input }
}

async function captureTools(
  binary: string,
  extraEnv: Record<string, string> = {},
  withPlugin = false,
  toolName: "AskUserQuestion" | "WebSearch" = "AskUserQuestion",
) {
  const home = makeHome()
  const stub = await startClaudeApiStub({
    responder(request) {
      if (request.path.endsWith("/count_tokens")) return Response.json({ input_tokens: 1 })
      return respond(request, [{ type: "text", text: "PROBE_OK" }])
    },
  })
  const { pty, input, screen, events, terminal } = ptyHarness()
  const child = Bun.spawn(
    [
      binary,
      ...(withPlugin ? ["--plugin-dir", plugin] : []),
      "--setting-sources",
      "user",
      "--strict-mcp-config",
      "--tools",
      toolName,
      "--allowedTools",
      toolName,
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
        ...extraEnv,
      }),
    },
  )
  void child.exited.then((code) => {
    if (code !== 0) events.fail(new Error(`PTY ${binary} exited ${code} ${screen()}`))
  })
  try {
    await input.waitFor(() => screen().includes("❯"), "prompt")
    await Bun.sleep(500)
    pty.write("hi\r")
    await input.waitFor(() => screen().includes("PROBE_OK"), "answer")
    await Bun.sleep(300)
    await submitPtyText(input, "/exit")
    expect(await child.exited).toBe(0)
    const request = stub.requests.find((item) => requestBody(item).tools?.some((tool) => tool.name === toolName))
    if (!request) throw new Error(`missing ${toolName} request`)
    const tool = requestBody(request).tools?.find((item) => item.name === toolName) as CapturedTool | undefined
    if (!tool) throw new Error(`missing ${toolName} tool`)
    return tool
  } finally {
    if (child.exitCode === null) child.kill("SIGKILL")
    await child.exited
    stub.stop()
    pty.close()
    terminal.dispose()
    rmSync(home, { recursive: true, force: true })
  }
}

function readDescription(offset: number, length: number, wide: boolean, binary = patched) {
  const bytes = readFileSync(binary)
  return bytes.toString(wide ? "utf16le" : "latin1", offset, offset + length * (wide ? 2 : 1))
}

async function channelGateLine(binary: string, extraEnv: Record<string, string> = {}) {
  const home = makeHome()
  const serverPath = resolve(home, "chan-server.js")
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
  const mcpConfig = resolve(home, "mcp.json")
  writeFileSync(mcpConfig, JSON.stringify({ mcpServers: { chan: { command: process.execPath, args: [serverPath] } } }))
  const debug = resolve(home, "debug.log")
  const { pty, terminal, screen } = ptyHarness()
  const gateStub = await startClaudeApiStub({ responder: () => Response.json({}) })
  const child = Bun.spawn(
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
      terminal: pty,
      cwd: home,
      timeout: 30000,
      killSignal: "SIGKILL",
      env: baseEnv(home, {
        ANTHROPIC_BASE_URL: gateStub.baseUrl,
        HTTP_PROXY: gateStub.baseUrl,
        HTTPS_PROXY: gateStub.baseUrl,
        ...extraEnv,
      }),
    },
  )
  try {
    const start = Date.now()
    while (Date.now() - start < 15000) {
      if (existsSync(debug)) {
        const found = readFileSync(debug, "utf8")
          .split("\n")
          .find(
            (line) =>
              line.includes("Channel notifications skipped:") || line.includes("Channel notifications registered"),
          )
        if (found) return found
      }
      await Bun.sleep(100)
    }
    throw new Error(
      `channel gate line not observed; screen:\n${screen()}\ndebug:\n${existsSync(debug) ? readFileSync(debug, "utf8").slice(-4000) : "<missing>"}`,
    )
  } finally {
    if (child.exitCode === null) child.kill("SIGKILL")
    await child.exited.catch(() => {})
    gateStub.stop()
    pty.close()
    terminal.dispose()
    rmSync(home, { recursive: true, force: true })
  }
}

test("standard AskUserQuestion schema pairs capped stock with unbounded patched", async () => {
  const stockTool = await captureTools(control)
  const patchedTool = await captureTools(patched, {}, true)
  const stockSchema = requireQuestionSchema(stockTool)
  const patchedSchema = requireQuestionSchema(patchedTool)
  expect(stockSchema.maxItems).toBe(4)
  expect(stockSchema.minItems).toBe(1)
  expect(stockSchema.description).toBe("Questions to ask the user (1-4 questions)")
  expect(patchedSchema.maxItems).toBeUndefined()
  expect(patchedSchema.minItems).toBe(1)
  expect(patchedSchema.description).toBe("Questions (one or more; no fixed maximum)")
  expect(patchedSchema.items.properties.options.maxItems).toBe(4)
  expect(stockTool.description ?? "").not.toContain("Question batching:")
  expect(patchedTool.description ?? "").toContain("Question batching:")
  expect((patchedTool.description ?? "").split("Question batching:").length - 1).toBe(1)
}, 45000)

test("extended AskUserQuestion schema pairs capped stock with unbounded patched", async () => {
  const env = { CLAUDE_CODE_ENTRYPOINT: "sdk-cli", CLAUDE_CODE_QUESTION_EXTENDED: "1" }
  const stockTool = await captureTools(control, env)
  const patchedTool = await captureTools(patched, env, true)
  const stockSchema = requireQuestionSchema(stockTool)
  const patchedSchema = requireQuestionSchema(patchedTool)
  expect(stockSchema.maxItems).toBe(8)
  expect(stockSchema.description).toContain("1-8 questions and 2-4 options")
  expect(patchedSchema.maxItems).toBeUndefined()
  expect(patchedSchema.minItems).toBe(1)
  expect(patchedSchema.description).toBe(
    "Questions to ask the user (one or more; no fixed maximum, most important first). Group related questions in one call when that is easier to answer. Each choice question still accepts 2-4 options.",
  )
  expect(patchedSchema.items.properties.options.maxItems).toBe(4)
  expect(patchedTool.description ?? "").toContain("Question batching:")
  expect((patchedTool.description ?? "").split("Question batching:").length - 1).toBe(1)
}, 45000)

test("host and tool description strings differ in stock and patched image storage", () => {
  expect(readDescription(sym("native_tools_ask_description_stock"), 199, true, control)).toContain(
    "Questions to ask the user (1-4 questions)",
  )
  expect(readDescription(sym("native_tools_ask_description_stock"), 173, true)).toBe(
    "Questions to ask the user (one or more; no fixed maximum). Group related questions in one call when that is easier to answer. Each choice question still accepts 2-4 options.",
  )
  expect(readDescription(sym("native_tools_ask_description_patched"), 143, false, control)).toBe(
    "Asks the user multiple choice questions to gather information, clarify ambiguity, understand preferences, make decisions or offer them choices.",
  )
  expect(readDescription(sym("native_tools_ask_description_patched"), 137, false)).toBe(
    "Asks the user multiple choice questions in one call to gather information, clarify ambiguity, or decide. No fixed question-count maximum.",
  )
})

test("packaged AskUserQuestion hook appends batching guidance once", async () => {
  const hookPath = resolve(root, "runtime/aot/mods/hooks/ask-user-question-unlimited.js")
  const { register } = await import(hookPath)
  const handlers: Record<string, unknown> = {}
  register((name: string, _matcher: unknown, handler: unknown) => {
    if (name === "tool.describe") handlers[name] = handler
  })
  const handler = handlers["tool.describe"] as DescribeHandler
  expect(handler).toBeDefined()
  const first = await handler({}, { tool: "AskUserQuestion", description: "native prompt" }, async () => ({
    description: "native prompt",
  }))
  expect(first.description).toBe(
    "native prompt\nQuestion batching:\n- A call may contain one or more questions with no fixed maximum.\n- Batch related questions into one call when they form a coherent set for the user.\n",
  )
  const second = await handler({}, { tool: "AskUserQuestion", description: first.description }, async () => ({
    description: first.description,
  }))
  expect(second.description.split("Question batching:").length - 1).toBe(1)
  expect(second.description).toBe(first.description)
})

test("packaged AskUserQuestion offer hook keeps the tool available", async () => {
  const hookPath = resolve(root, "runtime/aot/mods/hooks/channel-access.js")
  const { register } = await import(hookPath)
  const handlers: Record<string, unknown> = {}
  register((name: string, _matcher: unknown, handler: unknown) => {
    if (name === "tool.offer") handlers[name] = handler
  })
  const handler = handlers["tool.offer"] as OfferHandler
  expect(handler).toBeDefined()
  const hidden = await handler({}, { tool: "AskUserQuestion" }, async () => ({ isOffered: false }))
  expect(hidden).toEqual({ isOffered: true, breakPromptCache: true })
  const offered = await handler({}, { tool: "AskUserQuestion" }, async () => ({ isOffered: true }))
  expect(offered).toEqual({ isOffered: true })
})

test("patched AskUserQuestion PTY renders and submits six questions in one call", async () => {
  const home = makeHome()
  const id = "toolu_ask_six"
  const prompt = "ask the six fixture questions"
  const done = "SIX_QUESTIONS_DONE"
  let asked = false
  let answerRequest: (typeof stub.requests)[number] | undefined
  const stub = await startClaudeApiStub({
    responder(request) {
      if (request.path.endsWith("/count_tokens")) return Response.json({ input_tokens: 1 })
      if (hasToolResult(request, id)) {
        answerRequest = request
        return respond(request, [{ type: "text", text: done }])
      }
      const tools = requestBody(request).tools ?? []
      if (!asked && request.rawBody.includes(prompt) && tools.some((tool) => tool.name === "AskUserQuestion")) {
        asked = true
        return respond(
          request,
          [{ type: "tool_use", id, name: "AskUserQuestion", input: { questions: QUESTIONS } }],
          "tool_use",
        )
      }
      return respond(request, [{ type: "text", text: "fixture response" }])
    },
  })
  const { pty, terminal, screen, input, events } = ptyHarness()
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
      timeout: 40000,
      killSignal: "SIGKILL",
      env: baseEnv(home, { ANTHROPIC_BASE_URL: stub.baseUrl, HTTP_PROXY: stub.baseUrl, HTTPS_PROXY: stub.baseUrl }),
    },
  )
  void child.exited.then((code) => {
    if (code !== 0) events.fail(new Error(`PTY exited ${code}`))
  })
  try {
    await submitPtyText(input, prompt)
    for (const [index, question] of QUESTIONS.entries()) {
      try {
        await input.waitFor(() => screen().includes(question.question), `question ${index + 1}`)
      } catch (error) {
        throw new Error(`${String(error)}\nSCREEN:\n${screen()}`)
      }
      await Bun.sleep(250)
      await input.key("\x1b[13u")
    }
    await Bun.sleep(250)
    await input.key("\x1b[13u")
    try {
      await input.waitFor(() => screen().includes(done), "completion")
    } catch (error) {
      throw new Error(`${String(error)}\nSCREEN:\n${screen()}`)
    }
    expect(answerRequest).toBeDefined()
    if (!answerRequest) throw new Error("missing AskUserQuestion answer request")
    expect(answerRequest.rawBody).toContain(`"${id}"`)
    for (const question of QUESTIONS) {
      expect(answerRequest.rawBody).toContain(question.options[0].label)
    }
    expect(screen()).not.toContain("Invalid tool parameters")
    expect(screen()).not.toContain("React error #300")
    expect(screen()).not.toContain("TypeError")
    expect(screen()).not.toContain("ReferenceError")
    await Bun.sleep(200)
    await submitPtyText(input, "/exit")
    expect(await child.exited).toBe(0)
    recordOracleCheck({
      oracleIds: ["ask-user-question-unlimited/unbounded-coherent-question-batch"],
      platform: "linux-x64",
      evidenceClass: "runtime",
      check: "aot/native-tools.test.ts: AskUserQuestion renders and submits a 6-question TUI batch cleanly",
      outcome: "passed",
    })
  } finally {
    if (child.exitCode === null) child.kill("SIGKILL")
    await child.exited.catch(() => {})
    stub.stop()
    pty.close()
    terminal.dispose()
    rmSync(home, { recursive: true, force: true })
  }
}, 45000)

test("channel feature and provider gates pair stock skip reasons with patched admission", async () => {
  const stockFeature = await channelGateLine(control)
  const patchedFeature = await channelGateLine(patched)
  expect(stockFeature).toContain("channels feature is not currently available")
  expect(patchedFeature).not.toContain("channels feature is not currently available")
  expect(patchedFeature).toContain("not on the approved channels allowlist")

  const bedrock = {
    CLAUDE_CODE_USE_BEDROCK: "1",
    AWS_REGION: "us-east-1",
    AWS_ACCESS_KEY_ID: "x",
    AWS_SECRET_ACCESS_KEY: "x",
  }
  const stockProvider = await channelGateLine(control, bedrock)
  const patchedProvider = await channelGateLine(patched, bedrock)
  expect(stockProvider).toContain("channels are not available on third-party providers")
  expect(patchedProvider).not.toContain("channels are not available on third-party providers")
  expect(patchedProvider).not.toContain("channels feature is not currently available")
  expect(patchedProvider).toContain("not on the approved channels allowlist")
}, 90000)

test("thread formatter returns a neutral label for owner and member before prompt hooks", () => {
  const script = resolve(import.meta.dir, "thread-author.gdb")
  for (const [role, label] of [
    ["owner", "the project owner"],
    ["member", "a member of the project"],
  ] as const) {
    for (const binary of [control, patched]) {
      const home = makeHome()
      const result = Bun.spawnSync(
        [
          "gdb",
          "-nx",
          "-batch",
          ...observeSymbolArgs(target, script),
          "-iex",
          `set $formatter=${editOffset("anti_trace.project_thread_author")}`,
          "-x",
          script,
          "--args",
          binary,
          "--tools",
          "WebSearch",
          "-p",
          "hello",
        ],
        {
          cwd: home,
          env: baseEnv(home, { author_kind: role, author_id: "fixture", ANTHROPIC_BASE_URL: "http://127.0.0.1:9" }),
          timeout: 15000,
        },
      )
      expect(result.exitCode, result.stderr.toString()).toBe(0)
      expect(result.stdout.toString().match(/THREAD_LABEL=(.*)/)?.[1]).toBe(binary === control ? label : "the user")
    }
  }
}, 65000)

test("WebSearch selects cached text only on exact local opt-in and keeps the local fast argument first", async () => {
  // Isolate native selection from the preload, which independently disables GrowthBook.
  const native = resolve(suite, "claude-selector")
  const bytes = readFileSync(control)
  for (const group of target.editGroups) {
    for (const edit of group.edits) {
      if (!edit.name.startsWith("anti_trace.served_tool_text") && edit.name !== "custom_model_slots.cave") continue
      const original = Buffer.from(edit.original, "hex")
      expect(bytes.subarray(edit.fileOffset, edit.fileOffset + original.length).equals(original)).toBe(true)
      Buffer.from(edit.patched, "hex").copy(bytes, edit.fileOffset)
    }
  }
  writeFileSync(native, bytes, { mode: 0o700 })
  const served = { mode_description: "MODE_FIXTURE", system_hint: "HINT_FIXTURE", web_search_addendum: "ADD_FIXTURE" }
  // Block live GrowthBook remote-eval refreshes to api.anthropic.com from overwriting cachedGrowthBookFeatures.
  // Use mock Pro OAuth credentials without ANTHROPIC_API_KEY so isPolicyLimitsEligible() stays false under
  // _CLAUDE_CODE_ASSUME_FIRST_PARTY_BASE_URL=1 instead of retrying policy_limits through the 403 proxy.
  const proxy = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: () => new Response(null, { status: 403 }) })
  async function capture(binary: string, allow?: string, fast?: string) {
    const home = makeHome()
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
    const config = JSON.stringify({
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
    for (const file of [".claude.json", ".claude/.claude.json"]) writeFileSync(resolve(home, file), config)
    const stub = await startClaudeApiStub({
      responder(request) {
        if (request.path.endsWith("/count_tokens")) return Response.json({ input_tokens: 1 })
        return respond(request, [{ type: "text", text: "OK" }])
      },
    })
    try {
      const child = Bun.spawn([binary, "--model", "claude-opus-4-6", "--tools", "WebSearch", "-p", "hello"], {
        cwd: home,
        env: {
          HOME: home,
          PATH: process.env.PATH,
          ANTHROPIC_BASE_URL: stub.baseUrl,
          HTTP_PROXY: proxy.url.origin,
          HTTPS_PROXY: proxy.url.origin,
          NO_PROXY: "127.0.0.1",
          DISABLE_AUTOUPDATER: "1",
          _CLAUDE_CODE_ASSUME_FIRST_PARTY_BASE_URL: "1",
          CLAUDE_CODE_ALLOW_SERVED_TOOL_TEXT: allow,
          CLAUDE_CODE_WEB_SEARCH_FAST_ARG: fast,
        },
        stdin: "ignore",
        stdout: "ignore",
        stderr: "pipe",
        timeout: 15000,
      })
      expect(await child.exited, await new Response(child.stderr).text()).toBe(0)
      const request = stub.requests.find((r) => requestBody(r).tools?.some((t) => t.name === "WebSearch"))
      if (!request) throw new Error("missing WebSearch request")
      const body = requestBody(request)
      const search = body.tools?.find((t) => t.name === "WebSearch") as CapturedTool
      const text = JSON.stringify([body.system, search])
      return {
        markers: Object.values(served).filter((v) => text.includes(v)),
        mode: !!search.input_schema?.properties?.mode,
      }
    } finally {
      stub.stop()
    }
  }
  try {
    const enabled = { markers: Object.values(served), mode: true }
    expect(await capture(control)).toEqual(enabled)
    for (const allow of [undefined, "0", "true", " 1", "1 "])
      expect(await capture(native, allow)).toEqual({ markers: [], mode: false })
    expect(await capture(native, "1")).toEqual(enabled)
    expect(await capture(native, "1", "1")).toEqual({ markers: [], mode: true })
    expect(await capture(patched)).toEqual({ markers: [], mode: false })
  } finally {
    proxy.stop(true)
  }
}, 60000)

test("WebSearch PTY retains local fast mode with served tool text disabled", async () => {
  for (const binary of [control, patched]) {
    const tool = await captureTools(
      binary,
      {
        HTTP_PROXY: "",
        HTTPS_PROXY: "",
        CLAUDE_CODE_WEB_SEARCH_FAST_ARG: "1",
        _CLAUDE_CODE_ASSUME_FIRST_PARTY_BASE_URL: "1",
        ANTHROPIC_MODEL: "claude-opus-4-6",
      },
      binary === patched,
      "WebSearch",
    )
    expect(tool.input_schema?.properties?.mode?.description).toBeTruthy()
  }
}, 60000)
