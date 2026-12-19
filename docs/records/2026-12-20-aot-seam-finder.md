# Linux x64 BUNAOT01 Privacy Seam-Finder (2.1.347)

## Purpose and scope

[aot-seam-finder.ts](../../tools/debug/aot-seam-finder.ts) is a deterministic, read-only seam locator for Linux x64 `BUNAOT01` executables.
It implements the target-bump automation stage recommended in [the ADR-0014 architecture review](../research/2026-12-20-adr14-architecture-review.md#seam-finder-automation-for-target-bumps) under the [ADR-0014 AOT Two-Tier amendment](../decisions/0014-enforce-privacy-outside-functional-mods.md#aot-two-tier-amendment-2026-12-20).

The tool never executes target code and never mutates the input ELF.
It rediscovers all Tier-2 structural choke points and Tier-1 sensitive telemetry surfaces strictly from ELF/trailer metadata, `BUNAOT01` image tables, dynamically discovered runtime stubs, disassembly byte signatures, and direct call graphs.
No 2.1.347 offset is used during discovery; the optional `--validate-oracle 2.1.347` flag cross-checks discovered results against known 2.1.347 anchors after discovery completes.

## CLI usage

### Verify the pinned 2.1.347 stock ELF

```sh
bun tools/debug/aot-seam-finder.ts \
  --validate-oracle 2.1.347 \
  --output staging/aot-seam-manifest.json \
  --summary
```

By default the tool pins the official 2.1.347 SHA-256 (`4e4eea994ca6eb684ac161b897e1871aa286d900b57cd7a0a813c96cdc394fb9`) and `stock` image stamp/identity, failing closed (exit code `1`) on any hash mismatch or malformed ELF/`.bun`/trailer/`BUNAOT01` structure.
If any seam is `missing` or `ambiguous`, the CLI exits with code `2`.

### Scan a new upstream BUNAOT01 target release

```sh
bun tools/debug/aot-seam-finder.ts \
  --expected-sha256 <official-manifest-sha256> \
  --output staging/<version>/aot-seam-manifest.json \
  --summary \
  /path/to/staging/<version>/linux-x64/claude
```

Passing `--expected-sha256 <hex>` enforces the new release's SHA-256 while switching `parseImage` to `profile: "any"` so new compiler stamps and identities are accepted without relaxing ELF64, `.bun`, standalone trailer, or format-6 `BUNAOT01` structural validation.
Add `--allow-unresolved` only when inspecting missing or ambiguous seams during target-bump triage; leave it off in automated checks so unresolved seams fail closed.

## Dynamic discovery pipeline

The locator consists of three read-only modules under `tools/debug/aot/`:

- [elf-preload.ts](../../tools/debug/aot/elf-preload.ts) locates the unique `.bun` ELF section, verifies `PT_LOAD` and `PT_BUN_AOT` mappings, parses the `"\n---- Bun! ----\n"` standalone trailer and 32-byte `Offsets` block, checks `compileExecArgv` for pre-existing `--preload` arguments, and records the `BUNAOT01` header flag offsets (`+0x59` `no_compile_function_source` and `+0x5c` `compile_inspector`).
- [seam-index.ts](../../tools/debug/aot/seam-index.ts) runs a single pass over `[codeBase, codeBase + functionsEnd)` to dynamically discover `JSFinalObject` allocator stubs (`4d8b8db8230000`), string literal resolver stubs (`00000600`), uncached identifier getter stubs (`41 ba <identId> e9 <helper>` plus short register-move thunks), the `NamesOfSites` displacement base (`siteCacheBase`, derived from the dominant site-cache stub matching `program.numberOfSiteCaches * 2`), cached 32-bit `R13 + 0x60000` `StringCells` loads, inline SIB scale-8 `StringCells` loads, and direct `E8`/`E9` call edges.
- [seam-finder.ts](../../tools/debug/aot/seam-finder.ts) evaluates signature predicates across the indexed image, emits canonically sorted JSON (`schemaVersion: 1`), and attaches `status`, `confidence`, `ambiguityCount`, candidate `anchors`, and `requiredWitnesses` to every seam.

## 2.1.347 rediscovered manifest summary

On the pinned 2.1.347 stock ELF (`308,127` functions), the locator resolves **42 / 42** seams (**10 / 10** Tier-2, **32 / 32** Tier-1, **0** ambiguous, **0** missing, **53** external OTel recorder call sites across **46** bodies) and passes **31 / 31** oracle checks in ~2.5 seconds.

### Tier-2 structural choke points

| Seam ID | FunctionID | Body range | Key anchors | Direct callers |
| --- | ---: | --- | --- | ---: |
| `tier2.analytics.sync_wrapper` | 6538 | `[0x8e68732, 0x8e6880a)` | entry `0x8e68732`, enqueue call `0x8e687c4` | 3,580 |
| `tier2.analytics.async_wrapper` | 473386 | `[0x8f5cde2, 0x8f5ce96)` | entry `0x8f5cde2`, bypass `0x8f5ce00 -> 0x8f5ce4e`, enqueue call `0x8f5ce49` | 54 |
| `tier2.analytics.pending_enqueue` | 6540 | `[0x8e6880a, 0x8e68960)` | entry `0x8e6880a` | 181 |
| `tier2.otel.recorder_wrapper` | 39251 | `[0x9586390, 0x95863ba)` | entry `0x9586390`, forward call `0x95863a8` | 49 |
| `tier2.otel.recorder_body` | 476744 | `[0x95863ba, 0x9586a70)` | entry `0x95863ba` | 5 (4 external) |
| `tier2.otel.blrp_constructor` | 30860 | `[0x8efba84, 0x8efc17c)` | entry `0x8efba84` | 7 |
| `tier2.otel.blrp_enqueue` | 30867 | `[0x8fa980e, 0x8fa9a80)` | method entry `0x8fa980e`, direct internal entry `0x8fa9814` | 23 (at `+6`) |
| `tier2.otel.logger_emit` | 39282 | `[0x9587938, 0x958828c)` | entry `0x9587938` | 3 |
| `tier2.host.preload` | — | `.bun` / `0x51ca000` | flags `0x51ca059`/`0x51ca05c`, `compileExecArgv`, module table | — |
| `tier2.host.worker_entrypoints` | 15 bodies | all 8 CLI worker flags | `--attach-serve`, `--bg-pty-host`, `--bg-spare`, `--chrome-native-host`, `--claude-in-chrome-mcp`, `--daemon-worker`, `--session-tunnel`, `--voice-call-helper` | — |

### Tier-1 sensitive surfaces

- **Sensitive OTel event producers and complete recorder inventory (19 seams):**
  All 53 external calls to `otel_recorder_wrapper` (49) and `otel_recorder_body` (4) across 46 bodies are indexed in `recorderCallSites` and `tier1.event.recorder_callers_all`, alongside dedicated seams for `user_prompt` (`0x9aba7c4`), `assistant_response` (`0x9f107fe`, `0x9fea1dc`), `api_request` (`0x9fea1dc`), `tool_decision` (`0x9edcd0c`, `0xa6dc280`), `tool_result` (`0x9f4084a`), `auth` (`0xbc1526c`), `api_error` (`0xcf556c4`), `api_refusal` (streaming `0xcf57a2a` + non-streaming wrapper `0xcfb0f1a`), `internal_error` (`0xbc14fce`, recursion-guard branch `0xbc14fe2 -> 0xbc150b6`), `raw_api_bodies` (`0x9dec066` gate + `0xcf4330a` logger), `beta_tracing_system_prompt_and_tools` (`0x92ac14e` gate + `0xc71d36e` body), `hook_registered` (`0x9e67b4c`, cached `R13+0x74384`), `hook_execution` (`0x97e0286`), `plugin_lifecycle` (`0x9f973f2`, `0xa04f8dc` cached `R13+0x7550c`, `0xd7b5fbe`), `managed_settings_resolved` (`0x95f7fa2`, `0xde46b08`), `retention_sweep` (`0xa8a6220`), `mcp_server_connection` (`0x96f3e16`), and `subagent_completed` (`0xac24d9c`).
- **OTel metrics, spans, providers, readers, and exporters (3 seams):**
  `tier1.otel.metrics_and_spans` locates all 10 `claude_code.*` producer bodies; `tier1.otel.sdk_init_and_providers` locates 24 SDK initializer and `MeterProvider`/`TracerProvider`/`LoggerProvider` bodies; `tier1.otel.readers_and_exporters` locates `PeriodicExportingMetricReader` (`0xa92d080`), OTLP transport (`0x93bdbc6`), and the metric/log/trace exporter factory bodies (`0xb231aa6`, `0xb22e1d4`, `0xd372f2c`).
- **Local profilers (4 seams):**
  `tier1.profiler.perfetto` (`CLAUDE_CODE_PERFETTO_TRACE` in `0x9dccb06`, `0x8cf5936`), `tier1.profiler.frame_timing` (`CLAUDE_CODE_FRAME_TIMING_LOG` and `CLAUDE_CODE_FRAME_TIMING_SAMPLE_EVERY` in `0xa24cbfc`, `0x8cf5936`, `0xd63f6a0`), `tier1.profiler.startup` (`CLAUDE_CODE_PROFILE_STARTUP` via uncached identifier stub in `0x8cc8f12`, plus exact detailed-env gate `0x8cc8f8f` and random-sample gate `0x8cc8faa`), and `tier1.profiler.query` (`CLAUDE_CODE_PROFILE_QUERY` via inline `StringCells` load in `0x99cbe5c` plus `0xcf947ee`).
- **Outbound trace propagation (2 seams):**
  `tier1.trace_propagation.traceparent_tracestate` locates 16 bodies (including the three patched helpers `0x9fe2e4c`, `0x971015e`, `0xb62e492` and uncached-ident propagator caller `fn#71582` at `0x9dcd4a4`), and `tier1.trace_propagation.baggage` locates 4 W3C baggage bodies.
- **Exporter selectors, Prometheus, error reporting, and 1P spool (4 seams):**
  `tier1.exporter.otel_env_selectors` (9 bodies), `tier1.exporter.prometheus` (3 bodies), `tier1.error_reporting` (10 `DISABLE_ERROR_REPORTING` bodies), and `tier1.spool.failed_events` (3 `1p_failed_events.` spool/replay bodies: `0x8efd02e`, `0x938259a`, `0xb943ffc`).

## How the manifest feeds ADR-0007 review

Under [ADR-0007](../decisions/0007-limit-agent-authority-to-proposals.md), static seam discovery is an audit proposal and target-bump pre-flight artifact—never self-certified release admission:

1. **Fail-closed target-bump triage:**
   Run `aot-seam-finder.ts --expected-sha256 <hash>` before authoring any in-image edit on a new `BUNAOT01` release.
   Any `missing` or `ambiguous` seam causes exit code `2` and identifies the exact signature that shifted upstream.
2. **Candidate anchor review:**
   For each resolved seam, inspect `candidates[].anchors` with GNU `objdump` from `bodyStart` to confirm instruction boundaries, live registers, and safe jump/return encodings before drafting `aotEdits`.
   Compare `recorderCallSites` against the prior release to spot newly added sensitive OTel event producers.
3. **Witness checklist binding:**
   Every manifest entry carries a `requiredWitnesses` list aligned with [ADR-0014](../decisions/0014-enforce-privacy-outside-functional-mods.md#admission-under-the-amendment).
   Before proposing `releaseEligible: true`, pair every Tier-2 structural choke point and Tier-1 sensitive producer with positive stock and negative patched runtime/GDB/loopback controls, and collect explicit maintainer acknowledgement under ADR-0007 for any branch or worker entrypoint that local fixtures cannot reach.
4. **Static limits:**
   The locator covers direct `E8`/`E9` edges and image-encoded string/property references; computed indirect calls and dynamic host bindings remain runtime-verification obligations covered by the paired Linux suite and GDB probes.

## Bump preflight wrapper

The [AOT bump guide](../guides/AOT-Bumping.md) turns this manifest into a repeatable target-bump workflow:
- [aot-bump-preflight.ts](../../tools/debug/aot-bump-preflight.ts) runs the seam locator with an explicit SHA-256 pin, compares a compact [2.1.347 seam baseline](2026-12-20-aot-seam-baseline-2.1.347.json), and inventories prior receipt `aotEdits` families.
- [aot-relocate-edits.ts](../../tools/debug/aot-relocate-edits.ts) scans prior `original` hex patterns on the new ELF and classifies them as unique, multiple, or missing for triage.
Both scripts are planning aids only; candidate anchors still require instruction-level review, and none of them sets `releaseEligible`.

## Reproduce tests

```sh
bun test tools/test/aot-seam-finder.test.ts tools/test/aot-bump-preflight.test.ts tools/test/aot-relocate-edits.test.ts
```
