# Releases

## Active release channels

The active release target is Claude Code `2.1.347` native `BUNAOT01` on `linux-x64` (`elf64-x86_64`) and `darwin-arm64` (`macho64-arm64`).
The legacy JavaScript bundle release path is retired because upstream releases after `2.1.337` ship native `BUNAOT01` binaries without extractable JavaScript modules; historical JS patch sources, tests, and records remain in the repository for audit only.
Formal GitHub releases require dual-platform coverage (`linux-x64` and `darwin-arm64`) with both platforms currently passing maintainer admission (`releaseEligible: true`).
Single-platform releases MUST be published strictly as GitHub prereleases (`--prerelease --latest=false`) so a one-platform artifact never claims formal multi-platform coverage or moves the GitHub Latest pointer.

## Artifact and naming

| Item | Rule |
| --- | --- |
| Version and platforms | `2.1.347` on `linux-x64` and `darwin-arm64` |
| Formal dual-platform tag | `aot-claude-code-2.1.347-patch.<n>` (`formal` channel, `--latest`, requires both `linux-x64` and `darwin-arm64` admitted) |
| Single-platform prerelease tag | `aot-claude-code-2.1.347-(linux-x64\|darwin-arm64)-patch.<n>` (`prerelease` channel, `--prerelease --latest=false`) |
| Release id | `patch.<n>` (`patch.1`, `patch.2`, ...) |
| Workflow | [`.github/workflows/aot-release.yml`](../../.github/workflows/aot-release.yml) |
| Archive | `patched-claude-code-2.1.347-<platform>-<release-id>.tar.gz` |
| Manifest | `patched-claude-code-2.1.347-<platform>-<release-id>.manifest.json`; the packed copy is `manifest.json` inside the archive root |
| Checksum | `patched-claude-code-2.1.347-<platform>-<release-id>.tar.gz.sha256` |
| Archive payload | Embedded-runtime `claude`, `mods/`, `receipt.json`, and `manifest.json` under one versioned root |
| Release notes | Generated `aot-release-notes.md` uploaded with the workflow artifact bundle and used as the GitHub release body |

The release tag namespaces deliberately do not overlap the legacy `claude-code-*-patch.*` namespace.
Do not reuse legacy release commit titles or tags for AOT releases.

## Release gate

Every published platform MUST pass:

| Gate | Linux x64 (`ubuntu-24.04`) | Darwin arm64 (`macos-15`) |
| --- | --- | --- |
| Obligation coverage | `bun run tools/patch/verify-patch-obligations.ts --version 2.1.347 --mode coverage` | same (`coordinates` preflight) |
| Typecheck | `just typecheck` | `just typecheck` |
| Platform AOT suite | `just aot-test` | `just aot-darwin-test` + `aot-macho`, `aot-target-lockfile`, `aot-obligations`, `aot-workflows` |
| Derived admission | `just aot-admission` exits `0` with `releaseEligible: true` | `just aot-darwin-admission` exits `0` with `releaseEligible: true` |
| Packaging | `just aot-package 2.1.347 <release-id> --platform linux-x64 --release-tag <tag> --source-commit <40-hex-sha>` | `just aot-package 2.1.347 <release-id> --platform darwin-arm64 --release-tag <tag> --source-commit <40-hex-sha>` |
| Metadata & checksums | `experimental: false`, `releaseEligible: true`, `admission: "release-eligible"`, matching `releaseTag`/`sourceCommit`, `sha256sum -c` | same (`shasum -a 256 -c`) + `/usr/bin/codesign --verify --strict` |
| Smoke | Extracted `claude --version` prints `2.1.347 (Claude Code)` | Extracted `claude --version` prints `2.1.347 (Claude Code)` |

Packaging MUST fail closed when `receipt.releaseEligible` is false, missing, or non-boolean.
Stamping a formal dual-platform tag (`aot-claude-code-2.1.347-patch.<n>`) MUST also verify in `aot-release-package.ts` that both `linux-x64` and `darwin-arm64` are currently `releaseEligible: true` in `patch-obligations/versions/2.1.347.json`.
Experimental output (`--experimental`) is local-only and MUST NOT be published as a release asset; it records `releaseTag: null` and `sourceCommit: null`.
Release packaging MUST receive `--release-tag` and `--source-commit` together and requires a `patch.<n>` release id; mismatched tags, cross-platform tags, non-`patch.<n>` release ids, non-40-hex commit SHAs, or flags on experimental builds MUST fail.
The packed manifest binds both fields so a bare tarball identifies its release tag and source commit.

Maintainer admission, obligation counts, and accepted partial-loss or host-authority dispositions live in [the Linux admission record](../records/2026-12-22-aot-release-admission.json), [the Darwin admission record](../records/2026-12-25-aot-darwin-release-admission.json), and [the AOT contract](AOT-Patches.md).

## Automation

The standalone `aot-release.yml` workflow is the only release publisher.
It runs on manual `workflow_dispatch` (`release_id`, `target_scope`, `publish`) or on a pushed tag matching `aot-claude-code-2.1.347-patch.*` or `aot-claude-code-2.1.347-(linux-x64|darwin-arm64)-patch.*`.
Manual dispatch with `publish=false` runs the full platform gate(s), packages the artifact(s), and uploads the combined workflow artifact bundle for inspection without touching GitHub Releases.
Dual-platform tag pushes and `target_scope=dual-platform` with `publish=true` publish a formal GitHub release (`--latest`) containing all six `linux-x64` and `darwin-arm64` assets only after both platform jobs succeed.
Single-platform tag pushes and single-platform `publish=true` runs publish a GitHub prerelease (`--prerelease --latest=false`).
The workflow MUST grant `contents: write` only to the final `publish` job, MUST reject malformed release ids, unsupported versions, and `publish=true` dispatches outside `refs/heads/main`, and MUST verify immediately before publication (as well as during coordinate resolution) that any remote tag matches the admitted `HEAD_COMMIT`.

CI MUST keep running the Linux x64 AOT gate and cross-platform static/obligation tests in [`.github/workflows/ci.yml`](../../.github/workflows/ci.yml).
CI MUST NOT run the retired JS release or canonical JS staging workflows.

## Private repo boundary

GitHub release artifacts and source tags are for this private repo's owner.
Do not publish reference files, staged raw bundles, or reconstructed source trees as release assets.
