# Linux x64 2.1.347 native agent history family map

## Scope

This workstream owns eight `native-required` obligations for Linux x64 2.1.347:
`workflow-history` (advisory preflight, assignment provenance, bounded human history and classifier answer provenance),
`disable-background-agent-kill-on-global-interrupt` (foreground handoff and cancel-only global interrupt),
`subagent-preserve-tool-results`, and `transcript-preserve-repl-history`.
The stock input is `staging/2.1.347/platform-merge/linux-x64/claude` with SHA-256 `4e4eea994ca6eb684ac161b897e1871aa286d900b57cd7a0a813c96cdc394fb9`.

## Anchors and 2.1.347 seams

### disable-background-agent-kill-on-global-interrupt

- Prior 2.1.337 anchors:
  `patches/disable-background-agent-kill-on-global-interrupt.toml` uses `useCancelRequest`'s foreground-to-background handoff on Escape
  and forces the global interrupt callback into cancel-only mode (`rationale_ref` `reference/v2.1.88/sources/src/hooks/useCancelRequest.ts#L156-L217`).
- 2.1.347 seam:
  The gesture dispatcher at file offset `0x1077dead` (`49 8b b5 38 6c d5 ff`, in the function that accepts `"escape"` and `"ctrl_c"`) is preceded by validation of `"stop-background-work"`.
  A 34-byte cave is available in verified zero padding at file offset `0x114c2000`, in the executable `PT_LOAD` mapping and outside the AOT function tables.
- Chosen route:
  Add an additive verified in-image edit pair in `tools/patch/aot-linux.ts`.
  Redirect `0x1077dead` to the cave; there compare the gesture JSValue against `"ctrl_c"` (`0x1220e070`), return JS `false` through the existing return-false epilogue (`0x1077e20c`) for `"ctrl_c"`, and otherwise replay the original load and jump back to `0x1077deb4`.
- Paired observable:
  A PTY fixture starts three synchronous Agent calls, sends two global interrupts, and exits with `/exit`.
  Stock 2.1.347 passes the existing double-Escape handoff fixture (the agents move to background and all streams stay connected) but fails the double-Ctrl+C fixture: the transcript contains `agents_killed` / `Background agents stopped`.
  The patched executable passes both fixtures, keeps foreground handoff on Escape and suppresses the background kill on Ctrl+C.
- Status:
  Implemented in `tools/patch/aot-linux.ts` as two verified additive edits:
  `disable-background-agent-kill-on-global-interrupt.ctrl_c_guard` at `0x1077dead` (`498bb5386cd5ff` -> `e94e41d4009090`) and `disable-background-agent-kill-on-global-interrupt.ctrl_c_guard_cave` at `0x114c2000` (34 zero bytes -> `4c8b4da04c8b1565c0d400e8b7de61f70f84f6c12bff498bb5386cd5ffe992be2bff`).
  The cave compares `-0x60(%rbp)` against the `"ctrl_c"` constant at `0x1220e070`, returns JS `false` through the existing epilogue at `0x1077e20c`, and otherwise replays `mov -0x2a93c8(%r13),%rsi` and jumps back to `0x1077deb4`.
- Verification:
  `just aot-verify` and `just aot-build` pass with the new receipt.
  `tools/test/aot/native-agent-history.test.ts` runs `tools/test/background-agent-interrupt-pty.ts` in paired PTY fixtures: stock and patched both pass Escape foreground handoff, stock fails double Ctrl+C with an `agents_killed` transcript and patched passes with all background streams connected.
- Proposed loss:
  None for the two obligations; the edit preserves Escape ordering and cancels only the stop-background-work request on global Ctrl+C.

### subagent-preserve-tool-results

- Prior 2.1.337 anchor:
  `patches/subagent-preserve-tool-results.toml` removes the opt-in guard in `runAgent` so `toolUseContext.preserveToolUseResults = true` is set for every subagent (`rationale_ref` `reference/v2.1.88/sources/src/tools/AgentTool/runAgent.ts#L716-L719`).
- 2.1.347 seam:
  `body[46314]` (`fn#485579`, `0xaaef25e..0xab0f5c0`, entered from `fn#119433` at `0xaaef228`) is the compiled `runAgent` async-generator body.
  In stock 2.1.347, `Agent` passes `preserveToolUseResults: !pe()` (`true` only when `host.launchOptions.isInteractive()` holds, `false` in `--print` / non-interactive hosts) and local `Workflow` `agent()` (`body[153253]` `fn#485743`) omits `preserveToolUseResults` (`undefined` even in interactive TUI).
  At `0xaaef462..0xaaef472`, `fn#485579` reads `arg.preserveToolUseResults` (site `0x1461556`) into `[rbp-0x198]`, and at `0xaaef8e7..0xaaef8f5` copies `[rbp-0x198]` (`48 8b 95 68 fe ff ff`, `mov rdx, QWORD PTR [rbp-0x198]`) into async-generator state slot `[rax+0x118]` (`48 89 90 18 01 00 00`).
  At `0xaafc7db..0xaafc858`, the generator step loads `[rbx+0x118]`, calls `toBoolean` (`0x89fdb0e`), skips via `0xaafc7e7` (`74 6f`, `je 0xaafc858`) when falsy, and otherwise writes `true` (`0x7` at `0xaafc849`) onto `toolUseContext.preserveToolUseResults` (`[rbx+0x568]`), which feeds all ten downstream consumers (`body[27432]` `fn#487422`, `body[27433]` `fn#132672`, `body[28701]` `fn#486864`, `body[28812]` `fn#132653`, `body[28816]` `fn#132673`, `body[28982]` `fn#488837`, `body[43451]` `fn#132674`, `body[163514]` `fn#136023`, `body[195079]` `fn#491329`, and `body[260842]` `fn#497299`).
  Forcing only `body[27433]` (`0x9f27f44`) in the earlier probe failed because the remaining nine compiled consumers still read `toolUseContext.preserveToolUseResults` as `false` or `undefined`.
- Chosen mechanism:
  Add an additive 7-byte in-place verified edit `subagent_preserve_tool_results.enable_all_subagents` in `tools/patch/aot-linux.ts` at ELF file offset `0xaaef8e7` (`488b9568feffff` -> `418d5607909090`, `lea edx, [r14+0x7]; nop; nop; nop`), storing JS `true` (`0x7`) into `[rax+0x118]` for every `runAgent` invocation.
- Paired observable:
  Paired stock and patched subagent runs delegate a child `Read` call on a local fixture file across non-interactive `--print` `Agent` execution and interactive PTY `Workflow` / `Agent` TUI execution ending with `/exit`.
  Whenever stock omits or passes `false` for `preserveToolUseResults`, stock child JSONL (`subagents/agent-*.jsonl`) omits top-level `toolUseResult` while retaining `CHILD_FILE_CONTENT` in message content, whereas patched child JSONL preserves structured `toolUseResult` (`file.filePath` and `file.content`) while preserving parent `toolUseResult`.
- Status:
  Implemented in `tools/patch/aot-linux.ts` as verified additive edit `subagent_preserve_tool_results.enable_all_subagents` at `0xaaef8e7` (`488b9568feffff` -> `418d5607909090`) and covered in `tools/test/aot/native-agent-history.test.ts` across paired `--print` `Agent` and interactive PTY `Workflow` worker `Read` executions.
- Proposed loss:
  None (`portable`).

### transcript-preserve-repl-history

- Prior 2.1.337 anchor:
  `patches/transcript-preserve-repl-history.toml` short-circuits `cleanMessagesForLogging` right after loggable-message filtering, normalization, and optional `withHostMarks` mapping so external transcripts return `s` instead of running `collectReplIds` and `transformMessagesForExternalTranscript` (`rationale_ref` `reference/v2.1.88/sources/src/utils/sessionStorage.ts#L4369-L4460`).
- 2.1.347 seam:
  Closure-table tracing resolved the earlier `Array.prototype.flatMap` misattribution: `body[23267]` (`fn#135270`, `0x9b1de92..0x9b1e17d`) instantiates closure `0x139f3` (`body[23580]` `fn#146922` at `0x9b3232c`, `resumedFromIncompleteThinking`) at `0x9b1deae` and invokes `.flatMap` (site `0x141a74a`) with closure `0x139f4` (`body[23581]` `fn#146923` at `0x9b32366`, stripping `REPL` `tool_use`/`tool_result` blocks and deleting `isVirtual`, `virtualInResumeRun`, and `madeBy`) at `0x9b1dee9`, making `body[23267]` `transformMessagesForExternalTranscript`.
  Its sole caller is `body[22902]` (`fn#125250`, `0x9ac0e06..0x9ac10e8`, `cleanMessagesForLogging`), which is invoked by transcript persistence, sidechain logging, compaction, and `--fork-session` (`body[22983]` `fn#127355` at `0x9ad0976`, `body[36002]` `fn#232415` at `0xa52a52a`, `body[47937]` `fn#486708` at `0xac41331`, `body[51787]` `fn#100502` at `0xaee1ea3`, `body[158153]` `fn#127380` at `0xd85629c`, and `body[278543]` `fn#499721` at `0x1099ee84`).
  In `fn#125250`, `0x9ac0e31..0x9ac105a` computes `s = e.filter(isLoggableMessage).map(normalize)` and optional `withHostMarks` into `r15`; all four branches converge at `0x9ac105d` (`e8 78 72 92 ff`, `call 0x93e82da`), where a defined `wp().project?.currentSessionCodeMode` (sites `0x141a6ec` and `0x141a6ee`) returns `r15` at `0x9ac1082` (`4c 89 f8 5b 41 5f c9 c3`) and `undefined` falls through to `body[22943]` (`fn#135267` at `0x9acabde`, `collectReplIds`) and tail-jumps (`0x9ac10e3`: `e9 aa cd 05 00`) to `fn#135270` (`0x9b1de92`).
  External 2.1.347 builds omit `CLAUDE_REPL_MODE` and constant-fold `USER_TYPE === "ant"` off so fresh interactive sessions do not register a live `REPL` tool, while external persistence and `--resume <id> --fork-session` execute `fn#125250` on any REPL-bearing session JSONL.
- Chosen mechanism:
  Add an additive 5-byte in-place verified edit `transcript_preserve_repl_history.skip_external_rewrite` in `tools/patch/aot-linux.ts` at ELF file offset `0x9ac105d` (`e8787292ff` -> `eb23909090`, `jmp 0x9ac1082; nop; nop; nop`), returning `r15` (`s`) right after native loggable filtering, normalization, and optional `withHostMarks`.
- Paired observable:
  Seed a project session JSONL containing `REPL` `tool_use` and `tool_result` wrapper rows, `"isVirtual": true` child `Read` `tool_use` and `tool_result` rows, and a non-loggable `progress` row, then run interactive PTY `--resume <id> --fork-session`, submit a stubbed follow-up turn, and exit with `/exit`.
  Stock 2.1.347 strips the `REPL` `tool_use`/`tool_result` blocks and deletes `isVirtual` from the virtual child rows in the forked session JSONL; patched 2.1.347 preserves both the `REPL` wrapper rows and `"isVirtual": true` while still filtering out `progress` rows.
- Status:
  Implemented in `tools/patch/aot-linux.ts` as verified additive edit `transcript_preserve_repl_history.skip_external_rewrite` at `0x9ac105d` (`e8787292ff` -> `eb23909090`) and verified in `tools/test/aot/native-agent-history.test.ts` via paired interactive PTY `--resume <id> --fork-session` and forked-session reload controls.
- Proposed loss:
  None for the `cleanMessagesForLogging` obligation (`portable`; live `REPL` tool registration remains upstream-disabled in external builds and was outside `patches/transcript-preserve-repl-history.toml`).

### workflow-history

- Prior 2.1.337 anchors:
  `patches/workflow-history.toml` injects `tools/runtime/workflow-history.ts` across four obligations (`rationale_ref` `reference/v2.1.88/sources/src/tools/AgentTool/runAgent.ts#L510-L530` and `reference/v2.1.88/sources/src/tools/AskUserQuestionTool/AskUserQuestionTool.tsx#L194-L280`):
  `advisory-preflight` appends `AskUserQuestion` and `{ userHistoryTurns }` guidance to both the `Workflow` tool prompt and `# Workflow authoring reference`;
  `assignment-provenance` tags relayed human context with `origin: { kind: "human" }` and coordinator task prompts with `origin: { kind: "coordinator" }` while aligning transcript-display unwrapping;
  `bounded-human-history` validates `opts.userHistoryTurns` (`0..64`, default `8`), snapshots `messages` once at workflow start (ADR-0010), and relays chronological human turns plus validated `AskUserQuestion` exchanges;
  `classifier-answer-provenance` emits `[User answered ...]` in permission-classifier normalization only when `sourceToolAssistantUUID` matches a prior assistant `AskUserQuestion` `tool_use` block and `toolUseResult` carries structured `questions`/`answers`.
- 2.1.347 seams:
  - Framing, provenance gate, and history selector:
    `body[152830]` (`fn#120552`, `0xd618fbe..0xd619160`) and `body[152832]` (`fn#120554`, `0xd6195c6..0xd619622`) join task and history frames;
    `body[152833]` (`fn#120555`, `0xd619622..0xd6196a8`) evaluates `CLAUDE_CODE_WORKFLOW_PROMPT_PROVENANCE` / `tengu_bubbly_harbor`;
    `body[152835]` (`fn#120557`, `0xd619850..0xd6199ac`) unwraps task headers via `.startsWith`/`.slice` for transcript display;
    `body[152836]` (`fn#120558`, `0xd6199ac..0xd61a7d2`) selects at most one human relay turn via `fn#26265` (`0x9b77c10`) and `fn#32757` (`0xa7aaee6`), checking `strictHuman` (`0xd619a3d`), `textNotTyped` (`0xd619a49`), and `text` (`0xd619a55`) while skipping tool results and `AskUserQuestion` exchanges.
  - Option allowlist and local `agent()` runner:
    `body[153082]` (`fn#120829`, `0xd6301e2..0xd630e12`) validates `agent(prompt, opts)` (`sharedHeadLength` at `0xd630a0c`) and rebuilds a fixed 11-field option object that drops `userHistoryTurns` (`"userHistoryTurns"` is absent from AOT `Identifiers` and `Text`);
    `body[153291]` (`fn#485747`, `0xd64c466..0xd64e30f`) hashes normalized options into the workflow replay journal before launching `body[153253]` (`fn#485743`, `0xd63f6a0..0xd648cc0`);
    `fn#485743` invokes `agent.spawn`, runs auto-mode checks, calls `fn#120558` at `0xd64382d` (`call 0xd6199ac`) against live `e.messages` rather than a workflow-start snapshot, calls `fn#120554` at `0xd64389c` (`call 0xd6195c6`), and constructs `promptMessages` without `origin: { kind: "human" }` or `origin: { kind: "coordinator" }`.
  - Classifier normalizer and authoring reference:
    `body[159989]` (`fn#130578`, `0xd97c764..0xd98cd1a`) normalizes permission-classifier transcripts (`toolResultRewritten` at `0xd986814`/`0xd987fa2`, `harnessMarked` at `0xd989984`/`0xd98c666`, `placed[71919]` `"[User answered "` in `Text` at `0x6594e2f`/`0x67b220e`) without verifying `sourceToolAssistantUUID` against a structured `AskUserQuestion` `toolUseResult`;
    `"# Workflow authoring reference"` resides in `Text` at `0x6b3f550` (`LongStrings` word `53366`, 2,293 UTF-16 code units).
- Chosen mechanism:
  Keep all four `workflow-history` obligations `native-required` rather than synthesizing multi-kilobyte native state machines or advertising broken Mod guidance.
  Embedded 2.1.347 Mod SDK inspection (`claude-code.d.ts-ca86dd51.txt.zst`) confirms `agent.spawn` receives `{ tool_use_id, prompt, description, workflow: { runId, agentIndex } }` without script `opts` (already stripped by `fn#120829` and excluded from `fn#485747` journal keys), rewrites only the inner coordinator task `prompt` while `fn#485743` still prepends single-turn `fn#120558` output from live `e.messages`, and cannot set `origin` metadata on internal `promptMessages`.
  `fn#130578` executes inside native permission classification with no Mod hook surface, and appending `advisory-preflight` via `tool.describe` (`{ tool: "Workflow" }`) alone would instruct the coordinator to pass `{ userHistoryTurns }` and rely on `AskUserQuestion` relay that `fn#120829` and `fn#120558` drop while missing the skill-deferred `# Workflow authoring reference` (`0x6b3f550`).
- Paired observable:
  Interactive PTY Workflow execution against a loopback API stub calling `agent(prompt, { userHistoryTurns: 2 })` after multi-turn human history shows both stock and patched 2.1.347 omitting `userHistoryTurns` from `Workflow` tool guidance, dropping `userHistoryTurns` in `fn#120829`, and relaying only the single latest human turn via `fn#120558` in `tools/test/aot/native-agent-history.test.ts`.
- Proposed loss:
  `native-required` for `advisory-preflight`, `assignment-provenance`, `bounded-human-history`, and `classifier-answer-provenance` until native or host hooks expose workflow-start message snapshots, `agent()` option pass-through, `promptMessages` provenance, and classifier normalization inputs.

## Verification notes

`just aot-verify`, `just aot-producer-check`, `just aot-test`, `just typecheck` and Biome must pass before closing this family.
No workstream change may alter `releaseEligible`, `runtime/aot/anti-trace.js`, existing privacy enforcement or existing producer edits.
