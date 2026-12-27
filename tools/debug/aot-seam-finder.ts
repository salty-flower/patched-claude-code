// Read-only CLI for deterministic Tier-1 and Tier-2 privacy seam discovery on
// Linux x64 BUNAOT01 ELFs. Never executes target code or mutates inputs.
import { readFileSync, writeFileSync } from "node:fs"
import { stock } from "../patch/aot-linux"
import { type LocateSeamsOptions, locateSeams, type SeamManifest } from "./aot/seam-finder"

function usage(): string {
  return [
    "Usage: bun tools/debug/aot-seam-finder.ts [options] [elf-path]",
    "",
    "Deterministic read-only seam locator for BUNAOT01 Linux x64 ELFs.",
    `Default input: ${stock} (pinned SHA-256 fail-closed).`,
    "",
    "Options:",
    "  --expected-sha256 <hex>   Require an exact 64-hex SHA-256 (for new target bumps; uses profile=any)",
    "  --allow-unpinned          Skip SHA-256 pin check (still validates ELF64 + .bun + BUNAOT01 format 6)",
    "  --validate-oracle <ver>   Cross-check signature-discovered seams against the 2.1.347 or 2.1.358 oracle",
    "  --output <path>           Write deterministic manifest JSON to <path> instead of stdout",
    "  --summary                 Print a compact human-readable table (to stderr when JSON goes to stdout)",
    "  --allow-unresolved        Exit 0 even if any seam is missing or ambiguous (default exits 2)",
    "  -h, --help                Show this help",
  ].join("\n")
}

function formatSummary(manifest: SeamManifest): string {
  const lines: string[] = [
    `aot-seam-finder v${manifest.schemaVersion} | sha256=${manifest.input.sha256.slice(0, 12)}... | functions=${manifest.input.functionCount}`,
    `summary: ${manifest.summary.resolved}/${manifest.summary.totalSeams} resolved (tier2=${manifest.summary.tier2Resolved}/${manifest.summary.tier2Total}, tier1=${manifest.summary.tier1Resolved}/${manifest.summary.tier1Total}, ambiguous=${manifest.summary.ambiguous}, missing=${manifest.summary.missing}, recorderCalls=${manifest.summary.recorderCallSites})`,
    "",
    "tier\tstatus\tid\tcandidates\tanchors",
  ]
  for (const s of manifest.seams) {
    const firstAnchors = s.candidates
      .slice(0, 3)
      .map((c) => (c.functionId >= 0 ? `fn#${c.functionId}@${c.bodyStart}` : c.bodyStart))
      .join(",")
    const suffix = s.candidates.length > 3 ? `,+${s.candidates.length - 3}` : ""
    lines.push(`${s.tier}\t${s.status}\t${s.id}\t${s.candidates.length}\t${firstAnchors}${suffix}`)
  }
  if (manifest.oracleValidation) {
    lines.push(
      "",
      `oracle(${manifest.oracleValidation.version}): ${manifest.oracleValidation.passed ? "PASS" : "FAIL"} (${manifest.oracleValidation.checkedCount} checks, ${manifest.oracleValidation.mismatches.length} mismatches)`,
    )
    for (const m of manifest.oracleValidation.mismatches) lines.push(`  - ${m}`)
  }
  return lines.join("\n")
}

export function parseCliArgs(argv: string[]) {
  let inputPath = stock
  let positionalSeen = false
  let expectedSha256: string | null | undefined
  let allowUnpinned = false
  let validateOracle: "2.1.347" | "2.1.358" | undefined
  let outputPath: string | undefined
  let summary = false
  let allowUnresolved = false
  let help = false

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === "-h" || arg === "--help") {
      help = true
    } else if (arg === "--allow-unpinned") {
      allowUnpinned = true
    } else if (arg === "--summary") {
      summary = true
    } else if (arg === "--allow-unresolved") {
      allowUnresolved = true
    } else if (arg === "--expected-sha256") {
      const value = argv[++i]
      if (!value) throw new Error("--expected-sha256 requires a 64-character hex value")
      expectedSha256 = value
    } else if (arg === "--validate-oracle") {
      const value = argv[++i]
      if (value !== "2.1.347" && value !== "2.1.358") {
        throw new Error(`unsupported oracle version: ${value ?? "<missing>"}`)
      }
      validateOracle = value
    } else if (arg === "--output") {
      const value = argv[++i]
      if (!value) throw new Error("--output requires a file path")
      outputPath = value
    } else if (arg.startsWith("-")) {
      throw new Error(`unknown option: ${arg}`)
    } else {
      if (positionalSeen) throw new Error(`unexpected extra positional argument: ${arg}`)
      inputPath = arg
      positionalSeen = true
    }
  }

  return {
    help,
    inputPath,
    outputPath,
    summary,
    allowUnresolved,
    options: {
      inputPath,
      expectedSha256,
      allowUnpinned,
      validateOracle,
    } satisfies LocateSeamsOptions,
  }
}

if (import.meta.main) {
  try {
    const parsed = parseCliArgs(Bun.argv.slice(2))
    if (parsed.help) {
      console.log(usage())
      process.exit(0)
    }
    const file = readFileSync(parsed.inputPath)
    const manifest = locateSeams(file, parsed.options)
    const json = `${JSON.stringify(manifest, null, 2)}\n`

    if (parsed.outputPath) {
      writeFileSync(parsed.outputPath, json)
      if (parsed.summary) console.log(formatSummary(manifest))
    } else if (parsed.summary) {
      console.log(formatSummary(manifest))
    } else {
      process.stdout.write(json)
    }

    if (!parsed.allowUnresolved && !manifest.summary.allResolved) {
      console.error(
        `FAIL: ${manifest.summary.ambiguous} ambiguous and ${manifest.summary.missing} missing seams (use --allow-unresolved to inspect without failing)`,
      )
      process.exit(2)
    }
    if (manifest.oracleValidation && !manifest.oracleValidation.passed) {
      console.error(`FAIL: oracle validation failed with ${manifest.oracleValidation.mismatches.length} mismatch(es)`)
      process.exit(3)
    }
  } catch (error) {
    console.error(`error: ${error instanceof Error ? error.message : String(error)}`)
    process.exit(1)
  }
}
