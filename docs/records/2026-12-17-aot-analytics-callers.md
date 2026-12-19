# Linux x64 2.1.347 analytics callers

## Sample covered, admission blocked

The [original counterexample](2026-12-17-aot-native-privacy.md#remaining-live-counterexample)
now has paired controls for all [52 return PCs](2026-12-17-aot-analytics.tsv)
and all [23 follow-up return PCs](2026-12-17-aot-analytics-open.tsv).
Pre-construction edits now cover all 33 `E9 -> 0x8e68732` tail-call wrapper bodies (closing computed closure return `8ae81f9` in FunctionID 178939 and startup callback return `959ae6b` in FunctionID 69008), 29 interactive TUI, `@mention`, non-streaming fallback and HTTP MCP wrapper return sites, all 179 external inline `6538` pending-queue sites, all 54 external async `8f5cde2` sites, all external `9586390`/`95863ba` recorder and non-streaming refusal `cfb0f1a` sites, and three outbound W3C `traceparent`/`tracestate` helpers.
The remaining 3,421 of 3,580 direct `E8 -> 0x8e68732` wrapper sites outside those paths, statically patched branches without live positive witnesses, and independent span/metric/profiler/worker surfaces still rule out [ADR-0014](../decisions/0014-enforce-privacy-outside-functional-mods.md) admission.
Keep `releaseEligible` false.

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

The [builder](../../tools/patch/aot-linux.ts) records 512 `aotEdits` in total: the 190 baseline edits (two header edits, 43 native tool, picker, effort, statusline and agent-history edits, two Ctrl+C interrupt guard edits, the earlier 21 producer edits, 57 original caller edits, two profiler edits, one MCP eligibility edit, 25 edit ranges across the 23 follow-up callers plus five adjacent tool/retention/continue branches, five auto-mode and refusal wrapper caller edits, ten async caller edits, six inline pending-queue caller edits, and 13 direct recorder and gate edits) plus 322 additive `producerTailEdits` (34 tail-call wrapper and inlined MCP-tools-loaded edits, 31 TUI/`@mention`/non-streaming-fallback/HTTP-MCP wrapper caller edits across 29 return sites, 36 remaining OTel recorder and non-streaming refusal `cfb0f1a` edits, 46 async `8f5cde2` edits, 172 inline `6538` pending-queue edits, and three outbound `traceparent`/`tracestate` helper edits).
The [smoke test](../../tools/test/aot/smoke.test.ts) checks all 512 `aotEdits`, the 57 original ranges and the 25 follow-up ranges against the receipt and rebuilt bytes.
Important continuations include the following.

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
| FunctionID 6538, body 4368 [8e68732,8e6880a) | 1 | Allocation `8e687ac`, name and metadata at +18 and +20, flag 6, queue call `8e687c4`. Covered by the prior entry guard. |
| Inline frames of 6538 | 179 | Same flag 6 (174 via `89dce72`, five via `89e4184`). All 179 external inline sites are now bypassed pre-construction (six baseline caller skips, one site inside an existing baseline skipped interval, and 172 SESE-verified `analytics-pending-inline-*` jumps, including `c730b39 -> c730c37` in 72107 and `9fcf6b7 -> 9fcf7e7` in 482316 after shared business object allocation and `af10222 -> af103bc` above both `%rbx`-borrowing arms in 486994). Paired `$pending` and `$pending_tail` controls supply absent-sink 2 at `9390df7`, `939138e`, `9dc3b50`, `97f078c`, `97f10a2` and duplicate-plugin collision `94acd8d` (64357 at `94acdca`), verifying stock pending-array growth while patched hits none. The remaining 172 statically patched inline sites still lack dedicated positive live witnesses. |
| FunctionID 473386, body 5786 [8f5cde2,8f5ce96) | 1 | Allocation `8f5ce2d`, flag 7, queue call `8f5ce49`, alternate dispatch `8f5ce78`, async continuation `8ae2fce`. Jump from [8f5ce00,8f5ce05) to `8f5ce4e` to reload the completion token before the continuation. |

The inline table contains 180 frames for 6538.
Only 179 queue calls have that inline owner.
Do not infer one call per frame.
Closure 4303 (FunctionID 298958) points to `8e68732`.
In the enabled stock turn, `tengu_mcp_tools_commands_loaded` returned to `8ae81f9` via FunctionID 178939 (`a98048c`), which allocates metadata at `a9804a5` (`89e4184`) and tail-jumps to `8e68732` at `a9804c2` after computed dispatch through `8a592fd` (`jmp *%r9` at `8a59329`).
Interactive PTY startup similarly invokes FunctionID 69008 (`a8cd20a`, allocating at `a8cd229` and tail-jumping at `a8cd249`) through generic iterator runner 56246 (`959ae66 -> 8a5bb27`, returning to `959ae6b`).
Returning `undefined` (`418d460ac3`) at entry across all 33 `E9 -> 0x8e68732` tail-call wrapper bodies (plus pre-construction jump [aacc62e,aacc635) -> `aacc67a` in direct caller 94306) removes both `a9804a5`/`a9804c2 -> 8ae81f9` and `a8cd229`/`a8cd249 -> 959ae6b` on patched while preserving generic runner 56246.
Arbitrary unenumerated computed closure targets outside `E9 -> 0x8e68732` remain open until full runtime coverage exists.

## Async analytics and local logout

The [extended census](../../tools/debug/aot-census.ts) finds 54 E8 candidates for `8f5cde2`.
Ten callers now skip argument construction and the analytics await before `8f5cde2`.
The [lifecycle fixtures](../../tools/test/aot/telemetry-lifecycle.test.ts) exercise seven of those ten locally (including `mcp get absent` both with an installed sink and under `$pending` queue growth from zero to two), plus `--continue -p` print-mode wrapper callers [963b545,963b54a) and [963b75d,963b762) in FunctionID 499686.

| FunctionID | Entry and edit range | Construction and continuation |
| --- | --- | --- |
| 473388 | `905e87c`, [905e896,905e89e) | Feature success through `905e8a1`, call `905e8c9`, resume `905e8d9` |
| 473389 | `a789738`, [a78975f,a789767) | Feature failure through `a78976a` and `9a6f992`, call `a7897af`, resume `a7897bf` |
| 500976 | `10c0b6ac`, [10c0b6d7,10c0b6dc) | MCP list object at `10c0b6dc`, call `10c0b6f9`, resume `10c0b709` |
| 500975 | `10c0a3a8`, [10c0a79f,10c0a7a7) | MCP get missing-server object at `10c0a7ce`, call `10c0a7ec`, resume `10c0a7fc` |
| 473390 | `b34d908`, [b34d91b,b34d923) | Async feature failure through `b34d926`, call `b34d96b`, resume `b34d97b` |
| 497351 | `e737708`, [e737818,e73781d) | Unknown command suggestion at `e73781d`, call `e737837`, resume `e737847` |
| 492902 | `94227c4`, [9439836,943983b) | Rejected `--sdk-url` host object at `9439845`, call `9439866`, resume `943987a` |
| 499686 | `963b4d4`, [963e996,963e99b), [963ed32,963ed3a) | Interactive TTY `--continue` empty (`963e9ce`) and resumed (`963ed73`) async branches (no non-blocking TTY fixture yet) |

For a second MCP list pair and a second `mcp get absent` pair, GDB supplies the native absent-sink value 2 at `8f5ce22` after lookup.
The two stock pushes returning to `8f5ce4e` grow the array from zero to two after the initial startup queue drained, while patched hits neither `8f5cde2` nor the queue.
A stored account also exposed a second eligibility event in FunctionID 482823.
The edit [`94cfb16`,`94cfb1b`) jumps to `94cfb4b` before allocation `94cfb1b`, literal 38f4 and wrapper call `94cfb46`.
Five more eligibility candidates in the census have no control.
Both artifacts report an empty server list and retain the dummy credentials.
CLI `auth logout` deletes the credential file, preserves the unconfirmed-revocation warning and did not exercise `bc153a9` (`d3809d9` in FunctionID 485098 is patched pre-construction at [d3809d9,d3809de)).
Interactive PTY `/logout` in FunctionID 243800 did exercise `100e5da2 -> bc153a9` (`claude_code.auth`) on stock while deleting `.claude/.credentials.json` on both binaries; edits [bc1526c,bc15271), [100e5d6e,100e5d73) and [100e5d87,100e5d8e) remove both caller object construction and the recorder body, alongside pre-construction caller skips [bc1d461,bc1d466), [fb64c37,fb64c3c) and [100c03d8,100c03dd) for the OAuth, token and callback login branches.

All 54 external `8f5cde2` sites now have pre-construction edits: the ten baseline edits plus 46 `analytics-async-*` edits (44 SESE-verified caller skips, Promise-capability resolve [b34d7d1,b34d7da) -> `8ae2fce` in wrapper FunctionID 6536, and companion pre-alloc skip [101188be,101188c3) -> `101188f5` preserving business call `90dff7a` in FunctionID 496783).
Paired `$pending` controls in [telemetry-lifecycle.test.ts](../../tools/test/aot/telemetry-lifecycle.test.ts) now additionally exercise `mcp add` (`501384` `async 10d3087f`), `mcp add-json` (`500974` `10c0a5d0`/`10c0a600` -> `async 10c0a605`), `mcp remove` (`500977` `async 10c0c32f`) and `mcp reset-project-choices` (`500978` `10c0c7ab`/`10c0c7c5` -> `async 10c0c7ca`) with stock pending-array growth and identical `.claude.json` mutations; the remaining 40 statically patched async branches still require positive runtime fixtures.

## Probe scope and remaining work

The [paired turns](../../tools/test/aot/privacy.test.ts) run a one-word prompt, successful command hook, failing stdio MCP and successful loopback API.
Stock with nonessential traffic disabled reaches all 52 builders, calls and wrapper returns.
Enabled stock reaches 50, plus the computed path and tool-schema sizes.
Both patched turns must have no wrapper entry at all.
All ordinary cases retain the original controls and probe the sampled builders and call instructions.
Only the dedicated turns enable the wrapper-wide assertion and the generated inline breakpoints.

The [observer](../../tools/test/aot/observe.gdb) selects the sampled attachment branch at `9b0f5cb` on both artifacts after computation.
It supplies tagged zero after the profiler draw at `8cc8fba` when reachable.
Both sample comparisons use 0.05 at `1221b498`.
The stock queue lengths at `8e6888f` and `8e68894` grow from zero to one and one to two.
These are instrumented controls. The normal matrix also runs without GDB.
A successful turn cannot establish that all earlier timing reads, shared settings, feature evaluations or state updates are safe to retain or remove.

The [23 follow-up return PCs](2026-12-17-aot-analytics-open.tsv) across plugin/delegation, resume, HTTP 400 entry and delayed SDK Bash/retention-sweep turns now have pre-construction edits and wrapper-wide `$analytics` controls in [telemetry-lifecycle.test.ts](../../tools/test/aot/telemetry-lifecycle.test.ts).
Interactive TUI startup, `Shift+Tab` permission-mode cycling (`107b1f62`, `ae5da06`) and `/logout` now also run under wrapper-wide `pty-analytics` observation (`$analytics = 1`, `$pty = 1`, `pending.gdb`) after closing 21 interactive TUI wrapper return sites (including split edit [a677eb9,a677ec0) + [a677ef7,a677f02) on 257910 preserving `%rbx` for `logForDebugging` `8e6dfa0`), alongside `@mention` file-read/attachment (`a0144e6` in 130938, split [a01d508,a01d50d) + [a01d6d1,a01d6d6) in 487039, [ae291d3,ae291d8) in 486232) and non-streaming fallback (`[9cd826e,9cd8273)` in 483221, `[cfe6af7,cfe6afe)` in 483279, `[9b29996,9b2999b)` in 488599).
Outside those covered paths, 3,421 of 3,580 direct `E8 -> 0x8e68732` wrapper sites remain unpatched—for example, HTTP MCP client returns `96f8ab2` (`482329`) and `9707242` (`482409`), where metadata stores at `9706fc0..9707075` interleave with business object mutations on `0x70(%rcx)..0xa0(%rcx)`.
These observations remain lower bounds.

| Recorder or queue boundary | Evidence, edits and remaining scope |
| --- | --- |
| Direct recorder body and remaining recorder sites | All 53 external calls to `9586390`/`95863ba` now have pre-construction edits (baseline edits plus 22 pure recorder body returns, dual-entry return `dafb5d8` on 134260, and ten SESE-verified caller skips across nine mixed bodies). Paired controls now additionally cover `add4a52` (`claude_code.permission_mode_changed` in 39275 on PTY `Shift+Tab`), `add4ad3` (`claude_code.at_mention` in 39276 on `@sample.txt`), and `cf434c4` (inline `OTEL_LOG_RAW_API_BODIES=true` in 100642). Statically patched survey, compaction, skill-activation and managed-settings recorder sites still lack live positive witnesses. |
| Prompt, tool and outbound trace headers | Closed for `c71d82f` (`claude_code.system_prompt`) and direct body `c71de3e` (`claude_code.tool`) in FunctionID 71630 via beta-tracing gate edit [92ac14e,92ac153) (30961) and [c71d36e,c71d373) (71630), plus outbound W3C `traceparent`/`tracestate` helpers `9fe2e4c` (100442), [971025b,9710260) -> `97102c5` (482435) and `b62e492` (17919), verified with paired HTTP MCP tool-call probes (`9710260`, `9fe2e69`). Wire-level first-party `traceparent` emission under internal `tengu_osier_pylon_trace` sampling schemas and propagator `b62e492` (`71582` at `9dcd5ab`) still lack positive wire witnesses. |
| Auth and refusal | Closed for both streaming `stop_reason: "refusal"` (`cf57e6e` in 100922) and non-streaming fallback `stop_reason: "refusal"` (`cfb0f1a` via `9ce16d8` in 483221, edits [9ce16a5,9ce16aa), [9ce74e0,9ce74e8), [cfafaa8,cfafab0)), plus interactive PTY `/logout` (`bc153a9` in 39272 from `100e5da2` in 243800). Synthetic OAuth sign-in, token refresh, callback (`bc1d461`, `fb64c37`, `100c03d8`) and tenant transitions remain statically patched without live positive witnesses because stock OAuth flows target hardcoded first-party endpoints. |
| Inline recorder queue | FunctionID 39282 [9587938,958828c) (`Logger.emit`) is structurally unreachable at `9587f1b` in 2.1.347: probing `OTEL_METRICS_INCLUDE_RESOURCE_ATTRIBUTES=true` and `OTEL_RESOURCE_ATTRIBUTES="department=engineering,team=core"` reaches `9587982 -> 9587c5c -> 9587d14 -> 9587eaa`, where `cmp DWORD PTR [rax+0xc], 0xffff494e` always sees `*(uint32*)($rax+0xc) == 0` because `LoggerProvider`'s processor slot holds a `JSFinalObject` `MultiLogRecordProcessor` wrapper rather than a bare `0xffff494e`/`0xffff494f` `BatchLogRecordProcessor` instance, branching at `9587eb1` to `9587c11 -> 8fa9a80 -> 8fa9814` (`AOT enqueue`). |

The [other recorder sites, exporters and worker mappings](2026-12-17-aot-native-privacy.md#limits-and-rejected-alternatives) remain open.
Include independent error, metric and span producers, console and Prometheus, alternate profiling, outbound trace headers, spool formats, retries and replay.
Require post-claim spare and live attach, remote control, worker lifetimes and alternate mappings.
Only the maintainer can accept equivalence or retirement under [ADR-0007](../decisions/0007-limit-agent-authority-to-proposals.md).
