// Read-only CLI for scanning prior AOT edit byte patterns in a new stock ELF.
import { readFileSync, writeFileSync } from "node:fs"
import { parseReceiptEdits, type RelocationReport, relocateEdits } from "./aot/relocate"

export type RelocateCliOptions = {
  help: boolean
  stockPath?: string
  editsPath?: string
  expectedSha256?: string
  outputPath?: string
  summary: boolean
  maxMatches: number
}

function usage(): string {
  return [
    "Usage: bun tools/debug/aot-relocate-edits.ts --stock <elf> --edits <old-receipt.json> --expected-sha256 <hex> [options]",
    "",
    "Read-only relocation triage for prior aotEdits on a new BUNAOT01 Linux x64 ELF.",
    "Searches each edit's exact original hex bytes and records unique/multiple/missing matches.",
    "",
    "Options:",
    "  --stock <path>             New stock Linux x64 BUNAOT01 ELF",
    "  --edits <path>             Prior receipt.json containing aotEdits",
    "  --expected-sha256 <hex>    Required SHA-256 pin for the stock ELF",
    "  --max-matches <n>          Maximum matches retained per edit (default 8, range 1..64)",
    "  --output <path>            Write deterministic relocation report JSON",
    "  --summary                  Print a compact summary to stdout",
    "  -h, --help                 Show this help",
  ].join("\n")
}

export function parseRelocateCliArgs(argv: string[]): RelocateCliOptions {
  const options: RelocateCliOptions = { help: false, summary: false, maxMatches: 8 }
  const valueFor = (index: number, flag: string): string => {
    const value = argv[index]
    if (!value) throw new Error(`${flag} requires a value`)
    return value
  }
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === "-h" || arg === "--help") options.help = true
    else if (arg === "--summary") options.summary = true
    else if (arg === "--stock") options.stockPath = valueFor(++i, arg)
    else if (arg === "--edits") options.editsPath = valueFor(++i, arg)
    else if (arg === "--expected-sha256") options.expectedSha256 = valueFor(++i, arg)
    else if (arg === "--output") options.outputPath = valueFor(++i, arg)
    else if (arg === "--max-matches") {
      const raw = valueFor(++i, arg)
      if (!/^\d+$/.test(raw)) throw new Error("--max-matches must be an integer 1..64")
      const parsed = Number(raw)
      if (parsed < 1 || parsed > 64) throw new Error("--max-matches must be an integer 1..64")
      options.maxMatches = parsed
    } else if (arg.startsWith("-")) throw new Error(`unknown option: ${arg}`)
    else throw new Error(`unexpected positional argument: ${arg}`)
  }
  if (options.help) return options
  if (!options.stockPath) throw new Error("--stock is required")
  if (!options.editsPath) throw new Error("--edits is required")
  if (!options.expectedSha256) throw new Error("--expected-sha256 is required")
  if (!/^[0-9a-f]{64}$/.test(options.expectedSha256)) {
    throw new Error(`invalid expected SHA-256: ${options.expectedSha256}`)
  }
  return options
}

function readJson(path: string): unknown {
  let text: string
  try {
    text = readFileSync(path, "utf8")
  } catch (error) {
    throw new Error(`cannot read ${path}: ${error instanceof Error ? error.message : String(error)}`)
  }
  try {
    return JSON.parse(text)
  } catch (error) {
    throw new Error(`invalid JSON in ${path}: ${error instanceof Error ? error.message : String(error)}`)
  }
}

export function formatRelocationSummary(report: RelocationReport): string {
  const summary = report.summary
  return [
    `aot-relocate-edits v${report.schemaVersion} | sha256=${report.input.sha256} | format=${report.input.formatVersion} | edits=${summary.total}`,
    `matches: unique=${summary.unique} multiple=${summary.multiple} missing=${summary.missing} uniquePatterns=${summary.uniquePatterns}`,
  ].join("\n")
}

export function runRelocateCli(options: RelocateCliOptions): { report: RelocationReport; reportJson: string } {
  if (!options.stockPath || !options.editsPath || !options.expectedSha256) {
    throw new Error("--stock, --edits, and --expected-sha256 are required")
  }
  const file = readFileSync(options.stockPath)
  const edits = parseReceiptEdits(readJson(options.editsPath))
  const report = relocateEdits(file, edits, options.expectedSha256, options.maxMatches)
  const reportJson = `${JSON.stringify(report, null, 2)}\n`
  if (options.outputPath) writeFileSync(options.outputPath, reportJson)
  return { report, reportJson }
}

if (import.meta.main) {
  try {
    const parsed = parseRelocateCliArgs(Bun.argv.slice(2))
    if (parsed.help) {
      console.log(usage())
      process.exit(0)
    }
    const { report, reportJson } = runRelocateCli(parsed)
    if (parsed.summary) console.log(formatRelocationSummary(report))
    else if (!parsed.outputPath) process.stdout.write(reportJson)
  } catch (error) {
    console.error(`error: ${error instanceof Error ? error.message : String(error)}`)
    process.exit(1)
  }
}
