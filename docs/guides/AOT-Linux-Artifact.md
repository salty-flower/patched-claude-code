# Install the Claude Code 2.1.347 AOT artifact

## Release boundary

Claude Code `2.1.347` AOT artifacts are admitted for both `linux-x64` (`223` ELF edits, [2026-12-22 admission record](../records/2026-12-22-aot-release-admission.json)) and `darwin-arm64` (`250` Mach-O edits, [2026-12-25 Darwin admission record](../records/2026-12-25-aot-darwin-release-admission.json)).
The legacy JS release path is retired.
Formal dual-platform releases are published by [`.github/workflows/aot-release.yml`](../../.github/workflows/aot-release.yml) under `aot-claude-code-2.1.347-patch.<n>`, while isolated single-platform prereleases use `aot-claude-code-2.1.347-(linux-x64|darwin-arm64)-patch.<n>` (`--prerelease --latest=false`).
`receipt.releaseEligible` is derived fail-closed by `tools/patch/aot-admission.ts` across all 169 registry obligations (`155/155` Linux x64, `169/169` Darwin arm64).

## Build and package

Run from the repository root on Linux x64 with Bun and just:

```sh
just aot-build
just aot-verify
just aot-package 2.1.347 patch.1
```

`just aot-package` rebuilds from the pinned stock ELF in a temporary directory, verifies the clean rebuild, rejects repository build drift, and writes the private artifact under `dist/aot/package/2.1.347/linux-x64/`:

| File | Use |
| --- | --- |
| `patched-claude-code-2.1.347-linux-x64-<release-id>.tar.gz` | Installable release package |
| `patched-claude-code-2.1.347-linux-x64-<release-id>.manifest.json` | Manifest with artifact, stock, receipt, executable, mods, `aotEdits`, `patches`, and release-bound `releaseTag`/`sourceCommit` fields |
| `patched-claude-code-2.1.347-linux-x64-<release-id>.tar.gz.sha256` | Raw tarball SHA-256 |

A release-eligible package records `experimental: false`, `releaseEligible: true`, and `admission: "release-eligible"`; the release workflow uses this path without `--experimental`.
Passing `--experimental` writes an explicitly experimental local artifact whose base name ends in `-experimental` and whose manifest records `experimental: true`, `releaseTag: null`, `sourceCommit: null`, and `admission: "experimental-local-only"`; it is not a release tag and is never published by the release workflow.
Release builds pass `--release-tag <tag> --source-commit <40-hex-git-sha>` together with a `patch.<n>` release id; local non-release packaging leaves both `null` and accepts arbitrary safe local release ids.
Without `--experimental`, packaging MUST fail closed unless the built receipt has `releaseEligible: true`; do not edit `receipt.json` to bypass the gate.
Only the pinned 2.1.347 `linux-x64` ELF (`just aot-package`) and `darwin-arm64` Mach-O (`just aot-darwin-package`) targets are accepted; unknown versions, release ids, stock hashes, cross-platform release tags, or extra payload files are rejected.

The stock ELF is pinned to SHA-256 `4e4eea994ca6eb684ac161b897e1871aa286d900b57cd7a0a813c96cdc394fb9`.
On a cache miss for the default path, packaging downloads the official Linux x64 binary and caches it at `staging/2.1.347/platform-merge/linux-x64/claude` after checking that hash.
For an offline build, supply an existing pinned path:

```sh
just aot-package 2.1.347 patch.1 --stock /path/to/pinned/claude
```

Rebuilding the same inputs produces byte-identical archive, manifest, and `.sha256` output.

## Release workflow

[`.github/workflows/aot-release.yml`](../../.github/workflows/aot-release.yml) is the standalone AOT release publisher; see [Releasing](Releasing.md) for dispatch steps and [Releases](../rules/Releases.md) for channel rules.
Dual-platform tags (`aot-claude-code-2.1.347-patch.<n>`) and `target_scope=dual-platform` dispatches with `publish=true` publish a formal GitHub release (`--latest`) containing both `linux-x64` and `darwin-arm64` bundles after both platform gates, admission checks, and final remote-tag commit verification pass.
Single-platform tags (`aot-claude-code-2.1.347-(linux-x64|darwin-arm64)-patch.<n>`) and single-platform dispatches with `publish=true` publish isolated GitHub prereleases (`--prerelease --latest=false`); `publish=false` uploads only the workflow artifact bundle without touching GitHub Releases.
Workflow builds populate `manifest.releaseTag` and `manifest.sourceCommit` from the resolved tag and checked-out commit; local builds without `--release-tag` and `--source-commit` keep both `null`.

## Install and run

Verify the raw tarball hash and extract it into a local directory:

```sh
cd dist/aot/package/2.1.347/linux-x64
sha256sum -c patched-claude-code-2.1.347-linux-x64-patch.1.tar.gz.sha256
tar -xzf patched-claude-code-2.1.347-linux-x64-patch.1.tar.gz
cd patched-claude-code-2.1.347-linux-x64-patch.1
./claude --version
```

`./claude --version` must print `2.1.347 (Claude Code)`.
The patched ELF embeds its runtime; it does not need a separate Bun install.

Mods are optional.
Run the ELF without them to skip optional Mod hooks while the executable's in-image host edits still apply.
Claude may write plugin declarations into the loaded plugin directory, so keep the extracted `mods/` pristine and copy it to a writable absolute path when testing plugin loading:

```sh
cp -R mods /path/to/writable/patched-mods
./claude --plugin-dir /path/to/writable/patched-mods
```

The plugin supplies the reviewed Mod hooks declared in `runtime/aot/manifest.toml` (including Read basenames, `/later`, routing/context hooks, `AskUserQuestion` description/offer hooks, model-effort capabilities, and optional shared-prompt section replacement); see [AOT-Patches](../rules/AOT-Patches.md#one-feature-per-record) for the feature inventory and [AOT-Linux](AOT-Linux.md#exercise-the-package) for the isolated `pluginConfigs` settings.
Do not point `--plugin-dir` at the pristine packaged `mods/` directory.

## Verify the artifact

From the extracted artifact root, compare every packaged payload file with the manifest hashes:

```sh
jq -r '.hashes | to_entries[] | "\(.value)  \(.key)"' manifest.json | sha256sum -c -
```

Inspect the manifest and receipt:

```sh
jq '{experimental,releaseEligible,releaseTag,sourceCommit,admission,stockInputHash,artifact,receipt,executable,mods,aotEdits,patches}' manifest.json
jq '{version,platform,releaseEligible,inputHash,hashes,aotEdits,patches}' receipt.json
```

Confirm the manifest beside the archive matches the packed payload manifest and the tarball hash:

```sh
jq -S 'del(.artifact)' ../patched-claude-code-2.1.347-linux-x64-patch.1.manifest.json |
  diff -u <(jq -S . manifest.json) -
sha256sum ../patched-claude-code-2.1.347-linux-x64-patch.1.tar.gz
```

The tarball digest must equal the beside manifest's `artifact.sha256Hex` and the `.sha256` file.
The manifest's `stockInputHash` must equal the pinned stock ELF digest `4e4eea994ca6eb684ac161b897e1871aa286d900b57cd7a0a813c96cdc394fb9`.
Compare `manifest.executable.sha256Hex` against `receipt.hashes.claude` and the verified `just aot-verify` output, and compare `manifest.receipt.sha256Hex` against the extracted `receipt.json` digest rather than pinning a static derived hash across patch revisions.
`manifest.aotEdits` and `receipt.aotEdits` must match and list every reviewed in-image edit (header, privacy producer, and native feature edits; currently 223 entries).
`manifest.patches` and `receipt.patches` must match and list every normalized feature record (`name`, `kind`, `file`, `events`, optional `rationale_ref`, and `obligation_ids`) declared in `runtime/aot/manifest.toml` (currently 14 features; see [AOT-Patches](../rules/AOT-Patches.md#one-feature-per-record)).

## Known release boundary

- Dual-platform `linux-x64` (`223` edits) and `darwin-arm64` (`250` edits) on `2.1.347` are release-admitted; formal releases (`aot-claude-code-2.1.347-patch.<n>`) require both platforms to pass verification and admission, while single-platform builds remain GitHub prereleases (`--prerelease --latest=false`).
- Only an artifact whose bound receipt has `releaseEligible: true` may be packaged without `--experimental`; false, missing, or non-boolean values remain fail-closed.
- Experimental output is local-only and is not published by `aot-release.yml`.
- The legacy JS release path is retired; only the pinned 2.1.347 AOT release channels are active.
- Reference files, staged raw bundles, and reconstructed sources are outside the private artifact boundary.
