import { afterAll, beforeAll, expect, test } from "bun:test"
import { chmodSync, copyFileSync, cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { resolve } from "node:path"
import { Terminal } from "@xterm/headless"
import { directory, stock as stockPath } from "../../patch/aot-linux"
import { startClaudeApiStub } from "../helpers/claude-api-stub"
import { EventConditions } from "../helpers/event-conditions"
import { submitPtyText } from "../helpers/pty-input"
import { requestBody, respond } from "../helpers/workflow-history-stub"

const root = resolve(import.meta.dir, "../../..")
const suite = mkdtempSync(resolve(root, "staging/aot-native-picker-effort-"))
const control = resolve(suite, "claude-stock")
const patched = resolve(root, directory, "claude")
const plugin = resolve(suite, "plugin")
const apiKey = "sk-ant-dummy-local"

type Receipt = {
  releaseEligible: boolean
  aotEdits: { name: string; fileOffset: number; original: string; patched: string }[]
  patches: { name: string; replacement: string }[]
}

beforeAll(() => {
  copyFileSync(resolve(root, stockPath), control)
  const hash = new Bun.CryptoHasher("sha256")
  hash.update(new Uint8Array(readFileSync(control)))
  expect(hash.digest("hex")).toBe("4e4eea994ca6eb684ac161b897e1871aa286d900b57cd7a0a813c96cdc394fb9")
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
    lastOnboardingVersion: "2.1.347",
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
) {
  const { home, configDir } = setupHome("print-")
  const stub = await startClaudeApiStub({
    responder(request) {
      if (request.path.endsWith("/count_tokens")) return Response.json({ input_tokens: 1 })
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
    return { code, out: out.trim(), err: err.trim(), messages }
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
  actions: (ctx: PtyContext) => Promise<void>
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
  const receipt = JSON.parse(readFileSync(resolve(root, directory, "receipt.json"), "utf8")) as Receipt
  expect(receipt.releaseEligible).toBe(false)
  const bytes = readFileSync(patched)
  const gate = receipt.aotEdits.find((edit) => edit.name === "ultracode_opus46_max.capability_fallback")
  const cave = receipt.aotEdits.find((edit) => edit.name === "ultracode_opus46_max.capability_fallback_cave")
  expect(gate).toBeDefined()
  expect(cave).toBeDefined()
  expect(gate?.fileOffset).toBe(0x9863e49)
  expect(cave?.fileOffset).toBe(0x114c2100)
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
}, 120000)
