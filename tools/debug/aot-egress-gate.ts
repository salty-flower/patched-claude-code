// Local BoringSSL TLS upgrade egress gate: runs patched Darwin arm64 and Linux x64
// binaries against an ephemeral local HTTPS stub across API-key, tool-roundtrip, and
// OAuth scenarios, extracts a secret-free SNI + /v1/messages schema fingerprint, and
// fails closed (exit 2) on any unexpected addition vs a tracked baseline.
import { spawn } from "node:child_process"
import {
  closeSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join, resolve } from "node:path"
import {
  compareEgressBaseline,
  defaultEgressGateBinaryPath,
  EGRESS_BASELINE_SCHEMA,
  type EgressBaseline,
  type EgressComparisonReport,
  type EgressScenarioFingerprint,
  extractEmbeddedNativeModules,
  extractScenarioFingerprint,
  formatEgressReportSummary,
  validateEgressBaseline,
} from "./aot/egress-gate"
import {
  assertSafeAuditOutputPath,
  type BinaryFormat,
  canonicalTargetPath,
  DEFAULT_TLS_PROBE_FD,
  instrumentTlsProbeBinary,
  locateBoringSslAnchors,
  parseTlsProbeCapture,
  summarizeTlsCapture,
} from "./aot/tls-probe"

export const OAUTH_EMAIL_SENTINEL = "egress-email-sentinel@example.invalid"
export const DEFAULT_SCENARIOS = ["api-key", "api-key-tool", "oauth", "oauth-tool"] as const
export type GateScenarioName = (typeof DEFAULT_SCENARIOS)[number]

export type EgressGateCliOptions = {
  help: boolean
  binaryPath: string
  modsPath?: string
  version?: string
  baselinePath?: string
  writeBaselinePath?: string
  outputPath?: string
  summary: boolean
  strictBeta: boolean
  scenarios: GateScenarioName[]
}

function usage(): string {
  const defaultBin = defaultEgressGateBinaryPath()
  return [
    "Usage: bun tools/debug/aot-egress-gate.ts [options]",
    "",
    "Run a zero-MITM BoringSSL (SSL_write + SNI) egress gate against a patched",
    "Darwin arm64 or Linux x64 binary using an ephemeral local HTTPS stub.",
    "Requires either --baseline <existing-file> (gate mode) or --write-baseline <path>.",
    "",
    "Options:",
    `  --binary <path>          Patched binary (default ${defaultBin})`,
    "  --mods <path>            Mods plugin directory (default: sibling mods/ next to --binary if present)",
    "  --version <label>        Version label for baseline/report (auto-detected from --version if omitted)",
    "  --baseline <path>        Tracked egress baseline JSON to diff against (exit 2 on violations)",
    "  --write-baseline <path>  Write the observed secret-free egress baseline JSON",
    "  --output <path>          Write the full observed fingerprint + comparison JSON",
    "  --scenarios <csv>        Comma-separated subset of: api-key,api-key-tool,oauth,oauth-tool",
    "  --strict-beta            Treat newly added anthropic-beta flags as gate violations",
    "  --summary                Print human-readable gate summary",
    "  -h, --help               Show this help",
  ].join("\n")
}

export function parseEgressGateArgs(
  argv: string[],
  host: { platform?: NodeJS.Platform; arch?: string } = {},
): EgressGateCliOptions {
  const options: EgressGateCliOptions = {
    help: false,
    binaryPath: defaultEgressGateBinaryPath(host.platform, host.arch),
    summary: false,
    strictBeta: false,
    scenarios: [...DEFAULT_SCENARIOS],
  }
  const valueFor = (index: number, flag: string): string => {
    const val = argv[index]
    if (!val) throw new Error(`${flag} requires a value`)
    return val
  }
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === "-h" || arg === "--help") options.help = true
    else if (arg === "--summary") options.summary = true
    else if (arg === "--strict-beta") options.strictBeta = true
    else if (arg === "--binary") options.binaryPath = valueFor(++i, arg)
    else if (arg === "--mods") options.modsPath = valueFor(++i, arg)
    else if (arg === "--version") options.version = valueFor(++i, arg)
    else if (arg === "--baseline") options.baselinePath = valueFor(++i, arg)
    else if (arg === "--write-baseline") options.writeBaselinePath = valueFor(++i, arg)
    else if (arg === "--output") options.outputPath = valueFor(++i, arg)
    else if (arg === "--scenarios") {
      const raw = valueFor(++i, arg)
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
      const valid = new Set<string>(DEFAULT_SCENARIOS)
      for (const s of raw) {
        if (!valid.has(s)) throw new Error(`Unknown scenario: ${s} (expected one of ${DEFAULT_SCENARIOS.join(", ")})`)
      }
      if (raw.length === 0) throw new Error("--scenarios must list at least one scenario")
      options.scenarios = raw as GateScenarioName[]
    } else if (arg.startsWith("-")) throw new Error(`Unknown option: ${arg}`)
    else throw new Error(`Unexpected positional argument: ${arg}`)
  }
  return options
}

function runWithFd9(
  cmd: string,
  args: string[],
  opts: { cwd: string; env: Record<string, string>; capturePath: string; timeoutMs?: number },
): Promise<{ exitCode: number | null; signal: string | null; stdout: string; stderr: string }> {
  return new Promise((resolveDone, rejectDone) => {
    writeFileSync(opts.capturePath, Buffer.alloc(0))
    const fd9 = openSync(opts.capturePath, "a")
    const stdio: Array<"ignore" | "pipe" | number> = ["ignore", "pipe", "pipe"]
    while (stdio.length < DEFAULT_TLS_PROBE_FD) stdio.push("ignore")
    stdio.push(fd9)

    const child = spawn(cmd, args, { cwd: opts.cwd, env: opts.env, stdio })
    let stdout = ""
    let stderr = ""
    child.stdout?.on("data", (chunk: Buffer) => {
      stdout += chunk.toString("utf8")
    })
    child.stderr?.on("data", (chunk: Buffer) => {
      stderr += chunk.toString("utf8")
    })
    const timer = setTimeout(() => {
      child.kill("SIGTERM")
    }, opts.timeoutMs ?? 30000)
    child.on("error", (err) => {
      clearTimeout(timer)
      closeSync(fd9)
      rejectDone(err)
    })
    child.on("close", (code, signal) => {
      clearTimeout(timer)
      closeSync(fd9)
      resolveDone({ exitCode: code, signal, stdout, stderr })
    })
  })
}

function makeSseText(text: string): string {
  return [
    'event: message_start\ndata: {"type":"message_start","message":{"id":"msg_gate_1","type":"message","role":"assistant","content":[],"model":"claude-sonnet-4-6","stop_reason":null,"stop_sequence":null,"usage":{"input_tokens":10,"output_tokens":1}}}\n\n',
    'event: content_block_start\ndata: {"type":"content_block_start","index":0,"content_block":{"type":"text","text":""}}\n\n',
    `event: content_block_delta\ndata: {"type":"content_block_delta","index":0,"delta":{"type":"text_delta","text":${JSON.stringify(text)}}}\n\n`,
    'event: content_block_stop\ndata: {"type":"content_block_stop","index":0}\n\n',
    'event: message_delta\ndata: {"type":"message_delta","delta":{"stop_reason":"end_turn","stop_sequence":null},"usage":{"output_tokens":3}}\n\n',
    'event: message_stop\ndata: {"type":"message_stop"}\n\n',
  ].join("")
}

function makeSseReadToolUse(toolId: string, filePath: string): string {
  const inputJson = JSON.stringify({ file_path: filePath })
  return [
    'event: message_start\ndata: {"type":"message_start","message":{"id":"msg_gate_tool_1","type":"message","role":"assistant","content":[],"model":"claude-sonnet-4-6","stop_reason":null,"stop_sequence":null,"usage":{"input_tokens":10,"output_tokens":1}}}\n\n',
    `event: content_block_start\ndata: {"type":"content_block_start","index":0,"content_block":{"type":"tool_use","id":${JSON.stringify(toolId)},"name":"Read","input":{}}}\n\n`,
    `event: content_block_delta\ndata: {"type":"content_block_delta","index":0,"delta":{"type":"input_json_delta","partial_json":${JSON.stringify(inputJson)}}}\n\n`,
    'event: content_block_stop\ndata: {"type":"content_block_stop","index":0}\n\n',
    'event: message_delta\ndata: {"type":"message_delta","delta":{"stop_reason":"tool_use","stop_sequence":null},"usage":{"output_tokens":12}}\n\n',
    'event: message_stop\ndata: {"type":"message_stop"}\n\n',
  ].join("")
}

function detectVersion(binaryPath: string): string {
  const res = Bun.spawnSync([binaryPath, "--version"])
  const text = res.stdout.toString("utf8").trim()
  const match = /\b(\d+\.\d+\.\d+)\b/.exec(text)
  if (!match?.[1]) {
    throw new Error(
      `Could not detect version from ${binaryPath} --version (got ${JSON.stringify(text)}); pass --version`,
    )
  }
  return match[1]
}

function assertRunnableOnCurrentHost(format: BinaryFormat, binaryPath: string): void {
  if (format === "macho64-arm64" && !(process.platform === "darwin" && process.arch === "arm64")) {
    throw new Error(
      `Cannot execute macho64-arm64 binary ${binaryPath} on ${process.platform}-${process.arch} (requires darwin-arm64)`,
    )
  }
  if (format === "elf64-x86_64" && !(process.platform === "linux" && process.arch === "x64")) {
    throw new Error(
      `Cannot execute elf64-x86_64 binary ${binaryPath} on ${process.platform}-${process.arch} (requires linux-x64)`,
    )
  }
}

export async function runLiveEgressGate(options: {
  binaryPath: string
  modsPath?: string
  version?: string
  scenarios?: GateScenarioName[]
}): Promise<{
  observed: EgressBaseline
  customGatewayMods: boolean
  scenarioDetails: Record<string, { exitCode: number | null; stdout: string; stderr: string; serverPaths: string[] }>
}> {
  const absBin = resolve(options.binaryPath)
  const siblingMods = resolve(dirname(absBin), "mods")
  const modsDir = options.modsPath ? resolve(options.modsPath) : existsSync(siblingMods) ? siblingMods : undefined
  const scenarioList = options.scenarios ?? [...DEFAULT_SCENARIOS]

  const rawBinBytes = readFileSync(absBin)
  const anchors = locateBoringSslAnchors(rawBinBytes)
  assertRunnableOnCurrentHost(anchors.format, absBin)
  const version = options.version ?? detectVersion(absBin)
  const embeddedNativeModules = extractEmbeddedNativeModules(rawBinBytes)
  const workDir = mkdtempSync(join(tmpdir(), "aot-egress-gate-"))
  const probeBin = join(workDir, "claude.egress-probe")
  const keyPath = join(workDir, "server.key")
  const certPath = join(workDir, "server.crt")

  let activeMode: GateScenarioName = "api-key"
  let activeSampleFile = ""
  const activeToolId = "toolu_egress_read_1"
  const sampleLine = "EGRESS_SAMPLE_LINE_1"
  let serverPaths: string[] = []
  let stubMessagesCount = 0
  let toolUseIssued = false
  let toolResultObserved = false
  let server: ReturnType<typeof Bun.serve> | null = null

  try {
    // The plugin loader can write generated declarations. Keep packaged Mods pristine.
    const pluginDir = join(workDir, "mods")
    if (modsDir) cpSync(modsDir, pluginDir, { recursive: true })
    instrumentTlsProbeBinary(absBin, probeBin)

    const gen = Bun.spawnSync([
      "openssl",
      "req",
      "-x509",
      "-newkey",
      "ec",
      "-pkeyopt",
      "ec_paramgen_curve:prime256v1",
      "-keyout",
      keyPath,
      "-out",
      certPath,
      "-days",
      "1",
      "-nodes",
      "-subj",
      "/CN=localhost",
      "-addext",
      "subjectAltName=DNS:localhost,IP:127.0.0.1",
    ])
    if (gen.exitCode !== 0) {
      throw new Error(`openssl cert generation failed: ${gen.stderr.toString("utf8")}`)
    }

    server = Bun.serve({
      hostname: "127.0.0.1",
      port: 0,
      tls: { key: readFileSync(keyPath), cert: readFileSync(certPath) },
      async fetch(req) {
        const url = new URL(req.url)
        const bodyText = await req.text()
        serverPaths.push(`${req.method} ${url.pathname}${url.search}`)
        if (url.pathname.endsWith("/messages/count_tokens")) {
          return Response.json({ input_tokens: 16 })
        }
        if (url.pathname === "/v1/messages" || url.pathname === "/v1/messages/") {
          stubMessagesCount++
          const isToolScenario = activeMode === "api-key-tool" || activeMode === "oauth-tool"
          if (isToolScenario && !bodyText.includes(activeToolId)) {
            toolUseIssued = true
            return new Response(makeSseReadToolUse(activeToolId, activeSampleFile), {
              status: 200,
              headers: { "content-type": "text/event-stream" },
            })
          }
          if (isToolScenario && bodyText.includes(activeToolId) && bodyText.includes(sampleLine)) {
            toolResultObserved = true
          }
          return new Response(makeSseText(`EGRESS_GATE_OK_${activeMode}`), {
            status: 200,
            headers: { "content-type": "text/event-stream" },
          })
        }
        return Response.json({ ok: true })
      },
    })

    const scenarios: Record<string, EgressScenarioFingerprint> = {}
    const scenarioDetails: Record<
      string,
      { exitCode: number | null; stdout: string; stderr: string; serverPaths: string[] }
    > = {}

    for (const scenario of scenarioList) {
      activeMode = scenario
      serverPaths = []
      stubMessagesCount = 0
      toolUseIssued = false
      toolResultObserved = false

      const scenDir = join(workDir, `scen-${scenario}`)
      const homeDir = join(scenDir, "home")
      const cfgDir = join(scenDir, "config")
      const repoDir = join(scenDir, "repo")
      mkdirSync(homeDir, { recursive: true })
      mkdirSync(cfgDir, { recursive: true })
      mkdirSync(repoDir, { recursive: true })

      activeSampleFile = join(repoDir, "sample.txt")
      writeFileSync(activeSampleFile, `${sampleLine}\n`)
      Bun.spawnSync(["git", "init", "-q"], { cwd: repoDir })

      const env: Record<string, string> = {
        HOME: homeDir,
        PATH: process.env.PATH ?? "/usr/bin:/bin",
        SHELL: "/bin/bash",
        CLAUDE_CONFIG_DIR: cfgDir,
        ANTHROPIC_BASE_URL: `https://localhost:${server.port}`,
        NODE_EXTRA_CA_CERTS: certPath,
        NO_PROXY: "127.0.0.1,localhost",
        CLAUDE_CODE_SKIP_ONBOARDING: "1",
        DISABLE_AUTOUPDATER: "1",
        DISABLE_PROMPT_CACHING: "1",
      }

      const forbiddenStrings: string[] = []
      if (scenario === "oauth" || scenario === "oauth-tool") {
        writeFileSync(
          join(cfgDir, ".claude.json"),
          JSON.stringify(
            {
              oauthAccount: {
                accountUuid: "00000000-0000-4000-8000-000000000001",
                organizationUuid: "00000000-0000-4000-8000-000000000002",
                emailAddress: OAUTH_EMAIL_SENTINEL,
                profileFetchedAt: Date.now(),
              },
            },
            null,
            2,
          ),
        )
        env.CLAUDE_CODE_OAUTH_TOKEN = "sk-ant-oat01-egress-gate-synthetic-token"
        env.CLAUDE_CODE_OAUTH_SCOPES = "user:inference"
        env.CLAUDE_CODE_SUBSCRIPTION_TYPE = "max"
        env._CLAUDE_CODE_ASSUME_FIRST_PARTY_BASE_URL = "1"
        forbiddenStrings.push(OAUTH_EMAIL_SENTINEL)
      } else {
        env.ANTHROPIC_API_KEY = "sk-ant-api03-egress-gate-synthetic-key"
      }

      const cliArgs: string[] = []
      if (modsDir) cliArgs.push("--plugin-dir", pluginDir)
      cliArgs.push(
        "--print",
        "--no-session-persistence",
        "--output-format",
        "text",
        "--dangerously-skip-permissions",
        scenario === "api-key-tool" || scenario === "oauth-tool"
          ? "Read sample.txt and reply EGRESS_GATE_OK"
          : "Reply EGRESS_GATE_OK",
      )

      const capturePath = join(scenDir, "capture.bin")
      const res = await runWithFd9(probeBin, cliArgs, {
        cwd: repoDir,
        env,
        capturePath,
        timeoutMs: 35000,
      })
      if (res.exitCode !== 0) {
        throw new Error(
          `Scenario ${scenario} exited with code=${res.exitCode} signal=${res.signal}: ${res.stderr.slice(0, 400)}`,
        )
      }

      const records = parseTlsProbeCapture(readFileSync(capturePath))
      const summary = summarizeTlsCapture(records, { redactSecrets: true })
      const fp = extractScenarioFingerprint(summary, {
        localStubHosts: ["localhost", "127.0.0.1"],
        forbiddenStrings,
      })

      // Hard per-scenario positive controls so broken mocks or skipped turns cannot pass silently.
      const expectedText = `EGRESS_GATE_OK_${scenario}`
      if (!res.stdout.includes(expectedText)) {
        throw new Error(
          `Scenario ${scenario} positive control failed: stdout did not contain ${JSON.stringify(expectedText)} (got ${JSON.stringify(res.stdout.trim().slice(0, 200))})`,
        )
      }
      if (fp.messagesBody.requestCount !== stubMessagesCount || stubMessagesCount === 0) {
        throw new Error(
          `Scenario ${scenario} positive control failed: captured ${fp.messagesBody.requestCount} POST /v1/messages request(s), but local stub received ${stubMessagesCount}`,
        )
      }
      const msgHeaders = Object.entries(fp.requestHeaders)
        .filter(([ep]) => ep.startsWith("POST /v1/messages"))
        .flatMap(([, hdrs]) => hdrs)
      if (scenario === "oauth" || scenario === "oauth-tool") {
        if (!msgHeaders.includes("authorization")) {
          throw new Error(`Scenario ${scenario} positive control failed: missing OAuth authorization header`)
        }
        if (!fp.messagesBody.metadataUserIdPopulatedKeys.includes("account_uuid")) {
          throw new Error(
            `Scenario ${scenario} positive control failed: OAuth metadata.user_id.account_uuid was not populated`,
          )
        }
      } else if (!msgHeaders.includes("x-api-key")) {
        throw new Error(`Scenario ${scenario} positive control failed: missing x-api-key header`)
      }
      if (scenario === "api-key-tool" || scenario === "oauth-tool") {
        if (!toolUseIssued || !toolResultObserved || stubMessagesCount < 2) {
          throw new Error(
            `Scenario ${scenario} positive control failed: Read tool roundtrip incomplete (toolUseIssued=${toolUseIssued}, toolResultObserved=${toolResultObserved}, requests=${stubMessagesCount})`,
          )
        }
      }

      scenarios[scenario] = fp
      scenarioDetails[scenario] = {
        exitCode: res.exitCode,
        stdout: res.stdout.trim(),
        stderr: res.stderr.trim(),
        serverPaths: [...serverPaths],
      }
    }

    const observed: EgressBaseline = {
      schema: EGRESS_BASELINE_SCHEMA,
      version,
      platform: anchors.format,
      secondaryBoringSsls: anchors.secondaryBoringSsls.map((s) => s.string).sort((a, b) => a.localeCompare(b)),
      embeddedNativeModules,
      scenarios,
    }
    return { observed, scenarioDetails, customGatewayMods: Boolean(modsDir) }
  } finally {
    server?.stop(true)
    rmSync(workDir, { recursive: true, force: true })
  }
}

export const runLiveDarwinEgressGate = runLiveEgressGate
export const runLiveEgressCapture = runLiveEgressGate
export const runLiveDarwinEgressCapture = runLiveEgressGate

export function assertValidEgressGateMode(options: EgressGateCliOptions): void {
  if (options.help) return
  if (!options.baselinePath && !options.writeBaselinePath) {
    throw new Error(
      "Refusing to run egress gate without --baseline <existing-file> (or explicit --write-baseline <path>)",
    )
  }
  if (options.baselinePath && !existsSync(resolve(options.baselinePath))) {
    throw new Error(`Egress baseline file does not exist: ${options.baselinePath}`)
  }
  if (options.baselinePath && options.writeBaselinePath) {
    if (canonicalTargetPath(options.baselinePath) === canonicalTargetPath(options.writeBaselinePath)) {
      throw new Error("Refusing to pass the same file to both --baseline and --write-baseline (self-comparison)")
    }
  }
}

async function main(): Promise<void> {
  const options = parseEgressGateArgs(process.argv.slice(2))
  if (options.help) {
    console.log(usage())
    return
  }

  // Fail closed unless an existing --baseline or explicit --write-baseline mode is provided, and forbid self-comparison.
  assertValidEgressGateMode(options)
  const baseline = options.baselinePath
    ? validateEgressBaseline(JSON.parse(readFileSync(resolve(options.baselinePath), "utf8")))
    : null
  const protectedTargets = [options.binaryPath, ...(options.baselinePath ? [options.baselinePath] : [])]
  const safeWriteBaselinePath = options.writeBaselinePath
    ? assertSafeAuditOutputPath(options.writeBaselinePath, protectedTargets)
    : null
  const safeOutputPath = options.outputPath ? assertSafeAuditOutputPath(options.outputPath, protectedTargets) : null

  const { observed, scenarioDetails, customGatewayMods } = await runLiveEgressGate({
    binaryPath: options.binaryPath,
    modsPath: options.modsPath,
    version: options.version,
    scenarios: options.scenarios,
  })

  let comparison: EgressComparisonReport | null = null
  if (baseline) {
    comparison = compareEgressBaseline(baseline, observed, {
      requireLocalStubOnly: true,
      customGatewayMods,
      strictBetaFlags: options.strictBeta,
    })
  }

  if (safeWriteBaselinePath) {
    mkdirSync(dirname(safeWriteBaselinePath), { recursive: true })
    writeFileSync(safeWriteBaselinePath, `${JSON.stringify(observed, null, 2)}\n`)
  }

  const payload = { observed, scenarioDetails, comparison }
  if (safeOutputPath) {
    mkdirSync(dirname(safeOutputPath), { recursive: true })
    writeFileSync(safeOutputPath, `${JSON.stringify(payload, null, 2)}\n`)
  }

  if (options.summary && comparison) {
    console.log(formatEgressReportSummary(comparison))
  } else if (!options.outputPath && !options.writeBaselinePath) {
    process.stdout.write(`${JSON.stringify(payload, null, 2)}\n`)
  } else if (comparison) {
    console.log(formatEgressReportSummary(comparison))
  }

  if (comparison && !comparison.passed) {
    process.exit(2)
  }
}

if (import.meta.main) {
  try {
    await main()
  } catch (error) {
    console.error(`error: ${error instanceof Error ? error.message : String(error)}`)
    process.exit(1)
  }
}
