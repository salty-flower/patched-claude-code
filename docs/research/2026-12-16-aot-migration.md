# Claude Code 2.1.347 patch migration survey

## Release decision and research scope

**Keep 2.1.337 as the release target.**
2.1.347 can run useful local Mods even on the stock Linux executable.
The marker preload also works, but the observed privacy, routing and history gaps rule out promoting either fixture.
The [Linux experiment](../guides/AOT-Linux.md) now packages a shared section override and an expanded text Read row.
Those two paths work without a remote rollout override in the tested sessions.

Read the [runtime evidence](../records/2026-12-16-aot-runtime-probes.md) alongside the
[per-obligation inventory](2026-12-16-aot-obligations.tsv).
The inventory joins the [registry](../../patch-obligations/registry.json) to the
[2.1.337 decisions](../../patch-obligations/versions/2.1.337.json) and the TOML files owning their active entries.
It preserves 105 ported obligations, six earlier equivalence decisions and 58 retirements.
The 300 distinct active entries span 28 of 32 TOML files.
The 28 obligation families have different boundaries from the file set.
A shared entry can serve several obligations.
Counting files, entries or candidate APIs would give misleading coverage estimates.

Run `bun tools/debug/check-aot-survey.ts` to verify unique keys, prior dispositions, required platforms,
active file ownership and coverage against the repository.
The final columns propose an AOT route and record its limits under the [AOT contract](../rules/AOT-Patches.md).
The assessment column preserves observations about the original fixtures.

| Inventory assessment | Interpretation |
| --- | --- |
| gap | A concrete Linux observation contradicts a required behavior. |
| partial | A relevant part ran, with other requirements open. |
| candidate | An applicable extension surface exists. Full behavior has not been demonstrated. |
| host | Retain native authority or find a supported native setting. No complete Mod equivalent was established. |
| unknown | The necessary trigger, platform or observation is missing. |
| recheck | The earlier upstream equivalence needs fresh evidence before reuse. |
| historical | The earlier retirement remains recorded. Carrying it forward requires maintainer review. |

Every observation below is limited to the tested scope.
A declaration establishes an interface, not runtime reachability.
Line numbers refer to the exact embedded declarations identified in the [artifact record](../records/2026-12-16-aot-runtime-probes.md#artifact-and-observation-limits).
None of these judgments changes the [maintainer's admission decisions](../decisions/0007-limit-agent-authority-to-proposals.md).

## Privacy, credentials and native policy

[ADR-0014](../decisions/0014-enforce-privacy-outside-functional-mods.md) covers collection, construction, queues,
local output and replay independently of functional Mods.
With an unconditional submit refusal the model receiver saw zero requests while both OTLP streams arrived.
A model-request filter therefore cannot establish privacy.
The declarations also allow some collector records to bypass user hooks (6420–6432).
A successful marker before version output establishes neither producer order nor worker coverage.

| TOML stem | 2.1.347 finding and decisive check |
| --- | --- |
| anti-trace | Raw files and implicit assistant export both reproduced. Verify author attribution and served WebSearch text separately. Recheck removal of the served Agent list. |
| account-email-context | Filtering the final prompt cannot prove omission at context construction. Compare authenticated synthetic identity in parent and inherited child contexts while preserving login state. |
| local-prompt-ablation | Prompt composition sees a result. Verify local selection before remote fallback and inspect match bookkeeping and emission separately. General telemetry evidence does not identify this producer. |
| explicit-macos-keychain | No Keychain API in the embedded declarations. Test explicit selection before prefetch, synchronous and asynchronous reads, writes, deletion, lock failure, plugin child, doctor and resume on Darwin. |
| auto-mode-local-classifier | A tool verdict hook does not establish native fallback. Exercise adjacent calls with present, absent and unsupported server verdicts and verify the next valid verdict still wins. |
| channel-access | Native provider and channel admission precede message handling. Require legitimate allowed and denied fixtures and verify AskUserQuestion availability independently. |

## Model choice, dispatch and persistence

The actual Agent request adds evidence beyond the [older Mods review](2026-10-04-mods-patch-feasibility.md).
The native tool advertises effort and the tested ordinary child applies it.
Arbitrary model IDs remain outside the observed enum.
`turn.step` exposes model and effort (22048–22098), while the effective native state also controls retries,
picker hints, persistence and compaction.
Keep these checks together as required by [ADR-0016](../decisions/0016-keep-model-intents-behind-deterministic-host-admission.md).

| TOML stem | 2.1.347 finding and decisive check |
| --- | --- |
| custom-model-slots | Verify a second configured row, native validation without a probe, selection, saved state and restore. An injected setting alone cannot demonstrate recognition. |
| model-effort-capabilities | Exercise explicit capability declarations, retry after unsupported effort and truthful notice delivery. These entries belong to custom-model-slots. |
| model-effort-session | Check precedence across two models and two sessions, then restore saved defaults. Entries also serve Ultracode. |
| model-effort-ui | Check native slider scope, initial position, disabled states and both echoes after model changes. No native model picker appears in RenderComponent (14618). |
| subagent-model-effort | Ordinary Sonnet/low ran below Opus/high. Test custom IDs, omitted effort, fork inheritance and teammate variants. The ledger joins these entries to custom-model-slot-applied-effort. |
| per-model-context-window | The usage report ignored the per-model limit. Verify separate auto-compact, status and token-budget consumers across a switch. |
| per-model-endpoint | The global receiver and dummy key won. The observed wire path cannot identify the SDK branch. Exercise both create and count-token variants plus credential separation before evaluating a port. |
| signature-block-custom-endpoint | A synthetic signature survived custom-endpoint resume. Also check redacted and connector blocks, model changes and compatible first-party history. |
| resume-1m-model-defaults | Check the resolved default after alias expansion in a fresh process. Observing a large usage window alone does not exercise restore selection. |
| ultracode-opus46-max | Capability, valid choices, help, picker persistence and thin-client usage must agree. Recheck the two earlier notification and settings equivalences separately. |
| web-search-model | Capture a real local WebSearch fixture's auxiliary model selection and compare it with the parent. Ordinary agent routing is insufficient evidence. |

## Native interactions, tools and history

[ADR-0015](../decisions/0015-preserve-native-interactions-across-mod-adapters.md) requires the same identity,
entrypoint, layout, keyboard behavior and native persistence.
A replacement panel, tool or sidecar history would change those requirements.

| TOML stem | 2.1.347 finding and decisive check |
| --- | --- |
| agents-md-native-hook | The built-in module is visible in startup diagnostics. Test effective parent, project and child discovery, precedence and duplicates under the native loader per [ADR-0008](../decisions/0008-keep-native-agents-discovery-and-precedence-together.md). |
| ask-user-question-unlimited | Interactive schema still advertises four questions. Existing tools cannot be replaced by same-name registration (21322–21337). Test both schema variants, descriptions and a coherent larger batch. |
| disable-background-agent-kill-on-global-interrupt | Agent spawning cannot order native cancellation. Check foreground handoff and surviving background work across a real Ctrl+C. |
| file-read-path-context | Expanded text can display a basename. A wrapper clipped it and a fixed one-line fixture lacks generality. Exercise grouped and expanded rows for context, image, notebook, parts, PDF and text. Recheck the earlier unchanged-result removal. |
| later-command | Command registration and prompt submission are candidates (2614, 6174). Verify exact slash identity, suggestions, busy queue, list and session-only lifecycle. |
| statusline-footer-control | StatusLine can rewrite text and draw within a bounded row budget (15781–15828). It cannot establish CLI parsing, settings schema, command refresh, status JSON or the full native hint layout. |
| subagent-preserve-tool-results | Nested Read reached the child but its native JSONL row lacked toolUseResult. Check the expanded child transcript and reload before claiming preservation. |
| system-prompt-section-overrides | Ordered section tagging and hash-selected replacement worked. Verify missing-rule diagnostics, export, rebase, startup snapshot and malformed-input handling outside the compose fallback. |
| thinking-display | Streamed chunks exist (22021), but the render union lacks a dedicated Thinking site. Test the native live row, boundary preservation, transcript toggle and interrupt clearing together. |
| transcript-preserve-repl-history | session.append sees retained rows (16778–16921). Normal Read replay cannot show whether REPL wrappers were stripped earlier. Compare a genuine wrapper and virtual child before persistence and after restart. |
| workflow-history | Preserve worker bounds, immutable human evidence, assignment provenance and advisory preflight. A rewritten spawn prompt alone cannot retain the classifier's source distinctions. |

## Files with no active 2.1.337 entries

| TOML stem | Earlier disposition and scope |
| --- | --- |
| agent-memory-discovery | Five legacy discovery obligations retired. The active obligation in this family uses agents-md-native-hook. |
| fable-model-picker | API-key row retired. Recheck both prior OAuth picker equivalences under the corresponding account types. |
| mcp-result-rendering | All three historical rows retired. The expanded MCP sample already displayed both ends. An optional experiment must cover long strings, block arrays, warnings, errors and scrolling before proposing any new scope. |
| suppress-npm-native-installer-warning | Both npm warning obligations retired. The native executable probe supplies no reason to restore them. |

## Decision for the next implementation

Keep the existing extraction rejection and release gates.
Use the stock original-only harness to develop Mod experiments without depending on a private marker fixture.
Preserve the [current prompt contract](../guides/System-Prompt-Overrides.md#selection-contract):
a stale selected hash skips that rule with diagnostics, while malformed configuration must fail before dispatch.
A throw in composition falls back to native output.
A separate submit refusal can stop a turn, but does not alone establish the identity of the final vector.

Leave host privacy, credential selection, model authority and persistence unresolved until their producers and lifecycle are observable.
The [remaining acceptance work](../backlog/2026-12-16-aot-validation.md) includes the missing Darwin runtime.
No target bump, feature retirement or automatic release follows from this survey.
