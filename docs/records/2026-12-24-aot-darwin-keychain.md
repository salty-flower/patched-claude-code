# Darwin arm64 AOT explicit macOS Keychain obligations and pre-admission audit

## Governing boundary

`explicit-macos-keychain` is an [ADR-0014](../decisions/0014-enforce-privacy-outside-functional-mods.md) host-authority family (`requiredPlatforms: ["darwin-arm64"]`) because credential prefetch, OAuth storage initialization, and legacy `/login` API-key reads run before any functional Mod hook can load.
Under [ADR-0007](../decisions/0007-limit-agent-authority-to-proposals.md), this record proposes the `2.1.347` `darwin-arm64` realizations, documents the `SessionStore` upstream-equivalence proof, and records exact pre-admission digests without signing sole-maintainer equivalence, partial-loss, or release-admission acknowledgements.

## Target and pre-admission artifact digests

| Artifact | Value |
| --- | --- |
| Target version / platform | `2.1.347` / `darwin-arm64` (`macho64-arm64`, `BUNAOT01` at `0x3eac000`, `imageForm = 1`) |
| Stock Mach-O SHA-256 | `5dc9dac5dede526b8c9fc7b8cceebc3c8b731f0bf705ba59b569897412894e57` |
| Probe Mach-O SHA-256 | `cdd7a0680b0919318659bab047a667e7fa2021aeea6269251488a4813a4ce8d9` |
| Pre-admission patched Mach-O SHA-256 | `360286640e1bbddea45022d86e589e512c4d3dbcd6adb32c03f15e6cc56a6da9` |
| Composed Darwin preload SHA-256 (`anti-trace.js` + `macos-keychain.js`) | `da7bb15ab02219fa873c95e1e17d3bb5e62f41154f545ee19d5bf98fdebf3d4f` |
| Pre-admission `receipt.json` SHA-256 | `8558863e372f7530868516989bf06542c665a3fc2e6241bd5c714c8b78b97470` |
| Native edit inventory | `15` edit groups, `250` total `aotEdits` (`237` shared privacy/functional + `13` `explicit-macos-keychain`), `14` manifest features |
| Linux x64 preservation | [anti-trace.js](../../runtime/aot/anti-trace.js), [manifest.toml](../../runtime/aot/manifest.toml), and [linux-x64.json](../../aot/targets/2.1.347/linux-x64.json) unchanged; Linux admitted SHA-256 `852fe243cdc719ad42478b423999482747d0de769f390658c3af352e0d7ef4e2` preserved bit-for-bit |

## Preload bridge and AArch64 native realization

- **Embedded preload bridge**: [macos-keychain.js](../../runtime/aot/macos-keychain.js) is appended onto `anti-trace.js` exclusively via `preload.appendSourceFiles` in [darwin-arm64.json](../../aot/targets/2.1.347/darwin-arm64.json) and hashed into `receipt.hashes["anti-trace.js"]`.
  - Validates `CLAUDE_CODE_KEYCHAIN_PATH` (absolute POSIX path, no NUL/CR/LF, `show-keychain-info` preflight) at preload startup.
  - Passes all secret payloads via `/usr/bin/security -i` standard input (`4032`-byte line limit), never process arguments.
  - Serializes concurrent cross-process `mutate()` calls via atomic `.storage-write.lock` directory locking (`15s` stale recovery) and `AsyncLocalStorage` re-entrancy.
- **Pure-native fail-closed guard**: `kc_get_mode_and_bridge_raw` inside `explicit_macos_keychain.cave` (`fileOffset 0x11740a00..0x117418fc`, `3836` bytes in verified stock-zero `__BUN_CODE` padding) inspects `process.env.CLAUDE_CODE_KEYCHAIN_PATH` and `globalThis[Symbol.for("patched-claude-code.macos-keychain.v1")]` directly in AArch64 while establishing a 48-byte JSC Native `CallFrame` header (`CodeBlock* = 0`, `ReturnPC` bound to each hooked body's registered `BUNAOT01` call site) so JSC GC and stack walkers traverse cave frames safely.
  - Any explicit Keychain invocation without the preload bridge rejects/throws `CLAUDE_CODE_KEYCHAIN_PATH requires the packaged claude-patched launcher; refusing to use the default Keychain without its preload bridge.` before default-Keychain or plaintext fallback paths can execute.

## Census of all 14 `explicit-macos-keychain` obligations on `2.1.347` Darwin arm64

| Invariant ID | `2.1.347` Darwin seam (`body#` / `fn` / VA) | AOT edit(s) / disposition | Verification |
| --- | --- | --- | --- |
| `explicit-macos-keychain-require-preload-at-entrypoint` | Historical pre-`2.1.246` entrypoint call | `retired` (part of acknowledged `2.1.301` batch) | Ledger batch digest `b981016e...` |
| `explicit-macos-keychain-entrypoint-guard` | `body#4` (`fn=473908`, `0x10c2c9244`) `cli_entry` | `ported`: `explicit_macos_keychain.entrypoint_guard`, `explicit_macos_keychain.cave` | Unpreloaded Mach-O control + missing/relative Keychain startup tests |
| `explicit-macos-keychain-disable-default-prefetch` | `body#2060` (`fn=20784`, `0x10c34d28c`) `startKeychainPrefetch` | `ported`: `explicit_macos_keychain.disable_default_prefetch`, `explicit_macos_keychain.cave` | `PATH` `security` shim: stock spawns default-Keychain lookups; patched spawns `0` under explicit or materialized mode |
| `explicit-macos-keychain-storage-bridge` | `body#71582` (`fn=20819`, `0x10f3e2b28`) `getSecureStorage` | `ported`: `explicit_macos_keychain.storage_bridge`, `explicit_macos_keychain.cave` | Isolated OAuth read/write/delete, explicit > materialized precedence, cross-process concurrent `mutate()` |
| `explicit-macos-keychain-legacy-api-key-sync-read` | `body#13688` (`fn=30614`, `0x10cbf86f4`) | `ported`: `explicit_macos_keychain.legacy_api_key_sync_read`, `explicit_macos_keychain.cave` | Sync `/login managed key` lookup, `--bare` and `CLAUDE_CODE_PROVIDER_MANAGED_BY_HOST=1` guards, materialized `null` |
| `explicit-macos-keychain-legacy-api-key-async-read` | `body#78687` (`fn=477391`, `0x10f6f8d28`) | `ported`: `explicit_macos_keychain.legacy_api_key_async_read`, `explicit_macos_keychain.cave` | Async `/login managed key` lookup and `-p` `x-api-key` dispatch without default-Keychain fallback |
| `explicit-macos-keychain-legacy-api-key-write` | `body#78015` (`fn=477204`, `0x10f6a1b28`) | `ported`: `explicit_macos_keychain.legacy_api_key_write`, `explicit_macos_keychain.cave` | Native writer stores strictly in selected Keychain via `security -i`, preserves config approval bookkeeping, refuses materialized writes |
| `explicit-macos-keychain-legacy-api-key-delete` | `body#78077` (`fn=477214`, `0x10f6a6240`) | `ported`: `explicit_macos_keychain.legacy_api_key_delete`, `explicit_macos_keychain.cave` | Deletes strictly from selected Keychain while preserving default-Keychain sentinel; refuses materialized deletion |
| `explicit-macos-keychain-propagate-legacy-delete-failures` | `body#78662` (`fn=477380`, `0x10f6f5400`) `catch` pad | `ported`: `explicit_macos_keychain.propagate_legacy_delete_failures`, `explicit_macos_keychain.cave` | Removed/inaccessible Keychain and materialized mode reject `auth logout` / outer wrapper instead of swallowing |
| `explicit-macos-keychain-doctor-probe` | `body#141333` (`fn=486002`, `0x11130aa7c`) | `ported`: `explicit_macos_keychain.doctor_probe`, `explicit_macos_keychain.cave` | Writes and deletes `Claude Code-doctor-probe` strictly in selected Keychain; returns unavailable diagnostic in materialized mode |
| `explicit-macos-keychain-propagate-write-failures` | `body#77494` (`fn=477105`, `0x10f676814`) `oauthSaver` `catch` pad | `ported`: `explicit_macos_keychain.propagate_write_failures`, `explicit_macos_keychain.cave` | Removed Keychain rejects `oauthSaver` with explicit-Keychain error and writes no `.credentials.json` fallback |
| `explicit-macos-keychain-plugin-eval` | `body#290617` (`fn=503556`, `0x115d4ffa0`, `0x115d50138`) | `ported`: `explicit_macos_keychain.plugin_eval_guard_1`, `explicit_macos_keychain.plugin_eval_guard_2`, `explicit_macos_keychain.cave` | Real `claude plugin eval` resolves selected-Keychain OAuth despite caller `ANTHROPIC_API_KEY` / `ANTHROPIC_AUTH_TOKEN` and `.credentials.json` |
| `explicit-macos-keychain-plugin-eval-child` | `body#290617` + `body#290607` (`fn=503553`, `stdio[3]` descriptor handoff) | `ported`: `explicit_macos_keychain.plugin_eval_guard_1`, `explicit_macos_keychain.plugin_eval_guard_2`, `explicit_macos_keychain.cave` | Child runs in clean sandbox via `CLAUDE_CODE_OAUTH_TOKEN_FILE_DESCRIPTOR=3` without inheriting caller env tokens or querying default Keychain |
| `explicit-macos-keychain-session-store-resume` | `body#228040` (`fn=205351`, `0x113d2383c`) -> `body#228072` (`fn=205404`, `0x113d27fa8`) | `knownBlocker` (`awaiting_equivalence_acknowledgement`) | Candidate `upstream_equivalent`: `2.1.337` `SessionStore` temp-dir credential copier removed upstream; `--resume` verified on real macOS |

## Forensic proof for `explicit-macos-keychain-session-store-resume` candidate equivalence

- **Historical `2.1.337` defect**: SDK `query()` branched on `(s?.resume || s?.continue) && s?.sessionStore` into `mr()` -> `ar()`, creating `claude-resume-${uuid}/.claude`, reading caller `.credentials.json`, and invoking `security find-generic-password` against the default Keychain without a keychain path.
- **Upstream `2.1.347` removal**: full-image string and call-graph census across `staging/2.1.347/platform-merge/darwin-arm64/claude` confirms zero occurrences of `"SessionStore.load() timed out"`, `"listSubkeys"`, or the `claude-resume-` temp-credential copier.
  - `body#228040` (`fn=205351`, `0x113d2383c`) dispatches directly to `body#228072` (`fn=205404`, `0x113d27fa8`), running in the caller's `CLAUDE_CONFIG_DIR` while inheriting `CLAUDE_CODE_KEYCHAIN_PATH` and resolving credentials exclusively through patched `getSecureStorage()` (`body#71582`).
- **Runtime witness**: [aot-darwin-keychain.test.ts](../../tools/test/aot-darwin-keychain.test.ts) executes paired `-p` session creation followed by `--resume <sessionId>` with conflicting `.credentials.json` and default-Keychain sentinels, confirming `Bearer` authentication from the selected Keychain and zero default-Keychain accesses.

## Remaining sole-maintainer admission gates (ADR-0007)

`deriveAotAdmission` on `dist/aot/2.1.347/darwin-arm64/receipt.json` binds `250/250` Darwin `aotEdits` and `14/14` manifest features with zero unmapped binary edits and zero missing realizations, and keeps `releaseEligible: false` pending sole-maintainer sign-off on:

1. `explicit-macos-keychain/explicit-macos-keychain-session-store-resume` `upstream_equivalent` decision acknowledgement.
2. `darwin-arm64` `platformAcknowledgements` for the `17` partial-loss / Mod-assisted `ported` obligations, `agent-memory-discovery/agents-md-native-hook-load` equivalence, and `22` Paseo-scoped TUI/history/classifier retirements currently acknowledged for `linux-x64` only.
3. A hash-bound `docs/records/<date>-aot-darwin-release-admission.json` record bound under `aotAdmissionRecords["darwin-arm64"]` in [2.1.347.json](../../patch-obligations/versions/2.1.347.json).
