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
- [x] Run `just aot-producer-check` and prevent the [observed callers](../records/2026-12-16-aot-producers.md) from constructing events.
- [x] Run `bun test tools/test/aot/replay.test.ts` to check a matching prior batch against an unmatched batch and the patched process.
- [x] Run `bun test tools/test/aot/telemetry-lifecycle.test.ts` to check buffered stock records, EOF flush and Bash trace propagation.
- [ ] Extend `bun test tools/test/aot/privacy.test.ts` to prove internal producer and queue suppression across all host-owned workers before admitting host privacy.
  Silent receivers alone cannot pass this gate.
- [x] Run `bun test tools/test/aot/mods.test.ts` to compare prompt composition at the stub and Read output in a PTY against stock.
- [x] Run `bun test tools/test/aot-obligations.test.ts` to check the complete [proposal ledger](../research/2026-12-16-aot-obligations.tsv) against the legacy obligations.
  Reserve equivalence and retirement decisions for the maintainer.
- [x] Run `just check` and `just typecheck` with the AOT recipes and Biome enabled.
- [x] Follow the [Linux guide](../guides/AOT-Linux.md) from stock through `just aot-test` and check the [format rule](../rules/AOT-Patches.md) against the generated package.

## Linux acceptance evidence

The strict producer matrix passed all eight cases on Linux x64 with Bun 1.4.5.
The 22 AOT tests include strict paired controls, rendered PTY interactions and rejection of a reverted producer edit.
The clean offline rebuild matched the packaged receipt.
The executable SHA-256 was `fe4e1edfd9de7c33cf265ca4e4fb8f8a503ddf982ac15bfc428299d5f6257ad1`.
The receipt SHA-256 was `8d3067744f9dcd83fc812ea2acb55bec8323cf9f09a76e865dd95c4d91a5e892`.
The [new controls](../guides/AOT-Linux.md#interpret-privacy-results) now exercise startup replay and shutdown flush separately.
Keep release admission blocked.
