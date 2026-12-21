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
- [x] Extend `bun test tools/test/aot/privacy.test.ts` and Tier-1 controls to close remaining non-analytics surfaces and host-owned workers under the [ADR-0014 Two-Tier AOT amendment](../decisions/0014-enforce-privacy-outside-functional-mods.md#aot-two-tier-amendment-2026-12-20) before admitting host privacy.
  Silent receivers alone cannot pass this gate.
  Under Decision A, `tools/patch/aot-linux.ts` now records 220 `aotEdits` (55 non-privacy edits including the seven thinking-display edits, 12 Tier-2 structural choke-point and shared feature-helper edits, 72 baseline Tier-1 strict pre-construction edits, and 81 added Tier-1 telemetry, profiler, trace-propagation, exporter, spool/replay, and error-reporting surface edits), retiring 387 brittle per-caller `tengu_*` edits while guarding `0x8e68732` (sync wrapper), `0x8e6880a` (pending enqueue), `0x8f5cc94` (`attachAnalyticsSink`), `0x8f5cde2`/`0x8f5ce00` (async wrapper), `0x9586390`/`0x95863ba` (OTel recorder wrapper/body), `0x8efba84`/`0x8fa9814` (OTel `BatchLogRecordProcessor` constructor/enqueue), shared feature helpers `6556`/`6553`/`6557`, and the expanded `runtime/aot/anti-trace.js` environment locks including `CLAUDE_CODE_FRAME_TIMING_*`, profiler, trace, and Datadog keys.
  All 72 baseline Tier-1 pre-construction edits remain intact, and paired GDB controls prove zero pending-queue pushes, zero sink attachments, zero inline or async sink dispatches, zero OTel enqueues, zero spool files, and zero telemetry network traffic on patched while positively witnessing `AOT-T2` choke-point entries across sync, async, inline-queue, interactive PTY, `@mention`, refusal, and MCP config flows.
  The [81 Tier-1 surface edits](../records/2026-12-20-aot-tier1-surfaces.md) close OTel `claude_code.*` metric/span/providers, local profilers, outbound trace propagation, console/Prometheus/BigQuery/Datadog exporters, `1p_failed_events.` spool/replay, and error-reporting dispatchers with paired GDB, wire, file, and PTY controls.
  The [local recorder closures](../records/2026-12-20-aot-local-tier1-recorders.md), [local survey closures](../records/2026-12-20-aot-local-tier1-surveys.md), and [exporter and trace closures](../records/2026-12-20-aot-local-tier1-exporters-trace.md) add paired GDB/PTY/wire tests for 11 previously static recorder/span sites, 11 of 17 feedback-survey sites (six remain offline-blocked with static byte proofs), Datadog/BigQuery downstream export, and first-party `traceparent` synthesis; the `managed_settings_resolved` caller skip was corrected to the epilogue at `0xde46bcd` after its fixture exposed a patched `SIGSEGV`.
  The [worker entrypoint audit](../records/2026-12-20-aot-worker-entrypoints.md) and `tools/test/aot/worker-entrypoints.test.ts` pair stock and patched runs across daemon workers, spare/preload claims, PTY/native-host/Chrome MCP, session-tunnel, attach-serve, storageV5, and pre-analytics CLI fast-paths; blocked live bridge/relay/voice-call-helper paths require explicit maintainer disposition.
  The maintainer recorded the remaining boundary acknowledgements and worker/live-path dispositions on 2026-12-21 in the [AOT release admission record](../records/2026-12-21-aot-release-admission.md) (decision manifest SHA-256 `5a96edd566e010f98d7465fa63065f4ab0f959f21fa324ad3a8e21cea2f9ded5`), so the bound 2.1.347 artifact carried `releaseEligible: true`.
  On the subsequent `aot-347-arch-cleanup` branch, [architecture cleanup](../records/2026-12-21-aot-arch-cleanup.md) replaces the legacy manifest/builder layout and derives `releaseEligible` from `patch-obligations`; the derived value is currently `false` while 13 platform obligations await implementation or maintainer acknowledgement (16 TUI-only obligations plus 5 later-command/workflow-history obligations were retired by the maintainer on 2026-12-21, 7 equivalence decisions were recorded, 5 TUI-only/Ultracode Opus 4.6 max partial losses were acknowledged, and the two anti-trace prompt-privacy obligations were ported).
- [x] Run `bun test tools/test/aot/mods.test.ts` to compare prompt composition, every Read result row and the `/later` suggestion surface in a PTY against stock.
- [x] Run `bun test tools/test/aot-obligations.test.ts` to check the complete [proposal ledger](../research/2026-12-16-aot-obligations.tsv) against the legacy obligations.
  Reserve equivalence and retirement decisions for the maintainer.
- [x] Run `just check` and `just typecheck` with the AOT recipes and Biome enabled.
- [x] Follow the [Linux guide](../guides/AOT-Linux.md) from stock through `just aot-test` and check the [format rule](../rules/AOT-Patches.md) against the generated package.

## Linux acceptance evidence

The strict producer matrix passed all ten cases on Linux x64 with Bun 1.4.5.
The 114 AOT tests across 220 `aotEdits` and 14 patches include strict Tier-1 producer controls, paired Tier-1 surface controls, Tier-2 structural choke-point and queue isolation controls across sync/async/inline/TUI/MCP/refusal/worker lifecycles, rendered PTY interactions including native thinking display, paired local recorder/survey/exporter/trace closures, and rejection of reverted Tier-1 (`user_prompt`) and Tier-2 (`analytics.pending_enqueue`) edits.
Paired worker-entrypoint runs in `worker-entrypoints.test.ts` cover daemon heartbeat/SIGTERM and remote-control gates, bg-spare/preload claims, bg-pty-host framing, chrome-native-host and claude-in-chrome-mcp traffic, session-tunnel/attach-serve gates, storageV5 hover-rest, and pre-analytics CLI fast-paths; blocked live bridge/relay/voice-call-helper paths are recorded in the [worker audit](../records/2026-12-20-aot-worker-entrypoints.md).
Paired Tier-1 surface runs in `tier1-surfaces.test.ts` cover 16 `claude_code.*` metric/span literals and provider/reader/processor constructors, local startup/Perfetto/diagnostics/GC/CPU/frame-timing/query profilers, inbound/outbound `traceparent`/`tracestate`/`baggage` propagation across API/HTTP MCP/Bash, console and Prometheus exporters, BigQuery/Datadog gates, `1p_failed_events.` spool write/startup replay, and error-reporting dispatchers.
Paired local closure runs in `tier1-recorder-closures.test.ts` cover skill activation, compaction recorder and span, plugin installation, plugin hook metrics, managed-settings resolution, `--brief` assistant response, interactive tool approval, safety event, side-query plugin-hook recorder, and host OTLP event router; `tier1-survey-closures.test.ts` covers 11 of 17 feedback-survey sites (one GDB-forced, six offline-blocked with static byte proofs); `tier1-exporter-trace-closures.test.ts` covers Datadog HTTP intake, BigQuery metrics export, and first-party `traceparent` synthesis via loopback TLS/wire capture.
The separate six-test BUNAOT01 seam-finder suite resolves 42/42 Tier-1/Tier-2 seams (10 Tier-2, 32 Tier-1) with 0 ambiguous and 0 missing and passes 31/31 oracle checks on the pinned stock ELF.
The packaging suite checks fail-closed admission for false/non-boolean receipts, deterministic experimental archives, non-experimental release-eligible packaging, manifest hashes and drift rejection.
Paired history runs cover subagent `toolUseResult` preservation and REPL transcript preservation across stock and patched binaries.
Paired PTY runs cover text, image, notebook, parts and PDF Read rows with native grouping, narrow wrapping and Ctrl+O expansion plus one `/later` suggestion row.
Paired native-tools runs cover standard and extended `AskUserQuestion` schema and description controls, a six-question PTY submission, channel feature and provider admission gates, and the `AskUserQuestion` `tool.offer` override.
Paired picker and effort runs cover Ultracode max fallback, custom-slot capabilities and slot 2..10 picker/validation/default-effort behavior, synthetic OAuth Fable picker rows, and per-model slider/echo/JSON state.
Paired statusline runs cover flat `permission_mode`/`effort_level` JSON fields, nullish command-length guards and stock rejection controls.
Paired interrupt runs cover Escape handoff and Ctrl+C cancel-only behavior across stock and patched binaries.
Paired routing and context runs cover per-model endpoint/credentials, context-window fallback, resume 1m headers, custom-endpoint thinking normalization, WebSearch model selection, local prompt-ablation admission and account email context omission.
The clean offline rebuild matched the packaged receipt.
The executable SHA-256 was `b325c1022cab4221a343d117892c666447baa72335d6969f40a5e86b85925d57`.
The admitted receipt SHA-256 was `b0e338a0f01834960855f142d719b6d24199d565c9d8901c82d688b981d16d6e`; the pre-admission receipt SHA-256 was `e172604e63ad704c5493279f79e8ca8e835f0fc360ee93a618d90eccb3900e3e`.
The [maintainer admission record](../records/2026-12-21-aot-release-admission.md) binds the acknowledged boundaries and decision manifest.
The [new controls](../guides/AOT-Linux.md#interpret-privacy-results) now exercise startup replay and shutdown flush separately.
Release admission is recorded for the bound 2.1.347 hashes above; future bumps reset `releaseEligible` to false until fresh maintainer admission.
