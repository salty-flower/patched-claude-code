# Direct host calls in Claude Code 2.1.347 on Linux x64

## Static references and observed execution

Seven of the [639 shifted direct bindings](2026-12-16-aot-host-bindings.md) have identified callers
in the stock Linux x64 image.
The seven account for 37 call sites.
None fired through the observed dispatchers in the local Claude Code scenarios below.
A port must still account for these callers.

| Bound member, overload zero | Static sites |
| --- | ---: |
| Response.prototype.status | 21 |
| TextDecoder.prototype.decode | 6 |
| TextEncoder.prototype.encode | 5 |
| Request.prototype.bytes | 2 |
| Request.prototype.method | 1 |
| Response.prototype.json | 1 |
| Response.prototype.ok | 1 |

All seven appear in both builds with the same compared argument and return descriptors.
Their positions in the stock direct array are 239 entries later than in the December 12 public canary.
All seven stock positions are within the public array's length.
A bounds check alone would therefore miss the disagreement.

The census found 997 call sites naming 19 distinct bindings.
The 12 other bindings retain their positions in the public build.
They comprise four compiler helpers, seven NodeHTTPResponse methods or getters and one histogram helper.
The census found no direct reference to a stock-only binding, including CellSegmenter and the graphics additions.
This does not exclude use through JavaScript property lookup, cached getters, other native dispatch or inlining.

## Reproduction and checks

Use the two original, SHA-256-pinned Linux inputs of the [binding comparison](2026-12-16-aot-host-bindings.md#repeat-the-static-comparison).
The read-only comparison uses the stock image for code and both binaries for binding names.
It does not load a program into a different host.

```sh
bun tools/debug/compare-aot-bindings.ts --references | jq '.references'
```

The unit is one distinct encoded call site in the format-6 functions region.
The [compiler](https://github.com/oven-sh/WebKit/blob/d7aecd3ff101446f6d57634a6bbc4f39ff7d7e04/Source/JavaScriptCore/aot/codegen/AOTRuntimeCallEmitter.cpp#L806-L855)
selects a direct binding when it emits that call.
The [shared dispatchers](https://github.com/oven-sh/WebKit/blob/d7aecd3ff101446f6d57634a6bbc4f39ff7d7e04/Source/JavaScriptCore/aot/stubs/AOTStubsCallHost.cpp#L51-L103)
read the selected binding from the instance.
The near public source explains the convention.
The exact fork source remains unavailable.

The [reader](../../tools/debug/compare-aot-bindings.ts) checks three dispatcher forms in this artifact,
counts incoming calls with constant selectors and counts one caller through an argument forwarding stub once.
It rejects unexpected transfers to those targets and invalid selectors.
GNU objdump 2.46 independently decoded the same code range.
The three dispatchers had 935, 46 and 15 incoming calls plus the forwarding path.
The disassembler and reader agreed on every per-binding count.
Both checks use the same identified dispatcher family and name mapping.
Neither establishes completeness for additional indirect paths or a different release.

## Execution controls

GDB 17.2 observed the local processes with hardware breakpoints after the engine remapped its executable pages.
The initial ELF mapping gave no hits even on the positive controls and was discarded.
The working observation checked the live mapping against the dispatcher instructions before counting.
Only binding names and counts were needed.

Small programs compiled with the December 12 public Bun exercised Response status, ok and JSON,
and Request method and bytes.
Each of these five appeared in the static report for its control and was observed executing in that control.
An independent console-only program had no shifted direct calls.
Text encoding and decoding programs produced the expected output without using the corresponding direct dispatch path.
This demonstrates why absence here cannot establish that a JavaScript API went unused.
The two codec bindings have static evidence only.

The stock application ran with temporary homes, dummy credentials and loopback fixtures.
The following checks concern the main process. The debugger detached from child processes.

| Scenario | Evidence that the path ran | Direct calls observed |
| --- | --- | --- |
| Version | Correct version and normal exit | None |
| Print and bare print | Messages receiver saw each request and both returned the stub answer | Three compiler helpers |
| Retry | HTTP 529 followed by a successful second Messages request | Same three helpers |
| HTTP MCP | Successful initialization and tools/list, plus a separate HTTP 404 case, each followed by a successful model turn | Same three helpers |
| Interactive terminal | Read and local stdio MCP echo, expanded transcript with both MCP sentinels, final answer and normal exit | Same three helpers |

The three helpers were ownEntriesFlat, describeUnlessOrdinary and definePropertiesFrom.
The interactive capture was repeated with debugger logging redirected away from the 118 × 44 PTY.
No real service, Darwin target, background child or exhaustive command set was exercised.
The result narrows the direct-call compatibility investigation.
It leaves the [host startup and engine requirements](2026-12-16-aot-runtime-contract.md) in force.
