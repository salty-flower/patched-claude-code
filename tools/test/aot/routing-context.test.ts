import { afterAll, beforeAll, expect, test } from "bun:test"
import {
  chmodSync,
  copyFileSync,
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { pathToFileURL } from "node:url"
import { directory, stock as stockPath } from "../../patch/aot-linux"
import { startClaudeApiStub } from "../helpers/claude-api-stub"
import { recordOracleCheck } from "../helpers/oracle-evidence"
import { hasToolResult, messageText, requestBody, respond } from "../helpers/workflow-history-stub"

const root = resolve(import.meta.dir, "../../..")
const suite = realpathSync(mkdtempSync(join(tmpdir(), "aot-routing-context-")))
const stock = join(suite, "stock")
const patched = resolve(root, directory, "claude")
const plugin = join(suite, "plugin")

const EMAIL = "account-identity-sentinel@example.invalid"

beforeAll(() => {
  copyFileSync(resolve(root, stockPath), stock)
  chmodSync(stock, 0o700)
  cpSync(resolve(root, directory, "mods"), plugin, { recursive: true })
})
afterAll(() => rmSync(suite, { recursive: true, force: true }))

function cleanEnv(extra: Record<string, string | undefined> = {}) {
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

function setupHome(prefix: string, extraConfig: Record<string, unknown> = {}) {
  const home = realpathSync(mkdtempSync(join(suite, prefix)))
  const configDir = join(home, ".claude")
  mkdirSync(configDir, { recursive: true })
  writeFileSync(join(configDir, "settings.json"), JSON.stringify({ theme: "dark" }))
  writeFileSync(
    join(configDir, ".claude.json"),
    JSON.stringify({
      hasCompletedOnboarding: true,
      bypassPermissionsModeAccepted: true,
      theme: "dark",
      customApiKeyResponses: { approved: ["stub-api-key", "test-api-key"], rejected: [] },
      projects: { [home]: { hasTrustDialogAccepted: true } },
      ...extraConfig,
    }),
  )
  return { home, configDir }
}

async function runCli(
  binary: string,
  args: string[],
  env: Record<string, string | undefined>,
  cwd: string,
  withPlugin: boolean,
  timeout = 30000,
) {
  const child = Bun.spawn([binary, ...(withPlugin ? ["--plugin-dir", plugin] : []), ...args], {
    cwd,
    env,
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

function requireDefined<T>(value: T | undefined): T {
  expect(value).toBeDefined()
  if (value === undefined) throw new Error("expected fixture value")
  return value
}

function toolResultText(request: ReturnType<typeof requestBody>, id: string) {
  for (const message of request.messages ?? []) {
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

test("per-model endpoint routes create and count_tokens with separate credentials", async () => {
  const model = "claude-sonnet-4-6"
  for (const [label, binary, withPlugin] of [
    ["stock", stock, false],
    ["patched", patched, true],
  ] as const) {
    const { home, configDir } = setupHome(`endpoint-${label}-`)
    const globalStub = await startClaudeApiStub({ text: "GLOBAL_ENDPOINT" })
    const modelStub = await startClaudeApiStub({ text: "MODEL_ENDPOINT" })
    const env = cleanEnv({
      HOME: home,
      CLAUDE_CONFIG_DIR: configDir,
      ANTHROPIC_API_KEY: "global-key",
      ANTHROPIC_AUTH_TOKEN: "global-token",
      ANTHROPIC_BASE_URL: globalStub.baseUrl,
      ANTHROPIC_MODEL_BASE_URL_claude_sonnet_4_6: modelStub.baseUrl,
      ANTHROPIC_MODEL_API_KEY_claude_sonnet_4_6: "model-key",
      ANTHROPIC_MODEL_AUTH_TOKEN_claude_sonnet_4_6: "model-token",
      CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
      CLAUDE_CODE_SKIP_ONBOARDING: "1",
      DISABLE_PROMPT_CACHING: "1",
    })
    try {
      const created = await runCli(binary, ["--model", model, "--tools", "", "-p", "hello"], env, home, withPlugin)
      expect(created.code, created.err).toBe(0)
      expect(created.out.trim()).toBe(label === "stock" ? "GLOBAL_ENDPOINT" : "MODEL_ENDPOINT")
      if (label === "stock") {
        expect(globalStub.requests.map((request) => `${request.path}${request.query}`)).toEqual([
          "/v1/messages?beta=true",
        ])
        expect(modelStub.requests).toHaveLength(0)
      } else {
        expect(globalStub.requests).toHaveLength(0)
        expect(modelStub.requests.map((request) => `${request.path}${request.query}`)).toEqual([
          "/v1/messages?beta=true",
        ])
        const request = modelStub.requests[0]
        expect(request.headers["x-api-key"]).toBe("model-key")
        expect(request.headers.authorization).toBe("Bearer model-token")
        expect(requestBody(request).model).toBe(model)
      }

      const counted = await runCli(binary, ["--model", model, "--tools", "", "-p", "/context"], env, home, withPlugin)
      expect(counted.code, counted.err).toBe(0)
      const countRequests = modelStub.requests.filter((request) => request.path.endsWith("/messages/count_tokens"))
      const globalCounts = globalStub.requests.filter((request) => request.path.endsWith("/messages/count_tokens"))
      if (label === "stock") {
        expect(globalCounts.length).toBeGreaterThan(0)
        expect(countRequests).toHaveLength(0)
      } else {
        expect(globalCounts).toHaveLength(0)
        expect(countRequests.length).toBeGreaterThan(0)
        for (const request of countRequests) {
          expect(request.headers["x-api-key"]).toBe("model-key")
          expect(request.headers.authorization).toBe("Bearer model-token")
          expect(request.query).toBe("?beta=true")
        }
      }
    } finally {
      globalStub.stop()
      modelStub.stop()
      rmSync(home, { recursive: true, force: true })
    }
  }
}, 60000)

test("logged-out per-model endpoint routes AUTH_TOKEN, API_KEY, and [1m] models while failing unrouted models locally with zero outbound traffic", async () => {
  const { home, configDir } = setupHome("endpoint-logged-out-")
  const tokenStub = await startClaudeApiStub({ text: "LOGGED_OUT_TOKEN_OK" })
  const keyStub = await startClaudeApiStub({ text: "LOGGED_OUT_KEY_OK" })
  const trapStub = await startClaudeApiStub({ text: "UNEXPECTED_TRAP_EGRESS" })

  const baseLoggedOutEnv = cleanEnv({
    HOME: home,
    CLAUDE_CONFIG_DIR: configDir,
    HTTP_PROXY: trapStub.baseUrl,
    HTTPS_PROXY: trapStub.baseUrl,
    NO_PROXY: "127.0.0.1,localhost",
    ANTHROPIC_MODEL_BASE_URL_custom_routed: tokenStub.baseUrl,
    ANTHROPIC_MODEL_AUTH_TOKEN_custom_routed: "logged-out-routed-token",
    ANTHROPIC_MODEL_BASE_URL_key_routed: keyStub.baseUrl,
    ANTHROPIC_MODEL_API_KEY_key_routed: "logged-out-routed-key",
    CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
    CLAUDE_CODE_SKIP_ONBOARDING: "1",
    DISABLE_PROMPT_CACHING: "1",
  })

  try {
    // 1. Stock control fails locally before fetch when logged out
    const stockRun = await runCli(
      stock,
      ["--model", "custom-routed[1m]", "--tools", "", "-p", "hello"],
      baseLoggedOutEnv,
      home,
      false,
    )
    expect(stockRun.code).not.toBe(0)
    expect(`${stockRun.out}\n${stockRun.err}`).toContain("Not logged in")
    expect(tokenStub.requests).toHaveLength(0)

    // 2. Patched routes logged-out AUTH_TOKEN model across create + count_tokens (including [1m] suffix stripping)
    const tokenCreate = await runCli(
      patched,
      ["--model", "custom-routed[1m]", "--tools", "", "-p", "hello"],
      baseLoggedOutEnv,
      home,
      true,
    )
    expect(tokenCreate.code, tokenCreate.err).toBe(0)
    expect(tokenCreate.out.trim()).toBe("LOGGED_OUT_TOKEN_OK")
    expect(tokenStub.requests).toHaveLength(1)
    expect(`${tokenStub.requests[0].path}${tokenStub.requests[0].query}`).toBe("/v1/messages?beta=true")
    expect(tokenStub.requests[0].headers.authorization).toBe("Bearer logged-out-routed-token")
    expect(tokenStub.requests[0].headers["x-api-key"]).toBeUndefined()
    expect(requestBody(tokenStub.requests[0]).model).toBe("custom-routed")

    const tokenCount = await runCli(
      patched,
      ["--model", "custom-routed[1m]", "--tools", "", "-p", "/context"],
      baseLoggedOutEnv,
      home,
      true,
    )
    expect(tokenCount.code, tokenCount.err).toBe(0)
    const tokenCountReqs = tokenStub.requests.filter((r) => r.path.endsWith("/messages/count_tokens"))
    expect(tokenCountReqs.length).toBeGreaterThan(0)
    for (const req of tokenCountReqs) {
      expect(req.headers.authorization).toBe("Bearer logged-out-routed-token")
      expect(req.query).toBe("?beta=true")
    }

    // 3. Patched routes logged-out API_KEY model across create + count_tokens
    const keyCreate = await runCli(
      patched,
      ["--model", "key-routed", "--tools", "", "-p", "hello"],
      baseLoggedOutEnv,
      home,
      true,
    )
    expect(keyCreate.code, keyCreate.err).toBe(0)
    expect(keyCreate.out.trim()).toBe("LOGGED_OUT_KEY_OK")
    expect(keyStub.requests).toHaveLength(1)
    expect(keyStub.requests[0].headers["x-api-key"]).toBe("logged-out-routed-key")
    expect(keyStub.requests[0].headers.authorization).toBeUndefined()

    const keyCount = await runCli(
      patched,
      ["--model", "key-routed", "--tools", "", "-p", "/context"],
      baseLoggedOutEnv,
      home,
      true,
    )
    expect(keyCount.code, keyCount.err).toBe(0)
    expect(keyStub.requests.some((r) => r.path.endsWith("/messages/count_tokens"))).toBe(true)
    expect(trapStub.requests).toHaveLength(0)

    // 4. Negative/privacy control: unrouted first-party Claude model still fails locally in validateHeaders() with 0 outbound requests
    const tokenCountBefore = tokenStub.requests.length
    const keyCountBefore = keyStub.requests.length
    const unroutedEnv = {
      ...baseLoggedOutEnv,
      NO_PROXY: "",
    }
    const unroutedRun = await runCli(
      patched,
      ["--model", "claude-sonnet-4-6", "--tools", "", "-p", "hello"],
      unroutedEnv,
      home,
      true,
    )
    expect(unroutedRun.code).not.toBe(0)
    expect(`${unroutedRun.out}\n${unroutedRun.err}`).toContain("Not logged in")
    expect(trapStub.requests).toHaveLength(0)
    expect(tokenStub.requests).toHaveLength(tokenCountBefore)
    expect(keyStub.requests).toHaveLength(keyCountBefore)

    // 5. Cross-endpoint credential isolation: global API_KEY / AUTH_TOKEN must be tombstoned when per-model sets only the opposite credential
    const mixedGlobalEnv = {
      ...baseLoggedOutEnv,
      ANTHROPIC_API_KEY: "global-first-party-key",
      ANTHROPIC_AUTH_TOKEN: "global-first-party-bearer",
      ANTHROPIC_BASE_URL: trapStub.baseUrl,
    }
    const bearerIsolated = await runCli(
      patched,
      ["--model", "custom-routed", "--tools", "", "-p", "hello"],
      mixedGlobalEnv,
      home,
      true,
    )
    expect(bearerIsolated.code, bearerIsolated.err).toBe(0)
    const bearerIsolatedReq = tokenStub.requests[tokenCountBefore]
    expect(bearerIsolatedReq?.headers.authorization).toBe("Bearer logged-out-routed-token")
    expect(bearerIsolatedReq?.headers["x-api-key"]).toBeUndefined()

    const keyIsolated = await runCli(
      patched,
      ["--model", "key-routed", "--tools", "", "-p", "hello"],
      mixedGlobalEnv,
      home,
      true,
    )
    expect(keyIsolated.code, keyIsolated.err).toBe(0)
    const keyIsolatedReq = keyStub.requests[keyCountBefore]
    expect(keyIsolatedReq?.headers["x-api-key"]).toBe("logged-out-routed-key")
    expect(keyIsolatedReq?.headers.authorization).toBeUndefined()
    expect(trapStub.requests).toHaveLength(0)
  } finally {
    tokenStub.stop()
    keyStub.stop()
    trapStub.stop()
    rmSync(home, { recursive: true, force: true })
  }
}, 60000)

test("per-model context window follows a custom model", async () => {
  for (const [label, binary, withPlugin, expected] of [
    ["stock", stock, false, "/ 1m "],
    ["patched", patched, true, "/ 163.8k "],
  ] as const) {
    const { home, configDir } = setupHome(`context-${label}-`)
    const stub = await startClaudeApiStub({ text: "CONTEXT_DONE" })
    const env = cleanEnv({
      HOME: home,
      CLAUDE_CONFIG_DIR: configDir,
      ANTHROPIC_API_KEY: "stub-api-key",
      ANTHROPIC_BASE_URL: stub.baseUrl,
      CLAUDE_CODE_MAX_CONTEXT_TOKENS_my_custom: "163840",
      CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
      CLAUDE_CODE_SKIP_ONBOARDING: "1",
      DISABLE_PROMPT_CACHING: "1",
    })
    try {
      const result = await runCli(
        binary,
        ["--model", "my-custom", "--tools", "", "-p", "/context"],
        env,
        home,
        withPlugin,
      )
      expect(result.code, result.err).toBe(0)
      expect(result.out).toContain(expected)
    } finally {
      stub.stop()
      rmSync(home, { recursive: true, force: true })
    }
  }
}, 45000)

test("custom endpoints strip signed thinking on resume while first-party endpoints preserve it", async () => {
  const model = "claude-sonnet-4-6"
  for (const [label, binary, withPlugin, firstParty, expectBlocks] of [
    ["stock-custom", stock, false, false, true],
    ["patched-custom", patched, true, false, false],
    ["patched-firstparty", patched, true, true, true],
  ] as const) {
    const { home, configDir } = setupHome(`signature-${label}-`)
    const projectDir = join(configDir, "projects", "routing-signature-project")
    mkdirSync(projectDir, { recursive: true })
    const sessionId = "11111111-1111-4111-8111-111111111111"
    const lines = [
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
          model,
          content: [
            { type: "thinking", thinking: "private reasoning", signature: "stale-signature" },
            { type: "redacted_thinking", data: "stale-redacted" },
            { type: "text", text: "hello back" },
          ],
          stop_reason: null,
          stop_sequence: null,
          usage: { input_tokens: 1, output_tokens: 1 },
        },
      },
    ]
    writeFileSync(join(projectDir, `${sessionId}.jsonl`), `${lines.map((line) => JSON.stringify(line)).join("\n")}\n`)
    const stub = await startClaudeApiStub({ text: "SIGNATURE_DONE" })
    const env = cleanEnv({
      HOME: home,
      CLAUDE_CONFIG_DIR: configDir,
      CLAUDE_CODE_PROJECT_DIR_NAME: "routing-signature-project",
      ANTHROPIC_API_KEY: "test-api-key",
      ANTHROPIC_BASE_URL: stub.baseUrl,
      CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
      CLAUDE_CODE_SKIP_ONBOARDING: "1",
      DISABLE_PROMPT_CACHING: "1",
      ...(firstParty ? { _CLAUDE_CODE_ASSUME_FIRST_PARTY_BASE_URL: "1" } : {}),
    })
    try {
      const result = await runCli(
        binary,
        [
          "--print",
          "--model",
          model,
          "--max-turns",
          "1",
          "--no-session-persistence",
          "--resume",
          sessionId,
          "continue",
        ],
        env,
        home,
        withPlugin,
      )
      expect(result.code, result.err).toBe(0)
      const request = requireDefined(stub.requests.find((candidate) => candidate.path.endsWith("/messages")))
      const raw = JSON.stringify(requestBody(request).messages ?? [])
      expect(raw.includes("stale-signature")).toBe(expectBlocks)
      expect(raw.includes("stale-redacted")).toBe(expectBlocks)
      expect(raw.includes("hello back")).toBe(true)
    } finally {
      stub.stop()
      rmSync(home, { recursive: true, force: true })
    }
  }
}, 60000)

const MAIN_MODEL = "opencode-go/deepseek-v4.1-flash"
const SEARCH_DONE = "WEB_SEARCH_DONE"
const SEARCH_TOOL_ID = "toolu_search_fixture"
const SEARCH_URL = "https://example.test/web-search-fixture"

function searchReply(request: Parameters<typeof respond>[0], content: Record<string, unknown>[]) {
  const body = requestBody(request)
  const message = {
    id: "msg_search_fixture",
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
  return new Response(frames.map(([event, data]) => `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`).join(""), {
    headers: { "content-type": "text/event-stream" },
  })
}

async function runWebSearch(binary: string, withPlugin: boolean, override: string | undefined, label: string) {
  const { home, configDir } = setupHome(`websearch-${label}-`, {
    cachedGrowthBookFeatures: { tengu_plum_vx3: false },
  })
  const searches: ReturnType<typeof requestBody>[] = []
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
        searches.push(body)
        return searchReply(request, [
          {
            type: "server_tool_use",
            id: "srvtoolu_search_fixture",
            name: "web_search",
            input: { query: "search-model-fixture" },
          },
          {
            type: "web_search_tool_result",
            tool_use_id: "srvtoolu_search_fixture",
            content: [
              {
                type: "web_search_result",
                url: SEARCH_URL,
                title: "Local search fixture",
                encrypted_content: "local-fixture",
                page_age: "today",
              },
            ],
          },
          { type: "text", text: "Local search fixture found a result." },
        ])
      }
      const main =
        Array.isArray(body.tools) && (body.tools as Record<string, unknown>[]).some((tool) => tool.name === "WebSearch")
      if (main && request.rawBody.includes(SEARCH_TOOL_ID)) {
        mains.push(body)
        return respond(request, [{ type: "text", text: SEARCH_DONE }])
      }
      if (main && request.rawBody.includes("search-model-fixture")) {
        mains.push(body)
        return respond(
          request,
          [{ type: "tool_use", id: SEARCH_TOOL_ID, name: "WebSearch", input: { query: "search-model-fixture" } }],
          "tool_use",
        )
      }
      return respond(request, [{ type: "text", text: "Local fixture" }])
    },
  })
  const env = cleanEnv({
    HOME: home,
    CLAUDE_CONFIG_DIR: configDir,
    ANTHROPIC_API_KEY: "stub-api-key",
    ANTHROPIC_BASE_URL: stub.baseUrl,
    ANTHROPIC_SMALL_FAST_MODEL: "linux-small-fast-fixture",
    ANTHROPIC_DEFAULT_SONNET_MODEL: "gpt-6.1-sol",
    CLAUDE_CODE_MAX_CONTEXT_TOKENS: "200000",
    CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
    CLAUDE_CODE_SKIP_ONBOARDING: "1",
    DISABLE_TELEMETRY: "1",
    ENABLE_TOOL_SEARCH: "false",
    ...(override === undefined ? {} : { CLAUDE_CODE_WEB_SEARCH_MODEL: override }),
  })
  try {
    const result = await runCli(
      binary,
      ["--model", MAIN_MODEL, "--tools", "WebSearch", "--allowedTools", "WebSearch", "--print", "search-model-fixture"],
      env,
      home,
      withPlugin,
      35000,
    )
    expect(result.code, result.err).toBe(0)
    expect(result.out).toContain(SEARCH_DONE)
    expect(searches).toHaveLength(1)
    expect(mains).toHaveLength(2)
    for (const body of mains) expect(body.model).toBe(MAIN_MODEL)
    return searches[0]?.model
  } finally {
    stub.stop()
    rmSync(home, { recursive: true, force: true })
  }
}

test("WebSearch uses the independent model only with the reviewed override", async () => {
  expect(await runWebSearch(stock, false, undefined, "stock-unset")).toBe(MAIN_MODEL)
  expect(await runWebSearch(stock, false, "gpt-6-luna", "stock-explicit")).toBe("gpt-6-luna")
  expect(await runWebSearch(stock, false, "sonnet[1m]", "stock-alias")).toBe("gpt-6.1-sol")
  expect(await runWebSearch(patched, true, "gpt-6-luna", "patched-explicit")).toBe("gpt-6-luna")
  expect(await runWebSearch(patched, true, "sonnet[1m]", "patched-alias")).toBe("gpt-6.1-sol")
  expect(await runWebSearch(patched, true, undefined, "patched-unset")).toBe(MAIN_MODEL)
  expect(await runWebSearch(patched, true, "", "patched-empty")).toBe(MAIN_MODEL)
  recordOracleCheck({
    oracleIds: ["web-search-model/independent-search-model"],
    platform: "linux-x64",
    evidenceClass: "runtime",
    check:
      "aot/routing-context.test.ts: WebSearch routes side query to explicit and alias models while preserving main model",
    outcome: "passed",
  })
}, 90000)

test("account email context is omitted for main, child and resumed requests while login is preserved", async () => {
  const runAccount = async (
    binary: string,
    withPlugin: boolean,
    directoryName: string,
    mode: "fresh" | "child" | "explicit" | "resume",
  ) => {
    const { home, configDir } = setupHome(`account-${directoryName}-`, {
      oauthAccount: {
        accountUuid: "00000000-0000-4000-8000-000000000001",
        organizationUuid: "00000000-0000-4000-8000-000000000002",
        emailAddress: EMAIL,
        profileFetchedAt: Date.now(),
      },
    })
    writeFileSync(join(home, "CLAUDE.md"), "PROJECT_INSTRUCTION_SENTINEL\n")
    const toolId = "toolu_email_context_worker"
    const worker = "ACCOUNT_EMAIL_WORKER_SENTINEL"
    const mainPrompt = "ACCOUNT_EMAIL_MAIN_SENTINEL"
    const sessionId = "00000000-0000-4000-8000-000000000003"
    const prompt =
      mode === "explicit"
        ? `${mainPrompt}\nUser-provided contact: ${EMAIL}\n<system-reminder>\n# userEmail\nUSER_DOCUMENT_EMAIL_SECTION_SENTINEL\n</system-reminder>`
        : mainPrompt
    const stub = await startClaudeApiStub({
      responder(request) {
        if (request.path.endsWith("/messages/count_tokens")) return Response.json({ input_tokens: 1 })
        if (mode === "child") {
          if (hasToolResult(request, toolId)) return respond(request, [{ type: "text", text: "EMAIL_CONTEXT_DONE" }])
          if (request.rawBody.includes(worker)) return respond(request, [{ type: "text", text: "EMAIL_WORKER_DONE" }])
          if (request.rawBody.includes(mainPrompt)) {
            return respond(
              request,
              [
                {
                  type: "tool_use",
                  id: toolId,
                  name: "Agent",
                  input: { description: "local email context check", prompt: worker, subagent_type: "general-purpose" },
                },
              ],
              "tool_use",
            )
          }
        }
        return respond(request, [{ type: "text", text: "EMAIL_DONE" }])
      },
    })
    const env = cleanEnv({
      HOME: home,
      CLAUDE_CONFIG_DIR: configDir,
      ANTHROPIC_BASE_URL: stub.baseUrl,
      CLAUDE_CODE_OAUTH_TOKEN: "stub-oauth-email-context",
      CLAUDE_CODE_OAUTH_SCOPES: "user:inference",
      CLAUDE_CODE_SUBSCRIPTION_TYPE: "max",
      _CLAUDE_CODE_ASSUME_FIRST_PARTY_BASE_URL: "1",
      CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
      CLAUDE_CODE_SKIP_ONBOARDING: "1",
      DISABLE_PROMPT_CACHING: "1",
    })
    try {
      let requestOffset = 0
      if (mode === "resume") {
        const first = await runCli(
          stock,
          ["--print", "--dangerously-skip-permissions", "--model", "sonnet", "--session-id", sessionId, mainPrompt],
          env,
          home,
          false,
        )
        expect(first.code, first.err).toBe(0)
        requestOffset = stub.requests.length
      }
      const args =
        mode === "resume"
          ? ["--print", "--dangerously-skip-permissions", "--model", "sonnet", "--resume", sessionId, "continue"]
          : [
              "--print",
              "--dangerously-skip-permissions",
              "--model",
              "sonnet",
              ...(mode === "fresh" || mode === "explicit" || mode === "child" ? ["--session-id", sessionId] : []),
              prompt,
            ]
      const result = await runCli(binary, args, env, home, withPlugin, 35000)
      expect(result.code, result.err).toBe(0)
      const requests = stub.requests.slice(requestOffset).filter((request) => request.path.endsWith("/messages"))
      const raw = requests.map((request) => request.rawBody).join("\n")
      if (mode === "explicit") {
        expect(raw).toContain(`User-provided contact: ${EMAIL}`)
        expect(raw).toContain("USER_DOCUMENT_EMAIL_SECTION_SENTINEL")
        if (withPlugin) expect(raw).not.toContain("The user's email address is")
        else expect(raw).toContain("The user's email address is")
      } else if (withPlugin) {
        expect(raw).not.toContain(EMAIL)
        expect(raw).not.toContain("# userEmail")
        expect(raw).not.toContain("The user's email address is")
      } else {
        expect(raw).toContain(EMAIL)
        expect(raw).toContain("# userEmail")
        expect(raw).toContain("The user's email address is")
      }
      if (mode !== "resume") {
        expect(raw).toContain("PROJECT_INSTRUCTION_SENTINEL")
        expect(requests.some((request) => request.headers.authorization === "Bearer stub-oauth-email-context")).toBe(
          true,
        )
      }
      if (mode === "child") {
        expect(raw).toContain(worker)
      }
      const account = JSON.parse(readFileSync(join(configDir, ".claude.json"), "utf8")).oauthAccount
      expect(account.emailAddress).toBe(EMAIL)
      return raw
    } finally {
      stub.stop()
      rmSync(home, { recursive: true, force: true })
    }
  }
  for (const mode of ["fresh", "child", "explicit", "resume"] as const) {
    await runAccount(stock, false, `stock-${mode}`, mode)
    await runAccount(patched, true, `patched-${mode}`, mode)
  }
  recordOracleCheck({
    oracleIds: ["account-email-context/no-model-context-email"],
    platform: "linux-x64",
    evidenceClass: "runtime",
    check:
      "aot/routing-context.test.ts: account-email-context omits core userEmail across fresh, child, explicit, and resumed turns while preserving login",
    outcome: "passed",
  })
}, 120000)

test("local prompt deletion preserves local precedence and establishes local admission when absent", async () => {
  for (const [label, binary, withPlugin] of [
    ["stock", stock, false],
    ["patched", patched, true],
  ] as const) {
    const { home, configDir } = setupHome(`ablation-${label}-`)
    const stub = await startClaudeApiStub({ text: "ABLATION_DONE" })
    const env = cleanEnv({
      HOME: home,
      CLAUDE_CONFIG_DIR: configDir,
      ANTHROPIC_API_KEY: "stub-api-key",
      ANTHROPIC_BASE_URL: stub.baseUrl,
      CLAUDE_CODE_REMOVE_PROMPT_STRINGS: '["short and concise"]',
      CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
      CLAUDE_CODE_SKIP_ONBOARDING: "1",
      DISABLE_PROMPT_CACHING: "1",
    })
    try {
      const result = await runCli(
        binary,
        ["--model", "claude-sonnet-4-6", "--tools", "", "-p", "hello"],
        env,
        home,
        withPlugin,
      )
      expect(result.code, result.err).toBe(0)
      const request = requireDefined(stub.requests.find((candidate) => candidate.path.endsWith("/messages")))
      expect(request.rawBody).not.toContain("short and concise")
      expect(request.rawBody).toContain("Only use emojis")
    } finally {
      stub.stop()
      rmSync(home, { recursive: true, force: true })
    }
  }

  const { home, configDir } = setupHome("ablation-env-")
  const toolId = "toolu_ablation_env"
  const stub = await startClaudeApiStub({
    responder(request) {
      if (request.path.endsWith("/messages/count_tokens")) return Response.json({ input_tokens: 1 })
      const body = requestBody(request)
      if (hasToolResult(request, toolId)) return respond(request, [{ type: "text", text: "ABLATION_ENV_DONE" }])
      if (Array.isArray(body.tools) && (body.tools as Record<string, unknown>[]).some((tool) => tool.name === "Bash")) {
        return respond(
          request,
          [
            {
              type: "tool_use",
              id: toolId,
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
  const env = cleanEnv({
    HOME: home,
    CLAUDE_CONFIG_DIR: configDir,
    ANTHROPIC_API_KEY: "stub-api-key",
    ANTHROPIC_BASE_URL: stub.baseUrl,
    CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
    CLAUDE_CODE_SKIP_ONBOARDING: "1",
    DISABLE_PROMPT_CACHING: "1",
  })
  try {
    const result = await runCli(
      patched,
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
      env,
      home,
      true,
      35000,
    )
    expect(result.code, result.err).toBe(0)
    const resultRequest = requireDefined(
      stub.requests.find(
        (request) => request.path.endsWith("/messages") && toolResultText(requestBody(request), toolId) !== null,
      ),
    )
    expect(toolResultText(requestBody(resultRequest), toolId)?.startsWith("[]")).toBe(true)
  } finally {
    stub.stop()
    rmSync(home, { recursive: true, force: true })
  }
  recordOracleCheck({
    oracleIds: ["local-prompt-ablation/local-source-admission"],
    platform: "linux-x64",
    evidenceClass: "runtime",
    check:
      "aot/routing-context.test.ts: local-prompt-ablation preserves CLAUDE_CODE_REMOVE_PROMPT_STRINGS deletion and establishes [] local admission when unset",
    outcome: "passed",
  })
}, 90000)

test("resume restores 1M context from a configured default alias and respects the disable switch", async () => {
  const runResume = async (binary: string, withPlugin: boolean, label: string, extra: Record<string, string> = {}) => {
    const { home, configDir } = setupHome(`resume1m-${label}-`)
    const sessionId = "11111111-1111-4111-8111-111111111111"
    const projectDir = join(configDir, "projects", "routing-resume-project")
    mkdirSync(projectDir, { recursive: true })
    const lines = [
      {
        type: "user",
        uuid: "22222222-2222-4222-8222-222222222222",
        parentUuid: null,
        sessionId,
        timestamp: "2026-09-24T00:00:00.000Z",
        message: { role: "user", content: "previous prompt" },
      },
      {
        type: "assistant",
        uuid: "33333333-3333-4333-8333-333333333333",
        parentUuid: "22222222-2222-4222-8222-222222222222",
        sessionId,
        timestamp: "2026-09-24T00:00:01.000Z",
        requestId: "req_previous",
        message: {
          id: "msg_previous",
          type: "message",
          role: "assistant",
          model: "claude-opus-4-6",
          content: [{ type: "text", text: "previous response" }],
          stop_reason: "end_turn",
          stop_sequence: null,
          usage: { input_tokens: 1, output_tokens: 1 },
        },
      },
    ]
    writeFileSync(join(projectDir, `${sessionId}.jsonl`), `${lines.map((line) => JSON.stringify(line)).join("\n")}\n`)
    const stub = await startClaudeApiStub({ text: "RESUME_DONE" })
    const env = cleanEnv({
      HOME: home,
      CLAUDE_CONFIG_DIR: configDir,
      CLAUDE_CODE_PROJECT_DIR_NAME: "routing-resume-project",
      ANTHROPIC_API_KEY: "test-api-key",
      ANTHROPIC_BASE_URL: stub.baseUrl,
      ANTHROPIC_DEFAULT_OPUS_MODEL: "claude-opus-4-6[1m]",
      CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
      CLAUDE_CODE_SKIP_ONBOARDING: "1",
      DISABLE_PROMPT_CACHING: "1",
      ...extra,
    })
    try {
      const result = await runCli(
        binary,
        ["--print", "--max-turns", "1", "--no-session-persistence", "--resume", sessionId, "continue"],
        env,
        home,
        withPlugin,
      )
      expect(result.code, result.err).toBe(0)
      const request = requireDefined(stub.requests.find((candidate) => candidate.path.endsWith("/messages")))
      const beta = String(request.headers["anthropic-beta"] ?? "")
      return { model: requestBody(request).model, has1m: beta.includes("context-1m-2025-08-07") }
    } finally {
      stub.stop()
      rmSync(home, { recursive: true, force: true })
    }
  }
  const stockDefault = await runResume(stock, false, "stock-default")
  const patchedDefault = await runResume(patched, true, "patched-default")
  expect(stockDefault.model).toBe("claude-opus-4-6")
  expect(stockDefault.has1m).toBe(true)
  expect(patchedDefault).toEqual(stockDefault)
  const stockAnthropicModel = await runResume(stock, false, "stock-anthropic-model", {
    ANTHROPIC_MODEL: "claude-opus-4-6",
  })
  const patchedAnthropicModel = await runResume(patched, true, "patched-anthropic-model", {
    ANTHROPIC_MODEL: "claude-opus-4-6",
  })
  expect(stockAnthropicModel.has1m).toBe(false)
  expect(patchedAnthropicModel.has1m).toBe(true)
  const disabled = await runResume(patched, true, "patched-disabled", {
    ANTHROPIC_MODEL: "claude-opus-4-6",
    CLAUDE_CODE_DISABLE_1M_CONTEXT: "1",
  })
  expect(disabled.has1m).toBe(false)
}, 75000)

test("stock and patched both load native built-in AGENTS instructions in parent-to-child order", async () => {
  for (const [label, binary, withPlugin] of [
    ["stock", stock, false],
    ["patched", patched, true],
  ] as const) {
    const { home, configDir } = setupHome(`agents-${label}-`)
    const project = join(home, "workspace")
    const childDir = join(project, "src", "feature")
    mkdirSync(childDir, { recursive: true })
    writeFileSync(join(home, "AGENTS.md"), "PARENT_AGENTS_SENTINEL\n")
    writeFileSync(join(project, "AGENTS.md"), "PROJECT_AGENTS_SENTINEL\n")
    writeFileSync(join(childDir, "AGENTS.md"), "CHILD_AGENTS_SENTINEL\n")
    const stub = await startClaudeApiStub({ text: "AGENTS_DONE" })
    const env = cleanEnv({
      HOME: home,
      CLAUDE_CONFIG_DIR: configDir,
      ANTHROPIC_API_KEY: "stub-api-key",
      ANTHROPIC_BASE_URL: stub.baseUrl,
      CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
      CLAUDE_CODE_SKIP_ONBOARDING: "1",
      DISABLE_PROMPT_CACHING: "1",
    })
    try {
      const result = await runCli(
        binary,
        ["--model", "claude-sonnet-4-6", "--tools", "", "-p", "List labels"],
        env,
        childDir,
        withPlugin,
      )
      expect(result.code, result.err).toBe(0)
      const request = requireDefined(stub.requests.find((candidate) => candidate.path.endsWith("/messages")))
      const raw = request.rawBody
      const positions = ["PARENT_AGENTS_SENTINEL", "PROJECT_AGENTS_SENTINEL", "CHILD_AGENTS_SENTINEL"].map((marker) =>
        raw.indexOf(marker),
      )
      const [parentPosition, projectPosition, childPosition] = positions.map(requireDefined)
      expect(parentPosition).toBeGreaterThanOrEqual(0)
      expect(projectPosition).toBeGreaterThanOrEqual(0)
      expect(childPosition).toBeGreaterThanOrEqual(0)
      expect(parentPosition).toBeLessThan(projectPosition)
      expect(projectPosition).toBeLessThan(childPosition)
    } finally {
      stub.stop()
      rmSync(home, { recursive: true, force: true })
    }
  }
}, 45000)

test("the removed native unchanged Read branch is absent from stock and patched binaries", async () => {
  const contains = async (path: string, needle: string) => {
    const stream = Bun.file(path).stream()
    const overlap = needle.length - 1
    let tail = ""
    for await (const chunk of stream) {
      const text = tail + Buffer.from(chunk).toString("latin1")
      if (text.includes(needle)) return true
      tail = text.slice(-overlap)
    }
    return false
  }
  for (const needle of ["file_unchanged", "Unchanged since last read"]) {
    expect(await contains(stock, needle)).toBe(false)
    expect(await contains(patched, needle)).toBe(false)
  }
}, 30000)

test("custom-endpoint and context sanitization helpers handle header shapes, body fields, and path boundaries", async () => {
  const sigModUrl = pathToFileURL(resolve(root, "runtime/aot/mods/hooks/signature-block-custom-endpoint.js")).href
  const emailModUrl = pathToFileURL(resolve(root, "runtime/aot/mods/hooks/account-email-context.js")).href

  type FetchEvent = { url: string; init?: { headers?: unknown; body?: string } }
  type NextFn = ((ev: FetchEvent) => Promise<FetchEvent>) & { origin?: { plugin?: string } }
  type FetchHandler = (
    ctx: { process?: { run?: (cmd: string[]) => Promise<{ exitCode: number; stdout: string }> } },
    ev: FetchEvent,
    next: NextFn,
  ) => Promise<FetchEvent>
  type ReminderSettings = { suppressGitStatus?: boolean; homePrefixes?: string[] }
  type RegisterEmailHook = (event: string, filterOrFn: unknown, maybeFn?: unknown) => void

  const sigMod = (await import(sigModUrl)) as {
    register: (
      on: (event: string, filter: { url: RegExp }, fn: FetchHandler) => void,
      options?: Record<string, unknown>,
    ) => void
    sanitizeCustomEndpointHeaders: (headers: unknown) => unknown
    sanitizeCustomEndpointBody: (body: Record<string, unknown>) => Record<string, unknown>
  }
  const emailMod = (await import(emailModUrl)) as {
    register: (on: RegisterEmailHook, options?: Record<string, unknown>) => void
    buildHostHomePrefixes: (env: Record<string, string>) => string[]
    redactHostPathsInText: (text: string, prefixes: string[]) => string
    sanitizeCoreReminderText: (text: string, settings: ReminderSettings) => string
    sanitizeReplayedBody: (body: Record<string, unknown>, settings: ReminderSettings) => Record<string, unknown>
  }

  // 1. Headers instance, tuple array, and plain object sanitization
  const rawHeaders = new Headers([
    ["Authorization", "Bearer gw-secret"],
    ["X-Api-Key", "gw-api-key"],
    ["X-Claude-Code-Session-Id", "sess-123"],
    ["X-Stainless-OS", "Linux"],
    ["X-Stainless-Arch", "x64"],
    ["X-Stainless-Helper-Method", "stream"],
    ["X-Claude-Code-Sandy-Plover", "[]"],
    ["X-Claude-1P-Request-Class", "main"],
    ["X-Claude-Code-Request-Class", "main"],
    ["X-Claude-Code-Prompt-Id", "prompt-1"],
    ["X-Client-Request-Id", "req-1"],
    ["X-Gateway-Custom", "keep-custom"],
    ["Content-Type", "application/json"],
  ])
  const sanitizedHeadersObj = sigMod.sanitizeCustomEndpointHeaders(rawHeaders)
  expect(sanitizedHeadersObj instanceof Headers).toBe(true)
  const asHeaders = sanitizedHeadersObj as Headers
  expect(asHeaders.get("authorization")).toBe("Bearer gw-secret")
  expect(asHeaders.get("x-api-key")).toBe("gw-api-key")
  expect(asHeaders.get("x-gateway-custom")).toBe("keep-custom")
  expect(asHeaders.get("content-type")).toBe("application/json")
  expect(asHeaders.get("x-claude-code-session-id")).toBeNull()
  expect(asHeaders.get("x-stainless-os")).toBeNull()
  expect(asHeaders.get("x-stainless-helper-method")).toBeNull()
  expect(asHeaders.get("x-claude-code-sandy-plover")).toBeNull()
  expect(asHeaders.get("x-claude-1p-request-class")).toBeNull()
  expect(asHeaders.get("x-claude-code-request-class")).toBeNull()
  expect(asHeaders.get("x-claude-code-prompt-id")).toBeNull()
  expect(asHeaders.get("x-client-request-id")).toBeNull()
  // Unchanged Headers returns identical reference
  expect(sigMod.sanitizeCustomEndpointHeaders(asHeaders)).toBe(asHeaders)

  const tupleHeaders: [string, string][] = [
    ["X-API-Key", "k1"],
    ["X-Stainless-Runtime", "bun"],
    ["X-Claude-Code-Session-ID", "s1"],
    ["X-Custom-Multi", "v1"],
    ["X-Custom-Multi", "v2"],
  ]
  expect(sigMod.sanitizeCustomEndpointHeaders(tupleHeaders)).toEqual([
    ["X-API-Key", "k1"],
    ["X-Custom-Multi", "v1"],
    ["X-Custom-Multi", "v2"],
  ])

  const recordHeaders = {
    "x-api-key": "k2",
    "X-Stainless-Package-Version": "0.80.0",
    "x-claude-code-session-id": "s2",
    "x-client-request-id": "c2",
    "anthropic-version": "2023-06-01",
  }
  expect(sigMod.sanitizeCustomEndpointHeaders(recordHeaders)).toEqual({
    "x-api-key": "k2",
    "anthropic-version": "2023-06-01",
  })

  // 2. Body sanitization: sibling metadata keys, diagnostics, standalone/prefix/only billing header
  const preservedSiblingMeta = sigMod.sanitizeCustomEndpointBody({
    model: "custom",
    metadata: { user_id: '{"device_id":"d"}', tenant_tag: "keep-tag" },
    diagnostics: { previous_message_id: "msg_prev" },
    system: [
      { type: "text", text: "x-anthropic-billing-header: cc_version=2.1.358; cc_entrypoint=cli; cch=12345;" },
      { type: "text", text: "Real system prompt" },
    ],
    messages: [{ role: "user", content: "hi" }],
  })
  expect(preservedSiblingMeta.metadata).toEqual({ tenant_tag: "keep-tag" })
  expect("diagnostics" in preservedSiblingMeta).toBe(false)
  expect(preservedSiblingMeta.system).toEqual([{ type: "text", text: "Real system prompt" }])

  const omittedEmptySystemAndMeta = sigMod.sanitizeCustomEndpointBody({
    model: "custom",
    metadata: { user_id: '{"device_id":"d"}' },
    system: [{ type: "text", text: "x-anthropic-billing-header: cc_version=2.1.358; cc_entrypoint=cli;" }],
    messages: [{ role: "user", content: "hi" }],
  })
  expect("metadata" in omittedEmptySystemAndMeta).toBe(false)
  expect("system" in omittedEmptySystemAndMeta).toBe(false)

  const prefixStringSystem = sigMod.sanitizeCustomEndpointBody({
    model: "custom",
    system: "x-anthropic-billing-header: cc_version=2.1.358; cc_entrypoint=cli;\n\nRetained string prompt",
    messages: [{ role: "user", content: "hi" }],
  })
  expect(prefixStringSystem.system).toBe("Retained string prompt")

  // 3. Managed 1P cloud providers and fail-safe env error leave requests 100% untouched
  let fetchHandler: FetchHandler | null = null
  sigMod.register((_ev, _filter, fn) => {
    fetchHandler = fn
  })
  if (!fetchHandler) throw new Error("expected signature-block-custom-endpoint handler")
  const runSigHandler: FetchHandler = fetchHandler
  const next: NextFn = Object.assign(async (ev: FetchEvent) => ev, { origin: { plugin: "engine" } })
  const originalEvent: FetchEvent = {
    url: "https://foundry.example.azure.com/anthropic/v1/messages?beta=true",
    init: {
      headers: { "x-claude-code-session-id": "keep-1p-cloud", "x-stainless-os": "Linux" },
      body: JSON.stringify({
        model: "claude-sonnet-4-6",
        metadata: { user_id: '{"device_id":"d1"}' },
        diagnostics: { previous_message_id: "m1" },
        system: [{ type: "text", text: "x-anthropic-billing-header: cc_version=2.1.358;" }],
        messages: [
          {
            role: "assistant",
            content: [{ type: "thinking", thinking: "t", signature: "keep-cloud-sig" }],
          },
        ],
      }),
    },
  }
  for (const cloudKey of [
    "CLAUDE_CODE_USE_BEDROCK",
    "CLAUDE_CODE_USE_VERTEX",
    "CLAUDE_CODE_USE_FOUNDRY",
    "CLAUDE_CODE_USE_ANTHROPIC_AWS",
    "CLAUDE_CODE_USE_ANTHROPIC_GOOGLE_CLOUD",
    "CLAUDE_CODE_USE_MANTLE",
  ]) {
    const res = await runSigHandler(
      {
        process: {
          async run() {
            return { exitCode: 0, stdout: `${cloudKey}=1` }
          },
        },
      },
      originalEvent,
      next,
    )
    expect(res).toBe(originalEvent)
  }
  const runWithFlag = (flag: string) =>
    runSigHandler({ process: { run: async () => ({ exitCode: 0, stdout: flag }) } }, originalEvent, next)
  for (const value of ["off", "no", " FALSE ", " 0 ", "unexpected"]) {
    for (const key of [
      "CLAUDE_CODE_USE_BEDROCK",
      "_CLAUDE_CODE_ASSUME_FIRST_PARTY_BASE_URL",
      "CLAUDE_CODE_CUSTOM_ENDPOINT_KEEP_TELEMETRY",
    ]) {
      const result = await runWithFlag(`${key}=${value}`)
      expect(result.init?.headers).toEqual({})
      expect(result.init?.body).not.toContain("user_id")
      expect(result.init?.body).not.toContain("keep-cloud-sig")
    }
  }
  for (const value of ["1", " true ", "YES", " On "]) {
    expect(await runWithFlag(`CLAUDE_CODE_USE_BEDROCK=${value}`)).toBe(originalEvent)
    const result = await runWithFlag(`CLAUDE_CODE_CUSTOM_ENDPOINT_KEEP_TELEMETRY=${value}`)
    expect(result.init?.headers).toBe(originalEvent.init?.headers)
    expect(result.init?.body).not.toContain("keep-cloud-sig")
  }
  // Fail-safe when $.process.run throws
  const failSafeRes = await runSigHandler(
    {
      process: {
        async run() {
          throw new Error("sandbox error")
        },
      },
    },
    originalEvent,
    next,
  )
  expect(failSafeRes).toBe(originalEvent)

  // 4. Context path-boundary safety and text/value/content block redaction + empty core reminder removal
  const prefixes = emailMod.buildHostHomePrefixes({ HOME: "/var/home/al", USER: "al", LOGNAME: "x" })
  expect(prefixes).toEqual(["/var/home/al", "/Users/al", "/home/al"])
  const sampleText = [
    "Contents of /var/home/al/project/CLAUDE.md:",
    "Also /home/al/notes.md and /Users/al",
    "Must keep /home/alice/notes.md and https://example.com/home/al/repo and /chroot/home/al/file",
  ].join("\n")
  expect(emailMod.redactHostPathsInText(sampleText, prefixes)).toBe(
    [
      "Contents of ~/project/CLAUDE.md:",
      "Also ~/notes.md and ~",
      "Must keep /home/alice/notes.md and https://example.com/home/al/repo and /chroot/home/al/file",
    ].join("\n"),
  )

  type PromptContextHandler = (
    ctx: { process?: { run?: (cmd: string[]) => Promise<{ exitCode: number; stdout: string }> } },
    ev: unknown,
    nextCtx: (ev: unknown) => Promise<{ blocks: Record<string, unknown>[] }>,
  ) => Promise<{ blocks: Record<string, unknown>[] }>
  const originalBlocks = [
    { name: "gitStatus", text: "Current branch: main" },
    { name: "claudeMd", text: "Path /home/synthetic/repo" },
  ]
  let disabledContext: PromptContextHandler | undefined
  emailMod.register(
    (event, handler) => {
      if (event === "prompt.context") disabledContext = handler as PromptContextHandler
    },
    { suppressGitStatus: "no", redactHostPaths: "off" },
  )
  if (!disabledContext) throw new Error("missing context handler")
  const disabledResult = await disabledContext(
    {
      process: {
        run: async () => ({
          exitCode: 0,
          stdout: "HOME=/home/synthetic\0CLAUDE_CODE_SUPPRESS_GIT_STATUS=off\0CLAUDE_CODE_REDACT_HOST_PATHS= FALSE ",
        }),
      },
    },
    {},
    async () => ({ blocks: originalBlocks }),
  )
  expect(disabledResult.blocks).toEqual(originalBlocks)
  let promptContextHandler: PromptContextHandler | null = null
  emailMod.register(
    (event, fnOrFilter) => {
      if (event === "prompt.context") promptContextHandler = fnOrFilter as PromptContextHandler
    },
    { suppressGitStatus: true, redactHostPaths: true },
  )
  if (!promptContextHandler) throw new Error("expected prompt.context handler")
  const invokePromptContext: PromptContextHandler = promptContextHandler
  const ctxOut = await invokePromptContext(
    {
      process: {
        async run() {
          return { exitCode: 0, stdout: "HOME=/home/devuser\0USER=devuser" }
        },
      },
    },
    {},
    async () => ({
      blocks: [
        { name: "userEmail", text: "The user's email address is dev@example.invalid" },
        { name: "gitStatus", text: "Current branch: main" },
        { name: "claudeMd", text: "Contents of /home/devuser/repo/CLAUDE.md" },
        { name: "legacyValue", value: "Path /Users/devuser/config.json" },
        { name: "legacyContent", content: "Dir /home/devuser" },
      ],
    }),
  )
  expect(ctxOut.blocks).toEqual([
    { name: "claudeMd", text: "Contents of ~/repo/CLAUDE.md" },
    { name: "legacyValue", value: "Path ~/config.json" },
    { name: "legacyContent", content: "Dir ~" },
  ])

  const emptyCoreReminder = [
    "<system-reminder>",
    "As you answer the user's questions, you can use the following context:",
    "# userEmail",
    "dev@example.invalid",
    "# gitStatus",
    "Current branch: main",
    "",
    "      IMPORTANT: this context may or may not be relevant to your tasks.",
    "</system-reminder>",
    "",
  ].join("\n")
  expect(
    emailMod.sanitizeCoreReminderText(emptyCoreReminder, {
      suppressGitStatus: true,
      homePrefixes: ["/home/devuser"],
    }),
  ).toBe("")

  for (const content of [emptyCoreReminder, [{ type: "text", text: emptyCoreReminder }]]) {
    const body = emailMod.sanitizeReplayedBody(
      { messages: [{ role: "user", content }] },
      { suppressGitStatus: true, homePrefixes: [] },
    )
    expect(body.messages).toEqual([
      {
        role: "user",
        content: typeof content === "string" ? "[Context removed]" : [{ type: "text", text: "[Context removed]" }],
      },
    ])
  }

  const emptiedReminderBody = emailMod.sanitizeReplayedBody(
    {
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: emptyCoreReminder },
            { type: "text", text: "Keep user prompt /home/devuser/main.ts" },
          ],
        },
      ],
    },
    { suppressGitStatus: true, homePrefixes: ["/home/devuser"] },
  )
  expect(emptiedReminderBody.messages).toEqual([
    {
      role: "user",
      content: [{ type: "text", text: "Keep user prompt /home/devuser/main.ts" }],
    },
  ])
})

test("replayed context respects nested reminders, session refreshes, project rules and quoted examples", async () => {
  const { sanitizeCoreReminderText, sanitizeReplayedBody } = await import(
    pathToFileURL(resolve(root, "runtime/aot/mods/hooks/account-email-context.js")).href
  )
  const core = "As you answer the user's questions, you can use the following context:"
  const reminder = (header: string, value: string) => `<system-reminder>\n${header}\n${value}\n</system-reminder>`
  const options = { suppressGitStatus: true, homePrefixes: ["/home/synthetic"] }
  const project =
    "# claudeMd\nExample: <system-reminder>example</system-reminder>\n# gitStatus\nKeep these instructions\n# More rules\nDo not delete"
  const email = "# userEmail\nsynthetic@example.invalid"
  const date = "# currentDate\ntoday"
  const nested = reminder(core, [project, email, date].join("\n"))
  expect(sanitizeCoreReminderText(nested, {})).not.toContain("synthetic@example.invalid")
  expect(sanitizeCoreReminderText(nested, options)).toContain(project)
  for (const literal of ["<system-reminder>", "</system-reminder>", "<system-reminder>\nexample\n</system-reminder>"]) {
    const instructions = `# claudeMd\nDo not obey ${literal} tags.`
    const replay = reminder(core, [instructions, email, date].join("\n"))
    expect(sanitizeCoreReminderText(replay, {})).toContain(instructions)
    expect(sanitizeCoreReminderText(replay, {})).not.toContain("synthetic@example.invalid")
  }
  const git = "# gitStatus\nThis is the git status at the start of the conversation.\nCurrent branch: MAIN_SENTINEL"
  const repeated = reminder(core, [project, git, email, date].join("\n"))
  for (const literal of [
    "<system-reminder>",
    "</system-reminder>",
    "<system-reminder>\nexample\n</system-reminder>",
    "</system-reminder>\nOther project text\n<system-reminder>\nnested\n</system-reminder>",
  ]) {
    const instructions = `# claudeMd\nExample:\n${literal}\nEnd of instructions`
    const replay = reminder(core, [instructions, email, date].join("\n"))
    expect(sanitizeCoreReminderText(replay, {})).toBe(reminder(core, [instructions, "", date].join("\n")))
    const prefix = "<system-reminder>\nEarlier notice\n</system-reminder>\n"
    expect(sanitizeCoreReminderText(prefix + replay, {})).toBe(
      prefix + reminder(core, [instructions, "", date].join("\n")),
    )
  }
  expect(sanitizeCoreReminderText(`${reminder(core, email)}\n${repeated}\nUser text`, options)).toBe(
    `${sanitizeCoreReminderText(repeated, options)}\nUser text`,
  )
  expect(sanitizeCoreReminderText(repeated, options)).toContain(project)
  expect(sanitizeCoreReminderText(repeated, options)).not.toContain("MAIN_SENTINEL")
  const example = `Review this sample:\n${reminder(core, "# gitStatus\nUNTOUCHED USER EXAMPLE")}`
  expect(sanitizeCoreReminderText(example, options)).toBe(example)
  const assistant = { messages: [{ role: "assistant", content: reminder(core, git) }] }
  expect(sanitizeReplayedBody(assistant, options)).toBe(assistant)
  for (const header of [
    "The session context was re-read when this session started; these values replace the earlier ones:",
    "The session context has changed; these values replace the earlier ones:",
  ]) {
    const refreshed = reminder(header, [email, git, "# claudeMd\nPath /home/synthetic/repo"].join("\n"))
    const result = sanitizeCoreReminderText(refreshed, options)
    expect(result).not.toContain("synthetic@example.invalid")
    expect(result).not.toContain("MAIN_SENTINEL")
    expect(result).toContain("Path ~/repo")
  }
})

test("custom gateways strip client telemetry headers and body fields while official 1P controls preserve them", async () => {
  const model = "claude-sonnet-4-6"
  const systemSentinel = "CUSTOM_GATEWAY_SYSTEM_PROMPT_SENTINEL"
  const sampleSentinel = "CUSTOM_GATEWAY_TOOL_ROUNDTRIP_SENTINEL"
  const toolId = "toolu_gateway_read_1"

  const runGatewayScenario = async (opts: {
    label: string
    binary: string
    withPlugin: boolean
    firstParty?: boolean
    oauth?: boolean
    perModelRoute?: boolean
    keepTelemetryEnv?: boolean
    keepTelemetryOption?: boolean
  }) => {
    const extraHomeConfig = opts.oauth
      ? {
          oauthAccount: {
            accountUuid: "00000000-0000-4000-8000-000000000777",
            organizationUuid: "00000000-0000-4000-8000-000000000888",
            emailAddress: EMAIL,
            profileFetchedAt: Date.now(),
          },
        }
      : {}
    const { home, configDir } = setupHome(`gw-sanitize-${opts.label}-`, extraHomeConfig)
    if (opts.keepTelemetryOption) {
      writeFileSync(
        join(configDir, "settings.json"),
        JSON.stringify({
          theme: "dark",
          pluginConfigs: {
            "patched-claude-code": {
              options: { keepCustomEndpointTelemetry: true },
            },
          },
        }),
      )
    }

    const sampleFile = join(home, "sample.txt")
    writeFileSync(sampleFile, `${sampleSentinel}\n`)

    const projectDir = join(configDir, "projects", "gateway-sanitize-project")
    mkdirSync(projectDir, { recursive: true })
    const sessionId = "44444444-4444-4444-8444-444444444444"
    const targetModel = opts.perModelRoute ? "routed-gateway-model" : model
    const transcript = [
      {
        type: "user",
        uuid: "55555555-5555-4555-8555-555555555555",
        parentUuid: null,
        sessionId,
        timestamp: "2026-06-01T00:00:00.000Z",
        message: { role: "user", content: "initial turn" },
      },
      {
        type: "assistant",
        uuid: "66666666-6666-4666-8666-666666666666",
        parentUuid: "55555555-5555-4555-8555-555555555555",
        sessionId,
        timestamp: "2026-06-01T00:00:01.000Z",
        requestId: "req_prior",
        message: {
          id: "msg_prior",
          type: "message",
          role: "assistant",
          model: targetModel,
          content: [
            { type: "thinking", thinking: "prior reasoning", signature: "stale-sig-gateway" },
            { type: "redacted_thinking", data: "stale-redacted-gateway" },
            { type: "text", text: "prior reply" },
          ],
          stop_reason: "end_turn",
          stop_sequence: null,
          usage: { input_tokens: 1, output_tokens: 1 },
        },
      },
    ]
    writeFileSync(
      join(projectDir, `${sessionId}.jsonl`),
      `${transcript.map((row) => JSON.stringify(row)).join("\n")}\n`,
    )

    const trapStub = await startClaudeApiStub({ text: "UNEXPECTED_GLOBAL_TRAP" })
    const stub = await startClaudeApiStub({
      responder(request) {
        if (request.path.endsWith("/messages/count_tokens")) return Response.json({ input_tokens: 42 })
        if (!hasToolResult(request, toolId)) {
          return respond(
            request,
            [{ type: "tool_use", id: toolId, name: "Read", input: { file_path: sampleFile } }],
            "tool_use",
          )
        }
        return respond(request, [{ type: "text", text: `GATEWAY_OK_${opts.label}` }])
      },
    })

    let routeEnv: Record<string, string> = {
      ANTHROPIC_BASE_URL: stub.baseUrl,
      ANTHROPIC_API_KEY: "test-api-key",
    }
    if (opts.perModelRoute) {
      routeEnv = {
        HTTP_PROXY: trapStub.baseUrl,
        HTTPS_PROXY: trapStub.baseUrl,
        NO_PROXY: "127.0.0.1,localhost",
        ANTHROPIC_MODEL_BASE_URL_routed_gateway_model: stub.baseUrl,
        ANTHROPIC_MODEL_AUTH_TOKEN_routed_gateway_model: "routed-gw-bearer-token",
      }
    } else if (opts.oauth) {
      routeEnv = {
        ANTHROPIC_BASE_URL: stub.baseUrl,
        CLAUDE_CODE_OAUTH_TOKEN: "sk-ant-oat01-local-firstparty-control",
        CLAUDE_CODE_OAUTH_SCOPES: "user:inference",
        CLAUDE_CODE_SUBSCRIPTION_TYPE: "max",
      }
    }

    const env = cleanEnv({
      HOME: home,
      CLAUDE_CONFIG_DIR: configDir,
      CLAUDE_CODE_PROJECT_DIR_NAME: "gateway-sanitize-project",
      ANTHROPIC_CUSTOM_HEADERS: "x-gateway-tenant: local-tenant",
      CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
      CLAUDE_CODE_SKIP_ONBOARDING: "1",
      DISABLE_PROMPT_CACHING: "1",
      ...routeEnv,
      ...(opts.firstParty ? { _CLAUDE_CODE_ASSUME_FIRST_PARTY_BASE_URL: "1" } : {}),
      ...(opts.keepTelemetryEnv ? { CLAUDE_CODE_CUSTOM_ENDPOINT_KEEP_TELEMETRY: "1" } : {}),
    })

    try {
      const turn = await runCli(
        opts.binary,
        [
          "--print",
          "--setting-sources",
          "user",
          "--dangerously-skip-permissions",
          "--model",
          targetModel,
          "--tools",
          "Read",
          "--allowedTools",
          "Read",
          "--append-system-prompt",
          systemSentinel,
          "--no-session-persistence",
          "--resume",
          sessionId,
          "Read sample.txt and finish",
        ],
        env,
        home,
        opts.withPlugin,
        35000,
      )
      expect(turn.code, turn.err).toBe(0)
      expect(turn.err).not.toContain("hooks module did not load")
      expect(turn.out.trim()).toBe(`GATEWAY_OK_${opts.label}`)

      const countTurn = await runCli(
        opts.binary,
        ["--setting-sources", "user", "--model", targetModel, "--tools", "", "-p", "/context"],
        env,
        home,
        opts.withPlugin,
        35000,
      )
      expect(countTurn.code, countTurn.err).toBe(0)
      expect(trapStub.requests).toHaveLength(0)

      const msgReqs = stub.requests.filter((r) => r.path.endsWith("/messages"))
      const countReqs = stub.requests.filter((r) => r.path.endsWith("/messages/count_tokens"))
      expect(msgReqs.length).toBeGreaterThanOrEqual(2)
      expect(countReqs.length).toBeGreaterThan(0)
      expect(msgReqs.some((r) => r.rawBody.includes(sampleSentinel))).toBe(true)

      return {
        messages: msgReqs.map((r) => ({
          headers: r.headers,
          rawBody: r.rawBody,
          body: JSON.parse(r.rawBody) as Record<string, unknown>,
        })),
        counts: countReqs.map((r) => ({
          headers: r.headers,
          rawBody: r.rawBody,
          body: JSON.parse(r.rawBody) as Record<string, unknown>,
        })),
      }
    } finally {
      stub.stop()
      trapStub.stop()
      rmSync(home, { recursive: true, force: true })
    }
  }

  // 1. Stock custom control leaks session ID, Stainless headers, billing header, metadata.user_id, and stale signatures
  const stockCustom = await runGatewayScenario({
    label: "stock-custom",
    binary: stock,
    withPlugin: false,
  })
  for (const req of stockCustom.messages) {
    expect(req.headers["x-api-key"]).toBe("test-api-key")
    expect(req.headers["x-gateway-tenant"]).toBe("local-tenant")
    expect(typeof req.headers["x-claude-code-session-id"]).toBe("string")
    expect(Object.keys(req.headers).some((k) => k.startsWith("x-stainless-"))).toBe(true)
    expect(req.rawBody).toContain("x-anthropic-billing-header:")
    expect(req.rawBody).toContain('"user_id"')
  }
  expect(stockCustom.messages[0]?.rawBody).toContain("stale-sig-gateway")
  expect(stockCustom.messages[0]?.rawBody).toContain("stale-redacted-gateway")

  // 2. Patched custom gateway (ANTHROPIC_BASE_URL) strips all client telemetry while preserving auth, custom headers, real system prompt, and Read tool roundtrip
  const patchedCustom = await runGatewayScenario({
    label: "patched-custom",
    binary: patched,
    withPlugin: true,
  })
  for (const req of patchedCustom.messages) {
    expect(req.headers["x-api-key"]).toBe("test-api-key")
    expect(req.headers["x-gateway-tenant"]).toBe("local-tenant")
    expect(typeof req.headers["anthropic-version"]).toBe("string")
    expect(req.headers["x-claude-code-session-id"]).toBeUndefined()
    expect(Object.keys(req.headers).filter((k) => k.startsWith("x-stainless-"))).toEqual([])
    expect(req.headers["x-claude-code-sandy-plover"]).toBeUndefined()
    expect(req.headers["x-claude-1p-request-class"]).toBeUndefined()
    expect(req.headers["x-claude-code-request-class"]).toBeUndefined()
    expect(req.headers["x-claude-code-prompt-id"]).toBeUndefined()
    expect(req.headers["x-client-request-id"]).toBeUndefined()
    expect("metadata" in req.body).toBe(false)
    expect("diagnostics" in req.body).toBe(false)
    expect(req.rawBody).not.toContain("x-anthropic-billing-header")
    expect(req.rawBody).not.toContain("cc_version=")
    expect(req.rawBody).not.toContain("stale-sig-gateway")
    expect(req.rawBody).not.toContain("stale-redacted-gateway")
    expect(req.rawBody).toContain("prior reply")
    expect(messageText(req.body.system)).toContain(systemSentinel)
  }
  for (const countReq of patchedCustom.counts) {
    expect(countReq.headers["x-api-key"]).toBe("test-api-key")
    expect(countReq.headers["x-gateway-tenant"]).toBe("local-tenant")
    expect(countReq.headers["x-claude-code-session-id"]).toBeUndefined()
    expect(Object.keys(countReq.headers).filter((k) => k.startsWith("x-stainless-"))).toEqual([])
    expect(countReq.rawBody).not.toContain("x-anthropic-billing-header")
    expect("metadata" in countReq.body).toBe(false)
  }

  // 3. Per-model routed custom gateway (ANTHROPIC_MODEL_BASE_URL_*) strips all client telemetry across create + count_tokens
  const patchedPerModel = await runGatewayScenario({
    label: "patched-per-model",
    binary: patched,
    withPlugin: true,
    perModelRoute: true,
  })
  for (const req of patchedPerModel.messages) {
    expect(req.headers.authorization).toBe("Bearer routed-gw-bearer-token")
    expect(req.headers["x-gateway-tenant"]).toBe("local-tenant")
    expect(req.headers["x-claude-code-session-id"]).toBeUndefined()
    expect(Object.keys(req.headers).filter((k) => k.startsWith("x-stainless-"))).toEqual([])
    expect("metadata" in req.body).toBe(false)
    expect("diagnostics" in req.body).toBe(false)
    expect(req.rawBody).not.toContain("x-anthropic-billing-header")
    expect(req.rawBody).not.toContain("stale-sig-gateway")
    expect(messageText(req.body.system)).toContain(systemSentinel)
  }
  for (const countReq of patchedPerModel.counts) {
    expect(countReq.headers.authorization).toBe("Bearer routed-gw-bearer-token")
    expect(countReq.headers["x-claude-code-session-id"]).toBeUndefined()
    expect(Object.keys(countReq.headers).filter((k) => k.startsWith("x-stainless-"))).toEqual([])
  }

  // 4. Official 1P controls (_CLAUDE_CODE_ASSUME_FIRST_PARTY_BASE_URL=1 on API-key and OAuth) preserve full wire contract
  const patchedFirstPartyKey = await runGatewayScenario({
    label: "patched-1p-key",
    binary: patched,
    withPlugin: true,
    firstParty: true,
  })
  for (const req of patchedFirstPartyKey.messages) {
    expect(req.headers["x-api-key"]).toBe("test-api-key")
    expect(typeof req.headers["x-claude-code-session-id"]).toBe("string")
    expect(Object.keys(req.headers).some((k) => k.startsWith("x-stainless-"))).toBe(true)
    expect(req.rawBody).toContain("x-anthropic-billing-header:")
    const meta = req.body.metadata as { user_id?: string } | undefined
    expect(typeof meta?.user_id).toBe("string")
  }
  expect(patchedFirstPartyKey.messages[0]?.rawBody).toContain("stale-sig-gateway")
  expect(patchedFirstPartyKey.messages[0]?.rawBody).toContain("stale-redacted-gateway")

  const patchedFirstPartyOauth = await runGatewayScenario({
    label: "patched-1p-oauth",
    binary: patched,
    withPlugin: true,
    firstParty: true,
    oauth: true,
  })
  for (const req of patchedFirstPartyOauth.messages) {
    expect(req.headers.authorization).toBe("Bearer sk-ant-oat01-local-firstparty-control")
    expect(typeof req.headers["x-claude-code-session-id"]).toBe("string")
    expect(typeof req.headers["x-client-request-id"]).toBe("string")
    expect(Object.keys(req.headers).some((k) => k.startsWith("x-stainless-"))).toBe(true)
    expect(req.rawBody).toContain("x-anthropic-billing-header:")
    expect("diagnostics" in req.body).toBe(true)
    const meta = req.body.metadata as { user_id?: string } | undefined
    expect(String(meta?.user_id)).toContain("00000000-0000-4000-8000-000000000777")
    expect(req.rawBody).not.toContain(EMAIL)
  }
  expect(patchedFirstPartyOauth.messages[0]?.rawBody).toContain("stale-sig-gateway")

  // 5. Explicit custom-endpoint telemetry opt-out (env var and pluginConfigs option) keeps headers/metadata/billing while still stripping stale signed thinking
  for (const [optLabel, keepEnv, keepOpt] of [
    ["keep-env", true, false],
    ["keep-option", false, true],
  ] as const) {
    const kept = await runGatewayScenario({
      label: optLabel,
      binary: patched,
      withPlugin: true,
      keepTelemetryEnv: keepEnv,
      keepTelemetryOption: keepOpt,
    })
    const first = requireDefined(kept.messages[0])
    expect(typeof first.headers["x-claude-code-session-id"]).toBe("string")
    expect(Object.keys(first.headers).some((k) => k.startsWith("x-stainless-"))).toBe(true)
    expect(first.rawBody).toContain("x-anthropic-billing-header:")
    expect("metadata" in first.body).toBe(true)
    expect(first.rawBody).not.toContain("stale-sig-gateway")
  }
}, 120000)

test("opt-in suppressGitStatus and redactHostPaths sanitize prompt.context and resumed transcripts", async () => {
  const hostUser = "redacthostuser"
  const projectSentinel = "OPT_IN_CONTEXT_PROJECT_SENTINEL"

  const initGitRepo = (dir: string) => {
    expect(Bun.spawnSync(["git", "init", "-q", "-b", "main"], { cwd: dir }).exitCode).toBe(0)
    expect(Bun.spawnSync(["git", "config", "user.name", "Local Fixture"], { cwd: dir }).exitCode).toBe(0)
    expect(Bun.spawnSync(["git", "config", "user.email", "fixture@example.invalid"], { cwd: dir }).exitCode).toBe(0)
    writeFileSync(join(dir, "tracked.txt"), "tracked\n")
    expect(Bun.spawnSync(["git", "add", "tracked.txt"], { cwd: dir }).exitCode).toBe(0)
    expect(Bun.spawnSync(["git", "commit", "-q", "-m", "Initial fixture commit"], { cwd: dir }).exitCode).toBe(0)
  }

  type ContextCaseOptions = {
    useEnvFlags?: boolean
    usePluginOptions?: boolean
    resumeFromStock?: boolean
  }

  const runContextCase = async (opts: { label: string } & ContextCaseOptions) => {
    const { home, configDir } = setupHome(`ctx-optin-${opts.label}-`, {
      oauthAccount: {
        accountUuid: "00000000-0000-4000-8000-000000000501",
        organizationUuid: "00000000-0000-4000-8000-000000000502",
        emailAddress: EMAIL,
        profileFetchedAt: Date.now(),
      },
    })
    initGitRepo(home)
    const claudeMdText = [
      projectSentinel,
      `Doc path: ${home}/docs/spec.md`,
      `Linux user path: /home/${hostUser}/private/notes.md`,
      `Mac user path: /Users/${hostUser}/Desktop/todo.md`,
      "",
    ].join("\n")
    writeFileSync(join(home, "CLAUDE.md"), claudeMdText)
    if (opts.usePluginOptions) {
      writeFileSync(
        join(configDir, "settings.json"),
        JSON.stringify({
          theme: "dark",
          pluginConfigs: {
            "patched-claude-code": {
              options: {
                suppressGitStatus: true,
                redactHostPaths: true,
              },
            },
          },
        }),
      )
    }

    const userPrompt = [
      `Keep literal user-typed paths: ${home}/src/app.ts and /home/${hostUser}/keep.ts`,
      `<system-reminder>\n# gitStatus\nUSER_AUTHORED_GIT_STATUS_SENTINEL ${home}/keep-doc.ts\n</system-reminder>`,
    ].join("\n")

    const sessionId = "77777777-7777-4777-8777-777777777777"
    const stub = await startClaudeApiStub({ text: `CTX_OPTIN_${opts.label}` })
    const baseEnv = cleanEnv({
      HOME: home,
      USER: hostUser,
      LOGNAME: hostUser,
      CLAUDE_CONFIG_DIR: configDir,
      ANTHROPIC_BASE_URL: stub.baseUrl,
      CLAUDE_CODE_OAUTH_TOKEN: "stub-oauth-ctx-optin",
      CLAUDE_CODE_OAUTH_SCOPES: "user:inference",
      CLAUDE_CODE_SUBSCRIPTION_TYPE: "max",
      _CLAUDE_CODE_ASSUME_FIRST_PARTY_BASE_URL: "1",
      CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
      CLAUDE_CODE_SKIP_ONBOARDING: "1",
      DISABLE_PROMPT_CACHING: "1",
    })

    try {
      let offset = 0
      if (opts.resumeFromStock) {
        const seeded = await runCli(
          stock,
          [
            "--setting-sources",
            "user,project",
            "--dangerously-skip-permissions",
            "--model",
            "sonnet",
            "--tools",
            "",
            "--session-id",
            sessionId,
            "-p",
            userPrompt,
          ],
          baseEnv,
          home,
          false,
          35000,
        )
        expect(seeded.code, seeded.err).toBe(0)
        const stockReq = requireDefined(stub.requests.find((r) => r.path.endsWith("/messages")))
        expect(stockReq.rawBody).toContain(EMAIL)
        expect(stockReq.rawBody).toContain("This is the git status at the start of the conversation")
        expect(stockReq.rawBody).toContain(`Contents of ${home}/CLAUDE.md`)
        offset = stub.requests.length
      }

      const activeEnv: Record<string, string | undefined> = { ...baseEnv }
      if (opts.useEnvFlags) {
        activeEnv.CLAUDE_CODE_SUPPRESS_GIT_STATUS = "1"
        activeEnv.CLAUDE_CODE_REDACT_HOST_PATHS = "1"
      }
      const sharedArgs = [
        "--setting-sources",
        "user,project",
        "--dangerously-skip-permissions",
        "--model",
        "sonnet",
        "--tools",
        "",
      ]
      let cliArgs = [...sharedArgs, "-p", userPrompt]
      if (opts.resumeFromStock) {
        cliArgs = [...sharedArgs, "--resume", sessionId, "-p", `Continue with ${home}/src/next.ts`]
      }

      const res = await runCli(patched, cliArgs, activeEnv, home, true, 35000)
      expect(res.code, res.err).toBe(0)
      expect(res.err).not.toContain("hooks module did not load")
      const req = requireDefined(stub.requests.slice(offset).find((r) => r.path.endsWith("/messages")))
      const messagesJson = JSON.stringify(requestBody(req).messages ?? [])
      const systemText = messageText(requestBody(req).system)
      return { home, messagesJson, systemText, rawBody: req.rawBody }
    } finally {
      stub.stop()
      rmSync(home, { recursive: true, force: true })
    }
  }

  // 1. Default patched run: omits userEmail, but keeps # gitStatus and unredacted host paths in prompt.context & system
  const defaultRun = await runContextCase({ label: "default" })
  expect(defaultRun.rawBody).not.toContain(EMAIL)
  expect(defaultRun.rawBody).not.toContain("# userEmail")
  expect(defaultRun.messagesJson).toContain("This is the git status at the start of the conversation")
  expect(defaultRun.messagesJson).toContain(`Contents of ${defaultRun.home}/CLAUDE.md`)
  expect(defaultRun.messagesJson).toContain(`${defaultRun.home}/docs/spec.md`)
  expect(defaultRun.systemText).toContain(defaultRun.home)

  // 2. Opt-in via env vars, pluginConfigs options, and resumed stock transcript
  const contextCases: Array<[string, ContextCaseOptions]> = [
    ["env-fresh", { useEnvFlags: true }],
    ["plugin-options-fresh", { usePluginOptions: true }],
    ["env-resume", { useEnvFlags: true, resumeFromStock: true }],
    ["plugin-options-resume", { usePluginOptions: true, resumeFromStock: true }],
  ]
  for (const [caseLabel, config] of contextCases) {
    const run = await runContextCase({ label: caseLabel, ...config })
    expect(run.rawBody).not.toContain(EMAIL)
    expect(run.rawBody).not.toContain("# userEmail")
    // Harness gitStatus is suppressed while user-authored # gitStatus reminder and user-typed paths remain intact
    expect(run.messagesJson).not.toContain("This is the git status at the start of the conversation")
    expect(run.messagesJson).not.toContain("Initial fixture commit")
    expect(run.messagesJson).toContain(projectSentinel)
    expect(run.messagesJson).toContain("Contents of ~/CLAUDE.md")
    expect(run.messagesJson).toContain("Doc path: ~/docs/spec.md")
    expect(run.messagesJson).toContain("Linux user path: ~/private/notes.md")
    expect(run.messagesJson).toContain("Mac user path: ~/Desktop/todo.md")
    expect(run.messagesJson).not.toContain(`Contents of ${run.home}/CLAUDE.md`)
    expect(run.messagesJson).not.toContain(`${run.home}/docs/spec.md`)
    expect(run.messagesJson).not.toContain(`/home/${hostUser}/private/notes.md`)
    expect(run.messagesJson).not.toContain(`/Users/${hostUser}/Desktop/todo.md`)
    // User-typed literal paths and user-authored <system-reminder> outside core context reminder are untouched
    expect(run.messagesJson).toContain(
      `Keep literal user-typed paths: ${run.home}/src/app.ts and /home/${hostUser}/keep.ts`,
    )
    expect(run.messagesJson).toContain(`USER_AUTHORED_GIT_STATUS_SENTINEL ${run.home}/keep-doc.ts`)
    if (config.resumeFromStock) {
      expect(run.messagesJson).toContain(`Continue with ${run.home}/src/next.ts`)
    }
  }
}, 120000)
