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
  Remove argument construction at the [remaining live callers](../records/2026-12-17-aot-analytics-open.tsv) and resolve other direct and computed paths.
  Prove the 179 inline pending paths and remaining 51 async caller candidates cannot construct, enqueue or dispatch records.
  Cover the remaining recorder sites, independent exporters, authentication transitions and worker mappings listed in the native audit.
- [x] Run `bun test tools/test/aot/mods.test.ts` to compare prompt composition, every Read result row and the `/later` suggestion surface in a PTY against stock.
- [x] Run `bun test tools/test/aot-obligations.test.ts` to check the complete [proposal ledger](../research/2026-12-16-aot-obligations.tsv) against the legacy obligations.
  Reserve equivalence and retirement decisions for the maintainer.
- [x] Run `just check` and `just typecheck` with the AOT recipes and Biome enabled.
- [x] Follow the [Linux guide](../guides/AOT-Linux.md) from stock through `just aot-test` and check the [format rule](../rules/AOT-Patches.md) against the generated package.

## Linux acceptance evidence

The strict producer matrix passed all ten cases on Linux x64 with Bun 1.4.5.
The 60 AOT tests include strict producer controls, analytics lifecycle checks, rendered PTY interactions and rejection of a reverted producer edit.
Paired PTY runs cover text, image, notebook, parts and PDF Read rows with native grouping, narrow wrapping and Ctrl+O expansion plus one `/later` suggestion row.
Paired native-tools runs cover standard and extended `AskUserQuestion` schema and description controls, a six-question PTY submission, channel feature and provider admission gates, and the `AskUserQuestion` `tool.offer` override.
Paired picker and effort runs cover Ultracode max fallback, custom-slot capabilities and synthetic OAuth Fable picker rows.
Paired interrupt runs cover Escape handoff and Ctrl+C cancel-only behavior across stock and patched binaries.
Paired routing and context runs cover per-model endpoint/credentials, context-window fallback, resume 1m headers, custom-endpoint thinking normalization, WebSearch model selection, local prompt-ablation admission and account email context omission.
The clean offline rebuild matched the packaged receipt.
The executable SHA-256 was `0aa5d838b1ae0790b38389d01141de8f490dff7a51c2ee6156beab8585328b9c`.
The receipt SHA-256 was `0a7e731888d9d3705e05bf61e57c8dad886724f466688fb71a77abb571472e28`.
The [new controls](../guides/AOT-Linux.md#interpret-privacy-results) now exercise startup replay and shutdown flush separately.
Keep release admission blocked.
