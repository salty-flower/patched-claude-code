// Standalone Zero-MITM BoringSSL (SSL_write + SSL_set_tlsext_host_name) Outbound X-Ray CLI.
// Instruments a temporary copy of any Claude Code BUNAOT01 binary and streams pre-encryption
// TLS events over a local pipe with automatic credential redaction.
import { spawn } from "node:child_process"
import {
  closeSync,
  existsSync,
  fstatSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readFileSync,
  readSync,
  rmSync,
  statSync,
  writeFileSync,
  writeSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join, resolve } from "node:path"
import type { Readable } from "node:stream"
import { type EgressBaseline, validateEgressBaseline } from "./aot/egress-gate"
import {
  assertSafeAuditOutputPath,
  canonicalTargetPath,
  DEFAULT_TLS_PROBE_FD,
  instrumentTlsProbeBinary,
} from "./aot/tls-probe"
import {
  formatXrayEventHud,
  formatXrayInspection,
  formatXrayInteractiveBanner,
  formatXrayScorecard,
  inspectBinaryXray,
  isAllowedSni,
  isBunAotBinary,
  redactSecretText,
  resolveAllowedSnis,
  resolveDefaultXrayBinary,
  shouldUseAnsiColor,
  TlsLiveXrayStream,
  XRAY_SCHEMA_VERSION,
  type XrayEvent,
  type XrayFinding,
  type XrayHudMode,
  type XraySessionSummaryEvent,
} from "./aot/xray"

const SUBCOMMANDS = new Set(["run", "watch", "replay", "inspect"])
const VALID_HUD_MODES = new Set<XrayHudMode>(["auto", "live", "summary", "quiet"])

export type XrayRunCliOptions = {
  subcommand: "run"
  help: boolean
  binaryPath?: string
  jsonlPath?: string
  capturePath?: string
  hudMode: XrayHudMode
  baselinePath?: string
  allowSnis: string[]
  sentinels: string[]
  fd: number
  rawSecrets: boolean
  childArgs: string[]
}

export type XrayWatchCliOptions = {
  subcommand: "watch"
  help: boolean
  jsonlPath?: string
  follow: boolean
}

export type XrayReplayCliOptions = {
  subcommand: "replay"
  help: boolean
  inputPath?: string
  json: boolean
  jsonlOutPath?: string
  baselinePath?: string
  allowSnis: string[]
  sentinels: string[]
  rawSecrets: boolean
}

export type XrayInspectCliOptions = {
  subcommand: "inspect"
  help: boolean
  binaryPath?: string
  json: boolean
}

export type XrayParsedCli =
  | { subcommand: "help" }
  | XrayRunCliOptions
  | XrayWatchCliOptions
  | XrayReplayCliOptions
  | XrayInspectCliOptions

export type HudExecutionPlan = {
  isInteractiveTty: boolean
  printBannerToStderr: boolean
  streamLiveToStderr: boolean
  printSummaryToStderr: boolean
  createPersistentTempJsonl: boolean
}

export function formatXrayHelp(topic?: "run" | "watch" | "replay" | "inspect"): string {
  if (topic === "watch") {
    return [
      "Usage: bun tools/debug/aot-xray.ts watch [options] <jsonl-path>",
      "",
      "Live-tail an aot-xray JSONL event stream and render the real-time ANSI HUD",
      "in a split terminal pane without touching Claude Code's interactive TUI.",
      "",
      "Options:",
      "  --no-follow              Render existing JSONL events once and exit",
      "  -h, --help               Show this help text",
      "",
      "Examples:",
      "  bun tools/debug/aot-xray.ts watch /tmp/claude-xray.jsonl",
      "  bun tools/debug/aot-xray.ts watch --no-follow /tmp/claude-xray.jsonl",
    ].join("\n")
  }

  if (topic === "replay") {
    return [
      "Usage: bun tools/debug/aot-xray.ts replay [options] <capture-or-jsonl-path>",
      "",
      "Replay a raw BoringSSL .bin capture or .jsonl X-Ray log and render the full",
      "privacy/telemetry HUD + scorecard (or structured JSON report).",
      "",
      "Options:",
      "  --json                   Emit structured { events, summary } JSON to stdout",
      "  -o, --jsonl <path>       Export replayed events as redacted JSONL",
      "  --baseline <path>        Highlight drift against a tracked egress baseline JSON",
      "  --allow-sni <hosts>      Comma-separated allowed SNI hostnames (repeatable)",
      "  --sentinel <value>       Custom privacy sentinel substring (repeatable)",
      "  --raw-secrets            Disable automatic credential redaction (default: off)",
      "  -h, --help               Show this help text",
      "",
      "Examples:",
      "  bun tools/debug/aot-xray.ts replay /tmp/capture.bin",
      "  bun tools/debug/aot-xray.ts replay --json --baseline docs/records/2026-12-28-aot-egress-baseline-2.1.358-linux-x64.json /tmp/xray.jsonl",
    ].join("\n")
  }

  if (topic === "inspect") {
    return [
      "Usage: bun tools/debug/aot-xray.ts inspect [options] [binary]",
      "",
      "Inspect BoringSSL SSL_write + SNI anchor offsets, executable cave strategy",
      "(196B Darwin arm64 / 289B Linux x64), secondary BoringSSL stacks, and",
      "embedded $bunfs native .node modules.",
      "",
      "Options:",
      "  --json                   Emit machine-readable JSON inspection report",
      "  -h, --help               Show this help text",
      "",
      "Examples:",
      "  bun tools/debug/aot-xray.ts inspect",
      "  bun tools/debug/aot-xray.ts inspect --json staging/2.1.358/platform-merge/linux-x64/claude",
    ].join("\n")
  }

  return [
    "Usage:",
    "  bun tools/debug/aot-xray.ts [run] [options] [-- <claude-args...>]",
    "  bun tools/debug/aot-xray.ts watch [options] <jsonl-path>",
    "  bun tools/debug/aot-xray.ts replay [options] <capture-or-jsonl-path>",
    "  bun tools/debug/aot-xray.ts inspect [options] [binary]",
    "",
    "Zero-MITM pre-encryption BoringSSL (SSL_write + SNI) outbound X-Ray for any",
    "Claude Code BUNAOT01 binary (stock or patched) without CA certs or proxies.",
    "",
    "Run Options:",
    "  --binary <path>          Target BUNAOT01 binary (auto-selects dist -> staging -> PATH)",
    "  -o, --jsonl <path>       Stream live redacted JSONL events as requests occur",
    "  --capture <path>         Also save raw SSNI/SSLW binary capture frames",
    "  --hud <mode>             auto (default) | live | summary | quiet",
    "  --baseline <path>        Diff live traffic against an egress baseline JSON",
    "  --allow-sni <hosts>      Allowed SNI host(s), comma-separated or repeatable",
    "  --sentinel <value>       Custom privacy sentinel substring (repeatable)",
    "  --fd <n>                 Probe pipe file descriptor in 3..64 (default: 9)",
    "  --raw-secrets            Disable credential redaction (default: off / <REDACTED>)",
    "  -h, --help               Show this help text",
    "",
    "Subcommands:",
    "  run                      Instrument temp copy & stream live outbound X-Ray (default)",
    "  watch <jsonl-path>       Live-tail a JSONL stream in a second terminal pane",
    "  replay <path>            Render HUD + scorecard from a .bin capture or .jsonl log",
    "  inspect [binary]         Show BoringSSL anchors, cave budget, and $bunfs .node modules",
    "",
    "Examples:",
    '  just aot-xray -- -p "Reply PONG" --no-session-persistence',
    "  bun tools/debug/aot-xray.ts run -o /tmp/xray.jsonl",
    '  bun tools/debug/aot-xray.ts run --binary staging/2.1.358/platform-merge/linux-x64/claude -o /tmp/stock.jsonl -- -p "hi"',
    "  bun tools/debug/aot-xray.ts watch /tmp/xray.jsonl",
    "  bun tools/debug/aot-xray.ts replay --json /tmp/xray.jsonl",
    "  bun tools/debug/aot-xray.ts inspect",
  ].join("\n")
}

export function resolveHudPlan(options: {
  hudMode: XrayHudMode
  childArgs: readonly string[]
  stdinIsTTY: boolean
  stdoutIsTTY: boolean
  explicitJsonlPath?: string
}): HudExecutionPlan {
  const nonInteractiveArg = options.childArgs.some(
    (arg) =>
      arg === "-p" || arg === "--print" || arg === "-v" || arg === "--version" || arg === "-h" || arg === "--help",
  )
  const isInteractiveTty = options.stdinIsTTY && options.stdoutIsTTY && !nonInteractiveArg

  if (options.hudMode === "quiet") {
    return {
      isInteractiveTty,
      printBannerToStderr: false,
      streamLiveToStderr: false,
      printSummaryToStderr: false,
      createPersistentTempJsonl: false,
    }
  }
  if (options.hudMode === "summary") {
    return {
      isInteractiveTty,
      printBannerToStderr: false,
      streamLiveToStderr: false,
      printSummaryToStderr: true,
      createPersistentTempJsonl: false,
    }
  }
  if (options.hudMode === "live") {
    return {
      isInteractiveTty,
      printBannerToStderr: false,
      streamLiveToStderr: true,
      printSummaryToStderr: true,
      createPersistentTempJsonl: false,
    }
  }

  // hudMode === "auto"
  if (isInteractiveTty) {
    return {
      isInteractiveTty: true,
      printBannerToStderr: true,
      streamLiveToStderr: false,
      printSummaryToStderr: true,
      createPersistentTempJsonl: !options.explicitJsonlPath,
    }
  }
  return {
    isInteractiveTty: false,
    printBannerToStderr: false,
    streamLiveToStderr: true,
    printSummaryToStderr: true,
    createPersistentTempJsonl: false,
  }
}

export function parseXrayCliArgs(argv: readonly string[]): XrayParsedCli {
  if (argv.length === 0) {
    return {
      subcommand: "run",
      help: false,
      hudMode: "auto",
      allowSnis: [],
      sentinels: [],
      fd: DEFAULT_TLS_PROBE_FD,
      rawSecrets: false,
      childArgs: [],
    }
  }

  const first = argv[0] ?? ""
  if (first === "help") {
    return { subcommand: "help" }
  }
  if ((first === "-h" || first === "--help") && argv.length === 1) {
    return { subcommand: "help" }
  }

  const explicitSub = SUBCOMMANDS.has(first) ? first : null
  const sub = (explicitSub ?? "run") as "run" | "watch" | "replay" | "inspect"
  const rest = explicitSub ? argv.slice(1) : argv

  const nextValue = (args: readonly string[], index: number, flag: string): string => {
    const val = args[index]
    if (val === undefined || val === "") {
      throw new Error(`Option ${flag} requires a value`)
    }
    return val
  }

  if (sub === "watch") {
    const opts: XrayWatchCliOptions = {
      subcommand: "watch",
      help: false,
      follow: true,
    }
    for (let i = 0; i < rest.length; i++) {
      const a = rest[i] ?? ""
      if (a === "-h" || a === "--help") opts.help = true
      else if (a === "--no-follow") opts.follow = false
      else if (a === "--follow") opts.follow = true
      else if (a.startsWith("-")) throw new Error(`Unknown watch option: ${a}`)
      else if (!opts.jsonlPath) opts.jsonlPath = a
      else throw new Error(`Unexpected extra argument to watch: ${a}`)
    }
    return opts
  }

  if (sub === "replay") {
    const opts: XrayReplayCliOptions = {
      subcommand: "replay",
      help: false,
      json: false,
      allowSnis: [],
      sentinels: [],
      rawSecrets: false,
    }
    for (let i = 0; i < rest.length; i++) {
      const a = rest[i] ?? ""
      if (a === "-h" || a === "--help") opts.help = true
      else if (a === "--json") opts.json = true
      else if (a === "--raw-secrets") opts.rawSecrets = true
      else if (a === "-o" || a === "--jsonl") opts.jsonlOutPath = nextValue(rest, ++i, a)
      else if (a === "--baseline") opts.baselinePath = nextValue(rest, ++i, a)
      else if (a === "--allow-sni") opts.allowSnis.push(nextValue(rest, ++i, a))
      else if (a === "--sentinel") opts.sentinels.push(nextValue(rest, ++i, a))
      else if (a.startsWith("-")) throw new Error(`Unknown replay option: ${a}`)
      else if (!opts.inputPath) opts.inputPath = a
      else throw new Error(`Unexpected extra argument to replay: ${a}`)
    }
    return opts
  }

  if (sub === "inspect") {
    const opts: XrayInspectCliOptions = {
      subcommand: "inspect",
      help: false,
      json: false,
    }
    for (let i = 0; i < rest.length; i++) {
      const a = rest[i] ?? ""
      if (a === "-h" || a === "--help") opts.help = true
      else if (a === "--json") opts.json = true
      else if (a === "--binary") opts.binaryPath = nextValue(rest, ++i, a)
      else if (a.startsWith("-")) throw new Error(`Unknown inspect option: ${a}`)
      else if (!opts.binaryPath) opts.binaryPath = a
      else throw new Error(`Unexpected extra argument to inspect: ${a}`)
    }
    return opts
  }

  // sub === "run"
  const sepIdx = rest.indexOf("--")
  const ownArgs = sepIdx === -1 ? rest : rest.slice(0, sepIdx)
  const childArgs = sepIdx === -1 ? [] : rest.slice(sepIdx + 1)

  const opts: XrayRunCliOptions = {
    subcommand: "run",
    help: false,
    hudMode: "auto",
    allowSnis: [],
    sentinels: [],
    fd: DEFAULT_TLS_PROBE_FD,
    rawSecrets: false,
    childArgs: [...childArgs],
  }

  for (let i = 0; i < ownArgs.length; i++) {
    const a = ownArgs[i] ?? ""
    if (a === "-h" || a === "--help") {
      opts.help = true
    } else if (a === "--binary") {
      opts.binaryPath = nextValue(ownArgs, ++i, a)
    } else if (a === "-o" || a === "--jsonl") {
      opts.jsonlPath = nextValue(ownArgs, ++i, a)
    } else if (a === "--capture") {
      opts.capturePath = nextValue(ownArgs, ++i, a)
    } else if (a === "--hud") {
      const mode = nextValue(ownArgs, ++i, a) as XrayHudMode
      if (!VALID_HUD_MODES.has(mode)) {
        throw new Error(`Invalid --hud mode ${JSON.stringify(mode)} (expected auto, live, summary, or quiet)`)
      }
      opts.hudMode = mode
    } else if (a === "--baseline") {
      opts.baselinePath = nextValue(ownArgs, ++i, a)
    } else if (a === "--allow-sni") {
      opts.allowSnis.push(nextValue(ownArgs, ++i, a))
    } else if (a === "--sentinel") {
      opts.sentinels.push(nextValue(ownArgs, ++i, a))
    } else if (a === "--fd") {
      const rawFd = nextValue(ownArgs, ++i, a)
      if (!/^\d+$/.test(rawFd)) throw new Error(`Invalid --fd value ${JSON.stringify(rawFd)}; expected integer 3..64`)
      const parsedFd = Number.parseInt(rawFd, 10)
      if (parsedFd < 3 || parsedFd > 64) {
        throw new Error(`Invalid --fd ${parsedFd}; expected integer in 3..64`)
      }
      opts.fd = parsedFd
    } else if (a === "--raw-secrets") {
      opts.rawSecrets = true
    } else if (a.startsWith("-")) {
      throw new Error(
        `Unknown aot-xray option: ${a} (pass Claude Code arguments after '--', e.g. 'just aot-xray -- ${a}')`,
      )
    } else {
      throw new Error(
        `Unexpected positional argument: ${a} (use '--binary <path>' or pass Claude Code arguments after '--')`,
      )
    }
  }

  return opts
}

function loadBaselineIfProvided(baselinePath?: string): EgressBaseline | null {
  if (!baselinePath) return null
  const abs = resolve(baselinePath)
  if (!existsSync(abs)) {
    throw new Error(`Egress baseline file does not exist: ${baselinePath}`)
  }
  return validateEgressBaseline(JSON.parse(readFileSync(abs, "utf8")))
}

function resolveTargetBinaryOrThrow(explicitPath?: string): string {
  if (!explicitPath) {
    return resolveDefaultXrayBinary().binaryPath
  }
  const abs = resolve(explicitPath)
  const check = isBunAotBinary(abs)
  if (!check.ok) {
    throw new Error(`Invalid --binary ${explicitPath}: ${check.reason ?? "not a BUNAOT01 binary"}`)
  }
  return canonicalTargetPath(abs)
}

function assertRunnableHostFormat(format: "macho64-arm64" | "elf64-x86_64", binaryPath: string): void {
  if (format === "macho64-arm64" && !(process.platform === "darwin" && process.arch === "arm64")) {
    throw new Error(
      `Cannot execute macho64-arm64 binary ${binaryPath} on ${process.platform}-${process.arch} (use 'inspect' for static cross-platform analysis)`,
    )
  }
  if (format === "elf64-x86_64" && !(process.platform === "linux" && process.arch === "x64")) {
    throw new Error(
      `Cannot execute elf64-x86_64 binary ${binaryPath} on ${process.platform}-${process.arch} (use 'inspect' for static cross-platform analysis)`,
    )
  }
}

async function runXrayCommand(opts: XrayRunCliOptions): Promise<void> {
  if (opts.help) {
    console.log(formatXrayHelp("run"))
    return
  }

  const targetBinary = resolveTargetBinaryOrThrow(opts.binaryPath)
  const baseline = loadBaselineIfProvided(opts.baselinePath)
  const protectedPaths = [targetBinary, ...(opts.baselinePath ? [opts.baselinePath] : [])]

  const plan = resolveHudPlan({
    hudMode: opts.hudMode,
    childArgs: opts.childArgs,
    stdinIsTTY: Boolean(process.stdin.isTTY),
    stdoutIsTTY: Boolean(process.stdout.isTTY),
    explicitJsonlPath: opts.jsonlPath,
  })

  let safeJsonlPath: string | null = null
  if (opts.jsonlPath) {
    safeJsonlPath = assertSafeAuditOutputPath(opts.jsonlPath, protectedPaths)
  } else if (plan.createPersistentTempJsonl) {
    safeJsonlPath = join(tmpdir(), `aot-xray-live-${process.pid}-${Date.now()}.jsonl`)
  }

  const safeCapturePath = opts.capturePath ? assertSafeAuditOutputPath(opts.capturePath, protectedPaths) : null
  if (safeJsonlPath && safeCapturePath && canonicalTargetPath(safeJsonlPath) === canonicalTargetPath(safeCapturePath)) {
    throw new Error("Refusing to write --jsonl and --capture to the same file path")
  }

  const workDir = mkdtempSync(join(tmpdir(), "aot-xray-"))
  const probeBin = join(workDir, "claude.xray-probe")
  let jsonlFd: number | null = null
  let captureFd: number | null = null

  try {
    const built = instrumentTlsProbeBinary(targetBinary, probeBin, { fd: opts.fd })
    assertRunnableHostFormat(built.anchors.format, targetBinary)

    if (safeJsonlPath) {
      mkdirSync(dirname(safeJsonlPath), { recursive: true })
      writeFileSync(safeJsonlPath, "", { mode: 0o600 })
      jsonlFd = openSync(safeJsonlPath, "a")
    }
    if (safeCapturePath) {
      mkdirSync(dirname(safeCapturePath), { recursive: true })
      writeFileSync(safeCapturePath, Buffer.alloc(0), { mode: 0o600 })
      captureFd = openSync(safeCapturePath, "a")
    }

    const useColor = shouldUseAnsiColor(process.env, Boolean(process.stderr.isTTY))
    const columns = process.stderr.columns || process.stdout.columns || 100

    if (plan.printBannerToStderr && safeJsonlPath) {
      process.stderr.write(`${formatXrayInteractiveBanner(safeJsonlPath, { color: useColor, columns })}\n`)
    }

    let summaryEvent: XraySessionSummaryEvent | null = null
    const xrayStream = new TlsLiveXrayStream({
      redactSecrets: !opts.rawSecrets,
      allowSnis: opts.allowSnis,
      anthropicBaseUrl: process.env.ANTHROPIC_BASE_URL,
      sentinels: opts.sentinels,
      baseline,
      onRawFrame: captureFd !== null ? (frame) => writeSync(captureFd as number, frame) : undefined,
      onEvent: (event) => {
        if (jsonlFd !== null) {
          writeSync(jsonlFd, `${JSON.stringify(event)}\n`)
        }
        if (event.type === "session_summary") {
          summaryEvent = event
          return
        }
        if (plan.streamLiveToStderr) {
          process.stderr.write(`${formatXrayEventHud(event, { color: useColor, columns })}\n`)
        }
      },
    })

    const stdio: Array<"inherit" | "ignore" | "pipe"> = ["inherit", "inherit", "inherit"]
    while (stdio.length < opts.fd) stdio.push("ignore")
    stdio.push("pipe")

    const runResult = await new Promise<{ exitCode: number | null; signal: NodeJS.Signals | null }>(
      (resolveDone, rejectDone) => {
        const child = spawn(probeBin, opts.childArgs, { stdio })
        const probePipe = child.stdio[opts.fd] as Readable | null | undefined
        let childClosed = false
        let pipeEnded = !probePipe
        let exitCode: number | null = null
        let exitSignal: NodeJS.Signals | null = null
        let sigintCount = 0

        const maybeFinish = () => {
          if (childClosed && pipeEnded) {
            process.off("SIGINT", onSigint)
            process.off("SIGTERM", onSigterm)
            resolveDone({ exitCode, signal: exitSignal })
          }
        }

        const onSigint = () => {
          sigintCount++
          if (!process.stdin.isTTY) {
            child.kill("SIGINT")
          } else if (sigintCount >= 2) {
            child.kill("SIGTERM")
          }
        }
        const onSigterm = () => {
          child.kill("SIGTERM")
        }
        process.on("SIGINT", onSigint)
        process.on("SIGTERM", onSigterm)

        if (probePipe) {
          probePipe.on("data", (chunk: Buffer) => {
            xrayStream.push(chunk)
          })
          probePipe.on("end", () => {
            pipeEnded = true
            maybeFinish()
          })
          probePipe.on("close", () => {
            pipeEnded = true
            maybeFinish()
          })
          probePipe.on("error", () => {
            pipeEnded = true
            maybeFinish()
          })
        }

        child.on("error", (err) => {
          process.off("SIGINT", onSigint)
          process.off("SIGTERM", onSigterm)
          rejectDone(err)
        })
        child.on("close", (code, signal) => {
          exitCode = code
          exitSignal = signal
          childClosed = true
          maybeFinish()
        })
      },
    )

    xrayStream.finish()

    if (plan.printSummaryToStderr && summaryEvent) {
      process.stderr.write(
        `${formatXrayScorecard(summaryEvent, {
          color: useColor,
          columns,
          jsonlPath: safeJsonlPath ?? undefined,
        })}\n`,
      )
    }

    if (runResult.exitCode !== null && runResult.exitCode !== 0) {
      process.exitCode = runResult.exitCode
    } else if (runResult.signal) {
      process.exitCode = 130
    }
  } finally {
    if (jsonlFd !== null) {
      try {
        closeSync(jsonlFd)
      } catch {
        // Ignore close errors during cleanup
      }
    }
    if (captureFd !== null) {
      try {
        closeSync(captureFd)
      } catch {
        // Ignore close errors during cleanup
      }
    }
    rmSync(workDir, { recursive: true, force: true })
  }
}

function parseJsonlEventLine(line: string, lineNumber: number): XrayEvent {
  let parsed: unknown
  try {
    parsed = JSON.parse(line)
  } catch (err) {
    throw new Error(`Invalid JSON on line ${lineNumber}: ${err instanceof Error ? err.message : String(err)}`)
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error(`Expected JSON object on line ${lineNumber}`)
  }
  const rec = parsed as Record<string, unknown>
  if (rec.type !== "sni" && rec.type !== "request" && rec.type !== "opaque_tls" && rec.type !== "session_summary") {
    throw new Error(`Unrecognized X-Ray event type ${JSON.stringify(rec.type)} on line ${lineNumber}`)
  }
  return parsed as XrayEvent
}

function synthesizeSummaryFromEvents(events: readonly XrayEvent[], redactSecrets = true): XraySessionSummaryEvent {
  const existing = [...events].reverse().find((e): e is XraySessionSummaryEvent => e.type === "session_summary")
  if (existing) return existing

  const distinctSnis = new Set<string>()
  const unexpectedSnis = new Set<string>()
  const endpoints = new Map<string, number>()
  const telemetryHeaders = new Set<string>()
  const authKinds = new Set<string>()
  const billingKeys = new Set<string>()
  const contextSections = new Set<string>()
  const allFindings: XrayFinding[] = []
  const connWithSni = new Set<number>()
  const connWithData = new Set<number>()
  let accountUuidPopulated = false
  let sniFrames = 0
  let writeFrames = 0
  let totalWriteBytes = 0
  let requestCount = 0
  let maxSeq = 0
  let lastElapsed = 0

  for (const ev of events) {
    if (ev.seq > maxSeq) maxSeq = ev.seq
    if (ev.elapsedMs > lastElapsed) lastElapsed = ev.elapsedMs
    if (ev.type === "sni") {
      sniFrames++
      connWithSni.add(ev.connectionIndex)
      if (ev.sni) distinctSnis.add(ev.sni)
      if (!ev.allowed && ev.sni) unexpectedSnis.add(ev.sni)
      allFindings.push(...ev.findings)
    } else if (ev.type === "request") {
      requestCount++
      writeFrames++
      totalWriteBytes += ev.bodyBytes
      connWithData.add(ev.connectionIndex)
      if (ev.sni) {
        connWithSni.add(ev.connectionIndex)
        distinctSnis.add(ev.sni)
      }
      endpoints.set(ev.normalizedEndpoint, (endpoints.get(ev.normalizedEndpoint) ?? 0) + 1)
      authKinds.add(ev.classification.authKind)
      if (ev.classification.identity.accountUuidPopulated) accountUuidPopulated = true
      for (const k of ev.classification.identity.billingHeaderKeys) billingKeys.add(k)
      for (const c of ev.classification.identity.contextSections) contextSections.add(c)
      if (ev.classification.telemetryHeaders.wigglyDove) telemetryHeaders.add("x-claude-code-wiggly-dove")
      if (ev.classification.telemetryHeaders.sandyPlover) telemetryHeaders.add("x-claude-code-sandy-plover")
      if (ev.classification.telemetryHeaders.prevToolDurations) {
        telemetryHeaders.add("x-claude-code-prev-tool-durations")
      }
      for (const t of ev.classification.telemetryHeaders.traceHeaders) telemetryHeaders.add(t)
      if (ev.classification.telemetryHeaders.gatewayUserEmail) {
        telemetryHeaders.add("x-claude-gateway-user-email")
      }
      allFindings.push(...ev.findings)
    } else if (ev.type === "opaque_tls") {
      writeFrames++
      totalWriteBytes += ev.byteLength
      connWithData.add(ev.connectionIndex)
      if (ev.sni) {
        connWithSni.add(ev.connectionIndex)
        distinctSnis.add(ev.sni)
      }
      allFindings.push(...ev.findings)
    }
  }

  let connectionsWithoutSni = 0
  for (const idx of connWithData) {
    if (!connWithSni.has(idx)) connectionsWithoutSni++
  }

  let high = 0
  let warn = 0
  let info = 0
  for (const f of allFindings) {
    if (f.severity === "high") high++
    else if (f.severity === "warn") warn++
    else info++
  }
  const verdict: "CLEAN" | "WARN" | "HIGH_RISK" = high > 0 ? "HIGH_RISK" : warn > 0 ? "WARN" : "CLEAN"
  const endpointsObj: Record<string, number> = {}
  for (const [k, v] of [...endpoints.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    endpointsObj[k] = v
  }
  const allConnIndices = new Set<number>([...connWithSni, ...connWithData])

  return {
    schema: XRAY_SCHEMA_VERSION,
    type: "session_summary",
    seq: maxSeq + 1,
    timestamp: new Date().toISOString(),
    elapsedMs: lastElapsed,
    verdict,
    redactSecrets,
    totalFrames: sniFrames + writeFrames,
    sniFrames,
    writeFrames,
    totalWriteBytes,
    connectionCount: allConnIndices.size,
    connectionsWithoutSni,
    requestCount,
    distinctSnis: [...distinctSnis].sort(),
    unexpectedSnis: [...unexpectedSnis].sort(),
    endpoints: endpointsObj,
    telemetryHeadersObserved: [...telemetryHeaders].sort(),
    identitySummary: {
      authKinds: [...authKinds].sort(),
      accountUuidPopulated,
      billingHeaderKeys: [...billingKeys].sort(),
      contextSections: [...contextSections].sort(),
    },
    findingCounts: { high, warn, info },
    topFindings: allFindings.slice(0, 12),
    parseErrors: [],
  }
}

function applyReplayOverridesToJsonlEvents(
  rawEvents: readonly XrayEvent[],
  opts: {
    baseline: EgressBaseline | null
    allowSnis: readonly string[]
    sentinels: readonly string[]
    redactSecrets: boolean
  },
): { events: XrayEvent[]; summary: XraySessionSummaryEvent } {
  const hasCustomFilters = opts.baseline !== null || opts.allowSnis.length > 0 || opts.sentinels.length > 0

  if (!hasCustomFilters) {
    const summary = synthesizeSummaryFromEvents(rawEvents, opts.redactSecrets)
    const hasSummary = rawEvents.some((e) => e.type === "session_summary")
    const events = hasSummary ? [...rawEvents] : [...rawEvents, summary]
    return { events, summary }
  }

  const allowedSnis = opts.allowSnis.length > 0 ? resolveAllowedSnis({ allowSnis: [...opts.allowSnis] }) : null

  const baseEndpoints = opts.baseline
    ? new Set(Object.values(opts.baseline.scenarios).flatMap((s) => s.endpoints))
    : null
  const baseHeadersByEp = new Map<string, Set<string>>()
  if (opts.baseline) {
    for (const sc of Object.values(opts.baseline.scenarios)) {
      for (const [ep, hdrs] of Object.entries(sc.requestHeaders)) {
        let set = baseHeadersByEp.get(ep)
        if (!set) {
          set = new Set<string>()
          baseHeadersByEp.set(ep, set)
        }
        for (const h of hdrs) set.add(h.toLowerCase())
      }
    }
  }

  const nonSummary: XrayEvent[] = []
  for (const ev of rawEvents) {
    if (ev.type === "session_summary") continue
    if (ev.type === "sni") {
      const nextFindings = [...ev.findings]
      let allowed = ev.allowed
      if (allowedSnis) {
        allowed = isAllowedSni(ev.sni, allowedSnis)
        if (!allowed && !nextFindings.some((f) => f.code === "unexpected_sni")) {
          nextFindings.push({
            severity: "high",
            category: "sni",
            code: "unexpected_sni",
            title: `[ALERT: UNEXPECTED SNI] ${ev.sni}`,
            detail: `Target SNI ${JSON.stringify(ev.sni)} is outside allowed list (${allowedSnis.join(", ")})`,
          })
        }
      }
      for (const s of opts.sentinels) {
        if (ev.sni.includes(s)) {
          nextFindings.push({
            severity: "high",
            category: "leak",
            code: "sentinel_leak",
            title: "[ALERT: SENTINEL LEAK] Custom sentinel matched in TLS SNI",
            detail: `Sentinel ${JSON.stringify(s)} matched in SNI`,
          })
        }
      }
      nonSummary.push({ ...ev, allowed, findings: nextFindings })
    } else if (ev.type === "request") {
      const nextFindings = [...ev.findings]
      for (const s of opts.sentinels) {
        const hay = `${ev.path}\n${JSON.stringify(ev.headers)}\n${ev.bodyPreview}`
        if (hay.includes(s)) {
          nextFindings.push({
            severity: "high",
            category: "leak",
            code: "sentinel_leak",
            title: `[ALERT: SENTINEL LEAK] ${JSON.stringify(s)} matched during replay`,
            detail: `Custom sentinel matched on ${ev.normalizedEndpoint}`,
          })
        }
      }
      if (opts.baseline && baseEndpoints) {
        const driftParts: string[] = []
        if (baseEndpoints.size > 0 && !baseEndpoints.has(ev.normalizedEndpoint)) {
          driftParts.push(`+endpoint(${ev.normalizedEndpoint})`)
        }
        const allowedHdrs = baseHeadersByEp.get(ev.normalizedEndpoint)
        if (allowedHdrs) {
          const added = Object.keys(ev.headers)
            .map((h) => h.toLowerCase())
            .filter((h) => !allowedHdrs.has(h))
          if (added.length > 0) driftParts.push(`+headers(${added.join(", ")})`)
        }
        if (driftParts.length > 0 && !nextFindings.some((f) => f.code === "baseline_drift")) {
          nextFindings.push({
            severity: "warn",
            category: "baseline",
            code: "baseline_drift",
            title: "[DRIFT] Replay egress drift vs baseline",
            detail: driftParts.join("; "),
          })
        }
      }
      const cleanFindings = opts.redactSecrets
        ? nextFindings.map((f) => ({
            ...f,
            title: redactSecretText(f.title),
            detail: redactSecretText(f.detail),
          }))
        : nextFindings
      const maxSev = cleanFindings.some((f) => f.severity === "high")
        ? "high"
        : cleanFindings.some((f) => f.severity === "warn")
          ? "warn"
          : cleanFindings.some((f) => f.severity === "info")
            ? "info"
            : "clean"
      nonSummary.push({ ...ev, maxSeverity: maxSev, findings: cleanFindings })
    } else {
      nonSummary.push(ev)
    }
  }

  const summary = synthesizeSummaryFromEvents(nonSummary, opts.redactSecrets)
  return { events: [...nonSummary, summary], summary }
}

async function runWatchCommand(opts: XrayWatchCliOptions): Promise<void> {
  if (opts.help) {
    console.log(formatXrayHelp("watch"))
    return
  }
  if (!opts.jsonlPath) {
    throw new Error(`Missing <jsonl-path>\n\n${formatXrayHelp("watch")}`)
  }

  const absPath = resolve(opts.jsonlPath)
  const useColor = shouldUseAnsiColor(process.env, Boolean(process.stdout.isTTY))
  const getColumns = () => process.stdout.columns || process.stderr.columns || 100

  if (!opts.follow) {
    if (!existsSync(absPath)) {
      throw new Error(`JSONL file not found: ${opts.jsonlPath}`)
    }
    const text = readFileSync(absPath, "utf8")
    const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0)
    const events = lines.map((line, i) => parseJsonlEventLine(line, i + 1))
    for (const ev of events) {
      if (ev.type === "session_summary") {
        process.stdout.write(`${formatXrayScorecard(ev, { color: useColor, columns: getColumns() })}\n`)
      } else {
        process.stdout.write(`${formatXrayEventHud(ev, { color: useColor, columns: getColumns() })}\n`)
      }
    }
    if (events.length > 0 && !events.some((e) => e.type === "session_summary")) {
      const synth = synthesizeSummaryFromEvents(events)
      process.stdout.write(`${formatXrayScorecard(synth, { color: useColor, columns: getColumns() })}\n`)
    }
    return
  }

  process.stderr.write(`[aot-xray] Watching ${absPath}  (Ctrl+C to quit)\n`)

  let readOffset = 0
  let partialBytes: Buffer = Buffer.alloc(0)
  let lineCounter = 0
  let lastIno: number | null = null

  const drainNewLines = () => {
    if (!existsSync(absPath)) return
    let st: ReturnType<typeof statSync>
    try {
      st = statSync(absPath)
    } catch {
      return
    }
    if ((lastIno !== null && st.ino !== lastIno) || st.size < readOffset) {
      readOffset = 0
      partialBytes = Buffer.alloc(0)
    }
    lastIno = st.ino
    if (st.size <= readOffset) return

    const fd = openSync(absPath, "r")
    try {
      const fsize = fstatSync(fd).size
      if (fsize <= readOffset) return
      const toRead = fsize - readOffset
      const chunk = Buffer.alloc(toRead)
      const bytesRead = readSync(fd, chunk, 0, toRead, readOffset)
      if (bytesRead <= 0) return
      readOffset += bytesRead
      const slice = bytesRead === toRead ? chunk : chunk.subarray(0, bytesRead)
      const combined = partialBytes.length === 0 ? slice : Buffer.concat([partialBytes, slice])

      let lineStart = 0
      for (let i = 0; i < combined.length; i++) {
        if (combined[i] === 0x0a) {
          const lineBuf = combined.subarray(lineStart, i)
          lineStart = i + 1
          const lineStr = lineBuf.toString("utf8").trim()
          if (!lineStr) continue
          lineCounter++
          const ev = parseJsonlEventLine(lineStr, lineCounter)
          if (ev.type === "session_summary") {
            process.stdout.write(`${formatXrayScorecard(ev, { color: useColor, columns: getColumns() })}\n`)
          } else {
            process.stdout.write(`${formatXrayEventHud(ev, { color: useColor, columns: getColumns() })}\n`)
          }
        }
      }
      partialBytes = lineStart < combined.length ? Buffer.from(combined.subarray(lineStart)) : Buffer.alloc(0)
    } finally {
      closeSync(fd)
    }
  }

  drainNewLines()

  await new Promise<void>((resolveStop) => {
    const interval = setInterval(drainNewLines, 60)
    const shutdown = () => {
      clearInterval(interval)
      process.off("SIGINT", shutdown)
      process.off("SIGTERM", shutdown)
      drainNewLines()
      process.stderr.write("\n[aot-xray] Stopped watching.\n")
      resolveStop()
    }
    process.on("SIGINT", shutdown)
    process.on("SIGTERM", shutdown)
  })
}

function runReplayCommand(opts: XrayReplayCliOptions): void {
  if (opts.help) {
    console.log(formatXrayHelp("replay"))
    return
  }
  if (!opts.inputPath) {
    throw new Error(`Missing <capture-or-jsonl-path>\n\n${formatXrayHelp("replay")}`)
  }

  const absInput = resolve(opts.inputPath)
  if (!existsSync(absInput)) {
    throw new Error(`Input file does not exist: ${opts.inputPath}`)
  }

  const baseline = loadBaselineIfProvided(opts.baselinePath)
  const protectedPaths = [absInput, ...(opts.baselinePath ? [opts.baselinePath] : [])]
  const safeJsonlOut = opts.jsonlOutPath ? assertSafeAuditOutputPath(opts.jsonlOutPath, protectedPaths) : null

  const rawBuf = readFileSync(absInput)
  const headMagic = rawBuf.length >= 4 ? rawBuf.subarray(0, 4).toString("ascii") : ""
  const trimmedHead = rawBuf.subarray(0, Math.min(rawBuf.length, 64)).toString("utf8").trimStart()
  const isJsonl =
    headMagic !== "SSNI" &&
    headMagic !== "SSLW" &&
    (trimmedHead.startsWith("{") || (rawBuf.length === 0 && absInput.endsWith(".jsonl")))

  let events: XrayEvent[]
  let summary: XraySessionSummaryEvent

  if (isJsonl) {
    const lines = rawBuf
      .toString("utf8")
      .split(/\r?\n/)
      .filter((l) => l.trim().length > 0)
    const parsedEvents = lines.map((line, idx) => parseJsonlEventLine(line, idx + 1))
    const replayed = applyReplayOverridesToJsonlEvents(parsedEvents, {
      baseline,
      allowSnis: opts.allowSnis,
      sentinels: opts.sentinels,
      redactSecrets: !opts.rawSecrets,
    })
    events = replayed.events
    summary = replayed.summary
  } else {
    const collected: XrayEvent[] = []
    const stream = new TlsLiveXrayStream({
      redactSecrets: !opts.rawSecrets,
      allowSnis: opts.allowSnis,
      anthropicBaseUrl: process.env.ANTHROPIC_BASE_URL,
      sentinels: opts.sentinels,
      baseline,
      onEvent: (ev) => collected.push(ev),
    })
    if (rawBuf.length > 0) stream.push(rawBuf)
    stream.finish()
    events = collected
    summary = synthesizeSummaryFromEvents(collected, !opts.rawSecrets)
  }

  if (safeJsonlOut) {
    mkdirSync(dirname(safeJsonlOut), { recursive: true })
    writeFileSync(safeJsonlOut, `${events.map((e) => JSON.stringify(e)).join("\n")}\n`, { mode: 0o600 })
  }

  if (opts.json) {
    process.stdout.write(`${JSON.stringify({ events, summary }, null, 2)}\n`)
    return
  }

  const useColor = shouldUseAnsiColor(process.env, Boolean(process.stdout.isTTY))
  const columns = process.stdout.columns || 100
  for (const ev of events) {
    if (ev.type === "session_summary") continue
    process.stdout.write(`${formatXrayEventHud(ev, { color: useColor, columns })}\n`)
  }
  process.stdout.write(
    `${formatXrayScorecard(summary, { color: useColor, columns, jsonlPath: safeJsonlOut ?? undefined })}\n`,
  )
}

function runInspectCommand(opts: XrayInspectCliOptions): void {
  if (opts.help) {
    console.log(formatXrayHelp("inspect"))
    return
  }
  const binaryPath = opts.binaryPath ? resolve(opts.binaryPath) : resolveDefaultXrayBinary().binaryPath
  if (!existsSync(binaryPath)) {
    throw new Error(`Binary does not exist: ${binaryPath}`)
  }
  const info = inspectBinaryXray(binaryPath)
  if (opts.json) {
    process.stdout.write(`${JSON.stringify(info, null, 2)}\n`)
    return
  }
  const useColor = shouldUseAnsiColor(process.env, Boolean(process.stdout.isTTY))
  const columns = process.stdout.columns || 100
  process.stdout.write(`${formatXrayInspection(info, { color: useColor, columns })}\n`)
}

export async function runAotXrayCli(argv: readonly string[]): Promise<void> {
  const parsed = parseXrayCliArgs(argv)
  if (parsed.subcommand === "help") {
    console.log(formatXrayHelp())
    return
  }
  if (parsed.subcommand === "watch") {
    await runWatchCommand(parsed)
    return
  }
  if (parsed.subcommand === "replay") {
    runReplayCommand(parsed)
    return
  }
  if (parsed.subcommand === "inspect") {
    runInspectCommand(parsed)
    return
  }
  await runXrayCommand(parsed)
}

if (import.meta.main) {
  try {
    await runAotXrayCli(process.argv.slice(2))
  } catch (err) {
    console.error(`error: ${err instanceof Error ? err.message : String(err)}`)
    process.exit(1)
  }
}
