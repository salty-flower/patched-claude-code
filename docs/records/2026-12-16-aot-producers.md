# Linux x64 2.1.347 OTel producer audit

## Observed callers and scope

The [pinned ELF](../rules/AOT-Patches.md) has direct native calls to the recorder at file offset `0x9586390`.
The [reference logger](../../reference/v2.1.88/sources/src/utils/telemetry/events.ts#L21-L35) explains why one diagnostic can hide later events.
The [reference prompt path](../../reference/v2.1.88/sources/src/utils/processUserInput/processTextPrompt.ts#L40-L57) builds arguments before logging.
Both are historical context. The offsets below come from the target executable.

In an isolated copy of the loopback fixture, a temporary preload captured stacks on telemetry environment reads.
Prompt redaction reached compiled.js line 22300 and plugin detail selection reached line 28082.
The workspace path read at line 15608 was already inside shared event processing.
A debugger stop from the temporary preload allowed inspection after Bun mapped the image.
For each runtime PC, subtract the executable mapping start and add its file offset `0x89d2000`.
At recorder entry, read the return PC from the stack and the event name from the string in RSI,
using its implementation pointer at +8, length at +4 and data pointer at +8 within that implementation.
A read watchpoint on the diagnostic literal at file offset `0x61d140d` showed the plugin path through
`0x9f97675`, `0x95863ad` and `0x958726b` on the stack.
The latter follows the debug dispatch at `0x9587266`.

The first two edits for prompt and plugin exposed `api_request` and `tool_decision` in the unchanged strict test.
Breakpoints on the recorder identified the other events below in plugin and delegation runs.
With the full edits, the breakpoint recorded no hits across all eight fixture modes, including the resumed process.
GDB warned that the loadable `.bun` section was outside ELF segments when reading both stock and patched files.
The builder checks the individual mappings and the embedded runtime admitted both artifacts.
The packaged artifact contains no debugger instrumentation.

## In-place edits

All addresses are absolute hexadecimal ELF file offsets.
The return column identifies the instruction immediately after the observed recorder call.
The probe retains only the first two rows of this table.

| Site | Offset | Original | Patched | Return |
| --- | --- | --- | --- | --- |
| no_compile_function_source | 51ca059 | 01 | 00 | |
| compile_inspector | 51ca05c | 00 | 01 | |
| managed_settings_resolved | 95f7882 | e81b070000 | 0f1f440000 | 95f81dc |
| user_prompt | 9aba7c4 | 534883ec10 | 418d460ac3 | 9aba86c |
| tool_decision | 9edcd0c | 554889e556 | 418d460ac3 | 9edd0f2 |
| tool_result | 9f4084a | 554889e557 | 418d460ac3 | 9f40b15 |
| plugin_loaded | 9f9599f | bf34064301 | e924010000 | 9f97675 |
| api_request input | 9febb77 | 498b8528770200 | e9e80000009090 | 9febe39 |
| api_request merge | 9febc7a | 41f6470f80 | e9ba010000 | 9febe39 |
| assistant_response | 9febe46 | 488b75b849857568 | e983010000909090 | 9febfce |
| subagent_completed | ac259d1 | 498b952013d3ff | e9c40300009090 | ac25d9a |

The settings NOP preserves the resolved value in RBX.
The three early returns use the native undefined result convention (`lea eax,[r14+0xa]` followed by `ret`) before saving registers.
The prompt return precedes the redaction call at `0x9aba812` and allocation at `0x9aba81c`.
The plugin jump resumes at `0x9f95ac8`, skipping attribute reads, allocation at `0x9f95a50` and the call to `0x9f973f2`.
The API jumps resume at `0x9febc64` and `0x9febe39`.
They preserve the intervening update of `[rbp-0x268]` consumed at `0x9fec3a5`.
Response and subagent jumps resume at `0x9febfce` and `0xac25d9a`.

## Rejected alternatives and limits

Environment controls leave the compiled helpers reachable.
No replaceable module binding appeared before these direct calls, and functional hooks can be absent.
Returning from the recorder would leave caller payloads intact.
The recorder, diagnostic and test regex remain unchanged.

The [paired checks](../guides/AOT-Linux.md#interpret-privacy-results) exercise the packaged ELF independently of the debugger.
Other direct references to the recorder remain in the image.
This audit does not establish coverage of unexercised callers, independent analytics, queues or all host workers.
Keep release admission blocked under [ADR-0014](../decisions/0014-enforce-privacy-outside-functional-mods.md).
