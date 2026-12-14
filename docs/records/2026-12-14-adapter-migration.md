# Layer-2 Adapter Migration and Boundary Guard

## Governing Split

*Layer 1 = behavior assertions; Layer 2 = target-sensitive file and symbol resolution.*

| Layer | Location | Owns | Forbidden |
| --- | --- | --- | --- |
| **Layer 1** | `tools/test/*.test.ts` (excluding infra allowlist) | User-visible contracts, fake state/capabilities, oracle callbacks | `staging/.../graph`, `graph.patched` FS reads, `oxc-parser`, `@babel/parser`, `graph-bundle`, `native-symbols`, `patched-function` |
| **Layer 2** | `tools/test/adapters/*.ts` | Staged/patched owner resolution, minified symbol and AST module-export verification (`requireSymbol` / `requireExport`), `new Function` binding wiring, `(feature, platform, role)` diagnostics | Swallowing missing/ambiguous matches or returning untyped minified bags to Layer 1 |

## Adapter Inventory (Target `2.1.332`)

31 platform loads across 16 adapters (`15` dual-platform + `1` `darwin-arm64`-only); `0` broken, `127.74s` total (`just adapter-check 2.1.332`).

| Adapter | Platforms | Layer-1 Consumer(s) | Darwin (ms) | Linux (ms) |
| --- | --- | --- | ---: | ---: |
| `ask-user-question-unlimited` | `darwin-arm64`, `linux-x64` | `ask-user-question-unlimited-patch.test.ts` | 510 | 457 |
| `later-command` | `darwin-arm64`, `linux-x64` | `later-command-patch.test.ts`, `fixtures/later-timezone.ts` | 1,179 | 1,043 |
| `local-prompt-ablation` | `darwin-arm64`, `linux-x64` | `local-prompt-ablation-runtime.test.ts` | 4,743 | 3,882 |
| `macos-keychain` | `darwin-arm64` | `macos-keychain-bundle-runtime.test.ts`, `helpers/keychain-graph-harness.ts` | 2,198 | — |
| `model-effort-capabilities` | `darwin-arm64`, `linux-x64` | `model-effort-capabilities.test.ts` | 12,902 | 11,811 |
| `model-effort-command` | `darwin-arm64`, `linux-x64` | `model-effort-command-runtime.test.ts` | 1,095 | 1,082 |
| `model-effort-session` | `darwin-arm64`, `linux-x64` | `model-effort-session.test.ts` | 186 | 191 |
| `per-model-context-window` | `darwin-arm64`, `linux-x64` | `per-model-context-window-runtime.test.ts` | 288 | 282 |
| `per-model-endpoint` | `darwin-arm64`, `linux-x64` | `per-model-endpoint-runtime.test.ts` | 463 | 434 |
| `resume-1m-model-defaults` | `darwin-arm64`, `linux-x64` | `resume-1m-model-defaults-static.test.ts` | 25 | 18 |
| `statusline-footer-control` | `darwin-arm64`, `linux-x64` | `statusline-hide-builtin-footer-cli.test.ts` | 17,597 | 20,575 |
| `subagent-model-effort` | `darwin-arm64`, `linux-x64` | `subagent-model-effort-runtime.test.ts` | 4,429 | 3,205 |
| `thinking-display` | `darwin-arm64`, `linux-x64` | `thinking-display-patch.test.ts` | 15,044 | 14,527 |
| `thinking-summaries-request` | `darwin-arm64`, `linux-x64` | `thinking-summaries-request.test.ts` | 1,228 | 1,407 |
| `web-search-model` | `darwin-arm64`, `linux-x64` | `web-search-model.test.ts` | 199 | 371 |
| `workflow-history` | `darwin-arm64`, `linux-x64` | `workflow-history-runtime.test.ts`, `helpers/workflow-history-classifier-probe.ts` | 3,517 | 2,845 |

## Shared Graph Cache & Sound Prefiltering

[graph-cache.ts](../../tools/test/adapters/graph-cache.ts) replaces per-test disk scans and double full-graph Babel passes:

- **Single staged read per platform**: `loadStagedGraph` caches `loadGraphBundle` recursively (~3,687 `.js` files, 86 MB/platform), closing `readGraph`'s top-level-only limitation noted in [2026-12-07-adapter-stage.md](2026-12-07-adapter-stage.md).
- **Sound candidate prefiltering**: [patch-prefilter.ts](../../tools/lib/patch-prefilter.ts) checks raw node-slice predicates (`source`, `string`, `strings`, unanchored `source_regex`) against raw file bytes and checks AST-decoded value predicates (`string_literal`, `direct_string_literal`, identifier/property names, comment-tolerant `FunctionDeclaration` headers) against `decodeJsEscapes(text)` so `\xHH`, `\uHHHH`, `\u{...}`, octal, line-continuation, and identity escapes never drop a genuine AST match; any patch without a safe filter falls back to the full graph.
  Both `graph-cache.ts` and `verify-rendered-symbols.ts` share this prefilter so `just symbol-verify` finishes across both platforms in ~46s under the `12G` memory guard.
- **Single-pass ESM Babel parse**: `parseProgram` in [ast-transform-patches.ts](../../tools/lib/ast-transform-patches.ts) tries `sourceType: "module"` first when top-level `import`/`export` syntax is present, and `patchFeatureGraph` collects native AST anchors inside `applyPatchEntriesToGraphBundle` with batch-level final validation.
- **Outcome**: `model-effort-session` dropped from ~54,000 ms/platform to ~190 ms/platform; all 31 loads finish in ~128s (matching the previous 4-load wall time).

## Enforcement Gates

- **Static Layer-1 guard**: [test-layer-boundary.ts](../../tools/lib/test-layer-boundary.ts) + [adapter-boundary.test.ts](../../tools/test/adapter-boundary.test.ts) parse every non-exempt `tools/test/**/*.ts` file with `oxc-parser` and fail `just tool-test` on forbidden imports or direct `staging/.../graph` / `graph.patched` path lookups.
- **Synthetic-fixture carve-out**: `custom-model-picker.test.ts` and `statusline-permission-mode.test.ts` test AST transforms on repo-owned fixture strings without reading native graphs and remain valid Layer-1 tests.
- **CI & bump lane**: `just adapter-check "$TARGET_VERSION"` runs in `.github/workflows/ci.yml` (`linux-release-audit`, ahead of `just symbol-verify`) and as the `adapter-check` step in `tools/patch/prepare-target-bump.ts` (ahead of `tool-tests`).
