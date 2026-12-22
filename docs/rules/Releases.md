# Releases

## Active release path

The active release path is the Linux x64 Claude Code `2.1.347` AOT prerelease artifact.
The legacy JavaScript bundle release path is retired; historical JS patch sources, tests, and records remain in the repository for audit only.
Upstream releases after `2.1.337` ship native `BUNAOT01` binaries without extractable JavaScript modules, so no new JS bundle release is built.
Linux x64-only artifacts MUST be published as GitHub prereleases; a formal release requires dual-platform coverage and fresh maintainer admission.

## Artifact and naming

| Item | Rule |
| --- | --- |
| Version and platform | `2.1.347` on Linux x64 only |
| Channel | GitHub prerelease (`--prerelease`) with `--latest=false`; not a formal release |
| Tag | `aot-claude-code-2.1.347-linux-x64-patch.<n>` |
| Release id | `patch.<n>` (`patch.1`, `patch.2`, ...) |
| Workflow | [`.github/workflows/aot-release.yml`](../../.github/workflows/aot-release.yml) |
| Artifact | `patched-claude-code-2.1.347-linux-x64-<release-id>.tar.gz` |
| Manifest | `patched-claude-code-2.1.347-linux-x64-<release-id>.manifest.json`; the packed copy is `manifest.json` inside the archive root |
| Checksum | `patched-claude-code-2.1.347-linux-x64-<release-id>.tar.gz.sha256` |
| Archive payload | Embedded-runtime `claude`, `mods/`, `receipt.json`, and `manifest.json` under one versioned root |
| Release notes | Generated `aot-release-notes.md` uploaded with the workflow artifact and used as the GitHub release body |

The release tag namespace deliberately does not overlap the legacy `claude-code-*-patch.*` namespace.
Do not reuse legacy release commit titles or tags for AOT releases.

## Release gate

A release MUST pass:

| Gate | Command or condition |
| --- | --- |
| Typecheck | `just typecheck` |
| Full Linux x64 AOT suite | `just aot-test` |
| Derived admission | `just aot-admission` exits `0` with `releaseEligible: true` |
| Packaging | `just aot-package 2.1.347 <release-id> --release-tag <tag> --source-commit <40-hex-sha>` without `--experimental` succeeds |
| Metadata | Manifest has `experimental: false`, `releaseEligible: true`, `admission: "release-eligible"`, matching version/platform, `releaseTag`, and `sourceCommit` |
| Checksums | Archive `.sha256`, manifest `artifact.sha256Hex`, and packed payload `hashes` all verify |
| Smoke | Extracted `claude --version` prints `2.1.347 (Claude Code)` |
| Publish | GitHub prerelease (`--prerelease`) uses `--latest=false`; an existing tag must point at the checked-out commit |

Packaging MUST fail closed when `receipt.releaseEligible` is false, missing, or non-boolean.
Experimental output (`--experimental`) is local-only and MUST NOT be published as a release asset; it records `releaseTag: null` and `sourceCommit: null`.
Release packaging MUST receive `--release-tag` and `--source-commit` together; mismatched tags, non-40-hex commit SHAs, or flags on experimental builds MUST fail.
The packed manifest binds both fields so a bare tarball identifies its release tag and source commit.
A formal release MUST NOT be created while only one platform is admitted.

Maintainer admission, obligation counts, and accepted partial-loss or host-authority dispositions live in [the 2026-12-22 admission record](../records/2026-12-22-aot-release-admission.json) and [the AOT contract](AOT-Patches.md).

## Automation

The standalone `aot-release.yml` workflow is the only release publisher.
It runs on manual `workflow_dispatch` (`release_id`, `publish`) or on a pushed tag matching `aot-claude-code-2.1.347-linux-x64-patch.*`.
Manual dispatch with `publish=false` still runs the full gate, packages the artifact, and uploads the workflow artifact for inspection.
Tag pushes and `publish=true` create or update the GitHub prerelease and attach the archive, beside manifest, checksum, and release notes.
The workflow MUST reject malformed release ids, unsupported versions, and existing tags that point at a different commit.

CI MUST keep running the Linux x64 AOT gate in [`.github/workflows/ci.yml`](../../.github/workflows/ci.yml).
CI MUST NOT run the retired JS release or canonical JS staging workflows.

## Private repo boundary

GitHub release artifacts and source tags are for this private repo's owner.
Do not publish reference files, staged raw bundles, or reconstructed source trees as release assets.
