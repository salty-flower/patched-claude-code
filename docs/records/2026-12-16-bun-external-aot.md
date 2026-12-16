# External Bun and Claude Code 2.1.347 AOT

## Supported external programs versus extracted images

Bun's [external program support](https://github.com/oven-sh/bun/commit/f26ea9b66a389447ac5c37c3b993f1eda8e0b998)
worked on Linux x64 for a locally compiled program.
It did not load the [extracted Claude Code inputs](2026-12-16-aot-runtime-split.md).
The two applications share a magic string but target different runtime builds.

The test used the official Linux x64 canary `1.5.0-canary.1+bec752229`.
The downloaded zip matched GitHub's SHA-256
`2a2b46cd857aede4f5ddce2ab0d742ff10c5371d1b38ece85562774b0f263146`.
The executable hashed to `809bd9cedab5ea8efcc4f854e548a2a539b6bb2be600a9ce88f190fc2c534135`.
The canary URL changes with each release.
The earlier `bun run` experiment used stable 1.4.5, which lacks this CLI option.

## Positive and negative controls

Run the following in an empty directory with the same canary on PATH for build and execution.
The [upstream interface](https://github.com/oven-sh/bun/blob/bec752229a794a9afd11559459a2f83ccfc5f995/docs/compiler/aot.mdx#L178-L201)
requires the program flag first.

```sh
echo 'console.log("SPLIT_OK", Bun.version, process.execPath, process.argv[2])' > demo.ts
echo 'console.log("PRELOAD_WITNESS")' > pre.js
bun compile --no-compile-runtime ./demo.ts
bun --aot-program-file ./demo.aot test
bun compile --no-compile-runtime --compile-inspector ./demo.ts --outfile open.aot
BUN_OPTIONS="--preload=$PWD/pre.js" bun --aot-program-file ./open.aot test
```

- The first run printed the program marker, the external Bun path and `test`.
  The second printed the preload marker before the program marker.
- Applying the same environment to the default demo failed because that program only runs compiled code.
  A preload argument following the program path reached the application as an ordinary argument.
- The external loader rejected the complete demo executable, the extracted Bun graph,
  the suffix beginning at `BUNAOT01` and the aligned Bun mapping as invalid program files.
  These failures happened before image admission.
- Given the valid demo as `--aot-program-file=./demo.aot`, stock Claude Code rejected the option.
  The separated runtime prefix reported a damaged embedded program.
  File tracing showed neither opened the demo.

## Why repackaging alone cannot pair these builds

1. [CLI startup](https://github.com/oven-sh/bun/blob/bec752229a794a9afd11559459a2f83ccfc5f995/src/runtime/cli/mod.rs#L983-L1002)
   handles an embedded application before checking the external program flag.
2. [The program file](https://github.com/oven-sh/bun/blob/bec752229a794a9afd11559459a2f83ccfc5f995/src/standalone_graph/program_file.rs#L27-L51)
   has a separate 128-byte trailer.
   [The loader](https://github.com/oven-sh/bun/blob/bec752229a794a9afd11559459a2f83ccfc5f995/src/runtime/cli/run_compiled.rs#L1206-L1289)
   compares the compiler's Bun identity to the running process and rejects hardened or trimmed hosts.
3. [Bun passes the process identity to the engine](https://github.com/oven-sh/bun/blob/bec752229a794a9afd11559459a2f83ccfc5f995/src/jsc/compiled_program.rs#L968-L982).
   [JavaScriptCore checks the image itself](https://github.com/oven-sh/WebKit/blob/e18eb1aa682decb3a2191662587dcc02dc955b57/Source/JavaScriptCore/aot/image/AOTImage.cpp#L225-L259),
   including identity, compiler stamp, format, heap and engine options and table validity.

| Linux input | Image identity, hexadecimal | Stamp bytes in file order |
| --- | --- | --- |
| Claude Code 2.1.347 | `c2673b2090b4698d0a4651bcd73953c8` | `315caa03dca54455` |
| Canary demo, standalone and external | `0c96446683d98e3bf58fb3834a0e2c95` | `980141f9438a981a` |

Each identity matched the first 16 bytes of its corresponding ELF GNU build ID.
The stamp incorporates identity, so its difference alone does not establish a separate compiler incompatibility.
The image comparison predicts rejection by the tested canary even with a correctly formatted external container.
No identity substitution, engine patch or successful Claude Code execution under external Bun was tested.

Revisit if a compatible full runtime and a supported external program become available,
or if the application can be rebuilt with the intended host.
An external program alone also needs explicit support for loading additional code to reproduce the preload control.
