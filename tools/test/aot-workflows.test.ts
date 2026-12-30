// biome-ignore-all lint/suspicious/noTemplateCurlyInString: Assertions match literal GitHub Actions and shell interpolation syntax.
import { expect, test } from "bun:test"
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

const ROOT = join(import.meta.dir, "..", "..")
const CI = readFileSync(join(ROOT, ".github", "workflows", "ci.yml"), "utf8")
const RELEASE = readFileSync(join(ROOT, ".github", "workflows", "aot-release.yml"), "utf8")

function workflowStep(workflow: string, name: string): string {
  const start = workflow.indexOf(`- name: ${name}`)
  expect(start).toBeGreaterThanOrEqual(0)
  const next = workflow.indexOf("\n      - ", start + 1)
  return workflow.slice(start, next === -1 ? workflow.length : next)
}

function workflowJob(workflow: string, name: string): string {
  const start = workflow.indexOf(`\n  ${name}:\n`)
  expect(start).toBeGreaterThanOrEqual(0)
  const remaining = workflow.slice(start + 1)
  const next = remaining.search(/\n {2}[a-z][a-z0-9-]*:\n/)
  return remaining.slice(0, next === -1 ? remaining.length : next)
}

test("retired JS release workflows are removed", () => {
  expect(existsSync(join(ROOT, ".github", "workflows", "release.yml"))).toBe(false)
  expect(existsSync(join(ROOT, ".github", "workflows", "auto-release.yml"))).toBe(false)
  expect(RELEASE).not.toContain("claude-code-*-patch.*")
  expect(RELEASE).not.toContain("release: claude-code-")
})

test("ci gates the pinned Linux x64 AOT target without the retired JS pipeline", () => {
  expect(CI).toContain('AOT_VERSION: "2.1.358"')
  expect(CI).toContain('AOT_PLATFORM: "linux-x64"')
  expect(CI).toContain("permissions:\n  contents: read")
  expect(CI).not.toContain("2.1.337")
  expect(CI).not.toContain("just stage")
  expect(CI).not.toContain("just render")
  expect(CI).not.toContain("canonical-platform-merge")
  expect(CI).not.toContain("bun run --cwd tools test")

  const aot = workflowJob(CI, "linux-aot")
  expect(aot).toContain("name: linux-aot (ubuntu-24.04)")
  expect(aot).toContain("runs-on: ubuntu-24.04")
  expect(aot).toContain("if: needs.changes.outputs.full == 'true' && !inputs.darwin_only")
  expect(aot).toContain("if: needs.changes.outputs.full == 'true'")
  expect(aot).toContain("sudo apt-get install -y just poppler-utils ripgrep strace gdb")
  expect(aot).toContain("pdftoppm -v")
  expect(aot).toContain("bun install --cwd tools --frozen-lockfile")
  expect(aot).toContain("run: just typecheck")
  expect(aot).toContain("run: just aot-test")
  expect(workflowStep(aot, "Collect Linux oracle evidence for maintainer review")).toContain(
    "run: just aot-linux-obligation-evidence",
  )
  const evidence = workflowStep(aot, "Save Linux oracle evidence")
  expect(evidence).toContain("if: github.event_name == 'workflow_dispatch'")
  expect(evidence).toContain("path: dist/patch-obligation-evidence/${{ env.AOT_VERSION }}/linux-x64-aot.json")
  expect(aot.indexOf("name: Save Linux oracle evidence")).toBeLessThan(aot.indexOf("run: just aot-admission"))
  expect(aot).toContain("run: just aot-admission")
  expect(aot).toContain('run: just aot-package "$AOT_VERSION" "ci.${GITHUB_SHA::12}"')
  expect(workflowStep(aot, "Validate AOT package metadata and checksums")).toContain(
    '.experimental == false and .releaseEligible == true and .admission == "release-eligible" and .version == $version and .platform == $platform and .releaseTag == null and .sourceCommit == null',
  )
  expect(aot).not.toContain("--experimental")
})

test("manual Darwin CI runs native verification and uploads only the matching oracle receipt", () => {
  expect(CI).toContain("workflow_dispatch:\n    inputs:\n      darwin_only:")
  const job = workflowJob(CI, "darwin-aot")
  expect(job).toContain("if: github.event_name == 'workflow_dispatch' && inputs.darwin_only")
  expect(job).toContain("runs-on: macos-15")
  expect(job).toContain('test "$(uname -sm)" = "Darwin arm64"')
  expect(job).toContain('AOT_PLATFORM: "darwin-arm64"')
  expect(job).toContain("persist-credentials: false")
  const stages = [
    "await stageAotStock(target)",
    "just aot-darwin-controls",
    "just aot-darwin-obligation-evidence",
    ".sourceCommit == $sha",
    ".skippedOracleIds == []",
    "actions/upload-artifact@",
  ]
  let last = -1
  for (const stage of stages) {
    const index = job.indexOf(stage)
    expect(index, stage).toBeGreaterThan(last)
    last = index
  }
  const upload = workflowStep(job, "Save Darwin oracle evidence")
  expect(upload).toContain("name: darwin-oracle-${{ github.sha }}")
  expect(upload).toContain("path: dist/patch-obligation-evidence/${{ env.AOT_VERSION }}/darwin-arm64-aot.json")
  expect(upload).toContain("if-no-files-found: error")
  expect(job).not.toContain("just aot-darwin-admission")
  expect(job).not.toContain("just aot-package")
  const recipes = readFileSync(join(ROOT, "justfile"), "utf8")
  expect(recipes).toContain("aot-darwin-controls: aot-darwin-probe aot-darwin-build aot-darwin-verify")
  expect(recipes).toContain("aot-darwin-test: aot-darwin-controls")
  const collector = readFileSync(join(ROOT, "tools/patch/aot-darwin-admission-proposal.ts"), "utf8")
  const suites = collector.match(/export const DARWIN_ORACLE_SUITES = \[([\s\S]*?)\] as const/)?.[1]
  for (const suite of ["keychain", "privacy", "functional"]) {
    expect(suites).toContain(`tools/test/aot-darwin-${suite}.test.ts`)
  }
})

test("ci routes AOT source, lockfile, admission, release docs, and workflow edits through full verification", () => {
  const routing = workflowStep(CI, "Classify changed paths").match(/case "\$path" in[\s\S]*?\besac\b/)?.[0]
  expect(routing).toBeDefined()
  for (const [path, expected, label] of [
    ["tools/patch/aot-linux.ts", "true true", "aot-source"],
    ["runtime/aot/manifest.toml", "true true", "aot-runtime"],
    ["aot/targets/2.1.358/linux-x64.json", "true true", "aot-lockfile"],
    ["aot/targets/2.1.358/darwin-arm64.json", "true true", "aot-darwin-lockfile"],
    ["docs/records/2026-12-22-aot-release-admission.json", "true true", "aot-linux-admission"],
    ["docs/records/2026-12-25-aot-darwin-release-admission.json", "true true", "aot-darwin-admission"],
    ["docs/rules/Releases.md", "true true", "releases-rule"],
    ["docs/guides/Releasing.md", "true true", "releasing-guide"],
    [".github/workflows/aot-release.yml", "true true", "workflow"],
    ["README.md", "false false", "unrelated-doc"],
  ] as const) {
    const result = Bun.spawnSync(
      [
        "bash",
        "-euc",
        `full=false\ntypecheck=false\npath=$1\n${routing}\nprintf '%s %s' "$full" "$typecheck"`,
        "routing",
        path,
      ],
      { stdout: "pipe", stderr: "pipe" },
    )
    expect(result.exitCode, label).toBe(0)
    expect(result.stderr.toString(), label).toBe("")
    expect(result.stdout.toString(), label).toBe(expected)
  }
})

test("aot-release orchestrates dual-platform formal releases and isolated single-platform prereleases", () => {
  expect(RELEASE).toContain("workflow_dispatch:")
  expect(RELEASE).toContain('      - "aot-claude-code-2.1.358-patch.*"')
  expect(RELEASE).toContain('      - "aot-claude-code-2.1.358-linux-x64-patch.*"')
  expect(RELEASE).toContain('      - "aot-claude-code-2.1.358-darwin-arm64-patch.*"')
  expect(RELEASE).toContain("permissions:\n  contents: read")
  expect(RELEASE).toContain("group: aot-release-2.1.358")
  expect(RELEASE).toContain("cancel-in-progress: false")
  expect(RELEASE).toContain('AOT_VERSION: "2.1.358"')
  expect(RELEASE).not.toContain("--experimental")

  const coordsJob = workflowJob(RELEASE, "coordinates")
  const coordStep = workflowStep(coordsJob, "Resolve release coordinates")
  const runBlock = coordStep.split("run: |\n")[1]
  expect(runBlock).toBeDefined()
  const coordScript = (runBlock ?? "")
    .split("\n")
    .filter((line) => line.startsWith("          ") || line.trim().length === 0)
    .map((line) => (line.startsWith("          ") ? line.slice(10) : ""))
    .join("\n")

  // Execute the actual coordinate-resolution bash script across positive and negative trigger inputs!
  const tmpGit = mkdtempSync(join(tmpdir(), "pcc-aot-release-coord-"))
  try {
    const gitEnv = {
      ...process.env,
      GIT_AUTHOR_NAME: "Test",
      GIT_AUTHOR_EMAIL: "test@example.invalid",
      GIT_COMMITTER_NAME: "Test",
      GIT_COMMITTER_EMAIL: "test@example.invalid",
    }
    expect(Bun.spawnSync(["git", "init", "-q"], { cwd: tmpGit, env: gitEnv }).exitCode).toBe(0)
    expect(
      Bun.spawnSync(["git", "commit", "-q", "--allow-empty", "-m", "init"], { cwd: tmpGit, env: gitEnv }).exitCode,
    ).toBe(0)
    const headSha = Bun.spawnSync(["git", "rev-parse", "HEAD"], { cwd: tmpGit }).stdout.toString("utf8").trim()
    expect(
      Bun.spawnSync(["git", "tag", "aot-claude-code-2.1.358-patch.1", headSha], { cwd: tmpGit, env: gitEnv }).exitCode,
    ).toBe(0)
    expect(
      Bun.spawnSync(["git", "tag", "aot-claude-code-2.1.358-linux-x64-patch.1", headSha], {
        cwd: tmpGit,
        env: gitEnv,
      }).exitCode,
    ).toBe(0)
    expect(
      Bun.spawnSync(["git", "tag", "aot-claude-code-2.1.358-darwin-arm64-patch.1", headSha], {
        cwd: tmpGit,
        env: gitEnv,
      }).exitCode,
    ).toBe(0)

    const evalCoord = (env: Record<string, string>) => {
      const outPath = join(tmpGit, `out-${Math.random().toString(16).slice(2)}.txt`)
      const res = Bun.spawnSync(["bash", "-euo", "pipefail", "-c", coordScript], {
        cwd: tmpGit,
        env: {
          PATH: process.env.PATH ?? "/usr/bin:/bin",
          AOT_VERSION: "2.1.358",
          GITHUB_OUTPUT: outPath,
          ...env,
        },
        stdout: "pipe",
        stderr: "pipe",
      })
      const outputs = existsSync(outPath)
        ? Object.fromEntries(
            readFileSync(outPath, "utf8")
              .trim()
              .split("\n")
              .filter(Boolean)
              .map((line) => {
                const eq = line.indexOf("=")
                return [line.slice(0, eq), line.slice(eq + 1)]
              }),
          )
        : {}
      return { exitCode: res.exitCode, stderr: res.stderr.toString("utf8"), outputs }
    }

    // 1. Formal dual-platform tag push
    const dualTagPush = evalCoord({ EVENT_NAME: "push", REF_NAME: "aot-claude-code-2.1.358-patch.1" })
    expect(dualTagPush.exitCode, dualTagPush.stderr).toBe(0)
    expect(dualTagPush.outputs).toEqual({
      version: "2.1.358",
      release_id: "patch.1",
      target_scope: "dual-platform",
      channel: "formal",
      tag: "aot-claude-code-2.1.358-patch.1",
      publish: "true",
      head_commit: headSha,
      run_linux: "true",
      run_darwin: "true",
    })

    // 2. Isolated single-platform prerelease tag pushes (Linux x64 & Darwin arm64)
    const linuxTagPush = evalCoord({ EVENT_NAME: "push", REF_NAME: "aot-claude-code-2.1.358-linux-x64-patch.1" })
    expect(linuxTagPush.exitCode, linuxTagPush.stderr).toBe(0)
    expect(linuxTagPush.outputs.channel).toBe("prerelease")
    expect(linuxTagPush.outputs.target_scope).toBe("linux-x64")
    expect(linuxTagPush.outputs.run_linux).toBe("true")
    expect(linuxTagPush.outputs.run_darwin).toBe("false")

    const darwinTagPush = evalCoord({ EVENT_NAME: "push", REF_NAME: "aot-claude-code-2.1.358-darwin-arm64-patch.1" })
    expect(darwinTagPush.exitCode, darwinTagPush.stderr).toBe(0)
    expect(darwinTagPush.outputs.channel).toBe("prerelease")
    expect(darwinTagPush.outputs.target_scope).toBe("darwin-arm64")
    expect(darwinTagPush.outputs.run_linux).toBe("false")
    expect(darwinTagPush.outputs.run_darwin).toBe("true")

    // 3. workflow_dispatch dual-platform formal publish on refs/heads/main
    const dispatchDual = evalCoord({
      EVENT_NAME: "workflow_dispatch",
      INPUT_RELEASE_ID: "patch.2",
      INPUT_TARGET_SCOPE: "dual-platform",
      INPUT_PUBLISH: "true",
      GITHUB_REF: "refs/heads/main",
    })
    expect(dispatchDual.exitCode, dispatchDual.stderr).toBe(0)
    expect(dispatchDual.outputs.tag).toBe("aot-claude-code-2.1.358-patch.2")
    expect(dispatchDual.outputs.channel).toBe("formal")
    expect(dispatchDual.outputs.run_linux).toBe("true")
    expect(dispatchDual.outputs.run_darwin).toBe("true")
    expect(dispatchDual.outputs.publish).toBe("true")

    // 4. Negative checks: legacy tag namespace, unsupported version, malformed release_id, and non-main publish
    expect(evalCoord({ EVENT_NAME: "push", REF_NAME: "claude-code-2.1.358-patch.1" }).exitCode).toBe(2)
    expect(evalCoord({ EVENT_NAME: "push", REF_NAME: "aot-claude-code-2.1.348-patch.1" }).exitCode).toBe(2)
    expect(
      evalCoord({
        EVENT_NAME: "workflow_dispatch",
        INPUT_RELEASE_ID: "v1",
        INPUT_TARGET_SCOPE: "dual-platform",
        INPUT_PUBLISH: "false",
      }).exitCode,
    ).toBe(2)
    const offMain = evalCoord({
      EVENT_NAME: "workflow_dispatch",
      INPUT_RELEASE_ID: "patch.2",
      INPUT_TARGET_SCOPE: "dual-platform",
      INPUT_PUBLISH: "true",
      GITHUB_REF: "refs/heads/feature",
    })
    expect(offMain.exitCode).toBe(2)
    expect(offMain.stderr).toContain("publish=true workflow_dispatch must run from refs/heads/main")
  } finally {
    rmSync(tmpGit, { recursive: true, force: true })
  }

  // Verify Linux x64 build job
  const linuxJob = workflowJob(RELEASE, "release-linux-x64")
  expect(linuxJob).toContain("runs-on: ubuntu-24.04")
  expect(linuxJob).toContain("sudo apt-get install -y just jq poppler-utils ripgrep strace gdb")
  expect(linuxJob).toContain("pdftoppm -v")
  expect(linuxJob).toContain("run: just typecheck")
  expect(linuxJob).toContain("run: just aot-test")
  expect(linuxJob).toContain("run: just aot-admission")
  expect(linuxJob).toContain(
    'run: just aot-package "$AOT_VERSION" "$RELEASE_ID" --platform linux-x64 --release-tag "$TAG" --source-commit "$HEAD_COMMIT"',
  )

  // Verify Darwin arm64 build job
  const darwinJob = workflowJob(RELEASE, "release-darwin-arm64")
  expect(darwinJob).toContain("runs-on: macos-15")
  expect(darwinJob).toContain('test "$(uname -sm)" = "Darwin arm64"')
  expect(darwinJob).toMatch(/aot-linux[\s\S]*await stageAotStock\(target\)[\s\S]*aot-target-lockfile\.test\.ts/)
  expect(darwinJob).toContain("just aot-darwin-test")
  expect(darwinJob).toContain("run: just aot-darwin-admission")
  expect(darwinJob).toContain(
    'run: just aot-package "$AOT_VERSION" "$RELEASE_ID" --platform darwin-arm64 --release-tag "$TAG" --source-commit "$HEAD_COMMIT"',
  )
  expect(darwinJob).toContain('/usr/bin/codesign --verify --strict "$verify_dir/$base/claude"')
  expect(darwinJob).toContain("shasum -a 256 -c")

  // Verify publish job enforces least-privilege write permission, dependency truth table, and remote-tag re-verification
  const publishJob = workflowJob(RELEASE, "publish")
  expect(publishJob).toContain("permissions:\n      contents: write")
  expect(publishJob).toContain("needs: [coordinates, release-linux-x64, release-darwin-arm64]")
  expect(publishJob).toContain("!cancelled()")

  const evalPublishIf = (input: {
    cancelled: boolean
    coord: string
    runLinux: string
    linuxResult: string
    runDarwin: string
    darwinResult: string
  }) =>
    !input.cancelled &&
    input.coord === "success" &&
    (input.runLinux !== "true" || input.linuxResult === "success") &&
    (input.runDarwin !== "true" || input.darwinResult === "success")
  expect(publishJob).toContain(
    "!cancelled() &&\n        needs.coordinates.result == 'success' &&\n        (needs.coordinates.outputs.run_linux != 'true' || needs.release-linux-x64.result == 'success') &&\n        (needs.coordinates.outputs.run_darwin != 'true' || needs.release-darwin-arm64.result == 'success')",
  )
  expect(
    evalPublishIf({
      cancelled: false,
      coord: "success",
      runLinux: "true",
      linuxResult: "success",
      runDarwin: "true",
      darwinResult: "success",
    }),
  ).toBe(true)
  expect(
    evalPublishIf({
      cancelled: false,
      coord: "success",
      runLinux: "true",
      linuxResult: "success",
      runDarwin: "false",
      darwinResult: "skipped",
    }),
  ).toBe(true)
  expect(
    evalPublishIf({
      cancelled: false,
      coord: "success",
      runLinux: "false",
      linuxResult: "skipped",
      runDarwin: "true",
      darwinResult: "success",
    }),
  ).toBe(true)
  expect(
    evalPublishIf({
      cancelled: false,
      coord: "success",
      runLinux: "true",
      linuxResult: "failure",
      runDarwin: "true",
      darwinResult: "success",
    }),
  ).toBe(false)
  expect(
    evalPublishIf({
      cancelled: false,
      coord: "success",
      runLinux: "true",
      linuxResult: "success",
      runDarwin: "true",
      darwinResult: "failure",
    }),
  ).toBe(false)
  expect(
    evalPublishIf({
      cancelled: true,
      coord: "success",
      runLinux: "true",
      linuxResult: "success",
      runDarwin: "true",
      darwinResult: "success",
    }),
  ).toBe(false)

  const publishStep = workflowStep(publishJob, "Publish GitHub release")
  expect(publishStep).toContain("if: needs.coordinates.outputs.publish == 'true'")
  expect(publishStep).toContain("edit_flags=(--prerelease=false --latest)")
  expect(publishStep).toContain("create_flags=(--latest)")
  expect(publishStep).toContain("edit_flags=(--prerelease --latest=false)")
  expect(publishStep).toContain("create_flags=(--prerelease --latest=false)")
  expect(publishStep).toContain("--verify-tag")
  expect(publishStep).not.toContain("--target")
  expect(publishStep).toContain("--clobber")

  const publishRunBlock = publishStep.split("run: |\n")[1]
  expect(publishRunBlock).toBeDefined()
  const publishScript = (publishRunBlock ?? "")
    .split("\n")
    .filter((line) => line.startsWith("          ") || line.trim().length === 0)
    .map((line) => (line.startsWith("          ") ? line.slice(10) : ""))
    .join("\n")

  // Execute the actual Publish GitHub release bash script against a bare origin repo + mock gh CLI!
  const tmpPub = mkdtempSync(join(tmpdir(), "pcc-aot-release-pub-"))
  try {
    const bareOrigin = join(tmpPub, "origin.git")
    const workRepo = join(tmpPub, "work")
    const binDir = join(tmpPub, "bin")
    const ghLog = join(tmpPub, "gh.log")
    const ghState = join(tmpPub, "gh-state.json")
    mkdirSync(binDir, { recursive: true })
    const ghMock = join(binDir, "gh")
    writeFileSync(
      ghMock,
      `#!/usr/bin/env bash
set -euo pipefail
printf '%s\\n' "$*" >> "$GH_MOCK_LOG"
if [[ "$1" == "release" && "$2" == "view" ]]; then
  if [[ -f "$GH_MOCK_STATE" ]]; then
    cat "$GH_MOCK_STATE"
    exit 0
  fi
  exit 1
fi
exit 0
`,
    )
    chmodSync(ghMock, 0o755)

    const gitEnv = {
      ...process.env,
      GIT_AUTHOR_NAME: "Test",
      GIT_AUTHOR_EMAIL: "test@example.invalid",
      GIT_COMMITTER_NAME: "Test",
      GIT_COMMITTER_EMAIL: "test@example.invalid",
    }
    expect(Bun.spawnSync(["git", "init", "--bare", "-q", bareOrigin], { env: gitEnv }).exitCode).toBe(0)
    expect(Bun.spawnSync(["git", "clone", "-q", bareOrigin, workRepo], { env: gitEnv }).exitCode).toBe(0)
    expect(
      Bun.spawnSync(["git", "commit", "-q", "--allow-empty", "-m", "commit-a"], { cwd: workRepo, env: gitEnv })
        .exitCode,
    ).toBe(0)
    const commitA = Bun.spawnSync(["git", "rev-parse", "HEAD"], { cwd: workRepo }).stdout.toString("utf8").trim()
    expect(
      Bun.spawnSync(["git", "commit", "-q", "--allow-empty", "-m", "commit-b"], { cwd: workRepo, env: gitEnv })
        .exitCode,
    ).toBe(0)
    const commitB = Bun.spawnSync(["git", "rev-parse", "HEAD"], { cwd: workRepo }).stdout.toString("utf8").trim()
    expect(Bun.spawnSync(["git", "push", "-q", "origin", "HEAD:refs/heads/main"], { cwd: workRepo }).exitCode).toBe(0)
    expect(Bun.spawnSync(["git", "checkout", "-q", commitA], { cwd: workRepo }).exitCode).toBe(0)

    mkdirSync(join(workRepo, "dist/aot/package/2.1.358/linux-x64"), { recursive: true })
    mkdirSync(join(workRepo, "dist/aot/package/2.1.358/darwin-arm64"), { recursive: true })
    writeFileSync(join(workRepo, "dist/aot-release-notes.md"), "# notes\n")
    for (const plat of ["linux-x64", "darwin-arm64"] as const) {
      for (const relId of ["patch.1", "patch.2"] as const) {
        const base = `patched-claude-code-2.1.358-${plat}-${relId}`
        for (const ext of [".tar.gz", ".manifest.json", ".tar.gz.sha256"] as const) {
          writeFileSync(join(workRepo, `dist/aot/package/2.1.358/${plat}/${base}${ext}`), "stub\n")
        }
      }
    }

    const runPublish = (env: Record<string, string>) => {
      rmSync(ghLog, { force: true })
      const res = Bun.spawnSync(["bash", "-euo", "pipefail", "-c", publishScript], {
        cwd: workRepo,
        env: {
          ...gitEnv,
          PATH: `${binDir}:${process.env.PATH ?? "/usr/bin:/bin"}`,
          GH_MOCK_LOG: ghLog,
          GH_MOCK_STATE: ghState,
          GH_TOKEN: "stub-token",
          GITHUB_REPOSITORY: "owner/repo",
          VERSION: "2.1.358",
          ...env,
        },
        stdout: "pipe",
        stderr: "pipe",
      })
      const calls = existsSync(ghLog) ? readFileSync(ghLog, "utf8").trim().split("\n").filter(Boolean) : []
      return { exitCode: res.exitCode, stderr: res.stderr.toString("utf8"), calls }
    }

    // (a) Fresh dual-platform formal publish pushes tag atomically to commitA and creates release with --verify-tag --latest
    const freshFormal = runPublish({
      RELEASE_ID: "patch.1",
      TARGET_SCOPE: "dual-platform",
      CHANNEL: "formal",
      TAG: "aot-claude-code-2.1.358-patch.1",
      HEAD_COMMIT: commitA,
    })
    expect(freshFormal.exitCode, freshFormal.stderr).toBe(0)
    expect(freshFormal.calls).toHaveLength(2)
    expect(freshFormal.calls[0]).toContain("release view aot-claude-code-2.1.358-patch.1")
    expect(freshFormal.calls[1]).toContain("release create aot-claude-code-2.1.358-patch.1")
    expect(freshFormal.calls[1]).toContain("--verify-tag")
    expect(freshFormal.calls[1]).toContain("--latest")
    const remoteTagSha = Bun.spawnSync(
      ["git", "--git-dir", bareOrigin, "rev-parse", "refs/tags/aot-claude-code-2.1.358-patch.1^{commit}"],
      { stdout: "pipe" },
    )
      .stdout.toString("utf8")
      .trim()
    expect(remoteTagSha).toBe(commitA)

    // (b) Existing release re-run on commitA uploads replacement assets & prunes stale assets BEFORE editing metadata
    writeFileSync(
      ghState,
      JSON.stringify({
        isDraft: false,
        assets: [{ name: "stale-extra.tar.gz" }, { name: "patched-claude-code-2.1.358-linux-x64-patch.1.tar.gz" }],
      }),
    )
    const rerunFormal = runPublish({
      RELEASE_ID: "patch.1",
      TARGET_SCOPE: "dual-platform",
      CHANNEL: "formal",
      TAG: "aot-claude-code-2.1.358-patch.1",
      HEAD_COMMIT: commitA,
    })
    expect(rerunFormal.exitCode, rerunFormal.stderr).toBe(0)
    expect(rerunFormal.calls.map((c) => c.split(" ").slice(0, 3).join(" "))).toEqual([
      "release view aot-claude-code-2.1.358-patch.1",
      "release upload aot-claude-code-2.1.358-patch.1",
      "release delete-asset aot-claude-code-2.1.358-patch.1",
      "release edit aot-claude-code-2.1.358-patch.1",
    ])

    // (c) Tag moved/created at commitB between coordinates and publish fails closed BEFORE any gh release call!
    expect(
      Bun.spawnSync(
        ["git", "--git-dir", bareOrigin, "update-ref", "refs/tags/aot-claude-code-2.1.358-patch.2", commitB],
        { env: gitEnv },
      ).exitCode,
    ).toBe(0)
    const movedTag = runPublish({
      RELEASE_ID: "patch.2",
      TARGET_SCOPE: "dual-platform",
      CHANNEL: "formal",
      TAG: "aot-claude-code-2.1.358-patch.2",
      HEAD_COMMIT: commitA,
    })
    expect(movedTag.exitCode).toBe(1)
    expect(movedTag.stderr).toContain(`remote tag aot-claude-code-2.1.358-patch.2 points to ${commitB}`)
    expect(movedTag.calls).toEqual([])
  } finally {
    rmSync(tmpPub, { recursive: true, force: true })
  }
})

test("just aot-test includes workflow contract checks and the lockfile test in Biome", () => {
  const justfile = readFileSync(join(ROOT, "justfile"), "utf8")
  const start = justfile.indexOf("\naot-test:")
  expect(start).toBeGreaterThanOrEqual(0)
  const next = justfile.indexOf("\n\n", start + 1)
  const recipe = justfile.slice(start + 1, next === -1 ? justfile.length : next)
  expect(recipe).toContain("tools/test/aot-workflows.test.ts")
  expect(recipe).toContain("tools/test/aot-target-lockfile.test.ts")
  expect(recipe).toContain(
    "bun test ./tools/test/aot-image.test.ts ./tools/test/aot-seam-finder.test.ts ./tools/test/aot-bump-preflight.test.ts",
  )
})
