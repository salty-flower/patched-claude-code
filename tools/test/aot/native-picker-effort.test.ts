import { afterAll, beforeAll, expect, test } from "bun:test"
import { chmodSync, copyFileSync, cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { resolve } from "node:path"
import { Terminal } from "@xterm/headless"
import { deriveAotAdmissionFromReceipt } from "../../patch/aot-admission"
import { directory, stock as stockPath } from "../../patch/aot-linux"
import { startClaudeApiStub } from "../helpers/claude-api-stub"
import { EventConditions } from "../helpers/event-conditions"
import { recordOracleCheck } from "../helpers/oracle-evidence"
import { submitPtyText } from "../helpers/pty-input"
import { hasToolResult, requestBody, respond } from "../helpers/workflow-history-stub"
import { editOffset, sym } from "./target-symbols"

const root = resolve(import.meta.dir, "../../..")
const suite = mkdtempSync(resolve(root, "staging/aot-native-picker-effort-"))
const control = resolve(suite, "claude-stock")
const patched = resolve(root, directory, "claude")
const plugin = resolve(suite, "plugin")
const apiKey = "sk-ant-dummy-local"

type Receipt = {
  releaseEligible: boolean
  aotEdits: { name: string; fileOffset: number; original: string; patched: string }[]
  patches: { name: string; kind: string; file: string; events: string[]; obligation_ids: string[] }[]
}

beforeAll(() => {
  copyFileSync(resolve(root, stockPath), control)
  const hash = new Bun.CryptoHasher("sha256")
  hash.update(new Uint8Array(readFileSync(control)))
  expect(hash.digest("hex")).toBe("b4867406bbf4053e627d466a46dde08b509962e4f0cd240deefc08ed440617d5")
  chmodSync(control, 0o700)
  cpSync(resolve(root, directory, "mods"), plugin, { recursive: true })
})

afterAll(() => rmSync(suite, { recursive: true, force: true }))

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
  const home = mkdtempSync(resolve(suite, prefix))
  const configDir = resolve(home, ".claude")
  mkdirSync(configDir, { recursive: true })
  const settingsJson = JSON.stringify(options.settings ?? {})
  writeFileSync(resolve(configDir, "settings.json"), settingsJson)
  const claudeJson = JSON.stringify({
    hasCompletedOnboarding: true,
    lastOnboardingVersion: "2.1.358",
    bypassPermissionsModeAccepted: true,
    theme: "dark",
    customApiKeyResponses: { approved: [apiKey], rejected: [] },
    projects: { [home]: { hasTrustDialogAccepted: true } },
    ...(options.claudeJson ?? {}),
  })
  writeFileSync(resolve(home, ".claude.json"), claudeJson)
  writeFileSync(resolve(configDir, ".claude.json"), claudeJson)
  return { home, configDir }
}

async function runPrint(
  binary: string,
  withPlugin: boolean,
  args: string[],
  extraEnv: Record<string, string | undefined> = {},
  agent?: { model: string; effort?: string; subagent_type?: "fork" },
  settings?: Record<string, unknown>,
) {
  const { home, configDir } = setupHome("print-", { settings })
  const stub = await startClaudeApiStub({
    responder(request) {
      if (request.path.endsWith("/count_tokens")) return Response.json({ input_tokens: 1 })
      if (
        agent &&
        !hasToolResult(request, "toolu_effort") &&
        !JSON.stringify(requestBody(request).messages ?? []).includes("CHILD_EFFORT")
      ) {
        return respond(
          request,
          [
            {
              type: "tool_use",
              id: "toolu_effort",
              name: "Agent",
              input: {
                subagent_type: "general-purpose",
                description: "check effort",
                prompt: "CHILD_EFFORT",
                ...agent,
              },
            },
          ],
          "tool_use",
        )
      }
      return respond(request, [{ type: "text", text: "OK" }])
    },
  })
  const env = cleanBaseEnv({
    HOME: home,
    CLAUDE_CONFIG_DIR: configDir,
    PATH: process.env.PATH ?? "",
    SHELL: "/bin/bash",
    ANTHROPIC_API_KEY: apiKey,
    ANTHROPIC_BASE_URL: stub.baseUrl,
    _CLAUDE_CODE_ASSUME_FIRST_PARTY_BASE_URL: "1",
    CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
    CLAUDE_CODE_SKIP_ONBOARDING: "1",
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
    const schema = stub.requests.flatMap((r) => requestBody(r).tools ?? []).find((tool) => tool.name === "Agent") as
      | { input_schema?: { properties?: { effort?: unknown; model?: { enum?: string[] } } } }
      | undefined
    return {
      code,
      out: out.trim(),
      err: err.trim(),
      messages,
      forkDispatched: stub.requests.some(
        (r) =>
          r.path.endsWith("/messages") &&
          JSON.stringify(requestBody(r).messages ?? []).includes("Your directive: CHILD_EFFORT"),
      ),
      agentProperties: schema?.input_schema?.properties,
      rejectedModel: stub.requests.some(
        (r) =>
          hasToolResult(r, "toolu_effort") &&
          /expected one of .*sonnet.*opus.*haiku.*fable/.test(JSON.stringify(requestBody(r).messages)),
      ),
    }
  } finally {
    stub.stop()
    rmSync(home, { recursive: true, force: true })
  }
}

type PtyContext = {
  screen: () => string
  key: (text: string) => Promise<void>
  submit: (text: string) => Promise<void>
  waitFor: (predicate: () => boolean, description: string) => Promise<void>
  home: string
  configDir: string
}

async function runPty(options: {
  label: string
  binary: string
  withPlugin?: boolean
  args?: string[]
  env?: Record<string, string | undefined>
  oauth?: { subscriptionType: "max" | "free" }
  settings?: Record<string, unknown>
  actions: (ctx: PtyContext & { requests: () => { path: string; body: unknown }[] }) => Promise<void>
  rejectMessages?: boolean
}) {
  const { home, configDir } = setupHome(`${options.label}-`, {
    settings: options.settings,
    claudeJson: options.oauth
      ? {
          oauthAccount: {
            accountUuid: "00000000-0000-4000-8000-000000000001",
            organizationUuid: "00000000-0000-4000-8000-000000000002",
            emailAddress: "oauth-picker-fixture@example.invalid",
            profileFetchedAt: Date.now(),
          },
        }
      : undefined,
  })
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
  const events = new EventConditions()
  const terminal = new Terminal({ allowProposedApi: true, cols: 120, rows: 40 })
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
  const authEnv: Record<string, string | undefined> = options.oauth
    ? {
        CLAUDE_CODE_OAUTH_TOKEN: "stub-oauth-picker-token",
        CLAUDE_CODE_OAUTH_SCOPES: "user:inference",
        CLAUDE_CODE_SUBSCRIPTION_TYPE: options.oauth.subscriptionType,
        _CLAUDE_CODE_ASSUME_FIRST_PARTY_BASE_URL: "1",
      }
    : {
        ANTHROPIC_API_KEY: apiKey,
      }
  const env = cleanBaseEnv({
    HOME: home,
    PATH: process.env.PATH ?? "",
    SHELL: "/bin/bash",
    TERM: "xterm-256color",
    ANTHROPIC_BASE_URL: stub.baseUrl,
    HTTP_PROXY: "http://127.0.0.1:9",
    HTTPS_PROXY: "http://127.0.0.1:9",
    NO_PROXY: "127.0.0.1",
    DISABLE_AUTOUPDATER: "1",
    DISABLE_ERROR_REPORTING: "1",
    CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
    ...authEnv,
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
      timeout: 30000,
      killSignal: "SIGKILL",
    },
  )
  const key = async (text: string) => {
    pty.write(text)
  }
  const waitFor = (predicate: () => boolean, description: string) => events.waitFor(predicate, description)
  void child.exited.then((code) => events.fail(new Error(`PTY exited ${code}`)))
  const input = { line, key, waitFor }
  try {
    await waitFor(() => screen().includes("❯"), "initial prompt")
    await Bun.sleep(400)
    await options.actions({
      screen,
      key,
      submit: (text: string) => submitPtyText(input, text),
      waitFor,
      home,
      configDir,
      requests: () => stub.requests.map((r) => ({ path: r.path, body: requestBody(r) })),
    })
    await submitPtyText(input, "/exit")
    await Promise.race([child.exited, Bun.sleep(2000)])
  } catch (error) {
    throw new Error(`${options.label}\n${screen()}`, { cause: error })
  } finally {
    if (child.exitCode === null) child.kill("SIGKILL")
    await child.exited.catch(() => {})
    stub.stop()
    pty.close()
    terminal.dispose()
    rmSync(home, { recursive: true, force: true })
  }
}

test("receipt records additive ultracode edits and model-effort-capabilities Mod without claiming release eligibility", () => {
  const receiptPath = resolve(root, directory, "receipt.json")
  const liveReport = deriveAotAdmissionFromReceipt(receiptPath, { root })
  const receipt = JSON.parse(readFileSync(receiptPath, "utf8")) as Receipt
  expect(receipt.releaseEligible).toBe(liveReport.releaseEligible)
  const bytes = readFileSync(patched)
  const gate = receipt.aotEdits.find((edit) => edit.name === "ultracode_opus46_max.capability_fallback")
  const cave = receipt.aotEdits.find((edit) => edit.name === "ultracode_opus46_max.capability_fallback_cave")
  expect(gate).toBeDefined()
  expect(cave).toBeDefined()
  expect(gate?.fileOffset).toBe(editOffset("ultracode_opus46_max.capability_fallback"))
  expect(cave?.fileOffset).toBe(editOffset("ultracode_opus46_max.capability_fallback_cave"))
  for (const edit of [gate, cave]) {
    if (!edit) throw new Error("missing ultracode edit")
    expect(edit.original.length).toBe(edit.patched.length)
    expect(bytes.toString("hex", edit.fileOffset, edit.fileOffset + edit.patched.length / 2)).toBe(edit.patched)
  }
  expect(receipt.patches.some((patch) => patch.name === "model-effort-capabilities")).toBe(true)
})

test("buildCapabilitiesEnv translates custom slot and tier capability declarations with correct precedence", async () => {
  const { buildCapabilitiesEnv } = (await import(
    resolve(root, "runtime/aot/mods/hooks/model-effort-capabilities.js")
  )) as { buildCapabilitiesEnv: (env: Record<string, string | undefined>, baseUserCaps?: string) => string | null }
  expect(buildCapabilitiesEnv({})).toBeNull()
  expect(
    buildCapabilitiesEnv({
      ANTHROPIC_CUSTOM_MODEL_OPTION_2: "provider/slot-two[1m]",
      ANTHROPIC_CUSTOM_MODEL_OPTION_2_SUPPORTED_CAPABILITIES: "effort",
    }),
  ).toBe("provider/slot-two=effort,-max_effort,-xhigh_effort")
  expect(
    buildCapabilitiesEnv({
      ANTHROPIC_CUSTOM_MODEL_OPTION_2: "provider/no-effort",
      ANTHROPIC_CUSTOM_MODEL_OPTION_2_SUPPORTED_CAPABILITIES: "",
    }),
  ).toBe("provider/no-effort=-effort,-max_effort,-xhigh_effort")
  expect(
    buildCapabilitiesEnv({
      ANTHROPIC_CUSTOM_MODEL_OPTION_2: "claude-opus-4-6",
      ANTHROPIC_CUSTOM_MODEL_OPTION_2_EFFORT_LEVEL: "xhigh",
    }),
  ).toBe("claude-opus-4-6=effort,xhigh_effort")
  expect(
    buildCapabilitiesEnv(
      {
        ANTHROPIC_DEFAULT_OPUS_MODEL: "claude-opus-4-6",
        ANTHROPIC_DEFAULT_OPUS_MODEL_SUPPORTED_CAPABILITIES: "effort",
        ANTHROPIC_CUSTOM_MODEL_OPTION_2: "claude-opus-4-6",
        ANTHROPIC_CUSTOM_MODEL_OPTION_2_SUPPORTED_CAPABILITIES: "effort,max_effort",
        ANTHROPIC_CUSTOM_MODEL_OPTION: "claude-opus-4-6",
        ANTHROPIC_CUSTOM_MODEL_OPTION_SUPPORTED_CAPABILITIES: "effort,max_effort,xhigh_effort",
      },
      "claude-opus-4-6=-xhigh_effort",
    ),
  ).toBe(
    [
      "claude-opus-4-6=effort,-max_effort,-xhigh_effort",
      "claude-opus-4-6=effort,max_effort,-xhigh_effort",
      "claude-opus-4-6=effort,max_effort,xhigh_effort",
      "claude-opus-4-6=-xhigh_effort",
    ].join(";"),
  )
})

test("stock and patched OAuth primary and standard pickers both show local Fable without bootstrap and honor availableModels", async () => {
  for (const [label, binary] of [
    ["stock", control],
    ["patched", patched],
  ] as const) {
    for (const [tier, expectedDefault] of [
      ["max", "Opus"],
      ["free", "Sonnet"],
    ] as const) {
      await runPty({
        label: `fable-oauth-${label}-${tier}`,
        binary,
        oauth: { subscriptionType: tier },
        actions: async ({ screen, key, submit, waitFor }) => {
          await submit("/model")
          await waitFor(() => screen().includes("Select model") && screen().includes("Fable"), "OAuth Fable picker")
          const rendered = screen()
          expect(rendered).toContain(expectedDefault)
          expect(rendered).toContain("Fable 5.2")
          await key("\x1b")
          await waitFor(() => !screen().includes("Select model"), "close OAuth picker")
        },
      })
    }

    await runPty({
      label: `fable-oauth-${label}-disabled`,
      binary,
      oauth: { subscriptionType: "max" },
      settings: { availableModels: ["sonnet", "haiku"] },
      actions: async ({ screen, key, submit, waitFor }) => {
        await submit("/model")
        await waitFor(() => screen().includes("Select model"), "restricted OAuth picker")
        await Bun.sleep(250)
        expect(screen()).not.toContain("Fable 5.2")
        await key("\x1b")
        await waitFor(() => !screen().includes("Select model"), "close restricted OAuth picker")
      },
    })
  }
}, 90000)

test("ultracode max fallback enables Opus 4.6 across CLI usage, hints, help, valid options, slider, picker, persistence and notifications while preserving negative controls", async () => {
  const stockUsage = await runPrint(control, false, ["--model", "claude-opus-4-6", "-p", "/effort"])
  const patchedUsage = await runPrint(patched, false, ["--model", "claude-opus-4-6", "-p", "/effort"])
  expect(stockUsage.code).toBe(0)
  expect(patchedUsage.code).toBe(0)
  expect(stockUsage.out).toBe("Usage: /effort <low|medium|high|xhigh|max|auto>")
  expect(patchedUsage.out).toBe("Usage: /effort <low|medium|high|xhigh|max|auto|ultracode [on|off]>")

  await runPty({
    label: "ultracode-stock-opus46",
    binary: control,
    args: ["--model", "claude-opus-4-6"],
    actions: async ({ screen, key, submit, waitFor }) => {
      await key("/effort ")
      await waitFor(() => screen().includes("[low|medium|high|xhigh|max|auto]"), "stock effort usage hint")
      expect(screen()).not.toContain("ultracode [on|off]")
      await key("\x15")
      await Bun.sleep(200)

      await submit("/effort help")
      await waitFor(() => screen().includes("Effort levels:"), "stock effort help")
      expect(screen()).not.toContain("Ultracode (any effort level")

      await submit("/effort bogus")
      await waitFor(() => screen().includes("Options: low, medium, high, xhigh, max, auto"), "stock valid options")
      expect(screen()).not.toContain("ultracode [on|off]")

      await submit("/effort ultracode")
      await waitFor(() => screen().includes("Ultracode isn't available on claude-opus-4-6"), "stock ultracode reject")
    },
  })

  await runPty({
    label: "ultracode-patched-opus46",
    binary: patched,
    args: ["--model", "claude-opus-4-6"],
    actions: async ({ screen, key, submit, waitFor, home }) => {
      await key("/effort ")
      await waitFor(
        () => screen().includes("[low|medium|high|xhigh|max|auto|ultracode [on|off]]"),
        "patched effort usage hint",
      )
      await key("\x15")
      await Bun.sleep(200)

      await submit("/effort help")
      await waitFor(() => screen().includes("Ultracode (any effort level, this session only):"), "patched effort help")
      expect(screen()).toContain("ultracode [on|off]")

      await submit("/effort bogus")
      await waitFor(
        () => screen().includes("Options: low, medium, high, xhigh, max, auto, ultracode [on|off]"),
        "patched valid options",
      )

      await submit("/effort ultracode")
      await waitFor(() => screen().includes("Ultracode on (this session only)"), "patched ultracode enable")
      expect(screen()).toContain("Effort stays high")
      const afterUltracode = JSON.parse(readFileSync(resolve(home, ".claude/settings.json"), "utf8")) as Record<
        string,
        unknown
      >
      expect(afterUltracode.model).toBeUndefined()
      expect(afterUltracode.effortLevel).toBeUndefined()

      await submit("/effort current")
      await waitFor(
        () => screen().includes("Effort level: auto (currently high) · Ultracode on"),
        "patched effort current report",
      )

      await submit("/effort")
      await waitFor(() => screen().includes("tab to toggle") && screen().includes("Ultracode"), "patched slider")
      await key("\x1b")
      await waitFor(() => !screen().includes("tab to toggle"), "close slider")

      await submit("/model")
      await waitFor(() => screen().includes("Select model") && screen().includes("Ultracode on"), "patched picker")
      await key("\x1b[C")
      await waitFor(() => screen().includes("Max effort"), "picker right to max")
      await key("s")
      await waitFor(() => !screen().includes("Select model") && screen().includes("◈ max"), "picker session apply")
      expect(screen()).toContain("ultracode")
      const afterSessionPick = JSON.parse(readFileSync(resolve(home, ".claude/settings.json"), "utf8")) as Record<
        string,
        unknown
      >
      expect(afterSessionPick.model).toBeUndefined()
      expect(afterSessionPick.effortLevel).toBeUndefined()

      await submit("/model")
      await waitFor(() => screen().includes("Select model"), "reopen picker for Enter persist")
      await key("\x1b[D")
      await waitFor(() => screen().includes("High effort"), "picker left to high")
      await key("\x1b[C")
      await waitFor(() => screen().includes("Max effort"), "picker right back to max")
      await key("\r")
      await waitFor(
        () => !screen().includes("Select model") && screen().includes("saved as your default for new sessions"),
        "picker Enter persist",
      )
      const persisted = JSON.parse(readFileSync(resolve(home, ".claude/settings.json"), "utf8")) as Record<
        string,
        unknown
      >
      expect(persisted.model).toBe("claude-opus-4-6")
      expect(persisted.effortLevel).toBeUndefined()

      await submit("/effort ultracode off")
      await waitFor(() => screen().includes("Ultracode off"), "patched ultracode off")
    },
  })

  await runPty({
    label: "ultracode-patched-haiku-reject",
    binary: patched,
    args: ["--model", "claude-haiku-4-5-20251001"],
    actions: async ({ screen, submit, waitFor }) => {
      await submit("/effort ultracode")
      await waitFor(
        () => screen().includes("Ultracode isn't available on claude-haiku-4-5-20251001"),
        "haiku ultracode reject",
      )
    },
  })

  await runPty({
    label: "ultracode-patched-workflows-disabled",
    binary: patched,
    args: ["--model", "claude-opus-4-6"],
    env: { CLAUDE_CODE_DISABLE_WORKFLOWS: "1" },
    actions: async ({ screen, submit, waitFor }) => {
      await submit("/effort ultracode")
      await waitFor(
        () => screen().includes("Ultracode needs dynamic workflows turned on"),
        "disabled workflows ultracode reject",
      )
    },
  })

  await runPty({
    label: "ultracode-patched-max-cap-negated",
    binary: patched,
    args: ["--model", "claude-opus-4-6"],
    env: { CLAUDE_CODE_MODEL_CAPABILITIES: "claude-opus-4-6=-max_effort" },
    actions: async ({ screen, submit, waitFor }) => {
      await submit("/effort ultracode")
      await waitFor(
        () => screen().includes("Ultracode isn't available on claude-opus-4-6"),
        "negated max_effort ultracode reject",
      )
    },
  })
}, 120000)

// Offline settings retries can consume 20s per invocation. Keep the individual 30s process limit.
test("model-effort-capabilities Mod translates custom slot capability and effort declarations before native capability checks", async () => {
  const enableEnv = {
    ANTHROPIC_CUSTOM_MODEL_OPTION_2: "claude-opus-4-6",
    ANTHROPIC_CUSTOM_MODEL_OPTION_2_SUPPORTED_CAPABILITIES: "effort,max_effort,xhigh_effort",
  }
  const stockEnable = await runPrint(
    control,
    false,
    ["--model", "claude-opus-4-6", "--effort", "xhigh", "--tools", "", "-p", "hello"],
    enableEnv,
  )
  const patchedEnable = await runPrint(
    patched,
    true,
    ["--model", "claude-opus-4-6", "--effort", "xhigh", "--tools", "", "-p", "hello"],
    enableEnv,
  )
  expect(stockEnable.code, stockEnable.err).toBe(0)
  expect(patchedEnable.code, patchedEnable.err).toBe(0)
  expect(stockEnable.messages).toEqual([{ model: "claude-opus-4-6", effort: "high" }])
  expect(patchedEnable.messages).toEqual([{ model: "claude-opus-4-6", effort: "xhigh" }])

  const impliedEffort = await runPrint(
    patched,
    true,
    ["--model", "claude-opus-4-6", "--effort", "xhigh", "--tools", "", "-p", "hello"],
    {
      ANTHROPIC_CUSTOM_MODEL_OPTION_2: "claude-opus-4-6",
      ANTHROPIC_CUSTOM_MODEL_OPTION_2_EFFORT_LEVEL: "xhigh",
    },
  )
  expect(impliedEffort.code, impliedEffort.err).toBe(0)
  expect(impliedEffort.messages).toEqual([{ model: "claude-opus-4-6", effort: "xhigh" }])

  const restrictEnv = {
    ANTHROPIC_CUSTOM_MODEL_OPTION_2: "provider/slot-two-limited",
    ANTHROPIC_CUSTOM_MODEL_OPTION_2_SUPPORTED_CAPABILITIES: "effort",
  }
  const stockRestrict = await runPrint(
    control,
    false,
    ["--model", "provider/slot-two-limited", "--effort", "xhigh", "--tools", "", "-p", "hello"],
    restrictEnv,
  )
  const patchedRestrict = await runPrint(
    patched,
    true,
    ["--model", "provider/slot-two-limited", "--effort", "xhigh", "--tools", "", "-p", "hello"],
    restrictEnv,
  )
  expect(stockRestrict.code, stockRestrict.err).toBe(0)
  expect(patchedRestrict.code, patchedRestrict.err).toBe(0)
  expect(stockRestrict.messages).toEqual([{ model: "provider/slot-two-limited", effort: "xhigh" }])
  expect(patchedRestrict.messages).toEqual([{ model: "provider/slot-two-limited", effort: "high" }])

  const emptyEnv = {
    ANTHROPIC_CUSTOM_MODEL_OPTION_2: "provider/no-effort",
    ANTHROPIC_CUSTOM_MODEL_OPTION_2_SUPPORTED_CAPABILITIES: "",
  }
  const stockEmpty = await runPrint(
    control,
    false,
    ["--model", "provider/no-effort", "--effort", "high", "--tools", "", "-p", "hello"],
    emptyEnv,
  )
  const patchedEmpty = await runPrint(
    patched,
    true,
    ["--model", "provider/no-effort", "--effort", "high", "--tools", "", "-p", "hello"],
    emptyEnv,
  )
  expect(stockEmpty.code, stockEmpty.err).toBe(0)
  expect(patchedEmpty.code, patchedEmpty.err).toBe(0)
  expect(stockEmpty.messages).toEqual([{ model: "provider/no-effort", effort: "high" }])
  expect(patchedEmpty.messages).toEqual([{ model: "provider/no-effort", effort: undefined }])

  const userPrecedence = await runPrint(
    patched,
    true,
    ["--model", "claude-opus-4-6", "--effort", "xhigh", "--tools", "", "-p", "hello"],
    {
      ...enableEnv,
      CLAUDE_CODE_MODEL_CAPABILITIES: "claude-opus-4-6=-xhigh_effort",
    },
  )
  expect(userPrecedence.code, userPrecedence.err).toBe(0)
  expect(userPrecedence.messages).toEqual([{ model: "claude-opus-4-6", effort: "high" }])

  await runPty({
    label: "slot2-caps-pty-restrict",
    binary: patched,
    withPlugin: true,
    args: ["--model", "provider/slot-two-limited"],
    env: restrictEnv,
    actions: async ({ screen, submit, waitFor }) => {
      await submit("/effort xhigh")
      await waitFor(() => screen().includes("● high · /effort"), "slot 2 xhigh rejected in PTY")
    },
  })
}, 300000)

test("custom-model-slots native edits add slots 2..10 to picker with alias dedup, recognize and prevalidate without probes, and apply per-slot default effort", async () => {
  const receipt = JSON.parse(readFileSync(resolve(root, directory, "receipt.json"), "utf8")) as Receipt
  const bytes = readFileSync(patched)
  for (const name of [
    "custom_model_slots.picker_slot1_dedup",
    "custom_model_slots.picker_append_slots",
    "custom_model_slots.recognize_is_known",
    "custom_model_slots.recognize_env_array",
    "custom_model_slots.validate_async_skip_probe",
    "custom_model_slots.validate_sync_prevalidate",
    "custom_model_slots.default_effort_getter",
    "custom_model_slots.resolve_effort_precedence",
    "custom_model_slots.cave",
  ]) {
    const edit = receipt.aotEdits.find((e) => e.name === name)
    expect(edit, `missing edit ${name}`).toBeDefined()
    if (!edit) continue
    expect(edit.original.length).toBe(edit.patched.length)
    expect(bytes.toString("hex", edit.fileOffset, edit.fileOffset + edit.patched.length / 2)).toBe(edit.patched)
  }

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

  // 1. Picker insertion (slots 2..10) + alias-aware duplicate suppression
  await runPty({
    label: "custom-slots-stock-picker",
    binary: control,
    env: slotEnv,
    actions: async ({ screen, key, submit, waitFor }) => {
      await submit("/model")
      await waitFor(() => screen().includes("Select model") && screen().includes("Slot One"), "stock slot 1 picker")
      await Bun.sleep(200)
      expect(screen()).not.toContain("Slot Two")
      expect(screen()).not.toContain("provider/custom-slot-3")
      await key("\x1b")
      await waitFor(() => !screen().includes("Select model"), "close stock picker")
    },
  })

  await runPty({
    label: "custom-slots-patched-picker",
    binary: patched,
    env: slotEnv,
    actions: async ({ screen, key, submit, waitFor }) => {
      await submit("/model")
      await waitFor(
        () => screen().includes("Select model") && screen().includes("Slot Two"),
        "patched slots 1..3 picker",
      )
      const rendered = screen()
      expect(rendered).toContain("Slot One")
      expect(rendered).toContain("Slot Two")
      expect(rendered).toContain("Second slot desc")
      expect(rendered).toContain("provider/custom-slot-3")
      expect(rendered).toContain("Custom model 3 (provider/custom-slot-3)")
      expect(rendered).not.toContain("Hidden Alias Dup")
      await key("\x1b")
      await waitFor(() => !screen().includes("Select model"), "close patched picker")
    },
  })

  // 2. Recognition & probe-free validation on slot 2 vs 404 stub + unconfigured negative control
  await runPty({
    label: "custom-slots-stock-validate-probe",
    binary: control,
    rejectMessages: true,
    env: slotEnv,
    actions: async ({ screen, submit, waitFor, requests }) => {
      await submit("/model provider/custom-slot-2")
      await waitFor(
        () =>
          screen().includes("not found") ||
          screen().includes("Failed") ||
          requests().some((r) => r.path.endsWith("/messages")),
        "stock probes slot 2",
      )
      expect(requests().filter((r) => r.path.endsWith("/messages")).length).toBeGreaterThan(0)
    },
  })

  await runPty({
    label: "custom-slots-patched-validate-no-probe",
    binary: patched,
    rejectMessages: true,
    env: slotEnv,
    actions: async ({ screen, submit, waitFor, requests }) => {
      await submit("/model provider/custom-slot-2")
      await waitFor(
        () => screen().includes("Set model to") && screen().includes("provider/custom-slot-2"),
        "patched accepts slot 2",
      )
      expect(requests().filter((r) => r.path.endsWith("/messages")).length).toBe(0)
      expect(screen()).not.toContain("unrecognized")

      await submit("/model provider/unconfigured-model-xyz")
      await waitFor(
        () => requests().some((r) => r.path.endsWith("/messages")),
        "patched still probes unconfigured model",
      )
      expect(requests().filter((r) => r.path.endsWith("/messages")).length).toBeGreaterThan(0)
    },
  })

  // 3. Per-slot default effort without global leakage + CLI/env precedence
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
  const patchedSlotBeatsEnv = await runPrint(
    patched,
    false,
    ["--model", "provider/custom-effort-2", "--tools", "", "-p", "hello"],
    { ...effortSlotEnv, CLAUDE_CODE_EFFORT_LEVEL: "medium" },
  )
  const patchedCliBeatsSlot = await runPrint(
    patched,
    false,
    ["--model", "provider/custom-effort-2", "--effort", "high", "--tools", "", "-p", "hello"],
    effortSlotEnv,
  )
  expect(stockSlotEff.code, stockSlotEff.err).toBe(0)
  expect(patchedSlotEff.code, patchedSlotEff.err).toBe(0)
  expect(patchedOpusNoLeak.code, patchedOpusNoLeak.err).toBe(0)
  expect(patchedSlotBeatsEnv.code, patchedSlotBeatsEnv.err).toBe(0)
  expect(patchedCliBeatsSlot.code, patchedCliBeatsSlot.err).toBe(0)
  expect(stockSlotEff.messages).toEqual([{ model: "provider/custom-effort-2", effort: "high" }])
  expect(patchedSlotEff.messages).toEqual([{ model: "provider/custom-effort-2", effort: "low" }])
  expect(patchedOpusNoLeak.messages).toEqual([{ model: "claude-opus-4-6", effort: "high" }])
  expect(patchedSlotBeatsEnv.messages).toEqual([{ model: "provider/custom-effort-2", effort: "low" }])
  expect(patchedCliBeatsSlot.messages).toEqual([{ model: "provider/custom-effort-2", effort: "high" }])
}, 120000)

test("model-effort-ui native edits isolate per-model effort, guard CLI --effort, scope slider non-persistently, and report effort echoes", async () => {
  const receiptPath = resolve(root, directory, "receipt.json")
  const liveReport = deriveAotAdmissionFromReceipt(receiptPath, { root })
  const receipt = JSON.parse(readFileSync(receiptPath, "utf8")) as Receipt
  expect(receipt.releaseEligible).toBe(liveReport.releaseEligible)
  const bytes = readFileSync(patched)
  const stockBytes = readFileSync(control)
  // The 16-by-128-byte table is now allocated lazily. Only its pointer lives in ELF padding.
  const pointer = sym("model_effort_padding_start")
  expect(sym("model_effort_padding_end") - pointer).toBe(8)
  expect(stockBytes.readBigUInt64LE(pointer)).toBe(0n)
  expect(bytes.readBigUInt64LE(pointer)).toBe(0n)
  const tableCode = receipt.aotEdits.find((edit) => edit.name === "custom_model_slots.cave")
  if (!tableCode) throw new Error("missing effort table allocation")
  const machineCode = bytes.toString("hex", tableCode.fileOffset, tableCode.fileOffset + tableCode.patched.length / 2)
  expect(machineCode.match(/4c8b3c25f8ef4c0a/g)).toHaveLength(3)
  expect(machineCode.match(/f04c0fb13c25f8ef4c0a/g)).toHaveLength(1)

  for (const name of [
    "model_effort_ui.app_state_effort",
    "model_effort_ui.persist_effort_session_only",
    "model_effort_ui.command_cli_pin_guard",
    "model_effort_ui.effort_current_report",
    "model_effort_ui.slider_guard",
    "model_effort_ui.slider_initial",
    "model_effort_ui.slider_scope_footer_a",
    "model_effort_ui.slider_scope_footer_b",
    "model_effort_ui.inline_echo",
    "model_effort_ui.model_echo",
    "model_effort_ui.cave",
  ]) {
    const edit = receipt.aotEdits.find((e) => e.name === name)
    expect(edit, `missing edit ${name}`).toBeDefined()
    if (!edit) continue
    expect(edit.original.length).toBe(edit.patched.length)
    expect(bytes.toString("hex", edit.fileOffset, edit.fileOffset + edit.patched.length / 2)).toBe(edit.patched)
  }

  // 1. Paired slider-guard & CLI --effort launch-pin lock
  await runPty({
    label: "model-effort-ui-stock-cli-pin",
    binary: control,
    args: ["--model", "claude-opus-4-6", "--effort", "low"],
    actions: async ({ screen, key, submit, waitFor }) => {
      await submit("/effort")
      await waitFor(() => screen().includes("←/→ to adjust"), "stock opens editable slider under --effort")
      await key("\x1b")
      await waitFor(() => !screen().includes("←/→ to adjust"), "close stock slider")

      await submit("/effort high")
      await waitFor(() => screen().includes("Set effort level to high"), "stock allows /effort mutation under --effort")
    },
  })

  await runPty({
    label: "model-effort-ui-patched-cli-pin",
    binary: patched,
    args: ["--model", "claude-opus-4-6", "--effort", "low"],
    actions: async ({ screen, submit, waitFor }) => {
      await submit("/effort")
      await waitFor(
        () => screen().includes("Current effort level: low (CLI --effort for claude-opus-4-6)"),
        "patched slider-guard renders status instead of slider",
      )
      expect(screen()).not.toContain("←/→ to adjust")

      await submit("/effort max")
      await waitFor(
        () => screen().includes("Not applied: CLI --effort holds claude-opus-4-6 at low this session."),
        "patched /effort <level> refuses under CLI --effort",
      )

      await submit("/effort current")
      await waitFor(
        () => screen().includes("Current effort level: low (CLI --effort for claude-opus-4-6)"),
        "patched /effort current reports CLI pin",
      )
    },
  })

  await runPty({
    label: "model-effort-ui-patched-haiku-guard",
    binary: patched,
    args: ["--model", "claude-haiku-4-5-20251001"],
    actions: async ({ screen, submit, waitFor }) => {
      await submit("/effort")
      await waitFor(
        () =>
          screen().includes(
            "Current effort level: backend default (effort not supported for claude-haiku-4-5-20251001)",
          ),
        "patched slider-guard reports unsupported model",
      )
      expect(screen()).not.toContain("←/→ to adjust")
    },
  })

  // 2. Paired slider-scope, non-persisting Enter, per-model isolation (A -> B -> custom -> A), inline-echo, model-echo & /effort current
  await runPty({
    label: "model-effort-ui-stock-scope-and-echo",
    binary: control,
    args: ["--model", "claude-opus-4-6"],
    actions: async ({ screen, key, submit, waitFor, home }) => {
      await submit("/effort")
      await waitFor(
        () => screen().includes("use this session only") && screen().includes("enter to save"),
        "stock slider shows global save footer",
      )
      await key("\x1b[D")
      await Bun.sleep(150)
      await key("\r")
      await waitFor(
        () => !screen().includes("enter to save") && screen().includes("saved as your default for new sessions"),
        "stock slider Enter saves",
      )
      await Bun.sleep(150)
      const afterSave = JSON.parse(readFileSync(resolve(home, ".claude/settings.json"), "utf8")) as Record<
        string,
        unknown
      >
      expect(Object.keys(afterSave).filter((k) => k !== "skipDangerousModePermissionPrompt").length).toBeGreaterThan(0)
      expect(JSON.stringify(afterSave)).toContain("medium")

      await submit("/model sonnet")
      await waitFor(() => screen().includes("Set model to Sonnet 5.6"), "stock inline /model")
      expect(screen()).not.toContain("Current model runs with")

      await submit("/effort current")
      await waitFor(
        () => screen().includes("Effort level") || screen().includes("Current effort"),
        "stock /effort current",
      )
      expect(screen()).not.toContain("for claude-sonnet-5-6")
    },
  })

  await runPty({
    label: "model-effort-ui-patched-isolation-and-echoes",
    binary: patched,
    args: ["--model", "claude-opus-4-6"],
    env: {
      ANTHROPIC_CUSTOM_MODEL_OPTION_2: "provider/custom-ui-2",
      ANTHROPIC_CUSTOM_MODEL_OPTION_2_EFFORT_LEVEL: "low",
    },
    actions: async ({ screen, key, submit, waitFor, home }) => {
      // Open /effort slider on Opus 4.6 (default high): verify scope footer, move right to xhigh/max, Enter does NOT persist effortLevel
      await submit("/effort")
      await waitFor(
        () => screen().includes("s to apply (this model, this session) · enter to apply to this model"),
        "patched slider shows model-session scope footer",
      )
      await key("\x1b[C")
      await Bun.sleep(150)
      await key("\x1b[C")
      await Bun.sleep(150)
      await key("\r")
      await waitFor(() => !screen().includes("apply to this model"), "patched slider Enter applies")
      const afterSlider = JSON.parse(readFileSync(resolve(home, ".claude/settings.json"), "utf8")) as Record<
        string,
        unknown
      >
      expect(afterSlider).toEqual({ skipDangerousModePermissionPrompt: true })

      await submit("/effort current")
      await waitFor(
        () => screen().includes("Current effort level: max (this session for claude-opus-4-6)"),
        "patched /effort current shows opus session max",
      )

      // Switch to Sonnet 5.6 via inline /model: verify inline-echo, isolated default (medium, not opus max), slider-initial, and picker model-echo
      await submit("/model sonnet")
      await waitFor(
        () => screen().includes("Current model runs with medium effort (model default for claude-sonnet-5-6)"),
        "patched inline-echo reports sonnet model default",
      )

      await submit("/effort current")
      await waitFor(
        () => screen().includes("Effort level: auto (currently medium) (model default for claude-sonnet-5-6)"),
        "patched /effort current shows sonnet isolated default",
      )

      // Slider on Sonnet initializes at medium (index 1); pressing Left once selects low (proving it did NOT initialize at opus max)
      await submit("/effort")
      await waitFor(() => screen().includes("apply (this model, this session)"), "patched slider opens on sonnet")
      await key("\x1b[D")
      await Bun.sleep(150)
      await key("\r")
      await waitFor(() => !screen().includes("apply (this model, this session)"), "patched sonnet slider apply")
      await Bun.sleep(150)
      const afterSonnetSlider = JSON.parse(readFileSync(resolve(home, ".claude/settings.json"), "utf8")) as Record<
        string,
        unknown
      >
      expect(afterSonnetSlider).toEqual({ skipDangerousModePermissionPrompt: true, model: "sonnet" })
      await submit("/effort current")
      await waitFor(
        () => screen().includes("Current effort level: low (this session for claude-sonnet-5-6)"),
        "sonnet slider initialized at medium so Left->low",
      )

      // Reset Sonnet to auto and confirm via /model picker Enter: model-echo includes effort+source+slug and settings.json keeps effortLevel undefined
      await submit("/effort auto")
      await waitFor(() => screen().includes("auto"), "reset sonnet to auto")
      await submit("/model")
      await waitFor(() => screen().includes("Select model"), "open patched /model picker on sonnet")
      await key("\r")
      await waitFor(
        () =>
          !screen().includes("Select model") &&
          screen().includes("with medium effort (model default for claude-sonnet-5-6)"),
        "patched picker model-echo reports resolved effort, source and slug",
      )
      const afterPicker = JSON.parse(readFileSync(resolve(home, ".claude/settings.json"), "utf8")) as Record<
        string,
        unknown
      >
      expect(afterPicker).toEqual({ skipDangerousModePermissionPrompt: true, model: "sonnet" })

      // Switch to custom slot 2: verify configured default source in inline-echo and /effort current
      await submit("/model provider/custom-ui-2")
      await waitFor(
        () => screen().includes("Current model runs with low effort (configured default for provider/custom-ui-2)"),
        "patched inline-echo reports custom slot configured default",
      )
      await submit("/effort current")
      await waitFor(
        () => screen().includes("Effort level: auto (currently low) (configured default for provider/custom-ui-2)"),
        "patched /effort current reports custom slot configured default",
      )

      // Switch back to Opus 4.6 (A -> B -> custom -> A): Opus session max is restored!
      await submit("/model claude-opus-4-6")
      await waitFor(
        () => screen().includes("Current model runs with max effort (this session for claude-opus-4-6)"),
        "patched inline-echo restores opus session max",
      )
      await submit("/effort current")
      await waitFor(
        () => screen().includes("Current effort level: max (this session for claude-opus-4-6)"),
        "patched /effort current restores opus session max",
      )
    },
  })
  recordOracleCheck({
    oracleIds: [
      "model-effort-ui/inline-echo",
      "model-effort-ui/model-echo",
      "model-effort-ui/model-effort-current",
      "model-effort-ui/slider-guard",
      "model-effort-ui/slider-initial",
      "model-effort-ui/slider-scope",
    ],
    platform: "linux-x64",
    evidenceClass: "runtime",
    check:
      "aot/native-picker-effort.test.ts: model-effort-ui isolates per-model effort, guards CLI --effort, scopes slider non-persistently, and reports effort echoes",
    outcome: "passed",
  })
}, 120000)

test("Agent slot defaults, explicit effort, fork inheritance and direct model validation", async () => {
  const model = "provider/effort-child"
  const env = {
    ANTHROPIC_DEFAULT_SONNET_MODEL: model,
    ANTHROPIC_CUSTOM_MODEL_OPTION_2: model,
    ANTHROPIC_CUSTOM_MODEL_OPTION_2_EFFORT_LEVEL: "medium",
    CLAUDE_CODE_EFFORT_LEVEL: "high",
  }
  const args = ["--model", "claude-opus-4-6", "--tools", "Agent", "--allowedTools", "Agent", "-p", "delegate"]
  for (const binary of [control, patched]) {
    for (const effort of [undefined, "low"]) {
      const result = await runPrint(binary, false, args, env, { model: "sonnet", effort })
      expect(result.code, result.err).toBe(0)
      expect(result.agentProperties?.model?.enum).toEqual(["sonnet", "opus", "haiku", "fable"])
      expect(result.agentProperties?.effort).toBeUndefined()
      expect(result.messages.filter((m) => m.model === model)).toEqual([
        { model, effort: binary === control ? "high" : "medium" },
      ])
      expect(result.messages.at(-1)).toEqual({ model: "claude-opus-4-6", effort: "high" })
    }
    const inherited = { ...env, CLAUDE_CODE_EFFORT_LEVEL: undefined }
    const settings = { effortLevel: "high" }
    const slotDefault = binary === control ? "high" : "medium"
    for (const effort of [undefined, "low"]) {
      const child = await runPrint(binary, false, args, inherited, { model: "sonnet", effort }, settings)
      expect(child.code, child.err).toBe(0)
      expect(child.agentProperties?.effort).toBeDefined()
      expect(child.messages.filter((m) => m.model === model)).toEqual([{ model, effort: effort ?? slotDefault }])
      expect(child.messages.at(-1)).toEqual({ model: "claude-opus-4-6", effort: "high" })
    }
    const fork = await runPrint(
      binary,
      false,
      ["--model", model, ...args.slice(2)],
      inherited,
      { model: "opus", effort: "low", subagent_type: "fork" },
      settings,
    )
    expect(fork.code, fork.err).toBe(0)
    expect(fork.forkDispatched).toBe(true)
    for (const message of fork.messages) expect(message).toEqual({ model, effort: slotDefault })
    const direct = await runPrint(binary, false, args, env, { model, effort: "low" })
    expect(direct.code, direct.err).toBe(0)
    expect(direct.rejectedModel).toBe(true)
    expect(direct.messages.some((m) => m.model === model)).toBe(false)
  }
}, 450000)
