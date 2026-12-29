// Local BoringSSL TLS (SSL_write + SSL_set_tlsext_host_name) audit tool.
// Never modifies release binaries in place; intended for local privacy auditing only.
import { spawn } from "node:child_process"
import { closeSync, mkdtempSync, openSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import {
  assertSafeAuditOutputPath,
  DEFAULT_TLS_PROBE_FD,
  formatLinuxBpftraceScript,
  instrumentTlsProbeBinary,
  locateBoringSslAnchors,
  parseTlsProbeCapture,
  summarizeTlsCapture,
} from "./aot/tls-probe"

function usage(): string {
  return [
    "Usage:",
    "  bun tools/debug/aot-tls-probe.ts inspect <binary> [--json] [--uprobe-script]",
    "  bun tools/debug/aot-tls-probe.ts build <input> <output> [--fd <n>] [--instrument]",
    "  bun tools/debug/aot-tls-probe.ts run <input> [--fd <n>] [--capture <path>] [--keep-binary] [--json] [--raw-secrets] -- <args...>",
    "  bun tools/debug/aot-tls-probe.ts parse <capture-file> [--json] [--raw-secrets]",
  ].join("\n")
}

function parseIntFlag(args: string[], flag: string, fallback: number): number {
  const idx = args.indexOf(flag)
  if (idx === -1) return fallback
  const raw = args[idx + 1]
  if (!raw || !/^\d+$/.test(raw)) throw new Error(`Expected integer after ${flag}`)
  return Number.parseInt(raw, 10)
}

function parseStringFlag(args: string[], flag: string): string | undefined {
  const idx = args.indexOf(flag)
  if (idx === -1) return undefined
  const raw = args[idx + 1]
  if (!raw) throw new Error(`Expected value after ${flag}`)
  return raw
}

function positionalArgs(args: string[], valueFlags: Set<string>): string[] {
  const out: string[] = []
  for (let i = 0; i < args.length; i++) {
    const a = args[i]
    if (valueFlags.has(a)) {
      i++
      continue
    }
    if (a.startsWith("-")) continue
    out.push(a)
  }
  return out
}

async function runWithFd(
  binPath: string,
  childArgs: string[],
  fd: number,
  capturePath: string,
): Promise<{ exitCode: number | null; signal: string | null }> {
  writeFileSync(capturePath, Buffer.alloc(0))
  const openFd = openSync(capturePath, "a")
  const stdio: Array<"inherit" | "ignore" | number> = ["inherit", "inherit", "inherit"]
  while (stdio.length < fd) stdio.push("ignore")
  stdio.push(openFd)

  return new Promise((resolveDone, rejectDone) => {
    const child = spawn(binPath, childArgs, { stdio })
    child.on("error", (err) => {
      closeSync(openFd)
      rejectDone(err)
    })
    child.on("close", (code, signal) => {
      closeSync(openFd)
      resolveDone({ exitCode: code, signal })
    })
  })
}

function printHumanSummary(summary: ReturnType<typeof summarizeTlsCapture>): void {
  console.log(
    `TLS audit summary: ${summary.connections.length} connection(s), ${summary.sniRecords} SNI record(s), ${summary.writeRecords} SSL_write record(s), ${summary.totalWriteBytes} bytes`,
  )
  console.log(`Distinct SNIs: ${summary.distinctSnis.length ? summary.distinctSnis.join(", ") : "(none)"}`)
  for (const conn of summary.connections) {
    console.log(
      `\n[conn #${conn.connectionIndex}] ssl=${conn.sslPtr} sni=${conn.sni ?? "(none)"} proto=${conn.protocol} writes=${conn.writeRecords} bytes=${conn.totalBytes}`,
    )
    for (const req of conn.requests) {
      console.log(`  ${req.method} ${req.path} ${req.version} (body=${req.bodyBytes}B)`)
      const interesting = [
        "Host",
        "User-Agent",
        "X-Claude-Code-Session-Id",
        "x-api-key",
        "authorization",
        "anthropic-beta",
      ]
      for (const [k, v] of Object.entries(req.headers)) {
        if (interesting.some((name) => name.toLowerCase() === k.toLowerCase())) {
          console.log(`    ${k}: ${v}`)
        }
      }
    }
    if (conn.requests.length === 0 && conn.totalBytes > 0) {
      console.log(`  rawPreview: ${JSON.stringify(conn.rawPreview.slice(0, 120))}`)
    }
  }
}

async function main(): Promise<void> {
  const argv = process.argv.slice(2)
  const cmd = argv[0]
  if (!cmd || cmd === "-h" || cmd === "--help") {
    console.log(usage())
    return
  }

  if (cmd === "inspect" || cmd === "uprobe-script" || cmd === "--uprobe-script") {
    const rest =
      cmd === "inspect"
        ? argv.slice(1)
        : [cmd === "--uprobe-script" ? "--uprobe-script" : "", ...argv.slice(1)].filter(Boolean)
    const asJson = rest.includes("--json")
    const onlyUprobeScript = cmd !== "inspect" || rest.includes("--uprobe-script")
    const pos = positionalArgs(rest, new Set())
    const binPath = pos[0]
    if (!binPath) throw new Error(`Missing <binary>\n${usage()}`)
    const absPath = resolve(binPath)
    const anchors = locateBoringSslAnchors(readFileSync(absPath))
    if (onlyUprobeScript && !asJson) {
      console.log(formatLinuxBpftraceScript(anchors, absPath))
      return
    }
    if (asJson) {
      console.log(
        JSON.stringify(
          onlyUprobeScript && anchors.format === "elf64-x86_64"
            ? { ...anchors, uprobeScript: formatLinuxBpftraceScript(anchors, absPath) }
            : anchors,
          null,
          2,
        ),
      )
      return
    }
    console.log(`Format: ${anchors.format}`)
    console.log(
      `ssl_lib.cc: ${anchors.sslLibString.value} @ ${anchors.sslLibString.va} (fileOff 0x${anchors.sslLibString.fileOffset.toString(16)})`,
    )
    console.log(
      `SSL_write: entry ${anchors.sslWrite.entryVa} (fileOff 0x${anchors.sslWrite.entryFileOff.toString(16)})` +
        (anchors.sslWrite.epilogueVa
          ? `, epilogue ${anchors.sslWrite.epilogueVa} (fileOff 0x${anchors.sslWrite.epilogueFileOff?.toString(16)})`
          : ""),
    )
    console.log(
      `SSL_set_tlsext_host_name: entry ${anchors.sslSetTlsextHostName.entryVa} (fileOff 0x${anchors.sslSetTlsextHostName.entryFileOff.toString(16)})` +
        (anchors.sslSetTlsextHostName.epilogueVa
          ? `, epilogue ${anchors.sslSetTlsextHostName.epilogueVa} (fileOff 0x${anchors.sslSetTlsextHostName.epilogueFileOff?.toString(16)})`
          : ""),
    )
    if (anchors.cave) {
      const fillDesc =
        anchors.cave.fillByte !== undefined && anchors.cave.fillByte !== 0
          ? `${anchors.cave.availableZeroBytes} bytes, fill 0x${anchors.cave.fillByte.toString(16).padStart(2, "0")}`
          : `${anchors.cave.availableZeroBytes} zero bytes`
      console.log(
        `Cave: ${anchors.cave.segmentName} @ ${anchors.cave.va} (fileOff 0x${anchors.cave.fileOffset.toString(16)}, ${fillDesc})`,
      )
    }
    if (anchors.secondaryBoringSsls.length > 0) {
      console.log(`Secondary BoringSSL copies (NOT covered by primary hook):`)
      for (const sec of anchors.secondaryBoringSsls) {
        console.log(`  - ${sec.string} @ fileOff 0x${sec.fileOffset.toString(16)}`)
      }
    } else {
      console.log("Secondary BoringSSL copies: none")
    }
    if (anchors.format === "elf64-x86_64") {
      console.log(`\n${formatLinuxBpftraceScript(anchors, absPath)}`)
    }
    return
  }

  if (cmd === "build" || cmd === "instrument" || cmd === "--instrument") {
    const rest = argv.slice(1)
    const fd = parseIntFlag(rest, "--fd", DEFAULT_TLS_PROBE_FD)
    const pos = positionalArgs(rest, new Set(["--fd"]))
    const [inputPath, outputPath] = pos
    if (!inputPath || !outputPath) throw new Error(`Missing <input> <output>\n${usage()}`)
    const built = instrumentTlsProbeBinary(inputPath, outputPath, { fd })
    console.log(JSON.stringify(built, null, 2))
    return
  }

  if (cmd === "parse") {
    const rest = argv.slice(1)
    const asJson = rest.includes("--json")
    const redactSecrets = !rest.includes("--raw-secrets")
    const pos = positionalArgs(rest, new Set())
    const capturePath = pos[0]
    if (!capturePath) throw new Error(`Missing <capture-file>\n${usage()}`)
    const records = parseTlsProbeCapture(readFileSync(resolve(capturePath)))
    const summary = summarizeTlsCapture(records, { redactSecrets })
    if (asJson) console.log(JSON.stringify(summary, null, 2))
    else printHumanSummary(summary)
    return
  }

  if (cmd === "run") {
    const rest = argv.slice(1)
    const sep = rest.indexOf("--")
    const ownArgs = sep === -1 ? rest : rest.slice(0, sep)
    const childArgs = sep === -1 ? [] : rest.slice(sep + 1)
    const fd = parseIntFlag(ownArgs, "--fd", DEFAULT_TLS_PROBE_FD)
    const captureOpt = parseStringFlag(ownArgs, "--capture")
    const keepBinary = ownArgs.includes("--keep-binary")
    const asJson = ownArgs.includes("--json")
    const redactSecrets = !ownArgs.includes("--raw-secrets")
    const pos = positionalArgs(ownArgs, new Set(["--fd", "--capture"]))
    const inputPath = pos[0]
    if (!inputPath) throw new Error(`Missing <input>\n${usage()}`)

    const workDir = mkdtempSync(join(tmpdir(), "aot-tls-probe-"))
    const probeBin = join(workDir, "claude.tls-probe")
    const capturePath = captureOpt ? assertSafeAuditOutputPath(captureOpt, [inputPath]) : join(workDir, "capture.bin")
    try {
      instrumentTlsProbeBinary(inputPath, probeBin, { fd })
      const runRes = await runWithFd(probeBin, childArgs, fd, capturePath)
      const records = parseTlsProbeCapture(readFileSync(capturePath))
      const summary = summarizeTlsCapture(records, { redactSecrets })
      if (asJson) {
        console.log(JSON.stringify({ run: runRes, summary }, null, 2))
      } else {
        console.error(`[aot-tls-probe] child exited code=${runRes.exitCode} signal=${runRes.signal ?? "none"}`)
        printHumanSummary(summary)
      }
      if (runRes.exitCode && runRes.exitCode !== 0) process.exitCode = runRes.exitCode
    } finally {
      if (!keepBinary) rmSync(workDir, { recursive: true, force: true })
      else console.error(`[aot-tls-probe] kept temporary probe binary in ${workDir}`)
    }
    return
  }

  throw new Error(`Unknown subcommand: ${cmd}\n${usage()}`)
}

if (import.meta.main) {
  await main()
}
