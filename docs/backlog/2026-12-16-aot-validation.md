# Build Claude Code 2.1.347 AOT patches

## Linux x64 experiment and release boundary

Keep the embedded runtime because public Bun rejects this image.
Build from the pinned stock ELF with repository sources only.
Keep 2.1.337 as the JS release target.
Darwin arm64 is unsupported.
Block release while any [host privacy requirement](../decisions/0014-enforce-privacy-outside-functional-mods.md) lacks evidence.

## Executable acceptance gates

- [x] Run `just aot-probe` to reproduce the original marker artifact byte for byte and verify one marker before the version.
- [x] Run `just aot-build` and `just aot-verify` to rebuild the packaged artifact, reject drift and check each source reference and application exactly once.
- [x] Run `just aot-smoke` to compare stock and patched startup and reject invalid inputs.
- [x] Run `bun test tools/test/aot/privacy.test.ts` with positive stock OTLP controls and a working model stub across missing, disabled and failing Mods.
- [ ] Run `just aot-producer-check` and eliminate the dropped-event diagnostics by preventing their callers from constructing events.
  The current binary reaches the logger with `user_prompt` or `plugin_loaded`.
- [ ] Extend `bun test tools/test/aot/privacy.test.ts` to prove producer, queue, storage, propagation, replay, child and shutdown coverage before admitting host privacy.
  Silent receivers alone cannot pass this gate.
- [x] Run `bun test tools/test/aot/mods.test.ts` to compare prompt composition at the stub and Read output in a PTY against stock.
- [x] Run `bun test tools/test/aot-obligations.test.ts` to check the complete [proposal ledger](../research/2026-12-16-aot-obligations.tsv) against the legacy obligations.
  Reserve equivalence and retirement decisions for the maintainer.
- [ ] Run `just check` and `just typecheck` with the AOT recipes and Biome enabled.
- [x] Follow the [Linux guide](../guides/AOT-Linux.md) from stock through `just aot-test` and check the [format rule](../rules/AOT-Patches.md) against the generated package.
