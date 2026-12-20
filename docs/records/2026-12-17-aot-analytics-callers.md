# Linux x64 2.1.347 analytics callers

## Two-tier choke-point consolidation, admission recorded

Following maintainer acceptance of the [ADR-0014 Two-Tier AOT amendment](../decisions/0014-enforce-privacy-outside-functional-mods.md#aot-two-tier-amendment-2026-12-20) and [architecture review](../research/2026-12-20-adr14-architecture-review.md), the builder now enforces Tier-2 zero-effect sink, queue, and dispatch isolation at structural choke points instead of maintaining brittle per-caller `tengu_*` binary jumps.
All 387 retired per-caller Tier-2 edits are replaced by entry/init guards on the sync wrapper (`0x8e68732`), pending enqueue (`0x8e6880a`), sink attachment (`0x8f5cc94`), async wrapper (`0x8f5cde2`/`0x8f5ce00`), OTel recorder wrapper and body (`0x9586390`/`0x95863ba`), OTel `BatchLogRecordProcessor` constructor and enqueue (`0x8efba84`/`0x8fa9814`), the three shared feature-flag helpers (`6556`/`6553`/`6557`), and `runtime/aot/anti-trace.js` (including `CLAUDE_CODE_FRAME_TIMING_*`).
All 72 Tier-1 strict pre-construction edits remain intact (local profiler gates, local OS managed settings, OAuth refresh failure, all 53 external OTel recorder sites, streaming and non-streaming API refusal, beta tracing, auth transitions, and outbound W3C `traceparent`/`tracestate` helpers).
The historical [52-caller sample](2026-12-17-aot-analytics.tsv) and [23-caller follow-up](2026-12-17-aot-analytics-open.tsv) remain frozen audit records of the pre-consolidation call-site investigation.
Transient in-memory `{ ... }` argument evaluation at direct anonymous `tengu_*` callers is explicitly surrendered under Tier 2; the [81 Tier-1 surface edits](2026-12-20-aot-tier1-surfaces.md), [local recorder closures](2026-12-20-aot-local-tier1-recorders.md), [local survey closures](2026-12-20-aot-local-tier1-surveys.md), and [exporter and trace closures](2026-12-20-aot-local-tier1-exporters-trace.md) close the remaining sensitive recorder, survey, metric/span, profiler, trace-propagation, exporter, spool/replay, and error-reporting surfaces; the maintainer recorded the remaining boundary acknowledgements on 2026-12-21 in the [AOT release admission record](2026-12-21-aot-release-admission.md).
The bound receipt records `releaseEligible: true`; future target bumps reset it to false until fresh maintainer admission.

All offsets below and in both tables are hexadecimal file positions in the [pinned ELF](../rules/AOT-Patches.md).
Body indices and FunctionIDs are decimal.
Ranges exclude the end.
The root owns the native body, while the site FunctionID identifies the active inline frame or the root.
The original name comes from RDI and the metadata from RSI at wrapper entry.
The last column records native inputs, object allocation immediates and field stores.
It does not recover a complete property schema or prove that each earlier input was required for business logic.
The builder PC is a probe inside the skipped path, sometimes inside a called helper.

## Producer boundaries

The [image report](../../tools/debug/aot-image.ts) attributes all 3,580 wrapper E8 candidates to exact sites in 2,271 bodies.
The 52 live calls occupy 50 bodies.
FunctionID 6556 is inlined at all three sampled feature-success calls.
Their copies invoke generic object helpers at `8ab6ed2` and `8aa2026`.
The shell cwd path instead allocates directly through `89e3210` and stores an immediate.
The API success path uses `89e21d9` and a long sequence of property stores and merges.
Neither the preload nor a shared event-specific constructor controls these sequences.
For example, the tool-search helper builds the event and a distinct functional return object in the same body.
A blanket allocator patch would affect ordinary objects.
An E8 count cannot determine the minimum number of safe edits.

The [builder](../../tools/patch/aot-linux.ts) now records 220 `aotEdits` in total (139 after Tier-2 consolidation plus 81 additive Tier-1 surface edits; retiring 387 per-caller Tier-2 edits and adding 7 structural Tier-2 choke-point guards):
55 non-privacy edits (2 header edits, 2 Ctrl+C interrupt guard edits, 12 native tools policy edits, 22 native picker and effort edits, 8 statusline footer edits, 2 native agent-history edits, and 7 thinking-display edits), 12 Tier-2 structural choke-point and shared feature-helper edits (`analytics.pending_and_dispatch`, `analytics.pending_enqueue`, `analytics.attach_sink`, `analytics.async.pending_and_dispatch`, `otel.recorder_wrapper`, `otel.recorder_body`, `otel.blrp_ctor.exporting`, `otel.blrp_ctor.shutdown`, `otel.blrp_enqueue`, and `analytics.feature_ok`/`feature_sad`/`feature_bad`), 72 baseline Tier-1 strict pre-construction edits (2 local profiler state gates, `analytics.managed_settings_os_read`, `analytics.inline.mcp_oauth_refresh_failure`, 29 baseline sensitive/OTel/refusal/beta-tracing/auth edits, 23 pure OTel recorder body returns, 10 mixed-body OTel recorder caller skips, 3 non-streaming refusal caller skips, and 3 outbound `traceparent`/`tracestate` helper edits), and 81 Tier-1 surface edits (26 OTel metric/span/constructor edits, 25 local profiler edits, 11 trace-propagation edits, and 19 exporter/spool/error-reporting edits).
The [smoke test](../../tools/test/aot/smoke.test.ts) checks all 220 `aotEdits`, every Tier-2 structural choke-point guard, core Tier-1 sensitive-producer edits, representative Tier-1 surface edits, anti-trace environment locks, and verification failure when either a Tier-1 edit (`user_prompt`) or a Tier-2 choke-point guard (`analytics.pending_enqueue`) is reverted.

### Retired Tier-2 per-caller edit inventory (387 edits)

All 387 retired edits targeted anonymous `tengu_*` callers whose sole telemetry sinks are now unconditionally isolated by the structural Tier-2 choke points:

| Retired bucket | Count | Structural replacement |
| --- | ---: | --- |
| Baseline direct `E8 -> 0x8e68732` `tengu_*` caller skips (57 original sample + 28 follow-up open/adjacent + 5 auto-mode/refusal `tengu_*` wrappers) | 90 | `analytics.pending_and_dispatch` (`0x8e68732` immediate `return undefined`) |
| Interactive TUI, `@mention`, non-streaming fallback, and HTTP MCP direct `E8 -> 0x8e68732` caller skips (`analytics-tui-*`) | 31 | `analytics.pending_and_dispatch` (`0x8e68732` immediate `return undefined`) |
| `E9 -> 0x8e68732` tail-call wrapper bodies (`analytics-tail-wrapper-*`, 33) and inlined MCP-tools-loaded caller (`aacc62e`, 1) | 34 | `analytics.pending_and_dispatch` (`0x8e68732` immediate `return undefined`) |
| Async `0x8f5cde2` per-caller skips (9 baseline `analytics.async.*` + 45 `analytics-async-caller-*`) and wrapper `fn#6536` (`b34d7d1`, 1) | 55 | `analytics.async.pending_and_dispatch` (`0x8f5ce00 -> 0x8f5ce4e -> 0x8ae2fce`) |
| Inline `6538` pending-queue per-caller skips (5 baseline `analytics.inline.*` + 172 `analytics-pending-inline-*`; Tier-1 `mcp_oauth_refresh_failure` retained) | 177 | `analytics.attach_sink` (`0x8f5cc94` keeps `state.sink === null`) + `analytics.pending_enqueue` (`0x8e6880a` immediate `return undefined`) |
| **Total retired** | **387** | **Replaced by 9 structural choke-point guards + 3 shared feature-flag helpers** |

Historical pre-consolidation continuation notes (archived for reference on the retired sample):

| Path | Boundary and preserved result |
| --- | --- |
| API success | Jump from `9fe8442` to `9fe99d8` before allocation at `9fe8460`. Skip both `9fe9885` and the tool-schema sizes allocation/call at `9fe99ad` and `9fe99d3`. Retain the later state update from [rbp-60] at `9fe9a62`. |
| Normalization | Skip the length read at `9cb171a` and the aggregate starting at `9cb4a29`. Preserve normalization between them. |
| Tool search | Jump from `9d580d1` to `9d581bd`, retaining the separate 2ece return object. |
| Single word and MCP generation | Split jumps preserve the R15 reload at `9422fc6` and generation literal loaded at `959840b` and returned via RBX. |
| Plugin install | Initialize [rbp-70] to tagged undefined, bypass both counter writes and retain R15 = RDX at the second. Simply jumping over initialization reproduced a HeapHelper fault in the hook/MCP turn. |
| Startup timer | Both `963f6a6` and the branch at `963f646` reach `963f6aa`. Patching the former across the latter target caused an interior landing and a crash. |
| Hook completion | The closure argument loads at `a11a9d0` precede a second entry at `a11a9e0`. Returning at the former alone still hit `a11aa53` and `a11aabd`. |
| Skill and wire shape | Use the existing skill-loop skip at `9e66d6a`. Reload the wire boolean from [rbp-5c] and rejoin at `a070ba1` before the result pair. |
| Tool permission and sweep slots | Edit [9f1c057,9f1c073) zeroes [rbp-1b0], [rbp-1ac] and [rbp-22c] before jumping to `9f1c296`. Edit [a8ff1f1,a8ff218) zeroes [rbp-50], [rbp-30], [rbp-28] and [rbp-20] before jumping to `a8ff543`. |
| Agent selection and Bash tuple | Edit [ab451bd,ab451cb) restores RBX from R15 before jumping to `ab455a7`. Edit [ac568fa,ac568ff) returns undefined from tuple helper 129748 alongside caller skips [91fb204,91fb20c) and [9206cc7,9206cd0). |
| Auto-mode and refusal wrappers | Edits [a6cdd64,a6cdd69), [c181e12,c181e17), [d86acda,d86ace2), [d88153b,d881541) and [f6d3920,f6d3926) skip wrapper metadata construction on untrusted `auto` settings and streaming `stop_reason: "refusal"` turns. |

Two more live returns, `9a76f35` and `a0882ed`, depend on the same profiling decision.
FunctionID 19811 in [8cc8f12,8cc92ee) writes detailed, sampled and combined state at R13 minus 2c7008, 2c7000 and 2c6ff8.
Edits [8cc8f8f,8cc8f96) and [8cc8faa,8cc8fb2) supply tagged false before the environment read and random draw.
The native stores remain.
The startup timing helper (35761) tests the sample at `9a76eca`.
Headless latency (19815) calls the combined gate `956a7ac` before construction and tests the sample again at `a0882d0`.
The [historical profiler](../../reference/v2.1.88/sources/src/utils/headlessProfiler.ts#L26-L37) explains the separate conditions.

## Pending records and computed dispatch

The queue at [8e6880a,8e68960) is body 4369, FunctionID 6540.
All 181 E8 candidates in 104 bodies have exact return sites and matching record layout.
The report checks the 7b9 allocation immediate, allocation call and final store at +28.
Seven use `89e4184` and 174 use `89dce72`.
Both are shared runtime helpers.

| Caller | Sites | Evidence |
| --- | ---: | --- |
| FunctionID 6538, body 4368 [8e68732,8e6880a) | 1 | Allocation `8e687ac`, name and metadata at +18 and +20, flag 6, queue call `8e687c4`. Guarded at entry `0x8e68732` (`418d460ac3`). |
| Inline frames of 6538 | 179 | Same flag 6 (174 via `89dce72`, five via `89e4184`). Because `attachAnalyticsSink` (`fn#6535` at `0x8f5cc94`, never inlined and sole writer to `state.sink` at `0x8f5cd22`) returns `false` (`31c0c39090`), `state.sink` remains `null` permanently and every inline `6538` site routes solely to `0x8e6880a` (`enqueuePendingEvent`), which immediately returns `undefined` (`418d460ac390`). Paired `$pending` and `$pending_tail` controls verify stock hits `inline-had-sink` and grows `eventQueue` at `9390df7`, `939138e`, `9dc3b50`, `97f078c`, `97f10a2`, and duplicate-plugin `94acd8d`, while patched hits `AOT-T2 inline-null-sink` and `AOT-T2 queue-entry` with zero `early-queue`, zero `pending-push`, zero `append`, and zero `inline-dispatch`. |
| FunctionID 473386, body 5786 [8f5cde2,8f5ce96) | 1 | Allocation `8f5ce2d`, flag 7, queue call `8f5ce49`, alternate dispatch `8f5ce78`, async continuation `8ae2fce`. Jump from [8f5ce00,8f5ce05) to `8f5ce4e` reloads the completion token before `8ae2fce`; all 54 external async callers and wrapper `fn#6536` (`0xb34d7c8`) are covered structurally. |

The inline table contains 180 frames for 6538.
Only 179 queue calls have that inline owner.
Do not infer one call per frame.
Closure 4303 (FunctionID 298958) points to `8e68732`.
Under Tier 2, all 33 `E9 -> 0x8e68732` tail-call wrapper bodies (including computed closure `8ae81f9` via 178939 and startup callback `959ae6b` via 69008) and all 3,580 direct `E8 -> 0x8e68732` callers terminate immediately at the `0x8e68732` entry guard without pending allocation, queue insertion, or sink dispatch.

## Async analytics and local logout

The [extended census](../../tools/debug/aot-census.ts) finds 54 E8 candidates for `8f5cde2`.
All 54 external callers and wrapper `fn#6536` (`0xb34d7c8`) are isolated structurally by the completion-token resume guard at `0x8f5ce00 -> 0x8f5ce4e -> 0x8ae2fce`, retiring the 55 per-caller async edits.
The [lifecycle fixtures](../../tools/test/aot/telemetry-lifecycle.test.ts) exercise `auth logout`, `mcp list`, `mcp get absent`, `unknown command`, rejected `--sdk-url`, `mcp add`, `mcp add-json`, `mcp remove`, and `mcp reset-project-choices` (with and without `$pending` absent-sink overrides): stock executes `async-body`, allocates at `8f5ce2d` or dispatches at `8f5ce78`, and grows the pending array from 0 to 2, while patched hits `AOT-T2 async-entry` and emits zero `async-body`, zero `8f5ce2d`/`8f5ce78`, zero `early-queue`, and zero `append` events while preserving exit codes and `.claude.json` mutations.
Interactive PTY `/logout` in FunctionID 243800 remains strictly Tier-1 pre-construction blocked (`bc1526c`, `100e5d6e`, `100e5d87`) alongside `d3809d9` (CLI logout) and `bc1d461`/`fb64c37`/`100c03d8` (OAuth/token/callback login branches).

## Probe scope and remaining work

The [paired turns](../../tools/test/aot/privacy.test.ts) run a one-word prompt, successful command hook, failing stdio MCP, and successful loopback API under both telemetry-disabled and telemetry-enabled environments.
The [observer](../../tools/test/aot/observe.gdb) separates forbidden events (`AOT ...`: Tier-1 pre-construction hits and all post-guard queue/sink/dispatch/OTel effects) from Tier-2 choke-point entries (`AOT-T2 ...`: `wrapper-entry`, `async-entry`, `queue-entry`, `attach-sink-entry`, `inline-null-sink`).
Patched runs must emit only `AOT live` and `AOT exit <n>` on the `AOT ` channel while positively confirming `AOT-T2` choke-point hits across sync (`0x8e68732`), async (`0x8f5cde2`), inline pending-queue (`0x8e6880a`), and sink-attachment (`0x8f5cc94`) boundaries.
The Tier-1 profiler draw (`8cc8fba`) and builders (`8cc8f96`, `9a76f0f`, `a087ded`), shared feature helpers (`8e689b1`, `a0808f2`/`a080931`, `a58b116`/`a58b155`), local OS settings (`8ede762`), direct OTel recorder/refusal/beta-tracing/auth builders, and outbound `traceparent` helpers remain strictly zero on patched.

All 53 external calls to `9586390`/`95863ba` retain Tier-1 pre-construction edits AND both recorder entries now carry structural Tier-2 fallback guards (`0x9586399 -> 0x8ae2caa` on wrapper `39251` and `0x95863e2 -> 0x9586997` on body `476744`), backed by structural guards on OTel `BatchLogRecordProcessor` constructor (`0x8efbd2d`/`0x8efbd49`) and enqueue (`0x8fa9814`).

| Recorder or queue boundary | Evidence, edits and remaining scope |
| --- | --- |
| Direct recorder body and remaining recorder sites | All 53 external calls to `9586390`/`95863ba` now have pre-construction edits (baseline edits plus 22 pure recorder body returns, dual-entry return `dafb5d8` on 134260, and ten SESE-verified caller skips across nine mixed bodies). Paired controls cover `add4a52` (`claude_code.permission_mode_changed` in 39275 on PTY `Shift+Tab`), `add4ad3` (`claude_code.at_mention` in 39276 on `@sample.txt`), and `cf434c4` (inline `OTEL_LOG_RAW_API_BODIES=true` in 100642). [Local recorder closures](2026-12-20-aot-local-tier1-recorders.md) add paired witnesses for skill activation, compaction recorder and span, plugin installation, hook metrics, managed-settings resolution, `--brief` assistant response, interactive tool approval, safety event, side-query plugin-hook recorder, and host OTLP event router; [local survey closures](2026-12-20-aot-local-tier1-surveys.md) cover 11 of 17 feedback-survey sites (one GDB-forced, six offline-blocked with static byte proofs). |
| Prompt, tool and outbound trace headers | Closed for `c71d82f` (`claude_code.system_prompt`) and direct body `c71de3e` (`claude_code.tool`) in FunctionID 71630 via beta-tracing gate edit [92ac14e,92ac153) (30961) and [c71d36e,c71d373) (71630), plus outbound W3C `traceparent`/`tracestate` helpers `9fe2e4c` (100442), [971025b,9710260) -> `97102c5` (482435) and `b62e492` (17919), verified with paired HTTP MCP tool-call probes (`9710260`, `9fe2e69`). [Exporter and trace closures](2026-12-20-aot-local-tier1-exporters-trace.md) add a paired wire witness for first-party `traceparent` synthesis through `fn#71582` (`0x9dcd5ab` -> `0xb62e492`) via `tengu_trace_lantern` + `ENABLE_BETA_TRACING_DETAILED`, and document that `tengu_osier_pylon_trace` is unrelated to traceparent sampling in `2.1.347`. |
| Auth and refusal | Closed for both streaming `stop_reason: "refusal"` (`cf57e6e` in 100922) and non-streaming fallback `stop_reason: "refusal"` (`cfb0f1a` via `9ce16d8` in 483221, edits [9ce16a5,9ce16aa), [9ce74e0,9ce74e8), [cfafaa8,cfafab0)), plus interactive PTY `/logout` (`bc153a9` in 39272 from `100e5da2` in 243800). Synthetic OAuth sign-in, token refresh, callback (`bc1d461`, `fb64c37`, `100c03d8`) and tenant transitions remain statically patched without live positive witnesses because stock OAuth flows target hardcoded first-party endpoints. |
| Inline recorder queue | FunctionID 39282 [9587938,958828c) (`Logger.emit`) is structurally unreachable at `9587f1b` in 2.1.347: probing `OTEL_METRICS_INCLUDE_RESOURCE_ATTRIBUTES=true` and `OTEL_RESOURCE_ATTRIBUTES="department=engineering,team=core"` reaches `9587982 -> 9587c5c -> 9587d14 -> 9587eaa`, where `cmp DWORD PTR [rax+0xc], 0xffff494e` always sees `*(uint32*)($rax+0xc) == 0` because `LoggerProvider`'s processor slot holds a `JSFinalObject` `MultiLogRecordProcessor` wrapper rather than a bare `0xffff494e`/`0xffff494f` `BatchLogRecordProcessor` instance, branching at `9587eb1` to `9587c11 -> 8fa9a80 -> 8fa9814` (`AOT enqueue`). |

The [other recorder sites, exporters and worker mappings](2026-12-17-aot-native-privacy.md#limits-and-rejected-alternatives), [local recorder closures](2026-12-20-aot-local-tier1-recorders.md), [local survey closures](2026-12-20-aot-local-tier1-surveys.md), and [exporter and trace closures](2026-12-20-aot-local-tier1-exporters-trace.md) record the remaining static-only OAuth/tenant, six offline-blocked survey, remote-intake/OAuth-refresh, and static-census boundaries.
The [worker entrypoint audit](2026-12-20-aot-worker-entrypoints.md) pairs the covered entrypoints and records the blocked live bridge/relay/`--voice-call-helper` dispositions for maintainer review.
Only the maintainer can accept equivalence or retirement under [ADR-0007](../decisions/0007-limit-agent-authority-to-proposals.md).
