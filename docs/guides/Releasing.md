# Release Claude Code 2.1.358 AOT artifacts

## Scope

- **Formal dual-platform release** (`target_scope=dual-platform`, tag `aot-claude-code-2.1.358-patch.<n>`): builds, tests, admits, and packages both `linux-x64` (`ubuntu-24.04`) and `darwin-arm64` (`macos-15`), then publishes a formal GitHub release (`--latest`) with all six assets.
- **Single-platform prerelease** (`target_scope=linux-x64|darwin-arm64`, tag `aot-claude-code-2.1.358-<platform>-patch.<n>`): publishes an isolated GitHub prerelease (`--prerelease --latest=false`).
- **Retired**: legacy JS bundle workflows (`release.yml`, `auto-release.yml`), `just release-dry`, and `claude-code-*-patch.*` tags.

Contract: [Releases](../rules/Releases.md). Artifact layout and verification: [AOT-Linux-Artifact](AOT-Linux-Artifact.md).

## Prepare platform evidence

Run `just aot-linux-obligation-evidence` or `just aot-darwin-obligation-evidence` on the matching platform with a clean tracked tree and a verified build.
For a remote Linux runner, dispatch `ci.yml` on the candidate branch.
After the native tests, the workflow saves the receipt as `linux-oracle-<commit>` before checking admission.
For a remote Apple Silicon runner, use `gh workflow run ci.yml --ref <candidate-branch> -f darwin_only=true`.
This runs the Darwin native tests and evidence suites on `macos-15` without packaging or publishing.
Download the verified receipt with `gh run download <run-id> -n darwin-oracle-<full-commit-sha> -D dist/patch-obligation-evidence/2.1.358`.
Use `just aot-linux-admission-proposal` or `just aot-darwin-admission-proposal` to review the unsigned JSON and remaining gaps.
The maintainer must approve the exact platform decisions and artifact before release.

## Preconditions

- `main` has passed [`.github/workflows/ci.yml`](../../.github/workflows/ci.yml) and carries current maintainer admission for both platforms (`releaseEligible: true`).
- Local host verification (run the matching platform block):

```sh
# Linux x64
just typecheck && just aot-test && just aot-admission

# Darwin arm64
just typecheck && just aot-darwin-test && just aot-darwin-admission
```

Both admission checks must exit `0` with `releaseEligible: true`. Never edit `receipt.json` or publish `--experimental` output.

## Dry run and publish

Start with a dual-platform dry run (`publish=false`):

```sh
gh workflow run aot-release.yml \
  --ref main \
  -f release_id=patch.1 \
  -f target_scope=dual-platform \
  -f publish=false
gh run watch
```

Inspect the uploaded `aot-release-2.1.358-dual-platform-patch.1` bundle (`linux-x64/` + `darwin-arm64/` archives, manifests, `.sha256` files, and `aot-release-notes.md`), then publish the formal release:

```sh
gh workflow run aot-release.yml \
  --ref main \
  -f release_id=patch.1 \
  -f target_scope=dual-platform \
  -f publish=true
gh run watch
```

Pushing `aot-claude-code-2.1.358-patch.<n>` at the admitted `main` commit also triggers formal dual-platform publishing; pushing `aot-claude-code-2.1.358-(linux-x64|darwin-arm64)-patch.<n>` triggers a single-platform prerelease.

## Verify and install

Download the platform's `.tar.gz`, `.manifest.json`, and `.tar.gz.sha256` assets:

```sh
# Linux x64
sha256sum -c patched-claude-code-2.1.358-linux-x64-patch.1.tar.gz.sha256
tar -xzf patched-claude-code-2.1.358-linux-x64-patch.1.tar.gz
./patched-claude-code-2.1.358-linux-x64-patch.1/claude --version

# Darwin arm64
shasum -a 256 -c patched-claude-code-2.1.358-darwin-arm64-patch.1.tar.gz.sha256
tar -xzf patched-claude-code-2.1.358-darwin-arm64-patch.1.tar.gz
/usr/bin/codesign --verify --strict patched-claude-code-2.1.358-darwin-arm64-patch.1/claude
./patched-claude-code-2.1.358-darwin-arm64-patch.1/claude --version
```

`./claude --version` must print `2.1.358 (Claude Code)`. Copy `mods/` to a writable location before passing `--plugin-dir`.
