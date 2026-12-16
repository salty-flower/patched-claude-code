# Claude Code 2.1.347 and Bun's native bindings on Linux x64

## Behavior that can be reproduced and binding positions that differ

The existing [CellSegmenter implementation](../../runtime/bun-ant-cell-segmenter.ts)
reproduced every sampled segmentation and painting result from the 2.1.347 test copy on the December 12 public canary.
Keep that implementation for JavaScript callers.
The [AOT host comparison](2026-12-16-aot-runtime-contract.md) has an additional constraint.
A compiled direct call can name a position in the host's direct function array.
Of 1,314 shared direct function records, 639 occupy different positions.

This is separate from the engine's 651 runtime entries.
The earlier count of 515 marked engine slots cannot tell which of these host bindings the application uses.
No cross-build machine code ran in this experiment.

## Static evidence from the original binaries

Compare the stock Linux x64 Claude Code 2.1.347 ELF with the public Linux x64 Bun canary
`1.4.5-canary.20261212.1` from npm (runtime revision `7ea729e94`).
The [reader](../../tools/debug/compare-aot-bindings.ts) requires the exact SHA-256 of each file.
It follows the public [built-in records](https://github.com/oven-sh/WebKit/blob/d7aecd3ff101446f6d57634a6bbc4f39ff7d7e04/Source/JavaScriptCore/aot/builtins/AOTBuiltinTable.h#L496-L517)
and [five host binding lists](https://github.com/oven-sh/WebKit/blob/d7aecd3ff101446f6d57634a6bbc4f39ff7d7e04/Source/JavaScriptCore/aot/builtins/AOTBuiltinTableBindings.h#L36-L103).
It joins by holder path, property name and overload ordinal where applicable.
Raw IDs are local to each build.
The public canary's own dump independently matched all 7,487 decoded public entry IDs, names,
holders and overload ranges.
The stock table has 7,879 entries.
No corresponding full private dump was available.

| List | Public | Stock | Result |
| --- | ---: | ---: | --- |
| Class bindings | 173 | 209 | 36 additional named classes. Four rows on each side lack a class-info name and remain unpaired. |
| Cached getters | 100 | 104 | Four additional getters. All shared cache offsets match, although 34 rows moved. |
| Direct functions | 1,315 | 1,559 | 245 additions and one omission. Shared parameter and result descriptors match. |
| Native functions | 435 | 435 | Same paths, exposed names, arities and row order. |
| Host numbers | 385 | 385 | Same paths, assigned numbers and row order. |

These comparisons exclude function addresses, implementation bodies and reachability.
An ordinal match does not prove equal semantics for an overloaded method.

### Which APIs differ

- The additional classes are CellSegmenter, 34 GPU-prefixed classes and WGSLLanguageFeatures.
  The 35 graphics class names matched the additional function-valued graphics globals in the runtime probe.
- The four additional cached getters are CellSegmenter.prototype.graphemes, sgrCloseKeys, sgrKeys and uris.
- The added direct bindings comprise 242 WebGPU/WGSL overloads and three CellSegmenter methods,
  paint, segment and setCell.
  The latter three report JavaScript arities 9, 4 and 6.
- Event.prototype.composedPath has a direct binding only in the public build.
  Both runtimes still expose the method and return an empty path for a newly constructed, undispatched Event.
  Direct binding presence and JavaScript availability are different questions.

The [compiler selects a direct entry by number](https://github.com/oven-sh/WebKit/blob/d7aecd3ff101446f6d57634a6bbc4f39ff7d7e04/Source/JavaScriptCore/aot/codegen/AOTRuntimeCallEmitter.cpp#L806-L818).
The [runtime resolves it from the registered array](https://github.com/oven-sh/WebKit/blob/d7aecd3ff101446f6d57634a6bbc4f39ff7d7e04/Source/JavaScriptCore/aot/builtins/AOTBuiltinTableBindings.cpp#L245-L273).
The first shared direct entry at a different position is ChannelWrap.prototype.cancel.
Even an application that never calls a GPU method may depend on the placement of other methods in this list.
The static count is a set of candidates for call-site verification, not a failure count.

## Black-box checks

The existing [inspector capture](../../tools/debug/capture-bun-ant-cell-segmenter.ts)
timed out on stock 2.1.347 and the marker fixture.
The private runtime also did not provide the public testing module to the diagnostic program.
The substitute observation ran the existing capture expression on a separate local preload test copy
with socket creation denied and no real credentials.
The SHA-256 of that test executable was `d4f0ec5cc3fc3981d48eeeace9112bf55526394111e687bdbc4bccbc3350f12f`.
The original and the earlier marker fixture were left untouched.

Two independent process launches returned identical output.
All captured payload fields equaled the [2.1.337 oracle](../../tools/test/fixtures/bun-ant-cell-segmenter-oracle.json)
after excluding that file's schema and source metadata.
The 41 Bun.ant keys and CellSegmenter prototype names were unchanged.
Running the same probe with the repository shim on the public canary matched all fields except introspection.
The shim supplies only CellSegmenter under Bun.ant and enumerates the prototype in a different order.
The corpus contains 48 text samples, 20 segment regressions, 30 capacity cases, 28 paint cases and additional screen regressions.
The existing nine-test suite also passed under local Bun 1.4.5.
The release oracle remains bound to 2.1.337.

A separate surface probe compared own property names in a preload test copy and the public canary.
Bun.ant was the only additional own name on Bun.
The graphics globals included five objects besides the 35 function-valued names.
No GPU workload was run.
The comparison does not establish behavior for the other 40 Bun.ant members, Darwin or unobserved application paths.

## Repeat the static comparison

Use the same two local inputs as the [runtime comparison](../../tools/debug/compare-aot-runtime.ts).
The default report needs no inspector or execution of either input.
The detailed report lists added paths and moved rows.

```sh
bun tools/debug/compare-aot-bindings.ts
bun tools/debug/compare-aot-bindings.ts --details
bun test tools/test/bun-ant-cell-segmenter.test.ts
```

For the independent public control, run the following with the verified December 12 canary as `bun`.
The resulting JSON stays in ignored staging.

```sh
bun --expose-internals -e 'console.log(JSON.stringify(require("bun:internal-for-testing").aotBuiltinEntries()))' > staging/public-builtins.json
```

Then run `bun tools/debug/compare-aot-bindings.ts --public-dump=staging/public-builtins.json`.
The full function list and the black-box comparison answer different questions.
The next discriminator for external execution is which host entries are actually referenced by the compiled image.
