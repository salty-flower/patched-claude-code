# Linux x64 2.1.347 picker, footer and thinking seams

## Native decisions and feasible slices

No complete family fits a demonstrated Mod event.
Only the interactive thinking default has a local byte substitution with stock controls for both outcomes.
The proposed byte has **not** run in a modified image.
“Blocked” below means the stated route lacks an essential decision or state transition.
It leaves native implementation open.

| Family and [ledger](../research/2026-12-16-aot-obligations.tsv) scope | Smallest proposal and verdict | Principal risk |
| --- | --- | --- |
| [model-effort-ui](../../patches/model-effort-ui.toml) · 8 | Partial stock behavior. Reuse native per-session selection and trace the resolver before editing echoes. | Session versus persisted model scope |
| [ultracode-opus46-max](../../patches/ultracode-opus46-max.toml) · 9 | Single-branch fix blocked. Extend the native eligibility predicate only after proving max and policy checks. | Over-admission or saving xhigh |
| [custom-model-slots](../../patches/custom-model-slots.toml) · 5 | Partial. Test catalog input plus capability declarations. A second environment alias alone cannot add a native row. | Recognition and validation diverge |
| [fable-model-picker](../../patches/fable-model-picker.toml) · 2 | OAuth equivalence blocked on both account controls. Leave stock intact. | API-key evidence cannot establish OAuth behavior |
| [statusline-footer-control](../../patches/statusline-footer-control.toml) · 16 | Partial. Preload argument consumption and child-input rewriting are candidates. Native layout and schema remain blocked. | Stale memoized rows and missing command |
| [thinking-display](../../patches/thinking-display.toml) · 9 | Local default edit feasible. Full live display blocked on state, folding and rendering. | Duplicated or stranded summaries |

[Embedded declaration evidence](../research/2026-12-16-aot-migration.md) limits `ui.render` (14618) to registered sites.
StatusLine (15781–15828) controls its own rows.
Neither exposes the picker, slider, surrounding footer or a dedicated thinking row.
`command.register` adds commands without access to built-in callbacks.
`session.start` has no demonstrated setter for their closures or pre-parse schema.
`prompt.compose` and `prompt.context` change prompt material.
`turn.step` (22048–22098) and `http.fetch` can affect a turn or request after selection.
Stream chunks (22021) and `session.append` (16778–16921) do not own React identity, interrupt handling or native persistence.
The [preload](../rules/AOT-Patches.md) precedes startup, but no reviewed binding reaches those compiled locals.
Keep [native interaction identity](../decisions/0015-preserve-native-interactions-across-mod-adapters.md).

## Evidence and reproduction

Pinned [stock digest](../rules/AOT-Patches.md) verified before copying to an executable fixture.
Decimal root FunctionID, hexadecimal ELF file offsets, end exclusive.
Tables group legacy invariant suffixes by decision and link the owning TOMLs above.
The [probe](../../tools/debug/aot-seams.ts) prints ID, start, end, candidate PC and reference.
It infers property names from `NamesOfSites[(imm−0x13e4000)/2]` in 16-bit slots.
The cache stub at `8a7eb8f` reads a word at R13+RDI.
The base follows the observed immediate range and matching keys such as `join` at `15160f4` in 121381.
It also recognizes selected constant resolvers, negative R13 loads and E8 edges.
Misses include inlining, other encodings and indirect calls.

```sh
bun tools/debug/aot-seams.ts 'call 9863e20|r13-2a27b8|key ANTHROPIC_CUSTOM_MODEL_OPTION'
bun tools/debug/aot-seams.ts 'key |literal |call 9287f4e' '^(29466|251985|221852)$'
objdump -D -b binary -m i386:x86-64 -Mintel --start-address=0x9579eb4 --stop-address=0x9579f44 staging/2.1.347/platform-merge/linux-x64/claude
```

Disassemble from the [body boundary](2026-12-17-aot-image.md) before setting breakpoints.
An exploratory stop at `b01aff7` inside a REX-prefixed instruction caused a debugger-run fault.
Discarded that run and repeated at `b01aff6`.
GDB 17.2 warned about the loadable .bun section outside segments as in the [producer audit](2026-12-16-aot-producers.md).
Used the [mmap catchpoint](../../tools/test/aot/observe.gdb) with base = returned address minus `89d2000`, entry return PC = *RSP minus base.
Final controls exited normally.
The [PTY fixture pattern](../../tools/test/aot/mods.test.ts) used 110×35, temporary trusted home, user settings only, dummy API key, loopback API and proxies, nonessential traffic disabled, Opus 4.6.
Only described hits are dynamic evidence.
Other PCs are static leads.

## Picker and effort ownership

Give all four families to one owner.
Resolve session and saved defaults before changing eligibility, then verify both echoes and footer consumption.
Stock Right then `s` in `/model` moved High to Max, echoed session-only max and sent `output_config.effort=max`.
After reopening and cancelling the slider, `/effort ultracode` still rejected Opus 4.6.

| Legacy rows | Native seam and evidence | Smallest next paired control |
| --- | --- | --- |
| model-import, model-echo, inline-echo | 250942 `b0720c4–b076f8e` reads onSelect at `b07211d`, increase at `b074f86`. “Set model to” stored at `8e1ddae` in R13−2a27b8. Picker hit 496928 `101ff890–10200024` at `101ffbc7`, inline hit 484773 `d315fee–d31643e` at `d316259`. | Inline switches saved the default without an effort echo. Compare A→B→A, fast mode, cancel, Enter, session-only and restart against sent effort. |
| model-effort-current, slider-import, slider-initial, slider-scope, slider-guard | 235004 `ff63d76–ff690f0` calls 234972 at `ff63f29`, 235002 at `ff640fb/ff6428a`. Live return `ff639cc` from 40430 `9287f4e–92882ae`. 40413 `9287d78–9287f4e` reads sessionEffort, settingsEffortTable and mainLoopModel. 175161 `9601aea–9604d14` compares state around `960345a–9603609`. | Trace these reads through CLI pin, unsupported model and org cap. Compare initial position, current status, arrow scope and restart. Guard and write ownership still open. |
| ultracode capability, valid-options | 40336 `9863e20–9863e86`. Command 121390 `d67849c–d678970` calls at `d6784d4/d678515`. GDB saw returns 7 then 6 at `9863e7f`. 121383 `d677590–d677614` calls at `d6775bb` before the options suffix. | Require max-only acceptance, xhigh preference and rejection of unsupported, disabled and capped cases. Preserve off and auto. |
| help-menu, usage-hint, thin-client-usage | Help hit 121381 `d67745c–d677590` at gate return `d677481`. 122230 `9ba87b6–9ba88b2` return `9ba8817` hit. 485792 `d679712–d679a2a` calls at `d679891` near noninteractive output. | Stock help omitted Ultracode. Compare help, hints and thin client with command acceptance. Thin-client attribution unconfirmed. |
| model-picker, model-picker-persist, settings-report, effort-notification | Picker gate `b0750c0` static, slider return `ff64302` live. Trace 496928 sessionEffort `101ff902`, effort `101ff9b7`, 175161 gates `960419a/9604416/9604494` and 175181 `e665552–e665a92` unavailable event `e6658c4`. | Compare actual stored effort, toggle, restart, settings report and notification with max and xhigh. Neither prior equivalence recheck is settled. |
| append-second-custom-model-option, recognize-second-custom-model-option, validate-second-custom-model-option-without-probe | 53238 `a1973a8–a19c12e` reads option/name/description at `a197441/a197548/a197575`. 29262 `a89b8e2–a89c1fa` checks option at `a89ba7a`. 178663 `9630766–96309ac` classifies custom_option_env. 30014 `b8fd6da–b8fdbd6` reads option then validatedModels. | With both variables set only slot one appeared. Inline slot two saved with an unrecognized-model warning. 30014 entry did not hit. Trace actual validation requests with a rejecting stub, both slots, duplicate and unknown IDs. |
| custom-model-slot-capabilities, custom-model-slot-default-effort | [Capabilities](../../patches/model-effort-capabilities.toml) lead 7599 `8f5e274–8f5eb30` reads CLAUDE_CODE_MODEL_CAPABILITIES. 40337 calls 7633 at `9b82e51`, which calls 7599 at `8f5edbc`. [Session defaults](../../patches/model-effort-session.toml) converge on 40413. | Test native declaration syntax and precedence before translating slot env. Compare omitted versus explicit effort, rejection latch and retry. The separate partial Agent row stays outside scope. |
| Fable OAuth primary and standard | 52976 calls 53238 at `a192bee`. 53222 `a1952d8–a196486` has fable at `a1956a2`. 257770 `b0a0cd2–b0a0fdc` loads Fable 5.2 at `b0a0da8`. Both bodies hit with an API key. | Stock showed Fable 5.2. Require separate synthetic OAuth tiers without bootstrap options, then disabled and consent controls. Do not reopen the retired API-key row. |

**Rejected shortcut.** At `9863e44`, 40336 calls 40337 `9b82d3e–9b82fc2`.
Opus returned false (6) at `9863e49`.
Changing `9863e4e` from `742f` to `9090` would send every false result through the remaining checks without proving max support.
The xhigh literal at `9b82f56` did not hit on that rejection.
Trace the earlier return and candidate policy helper `92873cc` before considering a conditional fallback.

## Status line and built-in footer

| Legacy rows | Native seam and evidence | Smallest next paired control |
| --- | --- | --- |
| cli-option, schema | 271309 `8e31b1a–8e39730` loads permission option at `8e33bce`, continue at `8e33e2e`. 10089 `b0cd676–b0cdde2` loads command at `b0cd687` and schema description at `b0cdb77`. No ASCII --hide-builtin-footer. | Probe argv before Commander. Consuming it in preload loses native help/schema. Test bare, selective, invalid and footer-only settings. |
| command-length-mount, command-length-update | Both length calls hit. 253805 `b19ba89–b19bde7` at `b19bbd8` and 257421 `b1a0088–b1a00e4` at `b1a00c6` call `8c0999e` immediately after command loads. Result path 498514 calls interior `b1a008c` at `b196b7d`. | Guard both missing commands before length while retaining real lengths. Test mount, remove, restore. Do not change the shared length stub. |
| render-state, render | 253214 `a456e1a–a45a2d8` reads statusLine at `a45766f` and renderVersions at `a45774b`. 253212 `b1998f0–b19b52c` reads padding at `b19adad`. 253814 `b19d332–b19e960` owns StatusLine rows. All hit. | Keep subscriptions and custom child mounted. Toggle all then individual rows without stale space or lost custom output. |
| mode-hint, mode-hint-narrow | 252087 `a431f10–a43fa9c` loads chat:cycleMode at `a43236f`. Wide PTY hit cycle at `a4376d0`. Alternate cycle sites `a437f06/a4381db` unassigned. | Resize through compact and expanded states. Hide the hint while keeping Shift+Tab functional. |
| effort-level, effort-notification | Effort-level key stored at `a2399fb` in R13−28e908. 256878 `a56fbe8–a56fd2a` reads queue, 256879 `a56fd2a–a56fe34` references updateEffortText at `a56fda2`. Both hit. | Clear queued and cached text, restore identical effort on unhide. Leave resolver 40430 to picker owner. |
| rate-limit-warning, rate-limit-warning-deps | 253794 `a5456ce–a545786` reads limits/model/effort/addNotification at `a5456d5–a545705`. 257403 `a571638–a571b3a` reads rateLimitType. 257404 `a571b3a–a5722ea` reads overageDisabledReason. | Force a warning then hide during a delayed overage reply. Recompute on settings changes. Pending-key cancellation remains unlocated. |
| clipboard-image-hint-context, clipboard-image-hint | No exact ASCII “Image in clipboard”. 256801 `107aecf4–107aee0e` has chat:imagePaste and “no image in clipboard” at `107aed3a/107aed69`. This is insufficient evidence for the successful probe. | Blocked until a synthetic positive clipboard triggers the hint. Verify availability survives hiding and paste still works. |
| statusline-json-permission-mode, statusline-json-effort-level | 257420 `b19f920–b1a0088` reads permissionMode at `b19f981`, effortValue at `b19fc8a`, calls 251985 `b196ec0–b1981c0` at `b19fdef`. Builder calls 40430 at `b197c26`. | Command stdin contained effort.level=high and neither flat field despite visible auto mode. A child wrapper could flatten effort only. Trace native object construction and verify both fields on mode and model changes. |

## Thinking lifecycle

| Legacy rows | Native seam and evidence | Smallest next paired control |
| --- | --- | --- |
| interactive-default | 29466 `9579eb4–9579f44` reads showThinkingSummaries at `9579f12`. Unset hit `9579f22` then `9579f2d`, false only the latter, true hit summarized at `9579f33`. | **Candidate `9579f25` 06 → 07** in `418d4606`. Only change nullish fallback to true. Preserve explicit return `9579f40`, noninteractive arm `9579ec6` and explicit false. Compare unset updates → summarized, true, false, CLI and print. |
| render-live-delta, render-live-complete | 127385 `a6e1fe0–a6e26e2` reads onStreamingThinking at `a6e2016` and calls 125055 `a6d2c56–a6d3a3c` at `a6e207e`. Delta hit `a6d37c8` and thinking_progress `a6d3848`. Completed stream reached `a6e229b/a6e2309`. | Feed delayed chunks and a signature. Preserve progress, append only text, clear once on completion. Callback write and ownership unproved. |
| render-live-output, render-live-row | 222058 `a855c20–a8678ac` reads latestThinkingSummary at `a85709a/a85ae3d`, loads Thinking/Thought at `a85cfbf/a85cfcc`. Held SSE showed token progress without the marker. | Trace focused main subscription and memo slots before adding the live child. Test focus switches and one copy after completion. No verified insertion site. |
| clear-live-on-interrupt | Esc reached 259196 `10816b22–10818db4` from `1077dce1` and salvage at `10817ede`. No hit at thinking `10817d8b`, thinkingStartedAt `10817ddf` or `10817e47` on held delta. | Require a positive virtual-message save before clearing. Verify no stale row on next turn or duplicate on resume. |
| preserve-summary-boundaries, render-blocks, render-expanded | 115426 `a28fb32–a29bfb4` hit thinking at `a294c98` near toolUseCount. Stock hit Thought at `a85cfcc`. Ctrl+O reached 221852 `b01ad60–b01b712` with isTranscriptMode, verbose and thinking reads at `b01addc/b01adee/b01ae0a`. | Even summarized requests showed duration only in chat and the marker in transcript. Trace folding before renderer admission. Test two summaries around tools, whitespace, narration and Ctrl+O. Exact split branch unresolved. |

Keep the thinking edit local to 29466.
The shared helper 29015 `9b786ba–9b7878c` has a similar fallback at `9b78740` but that instruction did not hit.
Request conversion also reached 127755 `9e4f0d6–9e4f206`.
Changing transport alone cannot recover the row.

## Integration boundary

Picker owns 40413, 40430, 175161 and 40336.
Footer reads resolved effort and owns notification visibility, status JSON and layout.
Thinking owns stream state and transcript admission.
Coordinate the shared prompt area with a combined narrow PTY, active stream, effort change and interrupt.
No overlapping byte edit established.
Any future edit needs exact original and replacement checks, verifyOutput and receipt aotEdits under the [contract](../rules/AOT-Patches.md).
No ledger, privacy or release decision follows from this scout.
