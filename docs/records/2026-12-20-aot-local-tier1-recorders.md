# Local paired Tier-1 OTel recorder closures on Claude Code 2.1.347

## Scope and artifact digests

This record converts previously static-only Tier-1 OTel recorder and compaction-span branches on Linux x64 Claude Code `2.1.347` into local paired stock/patched GDB and loopback-collector tests in [tier1-recorder-closures.test.ts](../../tools/test/aot/tier1-recorder-closures.test.ts).
No binary edits were added, no shared files ([aot-linux.ts](../../tools/patch/aot-linux.ts), `justfile`, existing tests, or backlog) were modified, and `releaseEligible` remains `false`.

- Pinned stock ELF (`BUNAOT01`, `linux-x64`): SHA-256 `4e4eea994ca6eb684ac161b897e1871aa286d900b57cd7a0a813c96cdc394fb9`.
- Built worktree patched ELF (`dist/aot/2.1.347/linux-x64/claude`): SHA-256 `a97d369adfc168e25b0e776691cc32f40b00a0d9c1e008025e3499adacf0d82e` (matching [2026-12-20-aot-tier1-surfaces.md](./2026-12-20-aot-tier1-surfaces.md)).
- All fixtures use local loopback HTTP stubs, a denying loopback HTTP proxy, a loopback OTLP collector, isolated temporary `HOME` directories, and dummy credentials only.

## Per-target summary

All 11 sites across the 9 targets are locally reachable and live-witnessed on stock.
Ten of the 11 sites pass full paired stock/patched verification with zero patched recorder/span hits, zero OTLP wire traffic, zero telemetry spool files, and preserved business behavior.
One site (Target 5, `managed_settings_resolved` at `0xde46ba2`) uncovered a live `SIGSEGV` regression in the existing static-only builder edit `otel-recorder-caller-fn152265-de46b46`, documented in detail below.

| Target | Event / surface | Site offset (return PC) | Function & existing edit | Stock witness | Patched result | Status |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | `skill_activated` | `0xa9d27f1` (`a9d27f6`) | `fn#64359`, `0xa9d2512` (`418d460ac3`) | `site.skill_activated`, `recorder a9d27f6`, OTLP `claude_code.skill_activated`, `SKILL_ACTIVATED_OK` (`exit 0`) | `["T1R live", "T1R exit 0"]`, 0 OTLP, 0 proxy, 0 spool, `SKILL_ACTIVATED_OK` | Live-closed |
| 2a | `compaction` recorder | `0xaebc83d` (`aebc842`) | `fn#39259`, `0xaebc5a6` (`418d460ac3`) | `site.compaction`, `recorder aebc842`, OTLP `claude_code.compaction`, `AUTOCOMPACT_DONE_OK` (`exit 0`) | `["T1R live", "T1R exit 0"]`, 0 OTLP, 0 proxy, 0 spool, compaction + `AUTOCOMPACT_DONE_OK` | Live-closed |
| 2b | `claude_code.compaction` span | `0xcf338ff` inside `[cf33888, cf33915)` | `fn#483156`, `tier1.otel.span.compaction.fn483156` (`0xcf33888`) | `site.compaction_span` (`0xcf338ff`), `AUTOCOMPACT_DONE_OK` (`exit 0`) | `["T1R live", "T1R exit 0"]`, 0 OTLP, 0 proxy, 0 spool, compaction + `AUTOCOMPACT_DONE_OK` | Live-closed |
| 3 | `plugin_installed` | `0xd7bf638` (`d7bf63d`) | `fn#486247`, `0xd7bf4f5` (`e94301000090`) | `site.plugin_installed`, `recorder d7bf63d`, `installed_plugins.json` updated (`exit 0`) | `["T1R live", "T1R exit 0"]`, 0 OTLP, 0 proxy, 0 spool, plugin installed | Live-closed |
| 4 | `hook_plugin_metrics` | `0xdafb77a` (`dafb77f`) | `fn#134260`, `0xdafb5a8` & `0xdafb5d8` (`418d460ac3`) | `site.hook_plugin_metrics`, `recorder dafb77f`, OTLP `claude_code.hook_plugin_metrics`, `HOOK_METRICS_DONE_OK` (`exit 0`) | `["T1R live", "T1R exit 0"]`, 0 OTLP, 0 proxy, 0 spool, `HOOK_METRICS_DONE_OK` | Live-closed |
| 5 | `managed_settings_resolved` | `0xde46ba2` (`de46ba7`) | `fn#152265`, `0xde46b46` (`e95c000000`) | `site.managed_settings_resolved`, `recorder de46ba7`, OTLP `claude_code.managed_settings_resolved`, provider refusal (`exit 1`) | **Regression (`SIGSEGV` at `0x8ae0f8d`)**; recorder bypassed (0 hits, 0 OTLP) but `.catch` tail dereferences non-Promise `%rax` | Stock-witnessed; patched builder bug (`test.failing`) |
| 6 | `assistant_response` (`SendUserMessage` / `--brief`) | `0x9f10982` (`9f10987`) | `fn#132447`, `0x9f107fe` (`418d460ac3`) | `site.assistant_response_brief`, `recorder 9f10987`, OTLP payload containing `BRIEF_HELLO_USER`, `BRIEF_DONE_OK` (`exit 0`) | `["T1R live", "T1R exit 0"]`, 0 OTLP, 0 proxy, 0 spool, `BRIEF_DONE_OK` | Live-closed |
| 7 | `tool_decision` (interactive approval) | `0xa6dca56` (`a6dca5b`) | `fn#126163`, `0xa6dc280` (`418d460ac3`) | `site.tool_decision_interactive`, `recorder a6dca5b` (and not `9edd0f2`), OTLP `claude_code.tool_decision`, `./perm-marker` created, `PERM_DONE_OK` (`exit 0`) | `["T1R live", "T1R exit 0"]`, 0 OTLP, 0 telemetry proxy hosts, 0 spool, `./perm-marker` created, `PERM_DONE_OK` | Live-closed |
| 8 | `safety_event` | `0xda0e032` (`da0e037`) | `fn#131880`, `0xda0de7a` (`418d460ac3`) | `site.safety_event`, `recorder da0e037`, OTLP `claude_code.safety_event`, blocked `Bash` marker absent, `SAFETY_DENIED_OK` (`exit 0`) | `["T1R live", "T1R exit 0"]`, 0 OTLP, 0 proxy, 0 spool, blocked marker absent, `SAFETY_DENIED_OK` | Live-closed |
| 9a | Side-query plugin-hook `api_request` / `api_error` | `0xd9746fa` (`d9746ff`) | `fn#130488`, `0xd9746af` (`e94b0000009090`) | `site.side_query_plugin_hook`, `recorder d9746ff`, 2nd OTLP `claude_code.api_request`, `sideReqs === 1`, `SIDE_QUERY_MAIN_OK` (`exit 0`) | `["T1R live", "T1R exit 0"]`, 0 OTLP, 0 proxy, 0 spool, `sideReqs === 1`, `SIDE_QUERY_MAIN_OK` | Live-closed |
| 9b | Host OTLP event router (`ccd_session` `log_otel_event`) | `0x109bc9b4` (`109bc9b9`) | `fn#265404`, `0x109bc96c` (`e9480000009090`) | `site.host_otel_router`, `recorder 109bc9b9`, OTLP `claude_code.host.local_host_event`, `HOST_ROUTER_TURN_OK` (`exit 0`) | `["T1R live", "T1R exit 0"]`, 0 OTLP, 0 proxy, 0 spool, `HOST_ROUTER_TURN_OK` | Live-closed |

## Per-target fixture notes

### Target 1: `skill_activated` (`0xa9d27f1`)

A temp `HOME` defines `.claude/skills/local-check/SKILL.md` and runs `-p --tools Skill --allowedTools Skill` against a loopback stub that emits a `Skill` tool call for `local-check` and returns `SKILL_ACTIVATED_OK` after the tool result.
Stock hits `0xa9d27f1` (`recorder a9d27f6`) and exports `claude_code.skill_activated`; patched skips `fn#64359` cleanly at entry and still executes the skill.

### Target 2: `compaction` recorder (`0xaebc83d`) and `claude_code.compaction` span (`0xcf33888`)

In `2.1.347`, manual `/compact` routes through reactive compaction (`fn#483344`), which triggers `fn#39259` (`0xaebc83d`) but bypasses `fn#483156` (`compactConversation`).
Running an auto-compact tool-use turn with `CLAUDE_CODE_REMOTE=1`, `CLAUDE_AUTOCOMPACT_PCT_OVERRIDE=1`, `tengu_reactive_compact_remote: false` in stock's cached GrowthBook config, and `195000` `input_tokens` causes `fn#483158` (`fn#70649` returning `false`) to dispatch through `fn#350199 -> fn#102021 -> fn#100483 -> fn#483156`.
Stock hits both `0xcf338ff` (the `"claude_code.compaction"` span setup skipped by `tier1.otel.span.compaction.fn483156` at `0xcf33888`) and `0xaebc83d` (`recorder aebc842`), and exports `claude_code.compaction`.
Patched completes compaction against the stub summary prompt, returns `AUTOCOMPACT_DONE_OK`, and records zero hits or OTLP requests.

### Target 3: `plugin_installed` (`0xd7bf638`)

A local marketplace directory (`local-test-mkt`) containing `plugins/install-demo` is registered via `claude plugin marketplace add` and installed via `claude plugin install install-demo@local-test-mkt`.
Stock hits `0xd7bf638` (`recorder d7bf63d`); patched records zero hits and writes `install-demo@local-test-mkt` into `.claude/plugins/installed_plugins.json`.

### Target 4: `hook_plugin_metrics` (`0xdafb77a`)

`fn#134260` checks two gates before calling `0x9586390` at `0xdafb77a`: `fn#62889` requires the plugin's marketplace suffix to belong to the official set (`claude-plugins-official` or `claude-plugin-directory`), and `fn#82281` only extracts a hook's `metrics` object from async hook JSON output when it enters its manual field-recovery branch.
The fixture installs `hook-demo` from a local marketplace, re-keys the local metadata and cache under `claude-plugins-official` offline, and registers an `async: true` `PreToolUse` command hook outputting `{"continue":"bad","metrics":{"local_count":42},"systemMessage":"async hook ran"}` during a two-tool `Bash` turn.
Stock hits `0xdafb77a` (`recorder dafb77f`) and exports `claude_code.hook_plugin_metrics`; patched executes both `Bash` calls, returns `HOOK_METRICS_DONE_OK`, and emits zero hits or wire payloads.

### Target 5: `managed_settings_resolved` (`0xde46ba2`) and discovered builder bug

Passing `--managed-settings '{"allowedProviders":["bedrock"]}'` with `OTEL_LOG_MANAGED_SETTINGS=1` and `ANTHROPIC_API_KEY` reaches `fn#489479 -> fn#489478 -> fn#152265` on startup provider refusal (`exit 1`).
Stock hits `0xde46ba2` (`recorder de46ba7`), exports `claude_code.managed_settings_resolved`, prints the Bedrock provider-policy error, and exits cleanly with status `1`.

On the current patched binary, running the exact same command (both under GDB and standalone without GDB) prints the provider-policy error, suppresses `0xde46ba2`, and then terminates with **`SIGSEGV` at `0x8ae0f8d`** (`mov 0x10(%rsi), %r9` inside `0x8ae0f62`).
Disassembly of `fn#152265` (`[0xde46b08, 0xde46c13)`) shows why:

```text
0xde46b23: call 0x95f7aa6             ; leaves integer 0/1 in %rax
...
0xde46b46: jmp  0xde46ba7             ; existing edit otel-recorder-caller-fn152265-de46b46 (e9 5c 00 00 00)
...
0xde46ba2: call 0x9586390             ; skipped async recorder call that returns a Promise in %rax
0xde46ba7: mov  0x50(%r13), %rcx      ; <--- landing target of current edit!
0xde46bab: mov  $0x4823, %edx         ; Promise .catch(handler) setup on %rax
...
0xde46bbd: call 0x8ae07d0
0xde46bc2: mov  %rdx, %rsi
0xde46bc5: mov  %rax, %r8
0xde46bc8: call 0x8ae0f62             ; attaches .catch(...) to non-Promise -> SIGSEGV at 0x8ae0f8d
0xde46bcd: lea  0xa(%r14), %eax       ; function epilogue returning JS undefined
0xde46bd1: pop  %rbx
0xde46bd2: leave
0xde46bd3: ret
```

Because `otel-recorder-caller-fn152265-de46b46` in [aot-linux.ts](../../tools/patch/aot-linux.ts#L341-L345) jumps to `0xde46ba7` (`e9 5c 00 00 00`) instead of the epilogue at `0xde46bcd` (`e9 82 00 00 00`), it skips `call 0x9586390` while still executing the post-call `.catch(...)` handler at `0xde46ba7..0xde46bcc` against a non-Promise value.
Per the lane boundary rules, [aot-linux.ts](../../tools/patch/aot-linux.ts) was left untouched.
[tier1-recorder-closures.test.ts](../../tools/test/aot/tier1-recorder-closures.test.ts) asserts the passing stock witness in its own `test(...)` and keeps the strict un-weakened patched assertion (`exit 1`, `["T1R live", "T1R exit 1"]`, zero OTLP/proxy/spool) as `test.failing(...)` so it flips red immediately once `e9 5c 00 00 00` is corrected to `e9 82 00 00 00` in the builder lane.

### Target 6: `assistant_response` missing site (`0x9f10982`)

`fn#132447` (`0x9f107fe..0x9f109a0`) logs `assistant_response` for `SendUserMessage` (`--brief`) when `OTEL_LOG_ASSISTANT_RESPONSES=1` or `OTEL_LOG_USER_PROMPTS=1` is set (`0x9f84b58`).
With `--brief --tools SendUserMessage --allowedTools SendUserMessage` and `tengu_kairos_brief: true` in `.claude.json`, stock hits `0x9f10982` (`recorder 9f10987`) and emits `BRIEF_HELLO_USER` on the OTLP log wire; patched completes the turn (`BRIEF_DONE_OK`) with zero hits or wire payloads.

### Target 7: `tool_decision` missing site (`0xa6dca56`)

`fn#126163` (`0xa6dc280..0xa6dcab2`) records interactive permission-dialog approvals, separate from the non-interactive site `0x9edd0ed`.
Running an interactive PTY TUI (`--setting-sources user --strict-mcp-config --permission-mode default --model claude-opus-4-6 --tools Bash`) where the stub requests `touch ./perm-marker` displays `Do you want to proceed? / ❯ 1. Yes`.
Confirming with `1` causes stock to hit `0xa6dca56` (`recorder a6dca5b`, without hitting `9edd0f2`), export `claude_code.tool_decision`, create `./perm-marker`, print `PERM_DONE_OK`, and exit cleanly via `/exit`.
Patched executes the same approval flow, creates `./perm-marker`, prints `PERM_DONE_OK`, exits `0`, emits zero recorder hits, zero OTLP requests, zero spool files, and zero telemetry/analytics proxy requests (interactive TUI startup may still attempt non-telemetry `downloads.claude.ai` / `github.com` lookups blocked by the local 403 proxy).

### Target 8: `safety_event` (`0xda0e032`)

`fn#131880` (`0xda0de7a..0xda0e048`) is called by `fn#127588` (`hook:PreToolUse`) when GrowthBook flag `tengu_snoopy_creek` is enabled and a `PreToolUse` command hook blocks a tool call with exit code `2`.
With `tengu_snoopy_creek: true` in `.claude.json` and a `PreToolUse` script exiting `2`, stock hits `0xda0e032` (`recorder da0e037`) and exports `claude_code.safety_event`.
Patched still enforces the hook (the `touch` marker file is not created), returns `SAFETY_DENIED_OK`, and emits zero hits or wire traffic.

### Target 9a: unidentified census site `0xd9746fa` (`fn#130488`)

Disassembly of `fn#130488` (`[0xd97469c, 0xd97477a)`) and its only callers `fn#486953` (`0xa94bd9f`, success `"api_request"`) and `fn#486952` (`0xa94b7be`, error `"api_error"`) identifies it as the **side-query plugin-hook OTel recorder** (`"side query record failed"`), gated on `opts.record` (`{ names, hookOrigin }`) passed by `fn#495922` (`$.model.complete` in a plugin hooks module).
Installing a local plugin with `hooks/hooks.json` declaring `{"modules": ["./mod.js"]}` where `register(on)` hooks `turn.start` and invokes `$.model.complete({ model: "claude-sonnet-4-6", prompt: "SIDE_QUERY_PROBE", maxTokens: 32 })` reaches `0xd9746fa` live on stock (`recorder d9746ff` plus a second `claude_code.api_request` OTLP log record).
Patched executes `$.model.complete` against the local stub (`sideReqs === 1`), completes the turn (`SIDE_QUERY_MAIN_OK`), and records zero hits or OTLP payloads.

### Target 9b: unidentified census site `0x109bc9b4` (`fn#265404`)

Disassembly of `fn#265404` (`[0x109bc8b6, 0x109bcb04)`) and caller `fn#265403` (`0x109bc808`) identifies it as the **host OTLP event router** registered on SDK MCP server `"ccd_session"` (`fn#265460`, enabled when `CLAUDE_CODE_ENTRYPOINT` is `claude-desktop`, `claude-desktop-3p`, or `local-agent`).
`fn#265403` handles JSON-RPC notification `"log_otel_event"` with `{ eventName, attributes }`; `fn#265404` validates `eventName` against `RegExp[0x3228]` (`^(?=[\s\S]{1,64}$)[a-z][a-z0-9_]*(?:\.[a-z][a-z0-9_]*)*$`, rejecting `claude_code.*`), prepends `"host."`, and calls `0x9586390` at `0x109bc9b4` to emit `claude_code.host.<eventName>`.
Running `--print --input-format stream-json --output-format stream-json --verbose --strict-mcp-config --mcp-config '{"mcpServers":{"ccd_session":{"type":"sdk","name":"ccd_session"}}}'` with `CLAUDE_CODE_ENTRYPOINT=claude-desktop`, completing the `ccd_session` MCP handshake, and sending `log_otel_event` (`eventName: "local_host_event"`) hits `0x109bc9b4` (`recorder 109bc9b9`) and exports `claude_code.host.local_host_event` on stock.
Patched handles the session cleanly (`HOST_ROUTER_TURN_OK`, `exit 0`) with zero hits or wire payloads.

## Verification

- `PATH=/nix/store/f7isadd9zq3kjlwn1jw8zpg3dc8yjsmd-gdb-17.2/bin:$PATH bun test --cwd tools test/aot/tier1-recorder-closures.test.ts`: 11 pass (10 passing tests + 1 `test.failing` tracking Target 5's patched `SIGSEGV` regression), 0 fail, 162 assertions.
- `bun run --cwd tools typecheck`: clean (`exit 0`).
- `bunx --cwd tools biome check test/aot/tier1-recorder-closures.test.ts`: clean (`exit 0`).
