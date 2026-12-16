# Claude Code 2.1.347 AOT validation

## Release boundary

Keep 2.1.337 as the [JS extraction target](../rules/Native-Bundle-Extraction.md).
The [Linux baseline](../records/2026-12-16-aot-linux-baseline.md) establishes observable behavior for two specific files.
Both export telemetry under explicit OTel configuration.
Neither qualifies under the locked requirements in [ADR-0014](../decisions/0014-enforce-privacy-outside-functional-mods.md).
The [migration survey](../research/2026-12-16-aot-migration.md) separates investigation findings from release acceptance.
See the [runtime probes](../records/2026-12-16-aot-runtime-probes.md) for the scope of each observation.

## Linux controls

- [x] Check executable segments, preload output ordering, interactive startup, local exit and a stubbed model turn.
- [x] Observe an inline Mod changing the system prompt at the receiver.
  Compare no plugin, normal loading, bare mode and disabled hooks.
- [x] Capture positive OTLP logs and metrics controls with an intact model response.
  Test both suppression settings separately against explicit OTel enablement.

## Next privacy experiments

- [x] Observe synthetic request and response files, export before exit with long intervals,
  assistant content consent and repeated OTLP batches after HTTP 503.
- [x] Compare fresh startup, resume, restart and ordinary delegation with Mods missing, disabled and failing.
  Check synthetic model traffic, local Read, session history and reported cost.
- [ ] Establish an observable old-spool replay control and distinguish shutdown flush from earlier exports.
  Cover authentication, worker entrypoints beyond ordinary delegation and real platform storage separately.
- [ ] Identify the producer and queue for each prohibited path on the exact artifact.
  Record unobservable construction or buffering as unresolved even if every external sink stays quiet.

## Functional and platform checks

- [x] Test ordered section markers, selected digest match and mismatch, ordinary subagent scope and an independent submit refusal.
- [ ] Verify recovery diagnostics and zero requests for malformed configuration per the [structured contract](../guides/System-Prompt-Overrides.md).
  Stale selected hashes preserve native text and allow the request.
- [x] Compare one-line Read and text MCP results in a PTY and check replay after restart.
- [ ] Verify the remaining Read branches, clipping, selection and grouped results under the [Mod migration plan](../research/2026-10-05-privacy-and-invisible-mod-migration-plan.md).
- [x] Recheck the [2.1.337 ledger](../records/2026-12-15-2.1.337-target-bump.md) by obligation.
  Keep the 105 ported, six upstream-equivalent and 58 retired decisions distinct.
  Record evidence gaps and leave new equivalence or retirement decisions to the maintainer.
- [x] Inspect the Darwin load commands and compare the embedded Mod declarations across both platforms.
- [ ] Reproduce startup, signing verification, PTY, stub, privacy and Keychain tests on Apple Silicon.
  Require per-platform artifact hashes and evidence before considering release integration.
