# Bun runtime candidates for Claude Code 2.1.347

## Build compatibility and authorship

No tested public Linux x64 Bun matched the [Claude Code fixtures](2026-12-16-aot-runtime-probes.md#artifact-and-observation-limits).
Both Linux `.bun_aot` and Darwin `__bun_aot` reported host revision
`c7e9f96749e2c905edadcbb2dd61648abfaf04be` and image format 6.
Both binaries contained the version string `1.5.0+c7e9f9674`.
Only Linux was run.

The [image stamp](https://github.com/oven-sh/WebKit/blob/e18eb1aa682decb3a2191662587dcc02dc955b57/Source/JavaScriptCore/aot/image/AOTRuntimeDescription.cpp#L112-L133)
combines runtime facts, identity, architecture, CPU features and image form without a signing key.
The [image checks](https://github.com/oven-sh/WebKit/blob/e18eb1aa682decb3a2191662587dcc02dc955b57/Source/JavaScriptCore/aot/image/AOTImage.cpp#L232-L259)
also consider format, heap, engine options and table validity.
A matching stamp cannot authenticate a publisher or make incompatible engine layouts interchangeable.
This observation concerns Bun metadata only. It says nothing about Apple code signatures or release provenance.

## Public Linux controls

On 2026-12-16 the public Bun repository returned HTTP 422 for the full host revision and its short form.
The public npm registry returned 404 for `@anthropic-ai/{bun,bun-linux-x64,bun-internal,bun-internal-linux-x64}`.
Those results leave private or differently named builds unresolved.

The [stable release](https://github.com/oven-sh/bun/releases/tag/bun-v1.4.5) reported revision `a7733435c` and lacked the external AOT interface.
The [npm Linux package](https://registry.npmjs.org/@oven%2fbun-linux-x64) supplied stable and seven adjacent daily builds.
The table dates for npm refer to `1.4.5-canary.202612DD.1`, independent of the version embedded in the executable.
Each downloaded tarball matched its registry SHA-512 integrity value.
The December 16 control used the [GitHub canary](2026-12-16-bun-external-aot.md).

| Linux x64 input | Host revision | Image format | Engine facts | Native bindings hash | Built-in module stamp |
| --- | --- | ---: | ---: | --- | --- |
| Claude Code 2.1.347 | c7e9f9674 | 6 | 1177 | 916fb84e | 06c4aefd |
| Dec 09 | b05d24ecf | 6 | 1170 | 5f25797d | cab51d08 |
| Dec 10 | fdefac451 | 6 | 1172 | 0be20b9c | d77f07e2 |
| Dec 11 | 11f320e47 | 6 | 1174 | 0be20b9c | d77f07e2 |
| Dec 12 | 7ea729e94 | 6 | 1178 | 7f8525fe | ea6c4900 |
| Dec 13 | ab8007bad | 6 | 1178 | 7f8525fe | b6dda149 |
| Dec 14 | 174554cc2 | 6 | 1179 | 7f8525fe | b6dda149 |
| Dec 15 | 835db4a3f | 6 | 1179 | 7f8525fe | b6dda149 |
| Dec 16 | bec752229 | 8 | 1196 | 42c3ac64 | 45060f5d |

Compare the named records in the original ELF sections.
Their order varies, and equal section lengths on December 13 and Claude Code concealed different record lengths.
See Bun's [record reader](https://github.com/oven-sh/bun/blob/bec752229a794a9afd11559459a2f83ccfc5f995/src/exe_format/identity.rs#L95-L139)
and WebKit's [runtime description](https://github.com/oven-sh/WebKit/blob/e18eb1aa682decb3a2191662587dcc02dc955b57/Source/JavaScriptCore/aot/image/AOTRuntimeDescription.h#L20-L48).
The fact count measures the size of the engine's compatibility description. It is not a compatibility score.

The December 16 compiler rejected the stock Linux executable as a template for a local one-line program.
Its diagnostic identified the two full revisions and requested the same sources and configuration.
The [template checks](https://github.com/oven-sh/bun/blob/bec752229a794a9afd11559459a2f83ccfc5f995/src/runtime/cli/compile_command/build.rs#L525-L556)
stop at the first mismatch. The other columns were compared independently from the binaries.
This is a compile-time control, separate from external file admission.

## Two-program control

The same December 16 compiler built two different local programs with `--no-compile-runtime`.
Both ran with that compiler's external runtime and printed their respective expected output.
Their SHA-256 digests differed, as did their [program build IDs](https://github.com/oven-sh/bun/blob/bec752229a794a9afd11559459a2f83ccfc5f995/src/exe_format/build_id.rs#L43-L69)
(`7b4d3af9e9094aeb3472468a44f11603` and `8a97c63d9be165131a9256cd68c7aa6a`).
Their runtime identities and image stamps matched each other exactly.
No metadata was falsified and no mismatched machine code was executed.

The evidence supports retaining the bundled runtime for 2.1.347.
Reconsider external execution with a matching full host and supported program packaging,
or a rebuild of the application for a chosen public runtime.
