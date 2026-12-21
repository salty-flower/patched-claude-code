# AOT architecture cleanup on 2.1.347

## Scope and outcome

This branch starts from the admitted Linux x64 2.1.347 `main` history and removes one-off scaffolding, separates the builder engine from target data, replaces the pseudo-legacy Mod declaration, and derives release eligibility from patch obligations.
The cleanup preserves the executable bytes (`b325c1022cab4221a343d117892c666447baa72335d6969f40a5e86b85925d57`) and all 220 edit records, while changing the normalized receipt shape and therefore the receipt digest (`859a9ce3c4256a44f34a7273ec50a43971103bff08274cb08016e83db1de02e8` after eligibility wiring).
The historical [2026-12-21 admission record](2026-12-21-aot-release-admission.md) and its JSON remain unchanged; the post-cleanup receipt is not the admitted receipt.

## Removed one-off scaffolding

Deleted the `2.1.347`-specific investigation scripts that are not part of the maintained AOT toolchain: `aot-split-view.c`, `check-aot-sharing.nu`, `compare-aot-runtime.ts`, `compare-aot-bindings.ts`, `check-aot-baseline.ts`, `aot-census.ts`, `aot-seams.ts`, `aot-analytics-audit.ts`, `aot-relocate-edits.ts`, `aot/relocate.ts`, and `tools/test/aot-relocate-edits.test.ts`.
Current guides and `justfile` use seam evidence plus disassembly for re-anchoring; frozen research/records retain their historical findings.

## Engine/lockfile split and formal manifest

- Builder engine: `tools/patch/aot-linux.ts` is a 12-line compatibility/CLI entrypoint; `tools/patch/aot/{target,blob,elf,engine,bytes}.ts` contain target validation, container-agnostic `BUNAOT01` handling, the `elf64-x86_64` backend, and artifact orchestration.
- Target lockfile: `aot/targets/2.1.347/linux-x64.json` stores target metadata and (after the later prompt-privacy work) 14 edit groups (223 edits); `releaseEligible` is no longer data in the lockfile.
- Mod/preload contract: `runtime/aot/manifest.toml` declares the 14 features with `kind`, `file`, subscribed `events`, optional `rationale_ref`, and registry-backed `obligation_ids`; legacy `runtime/aot/patches.toml`, `locator_pattern`, `expected_matches`, and `patches/*.toml` coupling are removed.
- Admission: `patch-obligations/versions/2.1.347.json` records 124 decisions and 45 known blockers at cleanup time (after the maintainer retired 16 TUI-only obligations, 5 later-command/workflow-history obligations, recorded 7 equivalence decisions, acknowledged 5 TUI-only/Ultracode Opus 4.6 max partial losses, and ported the two anti-trace prompt-privacy obligations on 2026-12-21: 155 decisions and 14 known blockers) covering all 169 registry obligations; `tools/patch/aot-admission.ts` derives `releaseEligible` fail-closed from the ledger, manifest, receipt facts, and the hash-bound maintainer admission JSON.

## Derived admission state

`tools/patch/aot-admission.ts` at cleanup time reported `releaseEligible: false` for Linux x64 2.1.347: 107 of 155 platform obligations were satisfied, 14 obligations were Darwin-only out of scope, and 48 were blocked; after the maintainer retired 16 TUI-only obligations, 5 later-command/workflow-history obligations, recorded 7 equivalence decisions, acknowledged 5 TUI-only/Ultracode Opus 4.6 max partial losses, and ported the two anti-trace prompt-privacy obligations on 2026-12-21, the report is 142 of 155 satisfied, 14 out of scope, and 13 blocked (1 missing disposition and 12 unacknowledged partial losses).
Blocker categories from the report: 32 missing platform dispositions (known blockers such as statusline footer-hide set, live thinking stream, workflow-history, auto-mode fallback, anti-trace native sites, later submit hook, custom-slot applied effort, and equivalence candidates), 16 unacknowledged partial-loss realizations, and 2 ADR-0014 host-authority obligations realized only by Mod hooks.
These decisions remain field-by-field maintainer policy questions under ADR-0007; no approvals were fabricated.

## Verification

`just aot-test` covers 122 AOT tests (5 smoke, 65 strict/producer/obligations/lockfile, 29 lifecycle/worker/surface, 19 local closure, 4 package), `bun run --cwd tools typecheck` passed, and Biome reported no findings across 47 checked AOT/tool files (including `tools/patch/aot` and the lockfile tests); `just aot-admission --report-only` now reproduces the 142/155 satisfied and 13 blocked report above after the TUI, later-command, workflow-history retirements, equivalence decisions, TUI/Ultracode partial-loss acknowledgements, and anti-trace prompt-privacy ports.
CI changed-path routing includes `aot/*` so target-lockfile edits trigger the full AOT check.
GDB witness and probe addresses resolve through `aot/targets/<version>/<platform>.gdb-symbols.json`; tests assert symbolic offsets rather than bare target hex.

## Remaining follow-up

- Resolve or explicitly acknowledge the remaining 13 obligation blockers (or narrow the release scope) before derived `releaseEligible` can return to true.
