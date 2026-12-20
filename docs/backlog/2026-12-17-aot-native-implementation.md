# Implement native-required 2.1.347 obligations by workstream

## Scope and ownership split

Scope: the 88 active Linux x64 `native-required` rows in [the obligation ledger](../research/2026-12-16-aot-obligations.tsv) across 23 families.
Excluded: 13 darwin-only `explicit-macos-keychain` rows.
Each family belongs to one worktree so no two branches edit the same family TOML or obligation rows.

## Workstreams

| Branch | Rows | Families | Wave | Primary seam |
| --- | ---: | --- | --- | --- |
| `aot-347/native-routing-context` | 14 | per-model-endpoint (5), local-prompt-ablation (2), per-model-context-window (1), resume-1m-model-defaults (1), signature-block-custom-endpoint (1), web-search-model (1), account-email-context (1), agent-memory-discovery (1), file-read-path-context (1 recheck) | 1 | request/prompt/context resolution and host request surfaces |
| `aot-347/native-tools-policy` | 12 | ask-user-question-unlimited (8), channel-access (3), auto-mode-local-classifier (1) | 1 | tool schema/descriptions, provider admission, native verdict resolver |
| `aot-347/native-agent-history` | 8 | workflow-history (4), disable-background-agent-kill-on-global-interrupt (2), subagent-preserve-tool-results (1), transcript-preserve-repl-history (1) | 1 | worker state, persisted history, interrupt ordering |
| `aot-347/native-picker-effort` | 24 | model-effort-ui (8), ultracode-opus46-max (9), custom-model-slots (5), fable-model-picker (2 recheck) | 2 | native picker/slider/effort/session state; one owner required |
| `aot-347/native-statusline` | 16 | statusline-footer-control (16) | 2 | native footer state, layout and status JSON |
| `aot-347/native-thinking` | 9 | thinking-display (9) | 2 | native live and expanded thinking rows |
| `aot-347/native-privacy-telemetry` | 5 | anti-trace (5) | gated | recorder and analytics producer boundaries; depends on the ADR-0014 caller map |

Wave 1 starts together from the current `research/aot-347-validation` tip.
Wave 2 starts after Wave 1 integration, or earlier only when GPT seam scouting has supplied exact addresses for that subsystem.
`aot-347/native-privacy-telemetry` waits for the host privacy stream to finish the analytics caller map so both lines do not edit `anti-trace.js`, `aot-linux.ts` and privacy tests at once.

## Per-worktree procedure

1. Produce a family map before editing behavior.
   For each assigned obligation record: the prior 2.1.337 anchor from `patches/<family>.toml`, the 2.1.347 seam (hook event, or image function ID/range from [the AOT image parser](../../tools/debug/aot-image.ts), census or disassembly/probe), chosen route, paired stock/patched observable, and any proposed loss.
2. Choose the smallest reviewed route.
   - Existing Mod hook or host preload surface when it runs before the decision being patched.
   - New `[[patches]]` record following [the AOT patch contract](../rules/AOT-Patches.md): `name` equals the owning TOML stem, exact `rationale_ref` line range, one logical feature.
   - Verified in-image byte edit in `tools/patch/aot-linux.ts` with original and patched hex, exact `verifyOutput` check, and receipt `aotEdits`, when no JS surface exists before the decision.
   - If the requirement cannot be met without loss, record the exact function IDs, offsets, probes and proposed partial or native-required wording; never claim success.
3. Prove with paired controls.
   Stock must show the positive trigger; the patched artifact must show the new behavior and preserve unrelated behavior. Use temporary homes, dummy credentials, loopback receivers and stubs; UI rows require a rendered PTY check.
   Run `just aot-verify`, `just aot-producer-check`, `just aot-test`, `just typecheck`, Biome and `just check`; `gdb` is supplied through the Nix dev shell.
4. Update assigned rows in the obligation ledger with evidence-backed proposals and update the affected rule, guide and backlog.
   Agents propose partial, portable and retirement dispositions; only the maintainer decides equivalence or retirement under [ADR-0007](../decisions/0007-limit-agent-authority-to-proposals.md).
5. Commit in logical commits on the worktree branch using [the commit rules](../rules/Commit-Messages.md). Never push.

## Escalation to GPT

A worktree raises a seam to GPT only with a concrete blocked item: the obligation key, inspected function IDs/offsets, disassembly or probe output, and the exact missing decision.
Use GPT for a hard native seam or a cross-family invariant conflict; keep tests, hooks, ledger and documentation work in the deepseek worktree.
A missing seam is a work item, not a stop point: record the probe result and continue with the remaining obligations in the worktree.

## Integration and shared files

Shared additive files: `runtime/aot/patches.toml`, `runtime/aot/mods/hooks/register.js`, `tools/patch/aot-package.ts`, `tools/patch/aot-linux.ts`, the obligation ledger, rules, guides and backlog.
A worktree edits only its assigned family entries, rows and tests, appends without reflowing unrelated records, and avoids unrelated refactors.
New in-image edits are additive family-named records with their own original/patched hex and verification; existing entries and checks stay unchanged.
Merge branches sequentially by rebasing onto the updated `research/aot-347-validation`; resolve additive conflicts in family order, rerun the full verification, and refresh the merged receipt hashes and test counts in the backlog.
No worktree changes `releaseEligible` or the existing privacy enforcement (`runtime/aot/anti-trace.js`, the existing producer edits in `tools/patch/aot-linux.ts`, privacy tests) unless it owns the gated privacy worktree.

## Boundary with the privacy gate

`releaseEligible` remained `false` during this workstream plan until the host privacy stream resolved the remaining coverage in [the native privacy audit](../records/2026-12-17-aot-native-privacy.md); the sole maintainer later recorded the bound admission in the [AOT release admission record](../records/2026-12-21-aot-release-admission.md).
This workstream plan closes feature obligations; it does not itself admit a release.

## Routing and context workstream record

See [the routing-context family map](../records/2026-12-17-aot-routing-context-family-map.md) for all 14 assigned obligations, prior anchors, 2.1.347 seams, paired observables and recorded losses.
`tools/test/aot/routing-context.test.ts` exercises the reviewed hooks against stock and patched binaries; `local-prompt-ablation/telemetry-unreachable` remains a privacy-boundary probe and `per-model-context-window` remains partial for known models.

## Native tools policy workstream record

See [the native tools policy family map](../records/2026-12-17-aot-native-tools-policy.md) for the 12 assigned obligations, prior anchors, 2.1.347 seams, paired observables and recorded losses.
`tools/test/aot/native-tools.test.ts` pairs stock and patched binaries for standard and extended `AskUserQuestion` schemas and descriptions, a six-question PTY call, channel feature and provider gates, and the `AskUserQuestion` `tool.offer` hook.
Eleven rows propose `portable`; `auto-mode-local-classifier/per-call-classifier-fallback` remains `native-required` with the inspected resolver addresses and missing-verdict probe recorded in the family map and ledger.

## Native agent history status

See [the native agent history family map](../records/2026-12-17-aot-native-agent-history.md) for all 8 assigned obligations, prior 2.1.337 anchors, 2.1.347 seams, paired observables and recorded losses.
The `aot-347/native-agent-history` workstream added the verified Ctrl+C guard pair (`0x1077dead` -> `0x114c2000`), `subagent_preserve_tool_results.enable_all_subagents` (`0xaaef8e7` in `fn#485579`), and `transcript_preserve_repl_history.skip_external_rewrite` (`0x9ac105d` in `fn#125250`) in `tools/patch/aot-linux.ts`, with paired stock/patched `--print` and interactive PTY coverage in `tools/test/aot/native-agent-history.test.ts`.
Four rows (`disable-background-agent-kill-on-global-interrupt` foreground handoff and cancel-only global interrupt, `subagent-preserve-tool-results`, and `transcript-preserve-repl-history`) propose `portable`; the four `workflow-history` rows (`advisory-preflight`, `assignment-provenance`, `bounded-human-history`, and `classifier-answer-provenance`) remain `native-required` with exact inspected function IDs (`fn#120554`, `fn#120555`, `fn#120557`, `fn#120558`, `fn#120829`, `fn#485743`, `fn#485747`, `fn#130578`), file offsets, Mod hook boundaries and paired interactive PTY Workflow witness recorded in the family map and obligation ledger.

## Native picker and effort workstream record

See [the native picker and effort family map](../records/2026-12-19-aot-native-picker-effort.md) for all 24 assigned obligations, prior anchors, 2.1.347 seams, paired observables and recorded losses.
The `aot-347/native-picker-effort` workstream added the additive `ultracode_opus46_max.capability_fallback` edit pair (`0x9863e49` -> `0x114c2100`), the `custom_model_slots.*` edits (9 entries, cave `0x114c2300..0x114c295e`), and the `model_effort_ui.*` edits (11 entries, cave `0x114c2a00..0x114c354d`, plus a 16-slot ASCII table in stock-zero RW `.data` alignment padding `0x0a3e8800..0x0a3e8fff`) in `tools/patch/aot-linux.ts`, alongside the reviewed `model-effort-capabilities` Mod hook (`runtime/aot/mods/hooks/model-effort-capabilities.js`) and paired stock/patched PTY and CLI coverage in `tools/test/aot/native-picker-effort.test.ts`.
Of the 24 assigned rows, 15 rows propose `portable` (5 Ultracode rows, 4 `custom-model-slots` picker/recognition/validation/default-effort rows, and 6 `model-effort-ui` rows), 5 rows (`ultracode-model-picker-max-fallback`, `ultracode-model-picker-persist-max-fallback`, `custom-model-slot-capabilities`, `model-echo`, `slider-scope`) propose `partial` with explicit losses, 4 prior `upstream_equivalent` recheck rows (`oauth-primary-picker-shows-local-fable`, `oauth-standard-picker-shows-local-fable`, `ultracode-effort-notification-max-fallback`, `ultracode-settings-report-max-fallback`) propose `retirement-proposed` pending maintainer review under [ADR-0007](../decisions/0007-limit-agent-authority-to-proposals.md), and 0 rows remain `native-required`.

## Native statusline workstream record

See [the native statusline family map](../records/2026-12-19-aot-native-statusline.md) for the 16 active `statusline-footer-control` obligations, prior 2.1.337 anchors, 2.1.347 seams, paired observables and recorded losses.
`statuslineFooterControlEdits` in `tools/patch/aot-linux.ts` (`0x114c2200` cave) and paired PTY/GDB controls in `tools/test/aot/native-statusline.test.ts` cover four `portable` rows: `statusline-footer-control-command-length-mount`, `statusline-footer-control-command-length-update`, `statusline-json-permission-mode` and `statusline-json-effort-level`.
The remaining twelve CLI, Zod schema and React compiler memo-cache footer-hide rows stay `native-required` with inspected function IDs, file offsets and negative probes recorded in the family map and obligation ledger.

## Native thinking display workstream record

See [the native thinking display family map](../records/2026-12-19-aot-native-thinking.md) for the 9 active `thinking-display` obligations, prior 2.1.337 anchors, 2.1.347 seams, paired observables and recorded losses.
`thinkingDisplayEdits` in `tools/patch/aot-linux.ts` (7 additive in-image edits at `0x9579f25`, `0xa751424`, `0xb01af35`/`0xb01af3b`/`0xb01b001`, `0xa29a9fd`, and `0xa6e2310`, bringing `aotEdits` to 519 while keeping `releaseEligible: false`) and paired PTY/GDB controls in `tools/test/aot/native-thinking.test.ts` cover five `portable` rows: `thinking-display-interactive-default`, `thinking-render-blocks`, `thinking-render-expanded`, `thinking-preserve-summary-boundaries`, and `thinking-render-live-complete`.
The remaining four coupled live-streaming rows (`thinking-render-live-delta`, `thinking-render-live-output`, `thinking-render-live-row`, and `thinking-clear-live-on-interrupt`) stay `native-required` with inspected function IDs (`fn#125055`, `fn#223219`, `fn#259196`), file offsets (`0xa6d3744..0xa6d3865`, `0x1220ae88` = 92-slot `useMemoCache`, `0x10817d7c..0x10817ede`), and held-SSE negative probe evidence recorded in the family map and obligation ledger.
