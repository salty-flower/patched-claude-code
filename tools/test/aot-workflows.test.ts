// biome-ignore-all lint/suspicious/noTemplateCurlyInString: Assertions match literal GitHub Actions and shell interpolation syntax.
import { expect, test } from "bun:test"
import { existsSync, readFileSync } from "node:fs"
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
  const next = remaining.search(/\n {2}[a-z][a-z-]*:\n/)
  return remaining.slice(0, next === -1 ? remaining.length : next)
}

test("retired JS release workflows are removed", () => {
  expect(existsSync(join(ROOT, ".github", "workflows", "release.yml"))).toBe(false)
  expect(existsSync(join(ROOT, ".github", "workflows", "auto-release.yml"))).toBe(false)
  expect(RELEASE).not.toContain("claude-code-*-patch.*")
  expect(RELEASE).not.toContain("release: claude-code-")
})

test("ci gates the pinned Linux x64 AOT target without the retired JS pipeline", () => {
  expect(CI).toContain('AOT_VERSION: "2.1.347"')
  expect(CI).toContain('AOT_PLATFORM: "linux-x64"')
  expect(CI).toContain("permissions:\n  contents: read")
  expect(CI).not.toContain("2.1.337")
  expect(CI).not.toContain("just stage")
  expect(CI).not.toContain("just render")
  expect(CI).not.toContain("canonical-platform-merge")
  expect(CI).not.toContain("macos-")
  expect(CI).not.toContain("bun run --cwd tools test")

  const aot = workflowJob(CI, "linux-aot")
  expect(aot).toContain("name: linux-aot (ubuntu-24.04)")
  expect(aot).toContain("runs-on: ubuntu-24.04")
  expect(aot).toContain("if: needs.changes.outputs.full == 'true'")
  expect(aot).toContain("sudo apt-get install -y just poppler-utils ripgrep strace gdb")
  expect(aot).toContain("pdftoppm -v")
  expect(aot).toContain("bun install --cwd tools --frozen-lockfile")
  expect(aot).toContain("run: just typecheck")
  expect(aot).toContain("run: just aot-test")
  expect(aot).toContain("run: just aot-admission")
  expect(aot).toContain('run: just aot-package "$AOT_VERSION" "ci.${GITHUB_SHA::12}"')
  expect(workflowStep(aot, "Validate AOT package metadata and checksums")).toContain(
    '.experimental == false and .releaseEligible == true and .admission == "release-eligible" and .version == $version and .platform == $platform and .releaseTag == null and .sourceCommit == null',
  )
  expect(aot).not.toContain("--experimental")
})

test("ci routes AOT source, lockfile, admission, and workflow edits through full verification", () => {
  const routing = workflowStep(CI, "Classify changed paths").match(/case "\$path" in[\s\S]*?\besac\b/)?.[0]
  expect(routing).toBeDefined()
  for (const [path, expected, label] of [
    ["tools/patch/aot-linux.ts", "true true", "aot-source"],
    ["runtime/aot/manifest.toml", "true true", "aot-runtime"],
    ["aot/targets/2.1.347/linux-x64.json", "true true", "aot-lockfile"],
    ["docs/records/2026-12-22-aot-release-admission.json", "true true", "aot-admission"],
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

test("aot-release builds, admits, packages, and publishes only the isolated Linux x64 artifact", () => {
  expect(RELEASE).toContain("workflow_dispatch:")
  expect(RELEASE).toContain('      - "aot-claude-code-2.1.347-linux-x64-patch.*"')
  expect(RELEASE).toContain("permissions:\n  contents: write")
  expect(RELEASE).toContain("group: aot-release-2.1.347-linux-x64")
  expect(RELEASE).toContain("cancel-in-progress: false")
  expect(RELEASE).toContain('AOT_VERSION: "2.1.347"')
  expect(RELEASE).toContain('AOT_PLATFORM: "linux-x64"')
  expect(RELEASE).toContain("sudo apt-get install -y just jq poppler-utils ripgrep strace gdb")
  expect(RELEASE).toContain("pdftoppm -v")
  expect(RELEASE).toContain("bun install --cwd tools --frozen-lockfile")
  expect(RELEASE).toContain("run: just typecheck")
  expect(RELEASE).toContain("run: just aot-test")
  expect(RELEASE).toContain("run: just aot-admission")
  expect(RELEASE).toContain(
    'run: just aot-package "$AOT_VERSION" "$RELEASE_ID" --release-tag "$TAG" --source-commit "$HEAD_COMMIT"',
  )
  expect(RELEASE).not.toContain("--experimental")

  const validate = workflowStep(RELEASE, "Validate AOT package metadata and checksums")
  expect(validate).toContain("sha256sum -c")
  expect(validate).toContain(
    '.experimental == false and .releaseEligible == true and .admission == "release-eligible" and .version == $version and .platform == $platform and .releaseTag == $tag and .sourceCommit == $commit',
  )
  expect(validate).toContain('"$verify_dir/$base/claude" --version')
  expect(workflowStep(RELEASE, "Write AOT release notes")).toContain("release-notes.md")

  const coordinate = workflowStep(RELEASE, "Resolve release coordinates")
  expect(coordinate).toContain("^aot-claude-code-([0-9]+\\.[0-9]+\\.[0-9]+)-linux-x64-(patch\\.[0-9]+)$")
  expect(coordinate).toContain("^patch\\.[0-9]+$")
  expect(coordinate).toContain('"$EVENT_NAME" == "workflow_dispatch" && "$publish" == "true"')
  expect(coordinate).toContain('"${GITHUB_REF:-}" != "refs/heads/main"')
  expect(coordinate).toContain("publish=true workflow_dispatch must run from refs/heads/main")
  expect(coordinate).toContain("existing tag $tag points to $tag_commit")
  expect(coordinate).toContain("unsupported AOT version: $version")

  const publish = workflowStep(RELEASE, "Publish GitHub release")
  expect(publish).toContain("if: steps.coord.outputs.publish == 'true'")
  expect(publish).toContain("--latest=false")
  expect(publish).toContain("--prerelease")
  expect(publish).toContain("--verify-tag")
  expect(publish).toContain("--clobber")
  expect(publish).toContain("dist/aot-release-notes.md")
  expect(RELEASE).toContain("GitHub prerelease")
  expect(RELEASE).toContain("A formal release requires dual-platform coverage")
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
    "bun test tools/test/aot-image.test.ts tools/test/aot-seam-finder.test.ts tools/test/aot-bump-preflight.test.ts",
  )
})
