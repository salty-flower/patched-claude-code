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
- Proposed loss:
  None for the two obligations once the paired test and artifact verification land.

### subagent-preserve-tool-results

- Prior 2.1.337 anchor:
  `patches/subagent-preserve-tool-results.toml` removes the native opt-in gate so `preserveToolUseResults=!0` reaches the subagent context.
- 2.1.347 seam:
  Body 27433 (`0x9f27f44`) is the native equivalent of the 2.1.337 `gCt` predicate:
  it tests `agentId`, `preserveToolUseResults` and `preserveToolUseResultInSubagents`.
  Its only caller is body 27432 at `0x9f2026a`, which converts the return value into a JS boolean at shape `0x32a7` field `0x20`.
  Child persistence is handled by bodies 28701 (`0xa00ef24`), 28982 (`0xa03ebec`), 23601 (`0x9b334fe`), 23686 (`0x9b41556`) and 23689 (`0x9b42404`), which reference `toolUseResult`, `preserveToolUseResults`, `preserveToolUseResultInSubagents` and strip-for-storage fields.
- Chosen route:
  Not finalized yet.
  Patching helper 27433 to return true changed the caller's boolean, but the child JSONL from the subagent fixture (`/tmp/opencode/probe-subagent.ts`) still lacked `toolUseResult`.
  Disabling the body 28982 creation/storage strip branches at `0xa03f3a1` / `0xa03f3b2` also did not add the field, and forcing the branch at `0xa03f3a1` broke the parent result.
- Paired observable:
  Stock child JSONL is 105,013 bytes with `toolUseResult` absent and `CHILD_FILE_CONTENT` present; parent JSONL has `toolUseResult` present.
  The patched executable must retain the child `Read` `toolUseResult` in the child JSONL and preserve the parent result and unrelated transcript fields.
- Proposed loss:
  Open until the exact strip/attach site is isolated; no parity claim yet.

### transcript-preserve-repl-history

- Prior 2.1.337 anchor:
  `patches/transcript-preserve-repl-history.toml` replaces the REPL rewrite tail with a return of the filtered messages, keeping native filtering, normalization and optional `withHostMarks` mapping.
- 2.1.347 seam:
  Native bodies 23267 (`0x9b1de92`, property `flatMap`) and 23581 (`0x9b32366`, properties `isVirtual`, `virtualInResumeRun`, `madeBy`, `outsideTextTurn`, `isMeta`) are candidate transcript transformation sites.
  The literal `CLAUDE_CODE_REPL` and `REPL` strings still exist in the native image, but interactive TUI probes with `CLAUDE_CODE_REPL=1`, `CLAUDE_REPL_MODE=1`, `USER_TYPE=ant` and `CLAUDE_CODE_ENTRYPOINT=cli` did not expose a `REPL` tool, and `--print` also has no `REPL` tool.
- Chosen route:
  Not finalized; a genuine wrapper/virtual-child transcript fixture is still needed before an in-image edit can be justified and paired.
- Paired observable:
  A resume/replay fixture must show stock rewriting wrappers and virtual children and the patched binary preserving them before `session.append` filtering.
- Proposed loss:
  Open; likely partial or native-required unless a native fixture can exercise the REPL wrapper path.

### workflow-history

- Prior 2.1.337 anchor:
  `patches/workflow-history.toml` injects a graph-local helper for bounded history selection, assignment provenance, question-answer attribution and advisory preflight.
- 2.1.347 seam:
  Native string/property inspection found `provenanceOn`, `strictHuman` and `harnessMarked` constants, but no `userHistoryTurns`, `withHostMarks`, `humanHistory`, `historySnapshot` or `Workflow harness` text.
  The Workflow tool schema exposes script/name/args/scriptPath/resumeFromRunId, with agent options observed as model/effort/isolation; no JS host hook for Workflow history selection is known.
- Chosen route:
  No implementation route chosen yet; host/native history state is not exposed on the existing reviewed Mod hooks (`prompt.compose`, `ui.render`, `session.start`).
- Paired observable:
  Any eventual route needs the deterministic Workflow fixture from `tools/test/helpers/workflow-history-stub.ts` plus a real PTY worker launch, comparing stock and patched selection and classifier inputs.
- Proposed loss:
  If no pre-decision native surface exists, propose `native-required` with the exact native function IDs and missing state recorded rather than adding guessed behavior.

## Verification notes

`just aot-verify`, `just aot-producer-check`, `just aot-test`, `just typecheck` and Biome must pass before closing this family.
No workstream change may alter `releaseEligible`, `runtime/aot/anti-trace.js`, existing privacy enforcement or existing producer edits.
