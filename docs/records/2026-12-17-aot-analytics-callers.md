# Linux x64 2.1.347 analytics callers

## Sample covered, admission blocked

The [original counterexample](2026-12-17-aot-native-privacy.md#remaining-live-counterexample)
now has paired controls for all [52 return PCs](2026-12-17-aot-analytics.tsv).
Other turns still deliver constructed arguments to the patched wrapper.
The [open sample](2026-12-17-aot-analytics-open.tsv) alone rules out [ADR-0014](../decisions/0014-enforce-privacy-outside-functional-mods.md) admission.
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

The [builder](../../tools/patch/aot-linux.ts) records exact original and replacement bytes for 57 caller edits, two profiler edits, four async edits and a separate MCP eligibility edit in addition to the earlier 21.
The [smoke test](../../tools/test/aot/smoke.test.ts) checks the 57 ranges against the receipt and rebuilt bytes.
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
| Inline frames of 6538 | 179 | Same flag 6. Each skips the wrapper entry. The combined turns probe every corresponding allocation PC. No positive inline allocation control, and the installed-sink branches can bypass the queue. |
| FunctionID 473386, body 5786 [8f5cde2,8f5ce96) | 1 | Allocation `8f5ce2d`, flag 7, queue call `8f5ce49`, alternate dispatch `8f5ce78`, async continuation `8ae2fce`. Jump from [8f5ce00,8f5ce05) to `8f5ce4e` to reload the completion token before the continuation. |

The inline table contains 180 frames for 6538.
Only 179 queue calls have that inline owner.
Do not infer one call per frame.
Closure 4303 (FunctionID 298958) points to `8e68732`.
In the enabled stock turn, `tengu_mcp_tools_commands_loaded` returned to `8ae81f9`.
The preceding call targets the generic stub `8a592fd`, which can jump through R9 at `8a59329`.
No direct E8 enumeration accounts for that edge.
The patched turn had no wrapper hit, but the upstream construction boundary for that computed path remains unknown.

## Async analytics and local logout

The [extended census](../../tools/debug/aot-census.ts) finds 54 E8 candidates for `8f5cde2`.
The [lifecycle fixtures](../../tools/test/aot/telemetry-lifecycle.test.ts) exercise three callers that reached installed dispatch even with nonessential traffic disabled.
Each caller now skips the argument builder and analytics await.

| FunctionID | Entry and edit range | Construction and continuation |
| --- | --- | --- |
| 473388 | `905e87c`, [905e896,905e89e) | Feature success through `905e8a1`, call `905e8c9`, resume `905e8d9` |
| 473389 | `a789738`, [a78975f,a789767) | Feature failure through `a78976a` and `9a6f992`, call `a7897af`, resume `a7897bf` |
| 500976 | `10c0b6ac`, [10c0b6d7,10c0b6dc) | MCP list object at `10c0b6dc`, call `10c0b6f9`, resume `10c0b709` |

For a second MCP list pair, GDB supplies the native absent-sink value 2 at `8f5ce22` after lookup.
The two stock pushes returning to `8f5ce4e` grow the array from zero to two after the initial startup queue drained.
A stored account also exposed a second eligibility event in FunctionID 482823.
The edit [`94cfb16`,`94cfb1b`) jumps to `94cfb4b` before allocation `94cfb1b`, literal 38f4 and wrapper call `94cfb46`.
Five more eligibility candidates in the census have no control.
Both artifacts report an empty server list and retain the dummy credentials.
Local logout deletes the file and preserves the warning that revocation was unconfirmed.
It did not exercise `bc153a9`.
The logout literal at `d3809e3` belongs to FunctionID 485098, which builds an object at `d3809de` and calls `bc1526c` at `d380a05`.
Other inbound candidates are `bc1d491`, `fb64c63`, `100c0404` and `100e5da2`.

The other 51 async candidates remain unresolved.
In a separate `mcp get absent` probe both binaries preserved the missing-server error and exit 1.
Patched still entered `8f5cde2` from `10c0a7ec` (500975) and `b34d96b` (473390).
Both reached the completion path without dispatch.
This proves the shared guard alone leaves caller arguments reachable.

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

A separate wrapper trace on the other fixtures recorded [23 further live return PCs](2026-12-17-aot-analytics-open.tsv).
For reproduction, break at the mapped wrapper in those runs and read the return from RSP and the length-delimited name as in the [native audit](2026-12-17-aot-native-privacy.md#static-census-and-limits).
Initial includes plugin and delegation cases, entry includes auth and error controls, SDK includes Bash and delayed shutdown.
These observations are lower bounds.

| Additional open boundary | Static evidence and proposed control |
| --- | --- |
| Direct recorder body | FunctionID 178755 [a04f8dc,a050670) moves metadata from RCX to RDX at `a0504ce` before `a0504de`. Exercise a skipped plugin and the second registration path `9e68f01`. |
| Prompt and tool | FunctionID 71630 [c71d36e,c71e794) loads name index 24bb2 before `c71d82f` and cached name +ddf30 before `c71de3e`. Capture both with a local prompt/tool fixture. |
| Auth and refusal | FunctionID 39272 [bc1526c,bc15436) merges at `bc1538d` before `bc153a9`. FunctionID 100922 [cf57a2a,cf57e92) merges at `cf57e4f` before `cf57e6e`. Require synthetic login, refresh, logout, tenant changes and a refusal distinct from HTTP errors. |
| Inline recorder queue | FunctionID 39282 [9587938,958828c) compares length with +48 and checks +68 before `9587f1b`. Exercise the store and growth paths near `9587fbe` and `958823a`. The pending-array control proves neither. |

The [other recorder sites, exporters and worker mappings](2026-12-17-aot-native-privacy.md#limits-and-rejected-alternatives) remain open.
Include independent error, metric and span producers, console and Prometheus, alternate profiling, outbound trace headers, spool formats, retries and replay.
Require post-claim spare and live attach, remote control, worker lifetimes and alternate mappings.
Only the maintainer can accept equivalence or retirement under [ADR-0007](../decisions/0007-limit-agent-authority-to-proposals.md).
