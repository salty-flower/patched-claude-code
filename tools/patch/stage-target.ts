#!/usr/bin/env bun
// Dispatch target staging across canonical, direct native downloads, and npm sources.

import { existsSync, statSync } from "node:fs"
import { join } from "node:path"
import { createCommand, runCli } from "../lib/cli"
import { DUAL_GRAPH_POLICY } from "../lib/graph-bundle"
import { runWithHeavyLock } from "../lib/heavy-lock"
import { runChecked } from "../lib/process"
import { loadStageManifest, type StageManifest } from "../lib/stage-manifest"
import { parseTargetSource, parseTargetSourceOption, type TargetSource } from "../lib/target"

const ROOT = process.env.PATCHED_CC_ROOT ?? join(import.meta.dir, "..", "..")

type Args = {
  version?: string
  source: TargetSource
  platform: string
  platformPackage: string
  canonicalBase: string
}

export function parseArgs(argv: string[], env: Record<string, string | undefined> = process.env): Args {
  const program = createCommand("stage-target")
    .requiredOption("--version <ver>")
    .option(
      "--source <source>",
      "bundle source",
      parseTargetSourceOption,
      parseTargetSource(env.TARGET_SOURCE ?? "canonical"),
    )
    .option("--platform <platform>", "direct release platform", env.TARGET_PLATFORM ?? "darwin-arm64")
    .option(
      "--platform-package <package>",
      "npm platform package",
      env.TARGET_PLATFORM_PACKAGE ?? "@anthropic-ai/claude-code-darwin-arm64",
    )
    .option("--canonical-base <platform>", "canonical merge base platform", env.TARGET_CANONICAL_BASE ?? "darwin-arm64")
    .parse(argv, { from: "user" })
  const options = program.opts<Args>()

  return options
}

function hasNonEmptyFile(path: string): boolean {
  if (!existsSync(path)) return false
  try {
    const stats = statSync(path)
    return stats.isFile() && stats.size > 0
  } catch {
    return false
  }
}

export function hasCurrentStage(args: Args, root = ROOT): boolean {
  const version = args.version
  if (!version) return false
  const stageDir = join(root, "staging", version)
  if (!hasNonEmptyFile(join(stageDir, "cli.js"))) return false
  const manifest = loadStageManifest(root, version)
  if (!manifest || !stageManifestMatchesArgs(args, manifest)) return false
  if (manifest.dualGraph) {
    if (!hasNonEmptyFile(join(stageDir, "graph-manifest.json"))) return false
    for (const platform of manifest.dualGraph.platforms) {
      if (!hasNonEmptyFile(join(stageDir, manifest.dualGraph.graphDir, platform, "cli.js"))) return false
    }
  } else if (manifest.canonical) {
    if (!hasNonEmptyFile(join(stageDir, "canonical", "cli.js"))) return false
  }
  return true
}

const LEGACY_LAYOUT_FALLBACK_EXIT = 3

function isLegacyLayoutFallback(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error)
  return message.includes(`command failed (${LEGACY_LAYOUT_FALLBACK_EXIT}):`)
}

export function stageManifestMatchesArgs(args: Args, manifest: StageManifest): boolean {
  // A nonempty dispatcher can still point to empty or incomplete platform entrypoints.
  if (manifest.platforms?.some((platform) => platform.entrypointBytes <= 0)) return false
  if (manifest.canonical && manifest.canonical.bytes <= 0) return false
  if (manifest.dualGraph) {
    if (manifest.dualGraph.platforms.length === 0) return false
    if (manifest.platforms) {
      const stagedPlatforms = new Set(manifest.platforms.map((platform) => platform.platform))
      if (manifest.dualGraph.platforms.some((platform) => !stagedPlatforms.has(platform))) return false
    }
  }
  if (args.source === "npm") {
    return (manifest.channel ?? "npm") === "npm" && (manifest.platformPackage ?? "") === args.platformPackage
  }
  if (args.source === "direct") {
    return manifest.channel === "direct" && (manifest.directPlatform ?? "") === args.platform
  }
  return (
    manifest.channel === "canonical" &&
    manifest.basePlatform === args.canonicalBase &&
    (manifest.canonical !== undefined || manifest.dualGraph?.mergePolicy === DUAL_GRAPH_POLICY)
  )
}

function main(): number {
  const args = parseArgs(process.argv.slice(2))
  const version = args.version
  if (!version) throw new Error("missing version")

  if (hasCurrentStage(args)) {
    console.error(`staging/${version}/cli.js already staged from ${args.source}`)
    return 0
  }

  if (args.source === "canonical") {
    try {
      runChecked(
        [
          "bun",
          "run",
          "tools/platform/stage-dual-graph.ts",
          "--version",
          version,
          "--platform",
          "darwin-arm64",
          "--platform",
          "linux-x64",
        ],
        { cwd: ROOT },
      )
    } catch (error) {
      if (!isLegacyLayoutFallback(error)) throw error
      console.error("upstream layout is a single self-contained entrypoint; using legacy canonical platform merge")
      runChecked(
        [
          "bun",
          "run",
          "tools/platform/merge-platform-bundles.ts",
          "--version",
          version,
          "--platform",
          "darwin-arm64",
          "--platform",
          "linux-x64",
          "--base",
          args.canonicalBase,
          "--generalize-unknown-string-literals",
        ],
        { cwd: ROOT },
      )
    }
  } else if (args.source === "direct") {
    runChecked(
      ["bun", "run", "tools/patch/stage-claude-code.ts", version, "--source", "direct", "--platform", args.platform],
      { cwd: ROOT },
    )
  } else if (args.source === "npm") {
    runChecked(
      ["bun", "run", "tools/patch/stage-claude-code.ts", version, "--platform-package", args.platformPackage],
      {
        cwd: ROOT,
      },
    )
  } else {
    throw new Error(`unsupported TARGET_SOURCE=${args.source}; expected canonical, npm, or direct`)
  }

  return 0
}

if (import.meta.main) await runWithHeavyLock(ROOT, () => runCli(main))
