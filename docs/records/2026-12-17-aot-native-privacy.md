# Linux x64 2.1.347 native privacy evidence

## Admission recorded

The [caller follow-up](2026-12-17-aot-analytics-callers.md) supersedes the 21-edit and 512-edit states below under the accepted [ADR-0014 Two-Tier AOT amendment](../decisions/0014-enforce-privacy-outside-functional-mods.md#aot-two-tier-amendment-2026-12-20).
It now records 220 `aotEdits` (55 non-privacy edits including the seven thinking-display edits, 12 Tier-2 structural choke-point and shared feature-helper edits, 72 baseline Tier-1 strict pre-construction edits, and 81 added [Tier-1 surface edits](2026-12-20-aot-tier1-surfaces.md)), retiring 387 brittle per-caller `tengu_*` edits while enforcing zero pending-queue pushes, zero sink attachment/dispatch, zero OTel recording, and zero `BatchLogRecordProcessor` buffering/timers across all callers.
`runtime/aot/anti-trace.js` now strips and blocks frame-timing, profiler, trace-propagation, and Datadog environment keys.
The 81 Tier-1 surface edits close OTel `claude_code.*` metrics/spans and provider/reader/processor constructors, local profilers, outbound trace propagation, console/Prometheus/BigQuery/Datadog exporters, `1p_failed_events.` spool/replay, and error-reporting dispatchers with paired GDB, wire, file, and PTY controls.
The [worker entrypoint audit](2026-12-20-aot-worker-entrypoints.md) and `tools/test/aot/worker-entrypoints.test.ts` pair daemon heartbeat/SIGTERM and remote-control gates, bg-spare/preload claims, bg-pty-host framing, Chrome native/MCP traffic, session-tunnel/attach-serve gates, storageV5 hover-rest, and pre-analytics CLI fast-paths; blocked live bridge, relay, and `--voice-call-helper` paths require explicit maintainer disposition.
The [local recorder closures](2026-12-20-aot-local-tier1-recorders.md) and [local survey closures](2026-12-20-aot-local-tier1-surveys.md) add paired stock/patched witnesses for 11 previously static recorder/span sites and 11 of 17 feedback-survey sites (one GDB-forced, six offline-blocked with exact binary gates); [exporter and trace closures](2026-12-20-aot-local-tier1-exporters-trace.md) add paired wire/GDB witnesses for Datadog intake, BigQuery metrics export, and first-party `traceparent` synthesis.
The maintainer recorded the remaining static-only boundary acknowledgements and worker/live-path dispositions on 2026-12-21 in the [AOT release admission record](2026-12-21-aot-release-admission.md) (decision manifest SHA-256 `5a96edd566e010f98d7465fa63065f4ab0f959f21fa324ad3a8e21cea2f9ded5`), so the bound 2.1.347 receipt carries `releaseEligible: true`.

Under Tier 2 of amended [ADR-0014](../decisions/0014-enforce-privacy-outside-functional-mods.md#tier-2--zero-effect-sink-queue-and-dispatch-isolation), transient in-memory `{ ... }` argument evaluation at direct anonymous `tengu_*` callers (such as `0x9fe9885` on the API success path) is explicitly surrendered as long as the structural choke points prevent allocation into pending queues, sink attachment, storage, or export.

The [Linux results](../backlog/2026-12-16-aot-validation.md#linux-acceptance-evidence) bind this observation to the executable and receipt.
The receipt has two header edits, the [previous nine edits](2026-12-16-aot-producers.md) and the ten edits below.
All offsets are hexadecimal file offsets in the stock ELF.
The package contains no debugger code.

## Static census and limits

Run `bun tools/debug/aot-census.ts > staging/aot-census.tsv` from the repository root.
The [scanner](../../tools/debug/aot-census.ts) checks the input hash and lists candidate sites, raw bytes and nearby resolved strings.
For the two recorder entries it scans signed little-endian displacements ending at every byte boundary, short branches and 32-bit words relative to zero, the AOT header and the code mapping.
For the other targets it scans E8 rel32 in the observed executable mapping.
Use GNU objdump with the raw binary backend so offsets remain file-relative.

```sh
objdump -D -b binary -mi386:x86-64 --start-address=0x9586390 --stop-address=0x95863c0 staging/2.1.347/platform-merge/linux-x64/claude
```

Decoding five bytes at each candidate confirmed 49 calls to `9586390` and five to `95863ba`.
The wrapper calls the body at `95863a8`.
No other scanned relative displacement targeted either address.
The unaligned code-relative word at `7aad16b` straddles `90c30000` and `0000bb43` in a repeating metadata layout.
The matches at `ca7b1df` and `fffad95` include the BA opcode in immediate loads.
None establishes an indirect call.
The [image metadata follow-up](2026-12-17-aot-image.md) maps all 54 calls to native bodies and checks closure words, method entries and trailing bytes.
Computed targets and alternate runtime mappings remain unresolved.

The resolver at `89f90cb` reads a table pointer at R13+1890.
Comparing live words with stock located the table at `6c38bb0`.
The boundary at R13+1910 was `1e933`.
For short names the word encodes an offset from `5df12d0` and a seven-bit length.
The scanner also handles two observed StringImpl tags, using 24-byte entries at `6fc7c40`.
A nearby literal is a lead only.
At runtime read the implementation at RSI+8 for recorder names, RDI+8 for analytics names, then the length at implementation+4 and data at implementation+8.
Adjacent names share storage without a terminator.

| Recorder call sites | Evidence |
| --- | --- |
| 95f81d7, 9aba867, 9edd0ed, 9f40b10, 9f97670, 9febe34, 9febfc9, ac25d95 | Earlier settings, prompt, tool, plugin, API, response and delegation controls |
| 96f42b1, 97e224b, 97f1827, a8a6603, bc1509c, cf56e69 | New stock MCP, hook, sweep and error hits |
| cf57052 | Retries exhausted after two HTTP 401 responses with one configured retry |
| cf4363e, cf434c4 | Both raw-body branches in FunctionID 100642 (`cf4330a`) now have pre-construction entry return `418d460ac3` and paired `file:` (`cf4363e`) and inline `OTEL_LOG_RAW_API_BODIES=true` (`cf434c4`) witnesses |
| 9f10982, a6dca56, de46ba2 | Live-witnessed in [local recorder closures](2026-12-20-aot-local-tier1-recorders.md): `assistant_response` `--brief`, interactive PTY `tool_decision`, and `managed_settings_resolved` with a fixed caller skip to the epilogue at `0xde46bcd`; stock hits the site and OTLP, patched stays zero with business behavior preserved |
| a9d27f1, add4a52, add4ad3, aebc83d | All live-witnessed: PTY `Shift+Tab` mode change (`add4a52`), `@sample.txt` mention (`add4ad3`), skill activation (`a9d27f1`) and compaction (`aebc83d` plus the `claude_code.compaction` span) in [local recorder closures](2026-12-20-aot-local-tier1-recorders.md) |
| bc153a9, c71d82f, cf57e6e | Paired controls now cover interactive PTY `/logout` (`bc153a9` via `100e5da2`), beta-tracing `system_prompt` (`c71d82f`), streaming `stop_reason: "refusal"` (`cf57e6e`) and non-streaming fallback `stop_reason: "refusal"` (`cfb0f1a` via `9ce16d8`); login/refresh/callback/tenant auth callers remain statically patched without positive witnesses |
| d7bf638, da0e032, dafb77a | Live-witnessed in [local recorder closures](2026-12-20-aot-local-tier1-recorders.md): `plugin_installed` (`d7bf638`), `safety_event` (`da0e032`), and async `hook_plugin_metrics` (`dafb77a`) |
| d9746fa, 109bc9b4 | Live-witnessed in [local recorder closures](2026-12-20-aot-local-tier1-recorders.md): side-query plugin-hook recorder (`0xd9746fa`, `fn#130488`) and host OTLP event router (`0x109bc9b4`, `fn#265404` via `ccd_session` `log_otel_event`) |
| 106c1c8c, 106c1d3e, 106ca72a, 106cb228, 106cb2b2, 106cb32a | [Local survey closures](2026-12-20-aot-local-tier1-surveys.md): `106cb228`, `106cb2b2`, `106cb32a` live-witnessed by paired `/compact` PTY flows; `106c1c8c`, `106c1d3e`, `106ca72a` remain offline-blocked with exact GrowthBook/citation-gate evidence and static pre-construction byte proofs |
| 107901fc, 1079048a, 10790983, 107917a6, 10791906, 10791ac7, 107923bc, 10792672, 107928f8, 107f69c7, 109bd1d7 | [Local survey closures](2026-12-20-aot-local-tier1-surveys.md): `107f69c7`, `107901fc`, `1079048a`, `107917a6`, `10791906`, `10791ac7`, `109bd1d7` natural flows and `10790983` GDB-forced transcript prompt live-witnessed; `107923bc`, `10792672`, `107928f8` remain offline-blocked long-context sites with static pre-construction proofs (`[10790008,1079000d)`, `[1079026b,10790270)`, `10790806`, `1079166c`, `[107917f9,107917fe)`, `[10791926,1079192b)`, `10792148`, `107923ce`, `10792684`, `107f6954`, `[109bd137,109bd13e)`) |
| 9e6822c, 9e68f01, a0504de, c71de3e | Direct body calls bypassing the wrapper, respectively two hook registration sites, plugin skip and beta-tracing tool; all four plus wrapper call `95863a8` now have paired stock and patched witnesses |

The last row uses cached names at R13+74384, +74384, +7550c and +ddf30.
Subtract `60000` and divide by four to obtain the corresponding indices.
Unobserved sites have no exemption or unreachability finding.

## Structural Tier-2 choke-point and Tier-1 producer edits

| Name | Offset | Original | Patched | Boundary |
| --- | --- | --- | --- | --- |
| analytics.pending_and_dispatch | 8e68732 | 4157535548 | 418d460ac3 | Tier-2 sync wrapper (fn#6538): immediate return undefined before pending allocation and sink lookup |
| analytics.pending_enqueue | 8e6880a | 5356554889fb | 418d460ac390 | Tier-2 pending enqueue (fn#6540): immediate return undefined before array length check or push |
| analytics.attach_sink | 8f5cc94 | 554889e557 | 31c0c39090 | Tier-2 sink attachment (fn#6535, sole writer to `state.sink`): immediate return false so `state.sink` stays null, drain fn#6544 never schedules, and all 179 inline 6538 sites route only to `8e6880a` |
| analytics.async.pending_and_dispatch | 8f5ce00 | e891000000 | e949000000 | Tier-2 async wrapper (fn#473386, entry `8f5cde2`): jump to `8f5ce4e -> 8ae2fce` completion-token resume before sink lookup, pending allocation, queue push, or dispatch |
| otel.recorder_wrapper | 9586399 | 4883ff0a7510807e0502 | 4889c6e909c955ff9090 | Tier-2 OTel recorder wrapper (fn#39251, entry `9586390`): resolve Promise with undefined via 0-saved-reg stub `8ae2caa` before arg validation or body call |
| otel.recorder_body | 95863e2 | 4883fa0a750f | e9b005000090 | Tier-2 OTel recorder async body (fn#476744, entry `95863ba`): jump to native completion-token exit `9586997 -> 8ae32fe` before allocation, logger lookup, `Event dropped`, or emit |
| otel.blrp_ctor.exporting | 8efbd2d | 48c7406006000000 | 48c7406007000000 | Tier-2 OTel `BatchLogRecordProcessor` ctor (fn#30860, entry `8efba84`): initialize `_isExporting` (+0x60) to true (`0x7`) while preserving valid `0xffff494d`/`0x60000` shape |
| otel.blrp_ctor.shutdown | 8efbd49 | 48c7406806000000 | 48c7406807000000 | Tier-2 OTel `BatchLogRecordProcessor` ctor (fn#30860, entry `8efba84`): initialize `_isShutdown` (+0x68) to true (`0x7`) on both fast and slow init paths |
| otel.blrp_enqueue | 8fa9814 | 4883ec28493b6528 | 418d4606c3909090 | Tier-2 OTel `BatchLogRecordProcessor` enqueue (fn#30867, entries `8fa980e`/`8fa9814`): immediate return false (`0x6`) before array append or timer start |
| analytics.feature_ok | 8e689a6 | 5531c989ca | 418d460ac3 | Shared feature helper (fn#6556): before calling `8ab6ed2` |
| analytics.managed_settings_os_read | 8ede75a | 488b75a8488b7dc8 | e91a000000909090 | Tier-1 local OS settings: skip metadata builder `8ed9e76` and resume at `8ede779` |
| mcp_server_connection | 96f3e16 | 554889e557 | 418d460ac3 | Tier-1: before lookup and server classification |
| hook_execution_start | 97e208d | 0f8515020000 | 90e915020000 | Tier-1: take native skip to `97e22a8` before allocation `97e20ae` |
| hook_execution_complete | 97f12df | 0f844e050000 | 90e94e050000 | Tier-1: take native skip to `97f1833` before allocation `97f1319` |
| hook_registered | 9e67b4c | 554889e541 | 418d460ac3 | Tier-1: skip the reporting loops before `9e67f79` and `9e68af4` |
| retention_sweep | a8a6220 | 554889f8bf | 418d460ac3 | Tier-1: reporting helper called at `a8ff543` and `a8ff680`, before allocation `a8a6229` |
| internal_error | bc14fe2 | 0f84ce000000 | 90e9ce000000 | Tier-1: take recursion guard exit `bc150b6` before reading error fields |
| api_error | cf556c4 | 554889e541 | 418d460ac3 | Tier-1: before `tengu_api_error`, `api_error` and `api_retries_exhausted` in the failure logger |

The undefined return uses the native `lea eax,[r14+0xa]` and `ret` convention.
The [historical analytics queue](../../reference/v2.1.88/sources/src/services/analytics/index.ts#L96-L163),
[hook event](../../reference/v2.1.88/sources/src/utils/hooks.ts#L2070-L2094) and
[API logger](../../reference/v2.1.88/sources/src/services/api/logging.ts#L304-L380) informed the search.
Only target bytes and live observations establish the sites above.

## Internal queue observations

The [debugger script](../../tools/test/aot/observe.gdb) stops on successful executable mmap at file offset `89d2000` and subtracts that offset from the returned address.
It requires execution at `89f9572` and a completed exit.
GDB reported the loadable `.bun` section outside ELF segments on both artifacts.
The probes use the actual mmap and the live breakpoint independently of GDB's section interpretation.

The processor constructor at `8efba84` received OTEL_BLRP from returns `8eebd2d` and `b235c21`, and beta tracing added constructor returns `d3724cd` and `d3726de`.
A hardware watch on the backing pointer of the first processor's array at +28 stopped at `8ad28a0` with return `8fa9a6b`.
The enqueue helper at `8fa9814` compares length with +48, increments length at `8fa99ec` and stores it at `8fa99ef`.
Both the growth and fast paths reach `8fa99f3`.
The probes also check a flush length read at `937e2cb` and a candidate inline append at `9587f1b`.
Live GDB inspection of `Logger.emit` (`39282` at `9587eaa`) proved `*(uint32*)($rax+0xc) == 0` (`MultiLogRecordProcessor` `JSFinalObject` wrapper rather than a bare `0xffff494e`/`0xffff494f` `BatchLogRecordProcessor` instance), so `9587eb1` always takes the polymorphic `9587c11 -> 8fa9a80 -> 8fa9814` enqueue branch and leaves `9587f1b` structurally unreachable under `MultiLogRecordProcessor`.
Seven constructor calls and 23 enqueue calls are listed in the census.
These checks do not cover all processor implementations.

The probes check post-guard execution inside each choke point (`wrapper-body` `8e6873c`, `pending-allocation` `8e687ac`, `dispatch` `8e687fa`, `sink-attached` `8f5cd1c`, `early-queue` `8e68810`, `pending-push` `8e6888f`, `pending-slow-push` `8e6891c`, `append`/`pending-length` `8e68894`, `async-body` `8f5ce05`, `8f5ce2d`, `8f5ce78`, and inline sink-dispatch branches) separately from `AOT-T2` choke-point entry witnesses (`8e68732`, `8e6880a`, `8f5cc94`, `8f5cde2`, and `inline-null-sink`).
Stock reached each post-guard queue and sink path; patched reached zero post-guard effects and zero Tier-1 builders while positively confirming `AOT-T2` entry stops across sync, async, inline-queue, and sink-attachment controls.
The census lists 3,580 direct analytics wrapper candidates, 54 async wrapper candidates, and 181 pending queue candidates, all now isolated at the structural choke points.

## Remaining live counterexample

A separate breakpoint at the patched `8e68732` entry captured the following distinct return PCs during a successful loopback turn with a UserPromptSubmit command and a failed stdio MCP connection.
The [sample](2026-12-17-aot-analytics.tsv) now pairs the original names and return PCs with construction probes and image ownership.
Subtract five for each E8 call site.
These are live argument paths even though the queue probes passed.
They include startup, input, API normalization, MCP, hooks, response, turn completion and shutdown.
The table is a lower bound and does not assert that every metadata field is telemetry-only.

## Limits and rejected alternatives

The [paired tests](../guides/AOT-Linux.md#interpret-privacy-results) check native history on resume, key forwarding, token and cost output, tool delivery, API-key status and the original HTTP 400 message.
The HTTP 400 fixture exercised four local requests.
The HTTP 401 fixture exhausted one configured model retry and retained the authentication error.
The collector retry independently exercised an OTLP 503.
The auth status path had a stock internal queue witness without a positive auth recorder call.
Interactive PTY `/logout` now provides a paired `claude_code.auth` recorder control (`100e5da2 -> bc153a9`) with clean `SIGTTIN`-safe exit under GDB `$pty` mode, but no sign-in, token refresh, callback, tenant reconfiguration or reinitialization proof follows.
The [local survey closures](2026-12-20-aot-local-tier1-surveys.md) cover 11 of 17 `feedback_survey` sites with paired controls; the remaining six long-context, plugin-governed, and memory-citation branches are offline-blocked with exact binary gates and static pre-construction proofs.
The retention hit proves the reporting path ran on stock, not retention semantics for old histories.

Two debugger processes observed the PTY host and the CLI child in the same run.
The stock host reached the early settings queue.
The patched host stripped trace context before launching its child.
Each debugger detaches on fork and traces only the selected mapping.
Ordinary Agent delegation proves worker input and result delivery.
It does not attest every worker thread or subprocess.

| Entrypoint and string index | Stock and patched observation | Open boundary |
| --- | --- | --- |
| `--daemon-worker` (18) | Heartbeat ready then SIGTERM exit 0, unavailable remoteControl exit 78 | A full heartbeat interval, active remote worker |
| `--bg-spare` (16) | Missing claim socket exit 2 | Claim and post-claim initialization |
| `--attach-serve` (45) | Missing session ID exit 1 | Live attach and session transfer |
| `--claude-in-chrome-mcp` (b) | JSON-RPC initialize with local client and tool capabilities | Tool dispatch after initialization |
| `--chrome-native-host` (27) | Private Unix socket listener and EOF | Extension traffic and reconnect |

Each row required a stock pending allocation and queue hit with neither hit on patched.
The standalone `--session-tunnel` (2b) probe returned unknown option on both with no stock queue hit.
The stock `--voice-call-helper` (1e) probe reached the mapping witness but did not complete on EOF and was terminated.
Neither probe provides a passing control.
No live accounts were used.

The [worker entrypoint audit](2026-12-20-aot-worker-entrypoints.md) supersedes the initial worker probes below; [exporter and trace closures](2026-12-20-aot-local-tier1-exporters-trace.md) close Datadog intake, BigQuery export, and first-party `traceparent` synthesis with paired local wire/GDB controls.
Remaining Tier-1 static-only boundaries requiring maintainer acknowledgement under the amended ADR-0014 Two-Tier contract are OAuth login/refresh/callback/tenant transitions, six offline-blocked feedback-survey sites, BigQuery OAuth 401 refresh recovery and Datadog remote intake response/gzip-retry boundaries, and the static-census limits for computed targets/alternate mappings.
Blocked worker/live-path dispositions remain as proposed in the [worker entrypoint audit](2026-12-20-aot-worker-entrypoints.md).
A single failed-batch replay cannot certify other storage or retry paths.
Compiled Bun rejected a temporary Array.prototype.push observer because built-ins are read-only.
Keep release blocked and reserve any equivalence, acknowledgement, or retirement decision for the maintainer.
