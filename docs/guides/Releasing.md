# Release the Linux x64 AOT prerelease artifact

## Scope

This repository publishes the Linux x64 Claude Code `2.1.347` AOT artifact as a GitHub prerelease.
Because only Linux x64 is admitted, it is not a formal release and MUST NOT be marked Latest; a formal release requires dual-platform coverage and fresh maintainer admission.
The legacy JavaScript bundle release path (`release.yml`, `auto-release.yml`, and `claude-code-*-patch.*` tags) is retired; do not use `just release-dry` or legacy release commit titles for new releases.
Historical JS patch sources and tests remain for audit.

The release contract is [Releases](../rules/Releases.md), and installation/verification details are in [AOT-Linux-Artifact](AOT-Linux-Artifact.md).

## Preconditions

- Linux x64 host or the `ubuntu-24.04` GitHub runner.
- `main` contains the pinned 2.1.347 AOT work and has passed [`.github/workflows/ci.yml`](../../.github/workflows/ci.yml).
- The fulfillable local checks pass:

```sh
just typecheck
just aot-test
just aot-admission
```

`just aot-admission` must exit `0` and report `releaseEligible: true`.
Do not bypass admission by editing `receipt.json`; experimental packages are not publishable artifacts.

## Dry run and publish

The standalone [`aot-release.yml`](../../.github/workflows/aot-release.yml) workflow runs the full gate and builds the non-experimental package.
Start with a dry run:

```sh
gh workflow run aot-release.yml \
  --ref main \
  -f release_id=patch.1 \
  -f publish=false
gh run watch
```

The dry run uploads a workflow artifact containing the archive, beside manifest (with `releaseTag` and `sourceCommit`), checksum, and generated release notes, without creating a GitHub release.
When the output is verified, publish the prerelease:

```sh
gh workflow run aot-release.yml \
  --ref main \
  -f release_id=patch.1 \
  -f publish=true
gh run watch
```

A pushed tag matching `aot-claude-code-2.1.347-linux-x64-patch.*` also triggers prerelease publishing.
The tag must point at the checked-out commit; the workflow fails if an existing tag points elsewhere.
Never use the legacy `claude-code-*-patch.*` tag namespace.

The release id must match `patch.<n>`.
The workflow publishes with `--prerelease --latest=false`, so it does not create a formal release or move the GitHub Latest pointer.

## Verify and install

From the workflow/release assets, download:

- `patched-claude-code-2.1.347-linux-x64-<release-id>.tar.gz`
- `patched-claude-code-2.1.347-linux-x64-<release-id>.manifest.json`
- `patched-claude-code-2.1.347-linux-x64-<release-id>.tar.gz.sha256`

Verify the checksum and extract:

```sh
sha256sum -c patched-claude-code-2.1.347-linux-x64-patch.1.tar.gz.sha256
tar -xzf patched-claude-code-2.1.347-linux-x64-patch.1.tar.gz
cd patched-claude-code-2.1.347-linux-x64-patch.1
./claude --version
```

`./claude --version` must print `2.1.347 (Claude Code)`.
See [AOT-Linux-Artifact](AOT-Linux-Artifact.md#install-and-run) for plugin/mod usage and payload hash checks.
The packaged `mods/` directory must be copied to a writable location before passing `--plugin-dir`.
