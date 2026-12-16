# Install the Claude Code 2.1.347 AOT artifact

## Release boundary

This artifact is Linux x64 only for Claude Code 2.1.347.
No Darwin arm64 or cross-platform claim is admitted.
The JS release remains 2.1.337; these recipes do not change `just release-dry`, the release workflows, or automatic releases.
The current executable has `receipt.releaseEligible: false` while [ADR-0014](../decisions/0014-enforce-privacy-outside-functional-mods.md) evidence remains open.
Normal packaging fails closed in that state; only the explicit experimental flag produces a local artifact, which is not a release tag and must not be published.

## Build and package

Run from the repository root on Linux x64 with Bun and just:

```sh
just aot-build
just aot-verify
just aot-package 2.1.347 patch.local --experimental
```

`just aot-package` rebuilds from the pinned stock ELF in a temporary directory, verifies the clean rebuild, rejects repository build drift, and writes the private artifact under `dist/aot/package/2.1.347/linux-x64/`:

| File | Use |
| --- | --- |
| `patched-claude-code-2.1.347-linux-x64-<release-id>-experimental.tar.gz` | Installable experimental package |
| `patched-claude-code-2.1.347-linux-x64-<release-id>-experimental.manifest.json` | Manifest with artifact, stock, receipt, executable, mods, `aotEdits`, and `patches` hashes |
| `patched-claude-code-2.1.347-linux-x64-<release-id>-experimental.tar.gz.sha256` | Raw tarball SHA-256 |

The `-experimental` suffix, `experimental: true`, `releaseTag: null`, and `admission: "experimental-local-only"` mark output produced while `receipt.releaseEligible` is false.
Without `--experimental`, packaging MUST fail closed until the built receipt has `releaseEligible: true`; do not edit `receipt.json` to bypass the gate.
Only the 2.1.347 Linux x64 ELF is accepted; unknown versions, release ids, stock hashes, or extra payload files are rejected.

The stock ELF is pinned to SHA-256 `4e4eea994ca6eb684ac161b897e1871aa286d900b57cd7a0a813c96cdc394fb9`.
On a cache miss for the default path, packaging downloads the official Linux x64 binary and caches it at `staging/2.1.347/platform-merge/linux-x64/claude` after checking that hash.
For an offline build, supply an existing pinned path:

```sh
just aot-package 2.1.347 patch.local --experimental --stock /path/to/pinned/claude
```

Rebuilding the same inputs produces byte-identical archive, manifest, and `.sha256` output.

## Install and run

Verify the raw tarball hash and extract it into a local directory:

```sh
cd dist/aot/package/2.1.347/linux-x64
sha256sum -c patched-claude-code-2.1.347-linux-x64-patch.local-experimental.tar.gz.sha256
tar -xzf patched-claude-code-2.1.347-linux-x64-patch.local-experimental.tar.gz
cd patched-claude-code-2.1.347-linux-x64-patch.local-experimental
./claude --version
```

`./claude --version` must print `2.1.347 (Claude Code)`.
The patched ELF embeds its runtime; it does not need a separate Bun install.

Mods are optional.
Run the ELF without them to keep native prompt and Read output behavior while the executable's host edits still apply.
Claude may write plugin declarations into the loaded plugin directory, so keep the extracted `mods/` pristine and copy it to a writable absolute path when testing plugin loading:

```sh
cp -R mods /path/to/writable/patched-mods
./claude --plugin-dir /path/to/writable/patched-mods
```

The plugin supplies the filename on text Read rows and the optional reviewed shared-prompt section replacement; see [AOT-Linux](AOT-Linux.md#exercise-the-package) for the isolated `pluginConfigs` settings.
Do not point `--plugin-dir` at the pristine packaged `mods/` directory.

## Verify the artifact

From the extracted artifact root, compare every packaged payload file with the manifest hashes:

```sh
jq -r '.hashes | to_entries[] | "\(.value)  \(.key)"' manifest.json | sha256sum -c -
```

Inspect the manifest and receipt:

```sh
jq '{experimental,releaseEligible,releaseTag,admission,stockInputHash,artifact,receipt,executable,mods,aotEdits,patches}' manifest.json
jq '{version,platform,releaseEligible,inputHash,hashes,aotEdits,patches}' receipt.json
```

Confirm the manifest beside the archive matches the packed payload manifest and the tarball hash:

```sh
jq -S 'del(.artifact)' ../patched-claude-code-2.1.347-linux-x64-patch.local-experimental.manifest.json |
  diff -u <(jq -S . manifest.json) -
sha256sum ../patched-claude-code-2.1.347-linux-x64-patch.local-experimental.tar.gz
```

The tarball digest must equal the beside manifest's `artifact.sha256Hex` and the `.sha256` file.
The manifest's `stockInputHash` must equal `4e4eea994ca6eb684ac161b897e1871aa286d900b57cd7a0a813c96cdc394fb9`, and its `executable.sha256Hex` must equal `fe4e1edfd9de7c33cf265ca4e4fb8f8a503ddf982ac15bfc428299d5f6257ad1` for this target.
`manifest.aotEdits` and `receipt.aotEdits` must match and include the reviewed host producer edits; `manifest.patches` and `receipt.patches` must list the three AOT patches.

## Known release boundary

- Linux x64 only; Darwin arm64 requires a separate writer, signing verification, and native evidence.
- Only experimental local output is allowed while `receipt.releaseEligible` is false; packaging fails closed by default.
- Experimental artifacts are not release tags and are not wired into `release.yml` or `auto-release.yml`.
- The JS release path stays on 2.1.337 until its own admission gates pass.
- Reference files, staged raw bundles, and reconstructed sources are outside the private artifact boundary.
