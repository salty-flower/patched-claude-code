// Read-only CLI for Linux x64 AOT target bump preflight planning.
import { readFileSync, writeFileSync } from "node:fs"
import { stock } from "../patch/aot-linux"
import {
  assertSha256,
  assertVersion,
  type BumpPreflightReport,
  buildPreflightReport,
  createBaseline,
  formatPreflightSummary,
  preflightExitCode,
  validateBaseline,
} from "./aot/bump"

export type BumpCliOptions = {
  help: boolean
  version?: string
  stockPath?: string
  expectedSha256?: string
  baselinePath?: string
  receiptPath?: string
  outputPath?: string
  writeBaselinePath?: string
  summary: boolean
  allowUnresolved: boolean
  allowRegressions: boolean
}

function usage(): string {
  return [
    "Usage: bun tools/debug/aot-bump-preflight.ts --version <ver> --stock <elf> --expected-sha256 <hex> [options]",
    "",
    "Read-only Linux x64 BUNAOT01 bump preflight. Discovers privacy seams,",
    "compares a baseline, inventories prior aotEdits, and writes a deterministic report.",
    `Example pinned stock: ${stock}`,
    "",
    "Options:",
    "  --version <label>          New upstream version label (for example 2.1.348)",
    "  --stock <path>             Stock Linux x64 BUNAOT01 ELF to inspect",
    "  --expected-sha256 <hex>    Required SHA-256 pin for the stock ELF",
    "  --baseline <path>          Prior aot-seam-baseline JSON to compare",
    "  --receipt <path>           Prior receipt.json whose aotEdits are inventoried",
    "  --output <path>            Write the deterministic bump report JSON",
    "  --write-baseline <path>    Write a compact baseline JSON for this target",
    "  --summary                  Print a compact summary to stdout",
    "  --allow-unresolved         Exit 0 despite missing or ambiguous seams (default exit 2)",
    "  --allow-regressions        Exit 0 despite baseline regressions (default exit 3)",
    "  -h, --help                 Show this help",
  ].join("\n")
}

export function parseBumpCliArgs(argv: string[]): BumpCliOptions {
  const options: BumpCliOptions = {
    help: false,
    summary: false,
    allowUnresolved: false,
    allowRegressions: false,
  }
  const valueFor = (index: number, flag: string): string => {
    const value = argv[index]
    if (!value) throw new Error(`${flag} requires a value`)
    return value
  }
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === "-h" || arg === "--help") options.help = true
    else if (arg === "--summary") options.summary = true
    else if (arg === "--allow-unresolved") options.allowUnresolved = true
    else if (arg === "--allow-regressions") options.allowRegressions = true
    else if (arg === "--version") options.version = valueFor(++i, arg)
    else if (arg === "--stock") options.stockPath = valueFor(++i, arg)
    else if (arg === "--expected-sha256") options.expectedSha256 = valueFor(++i, arg)
    else if (arg === "--baseline") options.baselinePath = valueFor(++i, arg)
    else if (arg === "--receipt") options.receiptPath = valueFor(++i, arg)
    else if (arg === "--output") options.outputPath = valueFor(++i, arg)
    else if (arg === "--write-baseline") options.writeBaselinePath = valueFor(++i, arg)
    else if (arg.startsWith("-")) throw new Error(`unknown option: ${arg}`)
    else throw new Error(`unexpected positional argument: ${arg}`)
  }
  if (options.help) return options
  if (!options.version) throw new Error("--version is required")
  if (!options.stockPath) throw new Error("--stock is required")
  if (!options.expectedSha256) throw new Error("--expected-sha256 is required")
  assertVersion(options.version)
  assertSha256(options.expectedSha256)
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

export function runBumpPreflightCli(options: BumpCliOptions): { report: BumpPreflightReport; exitCode: number } {
  if (!options.version || !options.stockPath || !options.expectedSha256) {
    throw new Error("--version, --stock, and --expected-sha256 are required")
  }
  const file = readFileSync(options.stockPath)
  const baseline = options.baselinePath === undefined ? undefined : validateBaseline(readJson(options.baselinePath))
  const receipt =
    options.receiptPath === undefined ? undefined : { source: options.receiptPath, data: readJson(options.receiptPath) }
  const report = buildPreflightReport({
    version: options.version,
    stockPath: options.stockPath,
    expectedSha256: options.expectedSha256,
    file,
    baseline,
    receipt,
  })
  if (options.outputPath) writeFileSync(options.outputPath, `${JSON.stringify(report, null, 2)}\n`)
  if (options.writeBaselinePath) {
    const baselineJson = `${JSON.stringify(createBaseline(report.seamManifest, options.version, report.platform), null, 2)}\n`
    writeFileSync(options.writeBaselinePath, baselineJson)
  }
  return {
    report,
    exitCode: preflightExitCode(report, {
      allowUnresolved: options.allowUnresolved,
      allowRegressions: options.allowRegressions,
    }),
  }
}

if (import.meta.main) {
  try {
    const parsed = parseBumpCliArgs(Bun.argv.slice(2))
    if (parsed.help) {
      console.log(usage())
      process.exit(0)
    }
    const { report, exitCode } = runBumpPreflightCli(parsed)
    if (parsed.summary) console.log(formatPreflightSummary(report))
    else if (!parsed.outputPath) process.stdout.write(`${JSON.stringify(report, null, 2)}\n`)
    if (exitCode !== 0) {
      if (!report.seamManifest.summary.allResolved && !parsed.allowUnresolved) {
        console.error(
          `FAIL: ${report.seamManifest.summary.ambiguous} ambiguous and ${report.seamManifest.summary.missing} missing seams`,
        )
      }
      if ((report.baselineComparison?.regressions.length ?? 0) > 0 && !parsed.allowRegressions) {
        console.error(`FAIL: ${report.baselineComparison?.regressions.length} baseline seam regression(s)`)
      }
      process.exit(exitCode)
    }
  } catch (error) {
    console.error(`error: ${error instanceof Error ? error.message : String(error)}`)
    process.exit(1)
  }
}
