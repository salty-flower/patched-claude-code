# Build Claude Code 2.1.347 AOT patches

## Linux x64 experiment and release boundary

The 88 Linux `native-required` obligation rows are assigned in the [native workstream plan](2026-12-17-aot-native-implementation.md).

Keep the embedded runtime because public Bun rejects this image.
Build from the pinned stock ELF with repository sources only.
Keep 2.1.337 as the JS release target.
Darwin arm64 is unsupported.
Block release while any [host privacy requirement](../decisions/0014-enforce-privacy-outside-functional-mods.md) lacks evidence.

## Executable acceptance gates

- [x] Run `just aot-probe` to reproduce the original marker artifact byte for byte and verify one marker before the version.
- [x] Run `just aot-build` and `just aot-verify` to rebuild the packaged artifact, reject drift and check each source reference and application exactly once.
- [x] Run `just aot-smoke` to compare stock and patched startup and reject invalid inputs.
- [x] Run `bun test tools/test/aot/privacy.test.ts` with positive stock OTLP controls and a working model stub across missing, disabled and failing Mods.
- [x] Run `just aot-producer-check` and prevent the [observed callers](../records/2026-12-16-aot-producers.md) from constructing events.
- [x] Run `bun test tools/test/aot/replay.test.ts` to check a matching prior batch against an unmatched batch and the patched process.
- [x] Run `bun test tools/test/aot/telemetry-lifecycle.test.ts` to check buffered stock records, EOF flush and Bash trace propagation.
- [x] Require [native recorder and queue controls](../records/2026-12-17-aot-native-privacy.md) on the paired Linux fixtures, including the background PTY child.
- [x] Pair the [52 analytics callers](../records/2026-12-17-aot-analytics-callers.md) with live builder and wrapper controls and map all 181 pending queue calls.
- [ ] Extend `bun test tools/test/aot/privacy.test.ts` to prove internal producer and queue suppression across all host-owned workers before admitting host privacy.
  Silent receivers alone cannot pass this gate.
  The [23 follow-up wrapper callers](../records/2026-12-17-aot-analytics-open.tsv), seven local async callers, five inline `6538` pending-queue paths and six additional recorder/body sites now have pre-construction edits and paired controls, but unexercised wrapper callers (including interactive TUI startup sites) and computed closure `8ae81f9` remain open.
  Prove the remaining 173 inline pending paths and remaining 44 async caller candidates cannot construct, enqueue or dispatch records.
  Cover the remaining 32 recorder sites, non-logout authentication transitions, independent exporters and worker mappings listed in the native audit.
- [x] Run `bun test tools/test/aot/mods.test.ts` to compare prompt composition, every Read result row and the `/later` suggestion surface in a PTY against stock.
- [x] Run `bun test tools/test/aot-obligations.test.ts` to check the complete [proposal ledger](../research/2026-12-16-aot-obligations.tsv) against the legacy obligations.
  Reserve equivalence and retirement decisions for the maintainer.
- [x] Run `just check` and `just typecheck` with the AOT recipes and Biome enabled.
- [x] Follow the [Linux guide](../guides/AOT-Linux.md) from stock through `just aot-test` and check the [format rule](../rules/AOT-Patches.md) against the generated package.

## Linux acceptance evidence

The strict producer matrix passed all ten cases on Linux x64 with Bun 1.4.5.
The 76 AOT tests across 190 `aotEdits` and 14 patches include strict producer controls, open-caller/async/inline-queue/direct-recorder lifecycle checks, rendered PTY interactions and rejection of a reverted producer edit.
The packaging suite checks fail-closed admission while `releaseEligible` is false, deterministic experimental archives, manifest hashes and drift rejection.
Paired history runs cover subagent `toolUseResult` preservation and REPL transcript preservation across stock and patched binaries.
Paired PTY runs cover text, image, notebook, parts and PDF Read rows with native grouping, narrow wrapping and Ctrl+O expansion plus one `/later` suggestion row.
Paired native-tools runs cover standard and extended `AskUserQuestion` schema and description controls, a six-question PTY submission, channel feature and provider admission gates, and the `AskUserQuestion` `tool.offer` override.
Paired picker and effort runs cover Ultracode max fallback, custom-slot capabilities and slot 2..10 picker/validation/default-effort behavior, synthetic OAuth Fable picker rows, and per-model slider/echo/JSON state.
Paired statusline runs cover flat `permission_mode`/`effort_level` JSON fields, nullish command-length guards and stock rejection controls.
Paired interrupt runs cover Escape handoff and Ctrl+C cancel-only behavior across stock and patched binaries.
Paired routing and context runs cover per-model endpoint/credentials, context-window fallback, resume 1m headers, custom-endpoint thinking normalization, WebSearch model selection, local prompt-ablation admission and account email context omission.
The clean offline rebuild matched the packaged receipt.
The executable SHA-256 was `ba4589203540a99175f3324ad89828e1fde4e817585cc5d3186b70ac7e22faad`.
The receipt SHA-256 was `b9db4029df17cd6c64b870608cc96d0eb9b9ab76d6e0da6f9efac40632c015ab`.
The [new controls](../guides/AOT-Linux.md#interpret-privacy-results) now exercise startup replay and shutdown flush separately.
Keep release admission blocked.
