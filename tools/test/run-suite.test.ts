import { expect, test } from "bun:test"
import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

test("suite help exits cleanly without starting any tests", () => {
  const result = Bun.spawnSync({
    cmd: [process.execPath, join(import.meta.dir, "run-suite.ts"), "--help"],
    stdout: "pipe",
    stderr: "pipe",
  })
  expect(result.exitCode).toBe(0)
  expect(result.stdout.toString()).toContain("--fail-fast")
  expect(result.stdout.toString()).toContain("--test-timeout-ms")
  expect(result.stdout.toString()).toContain("--file-timeout-ms")
  expect(result.stderr.toString()).toBe("")
})

test("suite rejects zero or negative timeout options and terminates hanging test files", () => {
  const invalid = Bun.spawnSync({
    cmd: [process.execPath, join(import.meta.dir, "run-suite.ts"), "--test-timeout-ms", "0"],
    stdout: "pipe",
    stderr: "pipe",
  })
  expect(invalid.exitCode).not.toBe(0)

  const root = mkdtempSync(join(tmpdir(), "test-suite-timeout-"))
  try {
    const hung = join(root, "hung.test.ts")
    writeFileSync(hung, 'import { test } from "bun:test"; test("never resolves", () => new Promise(() => {}), 60000)')
    const result = Bun.spawnSync({
      cmd: [
        process.execPath,
        join(import.meta.dir, "run-suite.ts"),
        "--test-timeout-ms",
        "30000",
        "--file-timeout-ms",
        "400",
        hung,
      ],
      stdout: "pipe",
      stderr: "pipe",
    })
    const output = result.stdout.toString()
    expect(result.exitCode).toBe(1)
    expect(output).toContain("[FAIL]")
    expect(output).toContain("timed out")
    expect(output).toContain("1/1 files executed; 1 failed")
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

for (const failFast of [false, true]) {
  test(`suite preserves failure status and fail-fast=${failFast}`, () => {
    const root = mkdtempSync(join(tmpdir(), "test-suite-contract-"))
    try {
      const first = join(root, "first.test.ts")
      const second = join(root, "second.test.ts")
      writeFileSync(
        first,
        'import {test,expect} from "bun:test"; test("intentional failure",()=>expect(true).toBe(false))',
      )
      writeFileSync(
        second,
        'import {test,expect} from "bun:test"; test("next file ran",()=>{console.log("NEXT_FILE_EXECUTED");expect(true).toBe(true)})',
      )
      const result = Bun.spawnSync({
        cmd: [
          process.execPath,
          join(import.meta.dir, "run-suite.ts"),
          ...(failFast ? ["--fail-fast"] : []),
          first,
          second,
        ],
        stdout: "pipe",
        stderr: "pipe",
      })
      const output = result.stdout.toString()
      expect(result.exitCode).toBe(1)
      expect(output).toContain("[FAIL]")
      expect(output).toContain("first.test.ts")
      expect(output.includes("NEXT_FILE_EXECUTED")).toBe(!failFast)
      expect(output).toContain(`${failFast ? 1 : 2}/2 files executed; 1 failed`)
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })
}

test("suite strips inherited git worktree hook variables before spawning child tests", () => {
  const root = mkdtempSync(join(tmpdir(), "test-suite-git-env-"))
  try {
    const probe = join(root, "git-env.test.ts")
    writeFileSync(
      probe,
      [
        'import { expect, test } from "bun:test"',
        'test("git hook env stripped", () => {',
        "  expect(process.env.GIT_DIR).toBeUndefined()",
        "  expect(process.env.GIT_INDEX_FILE).toBeUndefined()",
        "  expect(process.env.GIT_WORK_TREE).toBeUndefined()",
        "  expect(process.env.GIT_COMMON_DIR).toBeUndefined()",
        "  expect(process.env.GIT_OBJECT_DIRECTORY).toBeUndefined()",
        "})",
      ].join("\n"),
    )
    const result = Bun.spawnSync({
      cmd: [process.execPath, join(import.meta.dir, "run-suite.ts"), probe],
      env: {
        ...process.env,
        GIT_COMMON_DIR: "/tmp/leaked-common",
        GIT_DIR: "/tmp/leaked-dir",
        GIT_INDEX_FILE: "/tmp/leaked-index",
        GIT_OBJECT_DIRECTORY: "/tmp/leaked-objects",
        GIT_WORK_TREE: "/tmp/leaked-tree",
      },
      stdout: "pipe",
      stderr: "pipe",
    })
    expect(result.exitCode, result.stderr.toString()).toBe(0)
    expect(result.stdout.toString()).toContain("1/1 files executed; 0 failed")
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
