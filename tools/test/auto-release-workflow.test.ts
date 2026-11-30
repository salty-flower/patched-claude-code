import { expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { join } from "node:path"

const ROOT = join(import.meta.dir, "..", "..")

const WORKFLOW = readFileSync(join(ROOT, ".github", "workflows", "auto-release.yml"), "utf8")

function workflowStep(name: string): string {
  const start = WORKFLOW.indexOf(`- name: ${name}`)
  expect(start).toBeGreaterThanOrEqual(0)
  const rest = WORKFLOW.slice(start)
  return rest.split(/\n(?: {6}- | {2}[\w-]+:)/, 1)[0]!
}

function workflowJob(name: string): string {
  const start = WORKFLOW.indexOf(`\n  ${name}:\n`)
  expect(start).toBeGreaterThanOrEqual(0)
  return WORKFLOW.slice(start + 1).split(/\n {2}[\w-]+:/, 1)[0]!
}

test("auto-release only creates Nix source refs after canonical promotion", () => {
  const renderStep = workflowStep("Verify, render, and smoke")
  expect(renderStep).not.toContain("just release-source")
  expect(renderStep).not.toContain("bun ./cli.js --version")

  const pushRefs = workflowStep("Create and push Nix source refs")
  const lines = pushRefs.split("\n").map((line) => line.trim())
  const exactTagPush = 'git push origin "refs/tags/$tag" --force'
  const latestPush = 'git push origin "refs/tags/$tag:refs/heads/claude-code-latest" --force'

  expect(lines).toContain("if: needs.poll.outputs.action == 'promote'")
  expect(lines).toContain('just _release-source-rendered "$TARGET_VERSION" "patch.1"')
  expect(lines).toContain("bun ./cli.js --version")
  expect(lines).toContain(exactTagPush)
  expect(lines.filter((line) => line === latestPush)).toHaveLength(1)
})

test("auto-release reuses rendered bundle across release checks", () => {
  const renderStep = workflowStep("Verify, render, and smoke")
  const previousCatalogStep = workflowStep("Fetch previous prompt catalog source tag")
  const packageStep = workflowStep("Package release artifact")

  expect(WORKFLOW).not.toContain("- name: Stage candidate")
  expect(renderStep).toContain('just render "${{ steps.detect.outputs.version }}"')
  expect(renderStep).toContain('just smoke-rendered "${{ steps.detect.outputs.version }}"')
  expect(renderStep).toContain('just _patch-test-rendered "${{ steps.detect.outputs.version }}"')
  expect(previousCatalogStep).toContain("git ls-remote --tags origin")
  expect(previousCatalogStep).toContain("'refs/tags/claude-code-*-patch.*'")
  expect(previousCatalogStep).toContain('candidate_version="${candidate_version%-patch.*}"')
  expect(previousCatalogStep).toContain('prompt-identities/versions/${candidate_version}.json')
  expect(previousCatalogStep).toContain("sort -Vr")
  expect(previousCatalogStep).toContain('git show "$candidate:prompts/catalog/manifest.json"')
  expect(previousCatalogStep).toContain("'.target.upstreamVersion // empty'")
  expect(previousCatalogStep).toContain('[[ "$catalog_version" == "$candidate_version" ]]')
  expect(previousCatalogStep).toContain("No lower released prompt catalog source tag found below $version")
  expect(previousCatalogStep).toContain("git fetch --no-tags origin")
  expect(packageStep).toContain('just _package-rendered "$TARGET_VERSION" "patch.1"')
  expect(WORKFLOW).toContain("dist/prompt-review.md")
})

test("auto-release waits for both platform receipts before packaging", () => {
  const pollJob = workflowJob("poll")
  const darwinJob = workflowJob("darwin-obligation-evidence")
  const linuxJob = workflowJob("linux-obligation-evidence")
  const packageJob = workflowJob("package")
  const ready = "if: needs.poll.outputs.action != 'none' && needs.poll.outputs.identity_status == 'ready-existing'"

  for (const job of [darwinJob, linuxJob, packageJob]) {
    expect(job).toContain(ready)
    expect(job).toContain('name: auto-release-stage-${{ env.TARGET_VERSION }}')
  }
  for (const job of [pollJob, darwinJob, linuxJob, packageJob]) {
    expect(job).toContain('ref: ${{ github.sha }}')
  }
  expect(darwinJob).toContain('runs-on: macos-15')
  expect(linuxJob).toContain('runs-on: ubuntu-24.04')
  for (const [job, platform] of [[darwinJob, 'darwin-arm64'], [linuxJob, 'linux-x64']] as const) {
    expect(job).toContain('TARGET_SOURCE: ${{ needs.poll.outputs.source }}')
    expect(job).toContain(`just obligation-evidence "$TARGET_VERSION" ${platform}`)
    const artifact = `name: patch-obligation-evidence-${platform}-\${{ env.TARGET_VERSION }}`
    expect(job).toContain(artifact)
    expect(packageJob).toContain(artifact)
  }
  expect(packageJob).toContain('needs: [poll, darwin-obligation-evidence, linux-obligation-evidence]')
  expect(packageJob).toContain('path: dist/patch-obligation-evidence/${{ env.TARGET_VERSION }}')
  expect(workflowStep("Create or update prerelease")).toContain("if: needs.poll.outputs.action == 'prerelease'")
  expect(workflowStep("Promote prerelease")).toContain("if: needs.poll.outputs.action == 'promote'")
})

test("auto-release audits both canonical stage layouts before promotion", () => {
  const checkStep = workflowStep("Check canonical stage before promotion")

  expect(checkStep).toContain(".dualGraph != null")
  expect(checkStep).toContain('mergePolicy == "canonical-dual-graph-v1"')
  expect(checkStep).toContain('textAssetMaterialization == "zstd-decompress-v1"')
  expect(checkStep).toContain('.upstream.sha256')
  expect(checkStep).toContain('.materialized.sha256')
  expect(checkStep).toContain("$stage/graph-manifest.json")
  expect(checkStep).toContain("$stage/canonical/platform-merge-report.json")
})

test("auto-release commits only exact-only identity transitions to a bot PR", () => {
  const prepareStep = workflowStep("Prepare prompt identity ledger")
  const uploadStep = workflowStep("Upload prompt identity review")
  const commitStep = workflowStep("Commit exact-only prompt identity ledger")
  const blockStep = workflowStep("Block unresolved prompt identities")

  expect(WORKFLOW).toContain("pull-requests: write")
  expect(WORKFLOW).toContain("group: auto-release")
  expect(WORKFLOW).toContain("cancel-in-progress: false")
  expect(prepareStep).toContain('just prompt-identity-prepare "$version"')
  expect(uploadStep).toContain("actions/upload-artifact@v7.0.1")
  expect(commitStep).toContain("if: steps.identity.outputs.status == 'finalized-exact-only'")
  expect(commitStep).toContain('branch="automation/prompt-identities-$version"')
  expect(commitStep).toContain('git push origin "HEAD:refs/heads/$branch"')
  expect(commitStep).not.toContain("--force")
  expect(commitStep).toContain("gh pr create")
  expect(blockStep).toContain("if: steps.identity.outputs.status == 'review-required'")
  expect(blockStep).toContain("exit 1")
})
