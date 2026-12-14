import { afterAll, afterEach, expect, test } from "bun:test"
import { createHash } from "node:crypto"
import { existsSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir, userInfo } from "node:os"
import { join } from "node:path"
import { patchApplies } from "../lib/apply-patches"
import { loadPatchEntriesFromFile } from "../lib/patch-files"
import { runtimePreloadArguments } from "../lib/runtime-support"
import { targetVersion } from "../lib/target"
import { hasDarwinStagedGraph } from "./adapters/macos-keychain"
import { type CapturedCommand, captureCommand } from "./helpers/captured-command"
import { startClaudeApiStub } from "./helpers/claude-api-stub"
import { writeGraphCredentialHarness } from "./helpers/keychain-graph-harness"
import { keychainOracleTest } from "./helpers/oracle-test"
import {
  makeScriptCommand,
  normalizeTuiOutput,
  shellEnvironment,
  shellQuote,
  withProcessGroupTimeout,
} from "./helpers/pty"
import { renderRunnableBundle } from "./helpers/render-runnable-bundle"

const ROOT = join(import.meta.dir, "..", "..")
const tempDirs: string[] = []
const RENDER_DIR = realpathSync(mkdtempSync(join(tmpdir(), "patched-cc-keychain-render-")))
const GRAPH_TARGET = hasDarwinStagedGraph(ROOT, targetVersion())
const BUNDLE = await renderRunnableBundle({
  root: ROOT,
  version: targetVersion(),
  outDir: RENDER_DIR,
  patchFiles: ["explicit-macos-keychain.toml"],
})
// These tests exercise the rendered patched bundle. The bump lane runs the
// tool-test step before render, so skip when the rendered bundle is absent;
// CI and the release lane always render before tests.
const RENDERED = existsSync(BUNDLE)
if (process.env.PATCH_OBLIGATION_EVIDENCE_REQUIRED === "1" && (process.platform !== "darwin" || !RENDERED)) {
  throw new Error("macOS Keychain obligation evidence requires a rendered bundle on real macOS")
}
const MATERIALIZED_ENV = "PATCHED_CLAUDE_CODE_MATERIALIZED_CREDENTIALS"
const SECURITY_FIXTURE_TIMEOUT_MS = 35_000

test("active Keychain patches preserve the bridge ABI literal across minifier renames", () => {
  const entries = loadPatchEntriesFromFile(join(ROOT, "patches", "explicit-macos-keychain.toml")).filter(
    (entry) => patchApplies(entry, targetVersion()) && (!entry.platforms || entry.platforms.includes("darwin-arm64")),
  )
  const bridgeKeys = entries.flatMap((entry) => {
    const snippets = entry.transform ? Object.values(entry.transform) : [entry.replacement]
    return snippets.flatMap((snippet) =>
      typeof snippet === "string"
        ? [...snippet.matchAll(/Symbol\.for\(["'](patched-claude-code\.macos-keychain\.[^"']+)["']\)/g)].map(
            (match) => ({ entry: entry.name, key: match[1] }),
          )
        : [],
    )
  })
  expect(bridgeKeys.length).toBeGreaterThan(0)
  for (const { entry, key } of bridgeKeys) {
    // v1 is the repo-owned protocol version, not an upstream minified identifier.
    expect({ entry, key }).toEqual({ entry, key: "patched-claude-code.macos-keychain.v1" })
  }
})
// Keychain tests own their credential source. Explicit per-case overrides are
// applied after this object when a test intentionally exercises env credentials.
const CLEARED_CALLER_AUTH_ENV = {
  ANTHROPIC_API_KEY: undefined,
  ANTHROPIC_AUTH_TOKEN: undefined,
  CLAUDE_CODE_OAUTH_TOKEN: undefined,
} as const

// Every current target is a dual-graph bundle, so the harness is written
// against the rendered graph.
type SecurityResult = {
  exitCode: number
  stdout: string
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true, force: true })
})

afterAll(() => {
  rmSync(RENDER_DIR, { recursive: true, force: true })
})

function makeTempDir(prefix: string): string {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), prefix)))
  tempDirs.push(dir)
  return dir
}

function security(args: string[], input?: string): SecurityResult {
  const result = Bun.spawnSync({
    cmd: ["/usr/bin/security", ...args],
    stdin: input === undefined ? "ignore" : new Blob([input]),
    stdout: "pipe",
    stderr: "pipe",
    timeout: SECURITY_FIXTURE_TIMEOUT_MS,
    killSignal: "SIGKILL",
  })
  if (result.signalCode === "SIGKILL") {
    throw new Error(`/usr/bin/security timed out after ${SECURITY_FIXTURE_TIMEOUT_MS}ms: ${args.join(" ")}`)
  }
  return { exitCode: result.exitCode, stdout: result.stdout.toString().trim() }
}

function accountName(): string {
  return process.env.USER || userInfo().username
}

function serviceName(configDir: string, suffix: "" | "-credentials"): string {
  const hash = createHash("sha256").update(configDir).digest("hex").slice(0, 8)
  return `Claude Code${suffix}-${hash}`
}

function createAndUnlockKeychain(path: string): void {
  const password = `synthetic-${crypto.randomUUID()}`
  expect(security(["create-keychain", "-p", password, path]).exitCode).toBe(0)
  expect(security(["unlock-keychain", "-p", password, path]).exitCode).toBe(0)
}

function writeGenericPassword(path: string, service: string, account: string, value: string): void {
  expect(
    security([
      "add-generic-password",
      "-U",
      "-a",
      account,
      "-s",
      service,
      "-X",
      Buffer.from(value, "utf8").toString("hex"),
      path,
    ]).exitCode,
  ).toBe(0)
}

function readGenericPassword(path: string, service: string, account: string): SecurityResult {
  return security(["find-generic-password", "-a", account, "-w", "-s", service, path])
}

function deleteGenericPassword(path: string, service: string, account: string): void {
  const result = security(["delete-generic-password", "-a", account, "-s", service, path])
  expect([0, 44]).toContain(result.exitCode)
}

function prepareProfile(home: string): string {
  const configDir = join(home, ".claude")
  const state = {
    hasCompletedOnboarding: true,
    projects: { [home]: { hasTrustDialogAccepted: true } },
    theme: "dark",
  }
  mkdirSync(configDir, { recursive: true })
  writeFileSync(join(configDir, "settings.json"), `${JSON.stringify({ theme: "dark" })}\n`)
  writeFileSync(join(home, ".claude.json"), `${JSON.stringify(state)}\n`)
  writeFileSync(join(configDir, ".claude.json"), `${JSON.stringify(state)}\n`)
  return configDir
}

function preparePluginEvalFixture(home: string): string {
  const pluginDir = join(home, "selected-keychain-plugin")
  const manifestDir = join(pluginDir, ".claude-plugin")
  const caseDir = join(pluginDir, "evals", "selected-keychain")
  mkdirSync(manifestDir, { recursive: true })
  mkdirSync(caseDir, { recursive: true })
  writeFileSync(
    join(manifestDir, "plugin.json"),
    `${JSON.stringify({
      name: "selected-keychain-plugin",
      version: "0.0.1",
      description: "Synthetic local-only plugin eval fixture",
    })}\n`,
  )
  writeFileSync(
    join(caseDir, "case.yaml"),
    `${JSON.stringify({
      schema_version: "1.1",
      name: "selected Keychain child",
      execution: {
        prompt: "Reply with exactly KEYCHAIN_EVAL_OK.",
        max_turns: 1,
        timeout_seconds: 30,
        allowed_tools: [],
        env: {},
      },
      runs: 1,
      graders: [
        {
          type: "regex",
          name: "local response",
          target: "last_message",
          pattern: "^KEYCHAIN_EVAL_OK$",
        },
      ],
    })}\n`,
  )
  return pluginDir
}

async function runBundle(
  bundle: string,
  home: string,
  keychainPath: string | undefined,
  extraEnv: Record<string, string>,
  args: string[] = [],
  timeoutMs = 225_000,
): Promise<CapturedCommand> {
  return captureCommand({
    cmd: [process.execPath, ...runtimePreloadArguments(ROOT), bundle, ...args],
    cwd: home,
    env: {
      ...process.env,
      ...CLEARED_CALLER_AUTH_ENV,
      HOME: home,
      CLAUDE_CONFIG_DIR: join(home, ".claude"),
      CLAUDE_CODE_KEYCHAIN_PATH: keychainPath,
      [MATERIALIZED_ENV]: undefined,
      CLAUDE_KEYCHAIN_REMOVE_BEFORE_ACTION: undefined,
      CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
      ...extraEnv,
    },
    timeoutMs,
    label: `${bundle} ${args.join(" ")}`.trim(),
  })
}

// Every current target is a dual-graph bundle, so the harness is always written
// against the rendered graph. The single-file bundle path was removed with the
// version-keyed symbol tables it depended on.
function writeHarnessBundle(dir: string): string {
  if (!GRAPH_TARGET) {
    throw new Error(`no staged graph for ${targetVersion()}; the single-file keychain harness was removed`)
  }
  return writeGraphCredentialHarness({ root: ROOT, version: targetVersion(), renderDir: RENDER_DIR, outDir: dir })
}

keychainOracleTest(
  ["explicit-macos-keychain-entrypoint-guard"],
  process.platform !== "darwin" || !RENDERED,
  "raw and preloaded bundles fail closed before credential lookup",
  async () => {
    const home = makeTempDir("patched-cc-keychain-raw-")
    prepareProfile(home)
    const missing = join(home, "missing.keychain-db")
    const raw = await captureCommand({
      cmd: [process.execPath, BUNDLE, "auth", "status", "--json"],
      cwd: home,
      env: {
        ...process.env,
        HOME: home,
        CLAUDE_CONFIG_DIR: join(home, ".claude"),
        CLAUDE_CODE_KEYCHAIN_PATH: missing,
        CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
      },
      timeoutMs: 45_000,
      label: "raw bundle entrypoint guard",
    })

    expect(raw.exitCode).not.toBe(0)
    expect(`${raw.stdout}\n${raw.stderr}`).toContain("requires the packaged claude-patched launcher")
    expect(raw.stdout).not.toContain('"loggedIn": true')

    const preloaded = await runBundle(BUNDLE, home, missing, {}, ["auth", "status", "--json"], 45_000)
    expect(preloaded.exitCode).not.toBe(0)
    expect(`${preloaded.stdout}\n${preloaded.stderr}`).toContain(
      "Unable to access the Keychain requested by CLAUDE_CODE_KEYCHAIN_PATH",
    )
    expect(preloaded.stdout).not.toContain('"loggedIn": true')
  },
  100_000,
)

keychainOracleTest(
  ["explicit-macos-keychain-disable-default-prefetch"],
  process.platform !== "darwin" || !RENDERED || !GRAPH_TARGET,
  "native default-Keychain prefetch runs only without explicit or materialized selection",
  async () => {
    const home = makeTempDir("patched-cc-keychain-prefetch-")
    prepareProfile(home)
    const keychainPath = join(home, "prefetch profile.keychain-db")
    const harness = writeHarnessBundle(home)
    createAndUnlockKeychain(keychainPath)
    try {
      // Each invocation is a fresh process: the native prefetch is a singleton.
      // Observe attempted subprocess calls without reading the user's default credentials.
      const env = { CLAUDE_KEYCHAIN_HARNESS_ACTION: "prefetch" }
      const control = await runBundle(harness, home, undefined, { ...env, [MATERIALIZED_ENV]: "0" })
      expect(control.exitCode).toBe(0)
      const calls = (JSON.parse(control.stdout) as { calls: Array<{ file: string; args: string[] }> }).calls
      expect(calls).toHaveLength(2)
      for (const call of calls) {
        expect(call.file).toMatch(/(?:^|\/)security$/)
        expect(call.args[0]).toBe("find-generic-password")
        expect(call.args).not.toContain(keychainPath)
      }
      for (const [path, mode] of [
        [keychainPath, "0"],
        [undefined, "1"],
        [keychainPath, "1"],
      ] as const) {
        const selected = await runBundle(harness, home, path, { ...env, [MATERIALIZED_ENV]: mode })
        expect(selected.exitCode).toBe(0)
        expect(JSON.parse(selected.stdout)).toEqual({ calls: [] })
      }
    } finally {
      security(["delete-keychain", keychainPath])
    }
  },
  250_000,
)

keychainOracleTest(
  ["explicit-macos-keychain-propagate-write-failures"],
  process.platform !== "darwin" || !RENDERED || !GRAPH_TARGET,
  "native OAuth saver propagates selected-Keychain access failures to its caller",
  async () => {
    const home = makeTempDir("patched-cc-keychain-write-failure-")
    const configDir = prepareProfile(home)
    const keychainPath = join(home, "write failure.keychain-db")
    const harness = writeHarnessBundle(home)
    createAndUnlockKeychain(keychainPath)
    try {
      const failed = await runBundle(harness, home, keychainPath, {
        CLAUDE_KEYCHAIN_REMOVE_BEFORE_ACTION: "1",
        CLAUDE_KEYCHAIN_HARNESS_ACTION: "oauth-write-refresh",
        CLAUDE_KEYCHAIN_ACCESS_A: "synthetic-write-failure-access",
        CLAUDE_KEYCHAIN_REFRESH_A: "synthetic-write-failure-refresh",
        CLAUDE_KEYCHAIN_ACCESS_B: "synthetic-write-failure-second-access",
        CLAUDE_KEYCHAIN_REFRESH_B: "synthetic-write-failure-second-refresh",
      })
      expect(failed.stderr).toContain("Keychain fixture removed before native action")
      expect(failed.exitCode).not.toBe(0)
      expect(failed.stderr).toContain("Unable to access the explicitly selected macOS Keychain")
      expect(`${failed.stdout}\n${failed.stderr}`).not.toContain("synthetic-write-failure")
      expect(existsSync(join(configDir, ".credentials.json"))).toBe(false)
    } finally {
      if (existsSync(keychainPath)) security(["delete-keychain", keychainPath])
    }
  },
  250_000,
)

keychainOracleTest(
  ["explicit-macos-keychain-propagate-legacy-delete-failures"],
  process.platform !== "darwin" || !RENDERED || !GRAPH_TARGET,
  "native legacy-delete outer wrapper propagates explicit and materialized failures",
  async () => {
    const home = makeTempDir("patched-cc-keychain-delete-failure-")
    prepareProfile(home)
    const keychainPath = join(home, "delete failure.keychain-db")
    const harness = writeHarnessBundle(home)
    createAndUnlockKeychain(keychainPath)
    try {
      const failed = await runBundle(harness, home, keychainPath, {
        CLAUDE_KEYCHAIN_REMOVE_BEFORE_ACTION: "1",
        CLAUDE_KEYCHAIN_HARNESS_ACTION: "legacy-delete-outer",
      })
      expect(failed.stderr).toContain("Keychain fixture removed before native action")
      expect(failed.exitCode).not.toBe(0)
      expect(failed.stderr).toContain("Unable to access the Keychain requested by CLAUDE_CODE_KEYCHAIN_PATH")
      const materialized = await runBundle(harness, home, undefined, {
        [MATERIALIZED_ENV]: "1",
        CLAUDE_KEYCHAIN_HARNESS_ACTION: "legacy-delete-outer",
      })
      expect(materialized.exitCode).not.toBe(0)
      expect(materialized.stderr).toContain("Materialized credential mode refuses legacy Keychain deletion")
    } finally {
      if (existsSync(keychainPath)) security(["delete-keychain", keychainPath])
    }
  },
  250_000,
)

// Graph fixtures expose the native module functions through test-only exports;
// legacy single-file fixtures retain their original lexical harness.
keychainOracleTest(
  ["explicit-macos-keychain-storage-bridge"],
  process.platform !== "darwin" || !RENDERED,
  "public Keychain selection outranks materialized mode for OAuth lookup",
  async () => {
    const home = makeTempDir("patched-cc-keychain-oauth-priority-")
    const configDir = prepareProfile(home)
    const keychainPath = join(home, "OAuth priority.keychain-db")
    const harness = writeHarnessBundle(home)
    const account = accountName()
    const service = serviceName(configDir, "-credentials")
    const selectedAccess = "synthetic-oauth-priority-selected"
    const plaintextAccess = "synthetic-oauth-priority-plaintext"
    createAndUnlockKeychain(keychainPath)
    writeFileSync(
      join(configDir, ".credentials.json"),
      `${JSON.stringify({ claudeAiOauth: { accessToken: plaintextAccess } })}\n`,
    )

    try {
      const extraEnv = {
        [MATERIALIZED_ENV]: "1",
        CLAUDE_KEYCHAIN_HARNESS_ACTION: "oauth-read",
        CLAUDE_KEYCHAIN_SELECTED_ACCESS: selectedAccess,
        CLAUDE_KEYCHAIN_PLAINTEXT_ACCESS: plaintextAccess,
      }
      const empty = await runBundle(harness, home, keychainPath, extraEnv)
      expect(empty.exitCode).toBe(0)
      expect(JSON.parse(empty.stdout)).toEqual({ empty: true, selected: false, plaintext: false })

      writeGenericPassword(
        keychainPath,
        service,
        account,
        JSON.stringify({ claudeAiOauth: { accessToken: selectedAccess } }),
      )
      const selected = await runBundle(harness, home, keychainPath, extraEnv)
      expect(selected.exitCode).toBe(0)
      expect(JSON.parse(selected.stdout)).toEqual({ empty: false, selected: true, plaintext: false })
    } finally {
      security(["delete-keychain", keychainPath])
    }
  },
  250_000,
)

keychainOracleTest(
  ["explicit-macos-keychain-storage-bridge"],
  process.platform !== "darwin" || !RENDERED,
  `rendered ${targetVersion()} OAuth saver refresh and delete use only the selected Keychain`,
  async () => {
    const home = makeTempDir("patched-cc-keychain-saver-")
    const configDir = prepareProfile(home)
    const keychainPath = join(home, "OAuth profile.keychain-db")
    const harness = writeHarnessBundle(home)
    const account = accountName()
    const service = serviceName(configDir, "-credentials")
    const defaultPath = security(["default-keychain", "-d", "user"]).stdout.replace(/^"|"$/g, "")
    const sentinel = `default-sentinel-${crypto.randomUUID()}`
    createAndUnlockKeychain(keychainPath)
    writeGenericPassword(defaultPath, service, account, sentinel)

    try {
      const env = {
        CLAUDE_KEYCHAIN_HARNESS_ACTION: "oauth-write-refresh",
        CLAUDE_KEYCHAIN_ACCESS_A: "synthetic-bundle-access-a",
        CLAUDE_KEYCHAIN_REFRESH_A: "synthetic-bundle-refresh-a",
        CLAUDE_KEYCHAIN_ACCESS_B: "synthetic-bundle-access-b",
        CLAUDE_KEYCHAIN_REFRESH_B: "synthetic-bundle-refresh-b",
      }
      const saved = await runBundle(harness, home, keychainPath, env)
      expect(saved.exitCode).toBe(0)
      expect(JSON.parse(saved.stdout)).toEqual({ first: true, second: true, stored: true })
      expect(saved.stderr).not.toContain("synthetic-bundle")

      const selected = readGenericPassword(keychainPath, service, account)
      expect(selected.exitCode).toBe(0)
      expect(JSON.parse(selected.stdout)).toMatchObject({
        claudeAiOauth: {
          accessToken: "synthetic-bundle-access-b",
          refreshToken: "synthetic-bundle-refresh-b",
        },
      })
      expect(readGenericPassword(defaultPath, service, account).stdout).toBe(sentinel)

      const deleted = await runBundle(harness, home, keychainPath, {
        CLAUDE_KEYCHAIN_HARNESS_ACTION: "secure-delete",
      })
      expect(deleted.exitCode).toBe(0)
      expect(JSON.parse(deleted.stdout)).toEqual({ deleted: true, empty: true })
      expect(readGenericPassword(keychainPath, service, account).exitCode).toBe(44)
      expect(readGenericPassword(defaultPath, service, account).stdout).toBe(sentinel)
    } finally {
      deleteGenericPassword(defaultPath, service, account)
      security(["delete-keychain", keychainPath])
    }
  },
  250_000,
)

keychainOracleTest(
  ["explicit-macos-keychain-storage-bridge"],
  process.platform !== "darwin" || !RENDERED,
  `rendered ${targetVersion()} serializes concurrent secure-storage mutations across processes`,
  async () => {
    const home = makeTempDir("patched-cc-keychain-atomic-")
    const configDir = prepareProfile(home)
    const keychainPath = join(home, "atomic profile.keychain-db")
    const harness = writeHarnessBundle(home)
    const service = serviceName(configDir, "-credentials")
    createAndUnlockKeychain(keychainPath)

    try {
      const first = runBundle(harness, home, keychainPath, {
        CLAUDE_KEYCHAIN_HARNESS_ACTION: "mutate",
        CLAUDE_KEYCHAIN_MUTATION_FIELD: "processOne",
        CLAUDE_KEYCHAIN_MUTATION_VALUE: "present",
      })
      const second = runBundle(harness, home, keychainPath, {
        CLAUDE_KEYCHAIN_HARNESS_ACTION: "mutate",
        CLAUDE_KEYCHAIN_MUTATION_FIELD: "processTwo",
        CLAUDE_KEYCHAIN_MUTATION_VALUE: "present",
      })
      const results = await Promise.all([first, second])
      expect(results.map(({ exitCode }) => exitCode)).toEqual([0, 0])

      const selected = readGenericPassword(keychainPath, service, accountName())
      expect(selected.exitCode).toBe(0)
      expect(JSON.parse(selected.stdout)).toMatchObject({
        processOne: "present",
        processTwo: "present",
      })
    } finally {
      security(["delete-keychain", keychainPath])
    }
  },
  250_000,
)

keychainOracleTest(
  ["explicit-macos-keychain-session-store-resume"],
  process.platform !== "darwin" || !RENDERED,
  `rendered ${targetVersion()} SessionStore materializes selected credentials and plugin eval selects them`,
  async () => {
    const home = makeTempDir("patched-cc-keychain-materialize-")
    const configDir = prepareProfile(home)
    const keychainPath = join(home, "materialize profile.keychain-db")
    const pluginConfigDir = join(home, "plugin-eval-config")
    const harness = writeHarnessBundle(home)
    const account = accountName()
    const service = serviceName(configDir, "-credentials")
    const defaultPath = security(["default-keychain", "-d", "user"]).stdout.replace(/^"|"$/g, "")
    const selectedAccess = "synthetic-selected-materialized-access"
    const plaintextAccess = "synthetic-plaintext-materialized-access"
    const selectedCredentials = JSON.stringify({
      claudeAiOauth: {
        accessToken: selectedAccess,
        refreshToken: "synthetic-selected-materialized-refresh",
        expiresAt: Date.now() + 3_600_000,
        scopes: ["user:profile", "user:inference"],
        subscriptionType: "pro",
        rateLimitTier: null,
      },
    })
    createAndUnlockKeychain(keychainPath)
    writeGenericPassword(keychainPath, service, account, selectedCredentials)
    writeGenericPassword(
      defaultPath,
      service,
      account,
      JSON.stringify({ claudeAiOauth: { accessToken: "synthetic-default-materialized-access" } }),
    )
    writeFileSync(
      join(configDir, ".credentials.json"),
      `${JSON.stringify({ claudeAiOauth: { accessToken: plaintextAccess } })}\n`,
    )

    try {
      const env = {
        CLAUDE_KEYCHAIN_SELECTED_ACCESS: selectedAccess,
        CLAUDE_KEYCHAIN_PLAINTEXT_ACCESS: plaintextAccess,
      }
      const resumed = await runBundle(harness, home, keychainPath, {
        ...env,
        CLAUDE_KEYCHAIN_HARNESS_ACTION: "session-resume",
      })
      if (resumed.exitCode !== 0) console.error(resumed.stderr)
      expect(resumed.exitCode).toBe(0)
      expect(JSON.parse(resumed.stdout)).toEqual({
        selected: true,
        plaintext: false,
        refreshStripped: true,
      })

      const pluginEval = await runBundle(harness, home, keychainPath, {
        ...env,
        CLAUDE_KEYCHAIN_HARNESS_ACTION: "plugin-eval",
        CLAUDE_KEYCHAIN_PLUGIN_CONFIG_DIR: pluginConfigDir,
      })
      if (pluginEval.exitCode !== 0) console.error(pluginEval.stderr)
      expect(pluginEval.exitCode).toBe(0)
      expect(JSON.parse(pluginEval.stdout)).toEqual({ selected: true, plaintext: false })
      expect(readGenericPassword(defaultPath, service, account).stdout).toContain(
        "synthetic-default-materialized-access",
      )
    } finally {
      deleteGenericPassword(defaultPath, service, account)
      security(["delete-keychain", keychainPath])
    }
  },
  250_000,
)

keychainOracleTest(
  ["explicit-macos-keychain-plugin-eval", "explicit-macos-keychain-plugin-eval-child"],
  process.platform !== "darwin" || !RENDERED,
  "real plugin eval child uses materialized selected-Keychain credentials without preload",
  async () => {
    const home = makeTempDir("patched-cc-keychain-plugin-eval-")
    const configDir = prepareProfile(home)
    const pluginDir = preparePluginEvalFixture(home)
    const outputDir = join(home, "eval-results")
    const keychainPath = join(home, "plugin eval profile.keychain-db")
    const service = serviceName(configDir, "-credentials")
    const selectedAccess = "synthetic-plugin-eval-selected-access"
    const plaintextAccess = "synthetic-plugin-eval-plaintext-access"
    const stub = await startClaudeApiStub({ text: "KEYCHAIN_EVAL_OK" })
    createAndUnlockKeychain(keychainPath)
    writeGenericPassword(
      keychainPath,
      service,
      accountName(),
      JSON.stringify({
        claudeAiOauth: {
          accessToken: selectedAccess,
          refreshToken: "synthetic-plugin-eval-selected-refresh",
          expiresAt: Date.now() + 3_600_000,
          scopes: ["user:profile", "user:inference"],
          subscriptionType: "pro",
          rateLimitTier: null,
        },
      }),
    )
    writeFileSync(
      join(configDir, ".credentials.json"),
      `${JSON.stringify({ claudeAiOauth: { accessToken: plaintextAccess } })}\n`,
    )

    try {
      const result = await runBundle(
        BUNDLE,
        home,
        keychainPath,
        {
          ANTHROPIC_API_KEY: "synthetic-plugin-eval-env-api-key",
          ANTHROPIC_AUTH_TOKEN: "synthetic-plugin-eval-env-auth-token",
          ANTHROPIC_BASE_URL: stub.baseUrl,
          CLAUDE_CODE_WALNUT_SPIRE: "1",
        },
        ["plugin", "eval", "--ablation", "none", "--runs", "1", "--json", "--output-dir", outputDir, pluginDir],
        225_000,
      )
      if (result.exitCode !== 0) console.error(`${result.stdout}\n${result.stderr}`)
      expect(result.exitCode).toBe(0)
      expect(result.stderr).not.toContain("requires the packaged claude-patched launcher")
      expect(result.stdout).not.toContain("synthetic-plugin-eval")

      const report = JSON.parse(result.stdout) as {
        cases?: Array<{ arms?: { with?: Array<{ score?: number; error?: string | null }> } }>
      }
      expect(report.cases?.[0]?.arms?.with?.[0]).toMatchObject({ score: 1, error: null })

      const request = await stub.waitForRequest(({ path }) => path.endsWith("/messages"))
      expect(request.headers.authorization).toBe(`Bearer ${selectedAccess}`)
      expect(request.headers["x-api-key"]).toBeUndefined()
      expect(request.rawBody).not.toContain(selectedAccess)
      expect(request.rawBody).not.toContain("synthetic-plugin-eval")
    } finally {
      stub.stop()
      security(["delete-keychain", keychainPath])
    }
  },
  250_000,
)

keychainOracleTest(
  [
    "explicit-macos-keychain-legacy-api-key-async-read",
    "explicit-macos-keychain-legacy-api-key-sync-read",
    "explicit-macos-keychain-legacy-api-key-write",
    "explicit-macos-keychain-legacy-api-key-delete",
  ],
  process.platform !== "darwin" || !RENDERED,
  `rendered ${targetVersion()} legacy API-key save lookup and delete use only the selected Keychain`,
  async () => {
    const home = makeTempDir("patched-cc-keychain-legacy-")
    const configDir = prepareProfile(home)
    const keychainPath = join(home, "legacy profile.keychain-db")
    const harness = writeHarnessBundle(home)
    const account = accountName()
    const service = serviceName(configDir, "")
    const defaultPath = security(["default-keychain", "-d", "user"]).stdout.replace(/^"|"$/g, "")
    const sentinel = `default-sentinel-${crypto.randomUUID()}`
    createAndUnlockKeychain(keychainPath)
    writeGenericPassword(defaultPath, service, account, sentinel)

    try {
      const apiKey = "sk-ant-synthetic_bundle_legacy"
      const saved = await runBundle(harness, home, keychainPath, {
        [MATERIALIZED_ENV]: "1",
        CLAUDE_KEYCHAIN_HARNESS_ACTION: "legacy-write",
        CLAUDE_KEYCHAIN_LEGACY_KEY: apiKey,
      })
      if (saved.exitCode !== 0) console.error(saved.stderr)
      expect(saved.exitCode).toBe(0)
      expect(JSON.parse(saved.stdout)).toEqual({ stored: true })
      expect(readGenericPassword(keychainPath, service, account).stdout).toBe(apiKey)
      expect(readGenericPassword(defaultPath, service, account).stdout).toBe(sentinel)

      const read = await runBundle(harness, home, keychainPath, {
        [MATERIALIZED_ENV]: "1",
        CLAUDE_KEYCHAIN_HARNESS_ACTION: "legacy-read",
        CLAUDE_KEYCHAIN_LEGACY_KEY: apiKey,
      })
      expect(read.exitCode).toBe(0)
      expect(JSON.parse(read.stdout)).toEqual({ sync: true, async: true })

      const guarded = await runBundle(harness, home, keychainPath, {
        CLAUDE_KEYCHAIN_HARNESS_ACTION: "legacy-guard",
        CLAUDE_CODE_PROVIDER_MANAGED_BY_HOST: "1",
      })
      expect(guarded.exitCode).toBe(0)
      expect(JSON.parse(guarded.stdout)).toEqual({ sync: true, async: true })

      const bare = await runBundle(harness, home, keychainPath, { CLAUDE_KEYCHAIN_HARNESS_ACTION: "legacy-guard" }, [
        "--bare",
      ])
      expect(bare.exitCode).toBe(0)
      expect(JSON.parse(bare.stdout)).toEqual({ sync: true, async: true })

      const deleted = await runBundle(harness, home, keychainPath, {
        [MATERIALIZED_ENV]: "1",
        CLAUDE_KEYCHAIN_HARNESS_ACTION: "legacy-delete",
      })
      expect(deleted.exitCode).toBe(0)
      expect(JSON.parse(deleted.stdout)).toEqual({ deleted: true })
      expect(readGenericPassword(keychainPath, service, account).exitCode).toBe(44)
      expect(readGenericPassword(defaultPath, service, account).stdout).toBe(sentinel)
    } finally {
      deleteGenericPassword(defaultPath, service, account)
      security(["delete-keychain", keychainPath])
    }
  },
  250_000,
)

keychainOracleTest(
  [
    "explicit-macos-keychain-doctor-probe",
    "explicit-macos-keychain-legacy-api-key-write",
    "explicit-macos-keychain-legacy-api-key-delete",
  ],
  process.platform !== "darwin" || !RENDERED,
  "materialized mode rejects default-Keychain legacy mutations and doctor probes",
  async () => {
    const home = makeTempDir("patched-cc-keychain-materialized-closed-")
    const configDir = prepareProfile(home)
    const harness = writeHarnessBundle(home)
    const account = accountName()
    const legacyService = serviceName(configDir, "")
    const doctorService = "Claude Code-doctor-probe"
    const defaultPath = security(["default-keychain", "-d", "user"]).stdout.replace(/^"|"$/g, "")
    const legacySentinel = `default-legacy-sentinel-${crypto.randomUUID()}`
    const doctorSentinel = `default-doctor-sentinel-${crypto.randomUUID()}`
    writeGenericPassword(defaultPath, legacyService, account, legacySentinel)
    writeGenericPassword(defaultPath, doctorService, account, doctorSentinel)

    try {
      const write = await runBundle(harness, home, undefined, {
        [MATERIALIZED_ENV]: "1",
        CLAUDE_KEYCHAIN_HARNESS_ACTION: "legacy-write",
        CLAUDE_KEYCHAIN_LEGACY_KEY: "sk-ant-synthetic_materialized_rejected",
      })
      expect(write.exitCode).not.toBe(0)
      expect(`${write.stdout}\n${write.stderr}`).toContain("Materialized credential mode refuses legacy Keychain")
      expect(readGenericPassword(defaultPath, legacyService, account).stdout).toBe(legacySentinel)

      const deleted = await runBundle(harness, home, undefined, {
        [MATERIALIZED_ENV]: "1",
        CLAUDE_KEYCHAIN_HARNESS_ACTION: "legacy-delete",
      })
      expect(deleted.exitCode).not.toBe(0)
      expect(`${deleted.stdout}\n${deleted.stderr}`).toContain(
        "Materialized credential mode refuses legacy Keychain deletion",
      )
      expect(readGenericPassword(defaultPath, legacyService, account).stdout).toBe(legacySentinel)

      const doctor = await runBundle(harness, home, undefined, {
        [MATERIALIZED_ENV]: "1",
        CLAUDE_KEYCHAIN_HARNESS_ACTION: "doctor-probe",
      })
      expect(doctor.exitCode).toBe(0)
      expect(JSON.parse(doctor.stdout)).toEqual({ healthy: false })
      expect(readGenericPassword(defaultPath, doctorService, account).stdout).toBe(doctorSentinel)
    } finally {
      deleteGenericPassword(defaultPath, legacyService, account)
      deleteGenericPassword(defaultPath, doctorService, account)
    }
  },
  250_000,
)

keychainOracleTest(
  ["explicit-macos-keychain-doctor-probe"],
  process.platform !== "darwin" || !RENDERED,
  `rendered ${targetVersion()} doctor probe never touches the default Keychain`,
  async () => {
    const home = makeTempDir("patched-cc-keychain-doctor-")
    prepareProfile(home)
    const keychainPath = join(home, "doctor profile.keychain-db")
    const harness = writeHarnessBundle(home)
    const account = accountName()
    const service = "Claude Code-doctor-probe"
    const defaultPath = security(["default-keychain", "-d", "user"]).stdout.replace(/^"|"$/g, "")
    const sentinel = `default-doctor-sentinel-${crypto.randomUUID()}`
    createAndUnlockKeychain(keychainPath)
    writeGenericPassword(defaultPath, service, account, sentinel)

    try {
      const probed = await runBundle(harness, home, keychainPath, {
        CLAUDE_KEYCHAIN_HARNESS_ACTION: "doctor-probe",
      })
      expect(probed.exitCode).toBe(0)
      expect(JSON.parse(probed.stdout)).toEqual({ healthy: true })
      expect(readGenericPassword(keychainPath, service, account).exitCode).toBe(44)
      expect(readGenericPassword(defaultPath, service, account).stdout).toBe(sentinel)
    } finally {
      deleteGenericPassword(defaultPath, service, account)
      security(["delete-keychain", keychainPath])
    }
  },
  250_000,
)

keychainOracleTest(
  ["explicit-macos-keychain-storage-bridge"],
  process.platform !== "darwin" || !RENDERED,
  `rendered ${targetVersion()} auth lookup and TUI startup use the process-selected Keychain`,
  async () => {
    const home = makeTempDir("patched-cc-keychain-tui-")
    const configDir = prepareProfile(home)
    const keychainPath = join(home, "TUI profile.keychain-db")
    const service = serviceName(configDir, "-credentials")
    createAndUnlockKeychain(keychainPath)
    writeGenericPassword(
      keychainPath,
      service,
      accountName(),
      JSON.stringify({
        claudeAiOauth: {
          accessToken: "synthetic-tui-access",
          refreshToken: "synthetic-tui-refresh",
          expiresAt: Date.now() + 3_600_000,
          scopes: ["user:profile", "user:inference"],
          subscriptionType: "pro",
          rateLimitTier: null,
        },
      }),
    )

    try {
      const status = await runBundle(BUNDLE, home, keychainPath, {}, ["auth", "status", "--json"], 100_000)
      expect(status.exitCode).toBe(0)
      // The current target includes the first-party provider in the status
      // shape while retaining the public auth method label.
      expect(JSON.parse(status.stdout)).toMatchObject({
        loggedIn: true,
        apiProvider: "firstParty",
        authMethod: "claude.ai",
      })

      const env = shellEnvironment({
        HOME: home,
        CLAUDE_CONFIG_DIR: configDir,
        CLAUDE_CODE_KEYCHAIN_PATH: keychainPath,
        CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
        CLAUDE_CODE_SKIP_ONBOARDING: "1",
        CLAUDE_CODE_SKIP_PROMPT_HISTORY: "1",
        FORCE_COLOR: "0",
        TERM: "xterm-256color",
      })
      const command = [
        "env",
        "-u",
        "ANTHROPIC_API_KEY",
        "-u",
        "ANTHROPIC_AUTH_TOKEN",
        "-u",
        "CLAUDE_CODE_OAUTH_TOKEN",
        env,
        "bun",
        ...runtimePreloadArguments(ROOT).map(shellQuote),
        shellQuote(BUNDLE),
        "--model",
        "sonnet",
      ].join(" ")
      const input = [
        "sleep 3",
        `printf %s ${shellQuote("\x1b[13u")}`,
        "sleep 3",
        `printf %s ${shellQuote("\x1b[200~/exit\x1b[201~")}`,
        "sleep 1",
        `printf %s ${shellQuote("\x1b[13u")}`,
        "sleep 1",
        `printf %s ${shellQuote("\x1b[13u")}`,
      ].join("; ")
      const tui = await captureCommand({
        cmd: ["bash", "-lc", makeScriptCommand(withProcessGroupTimeout(command, 120), input)],
        cwd: home,
        timeoutMs: 130_000,
        label: "selected-Keychain TUI startup",
      })
      const output = normalizeTuiOutput(`${tui.stdout}\n${tui.stderr}`)
      if (tui.exitCode !== 0) console.error(output)
      expect(tui.exitCode).toBe(0)
      expect(output).toContain("Claude Code")
      expect(output).not.toMatch(/(?:TypeError|ReferenceError)/)
      expect(output).not.toContain("synthetic-tui")
    } finally {
      security(["delete-keychain", keychainPath])
    }
  },
  250_000,
)
