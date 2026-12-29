#!/usr/bin/env bun

// Keep heavy tests serial, give each file a fresh process to release bundle memory,
// and enforce bounded per-test and per-file timeouts so stuck subprocesses never hang forever.

import { join, relative, resolve } from "node:path"
import { InvalidArgumentError } from "commander"
import { createCommand, runCli } from "../lib/cli"

const TOOLS_ROOT = join(import.meta.dir, "..")
const DEFAULT_TEST_TIMEOUT_MS = 120_000
const DEFAULT_FILE_TIMEOUT_MS = 600_000

function parsePositiveTimeoutMs(raw: string): number {
  const parsed = Number(raw)
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new InvalidArgumentError(`expected positive integer milliseconds, got ${JSON.stringify(raw)}`)
  }
  return parsed
}

function main(): number {
  const program = createCommand("run-suite")
    .argument("[files...]", "test files relative to the current directory (default: complete suite)")
    .option("--fail-fast", "stop after the first failing file", false)
    .option(
      "--test-timeout-ms <ms>",
      "default per-test timeout passed to bun test (must be > 0; never infinite)",
      parsePositiveTimeoutMs,
      DEFAULT_TEST_TIMEOUT_MS,
    )
    .option(
      "--file-timeout-ms <ms>",
      "hard wall-clock timeout per test file subprocess (must be > 0)",
      parsePositiveTimeoutMs,
      DEFAULT_FILE_TIMEOUT_MS,
    )
    .parse(process.argv.slice(2), { from: "user" })
  const opts = program.opts<{ failFast: boolean; testTimeoutMs: number; fileTimeoutMs: number }>()
  const testFiles =
    program.args.length > 0
      ? program.args.map((file) => resolve(file))
      : [...new Bun.Glob("*.test.ts").scanSync(import.meta.dir)].sort().map((file) => join(import.meta.dir, file))

  if (testFiles.length === 0) throw new Error(`no test files found under ${import.meta.dir}`)

  const {
    GIT_COMMON_DIR: _gitCommonDir,
    GIT_DIR: _gitDir,
    GIT_INDEX_FILE: _gitIndexFile,
    GIT_OBJECT_DIRECTORY: _gitObjectDirectory,
    GIT_WORK_TREE: _gitWorkTree,
    ...childEnv
  } = process.env
  const results: Array<{ file: string; exitCode: number; seconds: number; signalCode: string | null }> = []
  for (const testFile of testFiles) {
    const file = relative(TOOLS_ROOT, testFile)
    console.log(`\n==> ${file}`)
    const started = performance.now()
    const result = Bun.spawnSync({
      cmd: [process.execPath, "test", "--timeout", String(opts.testTimeoutMs), testFile],
      cwd: TOOLS_ROOT,
      env: childEnv,
      stdout: "inherit",
      stderr: "inherit",
      timeout: opts.fileTimeoutMs,
    })
    const signalCode = result.signalCode ?? null
    const exitCode = signalCode !== null ? 124 : (result.exitCode ?? 1)
    results.push({ file, exitCode, seconds: (performance.now() - started) / 1000, signalCode })
    if (exitCode !== 0 && opts.failFast) break
  }

  console.log("\nTest file summary:")
  for (const result of results) {
    const detail =
      result.signalCode !== null
        ? `timed out / ${result.signalCode} after ${result.seconds.toFixed(1)}s, exit ${result.exitCode}`
        : `${result.seconds.toFixed(1)}s, exit ${result.exitCode}`
    console.log(`[${result.exitCode === 0 ? "pass" : "FAIL"}] ${result.file} (${detail})`)
  }
  const failed = results.filter((result) => result.exitCode !== 0)
  console.log(`${results.length}/${testFiles.length} files executed; ${failed.length} failed`)
  return failed.length > 0 ? 1 : 0
}

if (import.meta.main) await runCli(main)
