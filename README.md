# patched-claude-code

A private mirror that turns each new Claude Code release into a patched,
auditable runtime — by anchoring every minified function back to the leaked
v2.1.88 TypeScript source via sourcemap correspondence.

Entry point: **`flake.nix`** (Nix devShell with the toolchain) and
**`AGENTS.md`** (operating instructions for AI agents and humans).

The active release path is the dual-platform (`linux-x64` and `darwin-arm64`) Claude Code 2.1.358 AOT package; see [Build and test AOT patches](docs/guides/AOT-Linux.md) and [Release Claude Code 2.1.358 AOT artifacts](docs/guides/Releasing.md).
Formal releases (`aot-claude-code-2.1.358-patch.<n>`) publish both admitted platforms together, while single-platform builds publish as GitHub prereleases.
The legacy JavaScript bundle release path is retired; upstream releases after 2.1.337 ship native `BUNAOT01` binaries without extractable JavaScript modules.

## Project direction

This repo is a **bundle-first patch framework plus audit/reconstruction
corpus**.

The original ambition was broader: fully buildable v2.1.112 decompilation and
future-version native recompilation with v2.1.88 as the Rosetta baseline. The
current evidence does not support that as the default goal:

- `reference/v2.1.88/` is source-map recovered reference material, not a
  buildable upstream source tree.
- Later reconstructions can contain imports for modules that were inlined,
  excluded from public bundles, or supplied by private packages.
- Public npm bundles and Bun standalone binaries do not include the full
  private build pipeline needed to regenerate official artifacts.

Buildability work is still useful, but it must be scoped to selected
entrypoints or compatibility shims and documented as such. The durable path is
to patch released bundles directly, prove each patch with byte/AST locators,
and use reconstructed source only to explain, audit, and test behavior.

## Why plain JavaScript

Current official releases are Bun standalone executables: a Bun runtime plus
an embedded JavaScript module graph. That is native *distribution packaging*,
not evidence that the Claude Code application logic was rebuilt from complete
source as platform-native code. The trade-off resembles Electron-style
distribution: a self-contained install at the cost of shipping an application
runtime with every platform artifact.

This repo deliberately stops at the JavaScript boundary:

| Boundary | Official standalone | Patched release |
| --- | --- | --- |
| Application payload | Embedded inside a platform-specific Bun executable | Plain `cli.js` |
| Runtime | Bundled into every release artifact | Installed and managed separately |
| Platforms | Separate application-plus-runtime binaries | One auditable JS payload; platform runtime supplied independently |
| Inspection | Extract the Bun module graph first | Diff, search, and debug the shipped file directly |
| Patching | Binary repacking would be required to preserve the standalone shape | Run the patched bundle without repacking |

The patched release still requires a compatible Bun runtime; plain JS does not
mean runtime-free or promise a performance improvement. The benefit is a
smaller, transparent application artifact with an explicit runtime boundary.

## What this does

For each new Claude Code release we want to ship, we:

1. **Extract** the minified `cli.js` (npm tarball) or the embedded JS (Bun
   standalone binary, post-2.1.113).
2. **Align** every top-level declaration in the new bundle to its counterpart
   in `reference/v2.1.88/cli.js`, using AST-shape + literal-set fingerprints
   (identifier names are deliberately ignored — they reminify per release).
3. **Resolve** each aligned declaration's source intent via
   `reference/v2.1.88/cli.js.map` → the embedded `sourcesContent` TS source,
   giving us the original comments, feature flags, and typed identifiers.
4. **Author patches** at the TS level (with rationale references into
   `reference/v2.1.88/sources/`) and emit them as
   `(locator-pattern, replacement)` pairs that apply textually to the new
   minified bundle.
5. **Run** the patched JS directly via Node or Bun — no rebuild required.

## What this is **not**

- Not a redistribution of Claude Code. The repo is private. Reference and
  patched artifacts are for personal audit and use only.
- Not a full deminifier. We do not attempt to mass-recover TS source for
  `v_new`; we only resolve enough context to write small, reviewed patches.
- Not a promise that `reference/` or `reconstructed/` trees are buildable.
  They are evidence corpora. Treat buildable subsets as explicit engineering
  projects with documented gaps.
- Not a Bun-binary repacker. Patched output is plain JS; if the upstream
  release is a Bun binary, we run the patched bundle on a Bun runtime
  installed separately.

## Layout

| Path | Contains |
| --- | --- |
| `reference/v2.1.88/` | Pinned audit baseline: `cli.js`, `cli.js.map`, extracted `sources/` |
| `tools/patch/` | Staging, patch verification, rendering, packaging, and release checks |
| `tools/reconstruct/` | Alignment, lift, and reference/source reconstruction helpers |
| `tools/platform/` | Native Linux/Darwin extracted-JS comparison and canonical bundle merge |
| `tools/test/` | TOML-driven patch tests and PTY/CLI harnesses |
| `tools/lib/` | Shared TOML, release detection, extraction, hashing, and helper code |
| `tools/runtime/` | Repo-owned TypeScript and prompt resources bundled into target module graphs |
| `runtime/` | Repo-owned helpers preloaded beside the patched bundle |
| `patches/` | TOML-described patches with rationale references |
| `docs/rules/` | Strict policies agents must follow |
| `docs/guides/` | Operational how-to for humans |
| `docs/records/` | Frozen audit notes (POC, design decisions) |

## Quick start

```sh
direnv allow                         # loads the Nix devShell
bun install --cwd tools --frozen-lockfile
prek install --overwrite
just aot-verify
```

Versions and patch authoring workflow: see [`docs/guides/Adding-Patches.md`](docs/guides/Adding-Patches.md).
AOT release and installation workflow: see [`docs/guides/Releasing.md`](docs/guides/Releasing.md)
and [`docs/guides/AOT-Linux-Artifact.md`](docs/guides/AOT-Linux-Artifact.md).
Custom picker rows, deduplication, and effort configuration:
[`docs/guides/Custom-Model-Slots.md`](docs/guides/Custom-Model-Slots.md).
Per-process macOS credential isolation: see
[`docs/guides/macOS-Keychain-Isolation.md`](docs/guides/macOS-Keychain-Isolation.md).
Independent WebSearch request model:
[`docs/guides/Web-Search-Model.md`](docs/guides/Web-Search-Model.md).
Account email isolation from model context:
[`docs/guides/Account-Email-Privacy.md`](docs/guides/Account-Email-Privacy.md).
Per-worker history windows, genuine question answers, and advisory delegation checks:
[`docs/guides/Workflow-History.md`](docs/guides/Workflow-History.md).
Zero-MITM BoringSSL egress audit report (GitHub Pages source), bilingual dataset, and structured ledger:
[`docs/index.html`](docs/index.html),
[`docs/data/audit-2.1.358.json`](docs/data/audit-2.1.358.json), and
[`docs/records/2026-12-28-aot-privacy-audit-ledger-2.1.358.json`](docs/records/2026-12-28-aot-privacy-audit-ledger-2.1.358.json).
