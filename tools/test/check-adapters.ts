#!/usr/bin/env bun
// Load every adapter and report the roles that no longer resolve.
//
// A bump changes minified names. When one moves, the symptom is a stack trace
// somewhere in an 80-file test suite, and the trace names the test rather than
// the binding. Running this first turns that into one line per broken role,
// before any test runs.
//
// Usage: bun run tools/test/check-adapters.ts [--platform <p>] [--json <path>]

import { mkdirSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { createCommand, runCli } from "../lib/cli"
import { targetVersion } from "../lib/target"
import { type Adapter, AdapterResolutionError, PLATFORMS, type Platform } from "./adapters/core"

type Args = { platform?: Platform; json?: string; quiet: boolean }

function parseArgs(argv: string[]): Args {
  const program = createCommand("check-adapters")
    .option("--platform <platform>", "check one platform")
    .option("--json <path>", "write the machine-readable report")
    .option("--quiet", "print only failures and the summary", false)
    .parse(argv, { from: "user" })
  const options = program.opts<{ platform?: string; json?: string; quiet: boolean }>()
  if (options.platform && !PLATFORMS.includes(options.platform as Platform)) {
    throw new Error(`--platform must be one of ${PLATFORMS.join(", ")}`)
  }
  return {
    ...(options.platform ? { platform: options.platform as Platform } : {}),
    ...(options.json ? { json: options.json } : {}),
    quiet: options.quiet,
  }
}

type Failure = { feature: string; platform: Platform; role: string; code: string; detail: string }

/**
 * Adapters are discovered by import rather than by a registry file, so adding
 * one is a new module and no edit here. Each must export a `adapter` binding.
 */
async function loadAdapters(): Promise<Adapter[]> {
  const adapterDirectory = join(import.meta.dir, "adapters")
  const modules = new Bun.Glob("*.ts").scanSync(adapterDirectory) as Iterable<string>
  const adapters: Adapter[] = []
  for (const name of modules) {
    if (name === "core.ts" || name === "graph-cache.ts" || name.startsWith(".") || name.endsWith(".test.ts")) continue
    const module = (await import(join(adapterDirectory, name))) as { adapter?: Adapter }
    if (!module.adapter) continue
    adapters.push(module.adapter)
  }
  return adapters.sort((left, right) => left.feature.localeCompare(right.feature))
}

async function main(): Promise<number> {
  const args = parseArgs(process.argv.slice(2))
  const platforms = args.platform ? [args.platform] : [...PLATFORMS]
  const adapters = await loadAdapters()
  if (adapters.length === 0) {
    console.error("check-adapters: no adapters found; nothing to check")
    return 0
  }

  const failures: Failure[] = []
  let ok = 0
  const startedAll = performance.now()
  for (const adapter of adapters) {
    for (const platform of platforms) {
      if (!adapter.platforms.includes(platform)) continue
      const started = performance.now()
      try {
        const bindings = adapter.load(platform)
        const elapsedMs = Math.round(performance.now() - started)
        ok++
        if (!args.quiet) {
          const roles = Object.keys(bindings).sort().join(", ")
          console.log(`[ok]   ${adapter.feature} [${platform}] (${elapsedMs}ms) ${roles}`)
        }
      } catch (error) {
        if (error instanceof AdapterResolutionError) {
          failures.push({
            feature: error.feature,
            platform: error.platform,
            role: error.role,
            code: error.code,
            detail: error.message,
          })
          console.log(`[FAIL] ${error.message}`)
        } else {
          const detail = error instanceof Error ? error.message : String(error)
          failures.push({ feature: adapter.feature, platform, role: "?", code: "THREW", detail })
          console.log(`[FAIL] ${adapter.feature} [${platform}]: ${detail}`)
        }
      }
    }
  }

  const version = targetVersion()
  const totalSec = ((performance.now() - startedAll) / 1000).toFixed(2)
  console.log(
    `adapters: ${ok} loaded, ${failures.length} broken on ${platforms.join(", ")} (target ${version}, ${totalSec}s)`,
  )
  if (args.json) {
    mkdirSync(dirname(args.json), { recursive: true })
    writeFileSync(args.json, `${JSON.stringify({ schema: 1, targetVersion: version, failures }, null, 2)}\n`, {
      mode: 0o644,
    })
  }
  return failures.length === 0 ? 0 : 1
}

if (import.meta.main) runCli(main)
