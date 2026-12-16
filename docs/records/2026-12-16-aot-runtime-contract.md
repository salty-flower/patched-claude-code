# What Claude Code 2.1.347 needs from a Bun host

## Replaceable storage and required runtime behavior

The program can live in separate backing files.
The executing host must still supply compatible JavaScriptCore objects, call conventions,
numbered runtime operations, Bun bindings and module services.
A second independent condition is whether the host has an entrypoint that can start an external program at all.

The [paired storage run](2026-12-16-aot-shared-storage.md) preserved the entire logical executable.
The [external program control](2026-12-16-bun-external-aot.md) used a full Bun and an application compiled by that same Bun.
Neither experiment establishes that arbitrary combinations of host and program can run.

## Why the separated runtime exits

Both stock platform files have the Bun feature record.
The Linux `.bun_features` and Darwin `__bun_features` records both report trimming and a nonzero removal value for Tools.
The [public feature layout](https://github.com/oven-sh/bun/blob/7ea729e944e710555d29f499585d492e179f3814/src/trim/removable_features/state.rs#L7-L39)
and [index assertions](https://github.com/oven-sh/bun/blob/7ea729e944e710555d29f499585d492e179f3814/src/trim/removable_features/lib.rs#L281-L287)
supply the interpretation.
Darwin evidence here is static.

In the [December 12 startup path](https://github.com/oven-sh/bun/blob/7ea729e944e710555d29f499585d492e179f3814/src/runtime/cli/mod.rs#L986-L1007),
the embedded program takes priority.
If no program is found and Tools has been removed, startup exits before the external file path.
That revision's [program file path](https://github.com/oven-sh/bun/blob/7ea729e944e710555d29f499585d492e179f3814/src/runtime/cli/run_compiled.rs#L1061-L1098)
was still internal to testing.
The [December 16 public loader](https://github.com/oven-sh/bun/blob/bec752229a794a9afd11559459a2f83ccfc5f995/src/runtime/cli/run_compiled.rs#L1238-L1255)
also requires a full runtime.

This explains the [observed Linux failure](2026-12-16-aot-runtime-split.md) without assuming that an embedded flag string implies a reachable CLI.
The exact c7e9f9674 fork source was unavailable.
The branch order is corroborating upstream evidence, not an instruction trace of the private build.

## Machine-code dependencies

The December 12 public Bun pins [WebKit d7aecd3f](https://github.com/oven-sh/bun/blob/7ea729e944e710555d29f499585d492e179f3814/scripts/build/deps/webkit.ts#L9).
Its image version and header layout agree with the Linux fixture.
The following distinctions matter when assessing a replacement host.

| Contract | What the code actually uses | Limit of the evidence |
| --- | --- | --- |
| CPU and memory | [Image admission](https://github.com/oven-sh/WebKit/blob/d7aecd3ff101446f6d57634a6bbc4f39ff7d7e04/Source/JavaScriptCore/aot/image/AOTImage.cpp#L232-L260) checks image format, heap representation, engine options, alignment and tables. | [Mapping](https://github.com/oven-sh/WebKit/blob/d7aecd3ff101446f6d57634a6bbc4f39ff7d7e04/Source/JavaScriptCore/aot/image/AOTImageLoading.cpp#L524-L551) supports file-backed and executable-backed code. One fixed pathname or absolute load address is not universal. |
| Object layout and calling convention | [Runtime facts](https://github.com/oven-sh/WebKit/blob/d7aecd3ff101446f6d57634a6bbc4f39ff7d7e04/Source/JavaScriptCore/aot/image/AOTRuntimeFacts.def#L38-L77) cover registers, frame sizes, instance offsets, allocation, caches and object fields. | A changed field matters to code that uses it. A changed count of checks alone does not prove a field moved. |
| Runtime dispatch | The [call emitter](https://github.com/oven-sh/WebKit/blob/d7aecd3ff101446f6d57634a6bbc4f39ff7d7e04/Source/JavaScriptCore/aot/codegen/AOTRuntimeCallEmitter.cpp#L744-L759) records a table offset and marks an entry. The [VM populates the table](https://github.com/oven-sh/WebKit/blob/d7aecd3ff101446f6d57634a6bbc4f39ff7d7e04/Source/JavaScriptCore/aot/runtime/AOTInstance.cpp#L948-L1001). | Targets may move in memory. The effective slot and argument contract must agree at each call. |
| Bun host bindings | [Direct functions use numeric indices](https://github.com/oven-sh/WebKit/blob/d7aecd3ff101446f6d57634a6bbc4f39ff7d7e04/Source/JavaScriptCore/aot/builtins/AOTBuiltinTableBindings.cpp#L245-L272). The [binding hash](https://github.com/oven-sh/WebKit/blob/d7aecd3ff101446f6d57634a6bbc4f39ff7d7e04/Source/JavaScriptCore/aot/builtins/generator/emit-cpp-bindings.ts#L425-L439) also covers classes, getters and native functions. | A mismatch cannot identify which particular binding changed or whether this program calls it. |
| Modules and resources | [Bun's module host](https://github.com/oven-sh/bun/blob/7ea729e944e710555d29f499585d492e179f3814/src/jsc/bindings/BunCompiledModules.cpp#L2407-L2443) supplies resolution, native imports, cache and module lifecycle. | Linux has six empty JS records, 152 asset records and three native add-ons. The bare machine-code range cannot stand in for the complete graph. |

The Linux image marks **515 of 651 runtime table slots**.
The [builder](https://github.com/oven-sh/WebKit/blob/d7aecd3ff101446f6d57634a6bbc4f39ff7d7e04/Source/JavaScriptCore/aot/image/AOTImageBuilder.cpp#L1168-L1169)
combines requirements from functions and generated stubs.
The bitmap counts static requirements, including entries beyond ordinary operations.
It measures neither actual calls in a session nor the number of missing implementations.

## Closest observed public comparison

The [earlier survey](2026-12-16-bun-runtime-candidates.md) compared whole descriptions.
The more useful question is which underlying values differ.

| Linux x64 | 2.1.347 | Dec 12 canary | Dec 16 canary |
| --- | ---: | ---: | ---: |
| Image format | 6 | 6 | 8 |
| Runtime entries | 651 | 651 | 655 |
| Runtime operations | 623 | 623 | 626 |
| Ordered entry name hash | cb270591 | cb270591 | 5322336c |
| Module start frame, bytes | 32 | 32 | 48 |
| Instance, bytes | 23256 | 23256 | 23440 |
| Native binding hash | 916fb84e | 7f8525fe | 42c3ac64 |
| Built-in module names | 213 | 213 | 213 |

The December 12 description contains one additional value at zero-based index 445.
Its public name table labels this as the offset of `propertyCaches.typedArraySubclassStructures`.
After aligning around that value, every other word matches except the two words of the intermediate representation schema hash.
The Claude Code executable lacks the corresponding public label table.
This is a numerical alignment, not proof that the private field is absent or that each common value has identical semantics.
The [runtime fact generator](https://github.com/oven-sh/WebKit/blob/d7aecd3ff101446f6d57634a6bbc4f39ff7d7e04/Source/JavaScriptCore/aot/image/generator/runtime-facts.ts#L150-L182)
derives checks from source expressions.
A new observation can change the description without changing the underlying object layout.

The December 12 and stock built-in name sets match exactly.
The stored implementation bytes differ for seven modules:
`internal:bake`, `internal:streams/iter/transform`, `internal:test/binding`, `node:child_process`,
`node:v8`, `node:zlib/iter` and `node:zlib`.
Neither public canary exposed `Bun.ant` in a clean local evaluation.
The stock executable contains references to that namespace.
This does not prove use of a specific fork-only function on the tested launch path.

## Reproduction and decision

Run [compare-aot-runtime.ts](../../tools/debug/compare-aot-runtime.ts) with `bun tools/debug/compare-aot-runtime.ts`.
It reads three digest-pinned local Linux files without executing them.

- `staging/2.1.347/platform-merge/linux-x64/claude` is the stock executable.
- `staging/bun-loader/candidates/1.4.5-canary.20261212.1.elf` is the binary from the corresponding public npm package.
- `staging/bun-loader/bun-linux-x64/bun` is the archived December 16 canary from the external program experiment.

The checker validates raw fact alignment and module name equality and compares the stored module bodies by SHA-256.
It uses the observed fact orders for these three inputs only.
The public labels and Darwin flags were checked separately.
No cross-build execution was attempted.

The December 12 build is the stronger reference for interpreting the image.
It cannot serve as a verified drop-in runtime.
A compatibility investigation should next obtain the exact host binding manifest or a matching full compiler build.
Changing storage layout or comparing more version strings cannot answer which differing native bindings are required.
