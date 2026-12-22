# Build and test Claude Code 2.1.347 on Linux x64

## Experimental and admitted package boundary

The executable embeds the host policy.
The sibling plugin supplies optional prompt and Read changes through the official hooks.
This is the active release path for Claude Code 2.1.347 on Linux x64; the legacy JavaScript bundle release path is retired.
The pinned 2.1.347 Linux x64 artifact has maintainer-recorded privacy admission evidence under [ADR-0014](../decisions/0014-enforce-privacy-outside-functional-mods.md) (see the [2026-12-22 release admission record](../records/2026-12-22-aot-release-admission.md)); after the [architecture cleanup](../records/2026-12-21-aot-arch-cleanup.md), `receipt.releaseEligible` is derived by `tools/patch/aot-admission.ts`; all 155 Linux x64 platform obligations are dispositioned (14 Darwin-only obligations remain out of scope), and the 223-edit artifact derives `releaseEligible: true`.
Use isolated fixtures with synthetic data for testing.

## Build from stock

Run from the repository root with Bun, just and a Linux x64 PTY.
Use the Nix development shell or put GDB, strace, mkfifo and pdftoppm (poppler-utils) on PATH.
Allow ptrace of child processes for the native and replay controls.
The [format rule](../rules/AOT-Patches.md) pins the input.
On a cache miss the build downloads the official Linux binary and checks its SHA-256 before caching it.
A mismatched cache fails closed.

```sh
bun install --cwd tools --frozen-lockfile
just aot-build
just aot-verify
dist/aot/2.1.347/linux-x64/claude --version
```

For an offline build with dependencies installed, pass the same absolute stock path to
`just aot-build /path/to/claude` and `just aot-verify /path/to/claude`.
The full suite takes its stock control from `staging/2.1.347/platform-merge/linux-x64/claude`.
Place the original there for an offline suite.
For a new upstream Linux x64 `BUNAOT01` release, start with the [AOT bump guide](AOT-Bumping.md).

## Package the artifact

`just aot-package <version> <release_id>` rebuilds from the pinned stock ELF in a temporary directory, verifies the fresh output, rejects repository build drift, and writes a deterministic private artifact under `dist/aot/package/2.1.347/linux-x64/`.
Packaging fails closed if `receipt.releaseEligible` is false, missing, or non-boolean; the current 223-edit build derives `true`, so non-experimental packaging is permitted.
`just aot-package 2.1.347 patch.1 --experimental` writes an explicitly experimental local artifact whose base name ends in `-experimental` and whose manifest records `experimental: true`, `releaseTag: null`, `sourceCommit: null`, and `admission: "experimental-local-only"`; it is not a release tag.
Linux x64 prerelease artifacts are built and published by the standalone [`aot-release.yml`](../../.github/workflows/aot-release.yml) workflow with `--release-tag`, `--source-commit`, `--prerelease`, and `--latest=false`; a formal release requires admitted dual-platform coverage.
Pass `--stock /path/to/claude` for an offline package from a supplied pinned ELF.
The [artifact guide](AOT-Linux-Artifact.md) covers installation, verification, and the [packaging admission rule](../rules/AOT-Patches.md#packaging-admission).

Inspect `dist/aot/2.1.347/linux-x64/receipt.json` for the input, executable, embedded host source,
plugin file hashes and patch definitions.
Use `jq '.aotEdits' dist/aot/2.1.347/linux-x64/receipt.json` to compare absolute file offsets and hex bytes with the [producer audit](../records/2026-12-16-aot-producers.md).
Verification reconstructs the expected files without rewriting them.
Run `just aot-probe` separately to reproduce the historical marker-only executable at `claude.probe`.
It has no host privacy controls.

## Exercise the package

```sh
just aot-smoke
just aot-producer-check
just aot-package-test
just aot-test
just typecheck
just check
```

The smoke test compares stock and patched startup, rebuilds offline in an empty directory and checks rejection of drift.
The full AOT suite rebuilds both artifacts and uses loopback receivers, dummy credentials and temporary homes.
The agent-history tests in [the AOT suite](../../tools/test/aot/native-agent-history.test.ts) pair stock and patched Escape and Ctrl+C interrupt gestures (Escape still hands synchronous agents to the background, while the packaged guard keeps double Ctrl+C from emitting `agents_killed`), verify structured child `Read` `toolUseResult` preservation (`0xaaef8e7`) across `--print` `Agent` and interactive PTY `Workflow` workers, verify `REPL` wrapper and `isVirtual` preservation (`0x9ac105d`) across interactive PTY `--resume --fork-session` and forked reload, and witness the remaining single-turn `workflow-history` boundary recorded in [the native agent history family map](../records/2026-12-17-aot-native-agent-history.md).
The ordinary Linux x64 check and Linux tool-test CI include this suite.
The repository's Nix development shell provides actionlint for the full check.

The [PTY fixture](../../tools/test/aot/mods.test.ts) demonstrates plugin loading and the exact user settings.
For manual use, copy the packaged `mods` directory to a writable test location and pass its absolute path with `--plugin-dir`.
Claude can write declarations into the loaded directory.
Keep the checked package pristine.
Expanded Read result rows include the basename for text, image, notebook, parts and PDF results while grouped compact rows retain the native summary.
The Mod resolves each Read basename from the matching Read input in session messages by `tool_use_id`, falling back to the stored result path; image results omit their own path.
At narrow widths the suffix wraps with the row instead of being clipped; paired stock comparisons cover grouping, wrapping and Ctrl+O expansion.
The Mod also registers `/later` with the reviewed description through `$.command.register` at `session.start`, and one native suggestion row appears without duplicates.
Packaged Mods also carry reviewed routing and context hooks for per-model endpoints and credentials, per-model context-window fallback, default 1m resume headers, custom-endpoint thinking normalization, independent WebSearch model selection, local prompt-ablation admission, and account email context omission.
`tools/test/aot/routing-context.test.ts` checks those paths in paired stock and patched runs with temporary homes, loopback stubs and dummy credentials.
The [family map](../records/2026-12-17-aot-routing-context-family-map.md) records the remaining host-boundary losses and the native privacy proposal.
The package removes the standard and extended `AskUserQuestion` question caps, replaces the host, extended and SDK descriptions with unbounded wording, and appends batching guidance through `tool.describe`.
Paired tests in [`native-tools.test.ts`](../../tools/test/aot/native-tools.test.ts) compare stock and patched request schemas, render and submit six questions in one PTY tool call, and check channel feature and provider admission plus the `AskUserQuestion` `tool.offer` override.
Auto-mode missing server verdicts still retain stock manual approval; the local classifier fallback remains native-required in the [obligation ledger](../research/2026-12-16-aot-obligations.tsv).
The package also extends the native `supportsUltracode` capability predicate (`40336` at `0x9863e49` via executable cave `0x114c2100`) to accept max-capable uncapped models such as Opus 4.6, adds native `custom_model_slots.*` (`0x114c2300..0x114c295e`) and `model_effort_ui.*` (`0x114c2a00..0x114c354d`, backed by a 16-slot ASCII table in stock-zero RW `.data` alignment padding `0x0a3e8800..0x0a3e8fff`) edits for custom slots 2..10, per-slot default effort, per-model session effort isolation, CLI `--effort` slider/command guards, non-persisting effort commits, and `/model` and `/effort current` effort echoes, and includes the reviewed `model-effort-capabilities` Mod hook (`runtime/aot/mods/hooks/model-effort-capabilities.js`) translating custom slot and tier capability declarations into `CLAUDE_CODE_MODEL_CAPABILITIES`.
Paired tests in [`native-picker-effort.test.ts`](../../tools/test/aot/native-picker-effort.test.ts) compare stock and patched runs across synthetic OAuth primary/standard Fable pickers, Ultracode CLI usage, argument hints, `/effort help`, valid options, `/effort` slider, `/model` picker, `settings.json` persistence, negative controls (Haiku, disabled workflows, `-max_effort`), custom-slot capability translation, slots 2..10 picker insertion with alias deduplication, probe-free validation against 404 stubs, per-slot default effort precedence, per-model effort isolation (`A -> B -> custom -> A`), CLI `--effort` and Haiku slider guards, non-persisting slider/picker scope, and inline/picker/current effort echoes; see the [native picker and effort family map](../records/2026-12-19-aot-native-picker-effort.md) for verified edits and recorded partial losses.
Paired tests in [`native-statusline.test.ts`](../../tools/test/aot/native-statusline.test.ts) verify `permission_mode` and flat `effort_level` in statusline command JSON across interactive `Shift+Tab` mode switches and non-effort models, exercise the mount and update `statusLine.command.length` nullish cave guards (`0x114c2200`) under GDB, and confirm the remaining CLI/schema footer-hide rows stay unported as recorded in [the statusline family map](../records/2026-12-19-aot-native-statusline.md).
Paired tests in [`native-thinking.test.ts`](../../tools/test/aot/native-thinking.test.ts) compare stock and patched runs across the seven additive `thinkingDisplayEdits` (`0x9579f25`, `0xa751424`, `0xb01af35`/`0xb01af3b`/`0xb01b001`, `0xa29a9fd`, `0xa6e2310`): interactive `showThinkingSummaries` default (`"summarized"` when unset while preserving explicit `false`, `--thinking-display omitted`, and `-p`), expanded normal-chat completed thinking blocks with multiline preservation and whitespace-only omission, Read/Search collapse-group boundary preservation with intact signed thinking history, GDB verification of `onStreamingThinking(() => null)` completion cleanup (`0xa6e2312` vs 30s mirror `0xa6e2338`), and a held `thinking_delta` witness for the four blocked live-streaming rows recorded in [the native thinking display family map](../records/2026-12-19-aot-native-thinking.md).
To replace one reviewed shared prompt section, set the following in the isolated home's `.claude/settings.json`.

```json
{
  "pluginConfigs": {
    "patched-claude-code": {
      "options": {
        "sectionId": "lean_body",
        "expectedSha256": "sha256-RplQ8k9Fh8umBDqFnOWcGLSTOYM3VpWZt+1WYfqZX6E=",
        "replacement": "AOT_REVIEWED_SECTION"
      }
    }
  }
}
```

The digest applies to the tested section in this fixture.
A missing or stale match leaves native text intact.
This subset omits the full structured override configuration and other prompt features.
Disabled Mods leave native behavior in place.

## Interpret privacy results

The [paired checks](../../tools/test/aot/privacy.test.ts) require positive stock log and metric batches,
raw prompt and response files and a failed first-party queue.
They compare those observations with patched runs while checking the answer and cost.
The restart case verifies history, and ordinary delegation checks delivery of the worker result.
The retry case requires a repeated stock log batch after a local 503.
A rejected module and a throwing handler have separate debug witnesses.

The [startup replay test](../../tools/test/aot/replay.test.ts) takes a failed batch from a prior stock run.
At startup it matches the batch filename to the debug session UUID before the CLI applies `--session-id`.
The matching stock process reads the complete file, tries an extra connection through a denying loopback proxy and rewrites the same bytes.
The unmatched stock and matched patched processes leave that file untouched.
This establishes an attempted replay without delivering telemetry to a remote service.

The [SDK lifetime test](../../tools/test/aot/telemetry-lifecycle.test.ts) holds stdin open after the model result.
Stock exports earlier timestamped records and metrics after EOF.
The Bash tool checks inherited trace context, workspace paths, and frame-timing variables (`CLAUDE_CODE_FRAME_TIMING_LOG`, `CLAUDE_CODE_FRAME_TIMING_SAMPLE_EVERY`) against an unrelated environment variable.
The host strips those telemetry inputs before the tool starts.
The [Tier-1 surface suite](../../tools/test/aot/tier1-surfaces.test.ts) pairs stock and patched binaries under GDB across all 16 `claude_code.*` metric/span literals and provider/reader/processor constructors, local startup/Perfetto/diagnostics/GC/CPU/PTY-frame-timing/query profilers, inbound/outbound `traceparent`/`tracestate`/`baggage` propagation (API, HTTP MCP, and `Bash`), console and Prometheus `/metrics` exporters, BigQuery/Datadog gates, `.claude/telemetry/1p_failed_events.*.json` spool write and startup replay, and error-reporting dispatchers as recorded in [the Tier-1 surface closure record](../records/2026-12-20-aot-tier1-surfaces.md).
The [local recorder closures](../../tools/test/aot/tier1-recorder-closures.test.ts), [local survey closures](../../tools/test/aot/tier1-survey-closures.test.ts), and [exporter and trace closures](../../tools/test/aot/tier1-exporter-trace-closures.test.ts) add paired stock/patched witnesses for 11 previously static recorder/span sites, 11 of 17 feedback-survey sites (with six offline-blocked sites documented), Datadog/BigQuery downstream export, and first-party `traceparent` synthesis; they also fixed the `managed_settings_resolved` caller skip to its epilogue.
Absence from the receiver cannot rule out internal discarded records.

Run `just aot-producer-check` to repeat the eight strict pairs and two choke-point/profiler controls against the verified package.
The original eight run directly and under [GDB](../../tools/test/aot/observe.gdb); GDB probe addresses resolve through the target symbol table (`aot/targets/<version>/<platform>.gdb-symbols.json`) instead of literal offsets.
The two additional GDB turns use a one-word prompt, successful hook and failing stdio MCP under telemetry-disabled and telemetry-enabled environments.
They force the attachment sampling branch and select profiling when the random draw remains reachable.
Stock must hit the Tier-1 profiler draw/builders, shared feature helpers, OS settings builder, sink attachment, pending queue pushes (growing from 0 to 1 and 1 to 2), and sink dispatch.
Patched must emit zero Tier-1 hits and zero post-guard queue/sink/dispatch/OTel events (`AOT live` and `AOT exit <n>` only) while positively witnessing `AOT-T2` structural choke-point entries (`attach-sink-entry`, `wrapper-entry`).
The [lifecycle suite](../../tools/test/aot/telemetry-lifecycle.test.ts) extends paired Tier-1 pre-construction and Tier-2 choke-point controls across delegation, function-hook, resume, HTTP 400, HTTP 401, delayed SDK Bash/retention-sweep, interactive PTY startup, `Shift+Tab` mode cycling, `/logout`, `@mention`, and non-streaming refusal fallback turns.
The missing-Mod case traces the `--bg-pty-host` parent and its CLI child separately and checks trace inheritance between them.
The full suite adds API-key status, a failing stdio MCP process, a working command hook and stubbed HTTP 400, HTTP 401, streaming `stop_reason: "refusal"` and non-streaming fallback `stop_reason: "refusal"` responses, plus skipped-plugin, `@mention`, inline `OTEL_LOG_RAW_API_BODIES=true`, beta-tracing `system_prompt`/`tool`, outbound HTTP MCP `traceparent` helper and interactive PTY `permission_mode_changed`/`auth` Tier-1 recorder controls.
The async (`0x8f5cde2`) and inline (`0x8e6880a` + `0x8f5cc94`) choke-point controls check CLI `auth logout`, `mcp list`, `mcp get absent`, `mcp add`, `mcp add-json`, `mcp remove`, `mcp reset-project-choices`, unknown-command suggestions, rejected `--sdk-url` hosts, `--continue -p` print turns, untrusted project `bypassPermissions`/`auto` settings, plugin command hooks, duplicate `--plugin-dir` collisions and malformed plugin manifests: stock hits `inline-had-sink` and grows the pending array, while patched hits `AOT-T2 inline-null-sink` (proving `attach_sink` kept `state.sink === null`) and `AOT-T2 queue-entry` / `async-entry` with zero pending-queue pushes and zero inline or async sink dispatches.
The worker controls exercise heartbeat startup and SIGTERM, browser MCP initialization, native messaging startup and rejected worker arguments.
The [worker entrypoint suite](../../tools/test/aot/worker-entrypoints.test.ts) pairs stock and patched runs across `--daemon-worker` heartbeat/SIGTERM and the remote-control gate, `--bg-spare`/`--preload` claim handshakes and post-claim turns, `--bg-pty-host` framing, `--chrome-native-host` and `--claude-in-chrome-mcp` traffic, `--session-tunnel`/`--attach-serve` gates, storageV5 hover-rest, and pre-analytics CLI fast-paths; blocked live bridge, relay, and `--voice-call-helper` paths are recorded in the [worker entrypoint audit](../records/2026-12-20-aot-worker-entrypoints.md).
They require Linux procfs for the heartbeat PID and a temporary Unix socket directory for native messaging.
The SDK case keeps the observed process alive for the retention sweep.
Replay uses separate GDB and strace runs because both need exclusive tracing access.
GDB can report the pinned ELF's unmapped `.bun` section.
Require the live code breakpoint and exit witness even when the CLI produces a valid result.

Use `bun tools/debug/aot-image.ts` and the [seam-finder record](../records/2026-12-20-aot-seam-finder.md) to inspect native bodies and rediscover privacy seams; the one-off `aot-census.ts` scanner was removed after the 2.1.353 evaluation.

```sh
bun test tools/test/aot-image.test.ts tools/test/aot-seam-finder.test.ts tools/test/aot-bump-preflight.test.ts
bun tools/debug/aot-image.ts --analytics > staging/analytics.json
bun tools/debug/aot-seam-finder.ts --validate-oracle 2.1.347 --output staging/aot-seam-manifest.json --summary
jq -r '.calls[] | select(.pending) | [.pc,.functionId,.siteFunctionId,.pending.call,.pending.allocator,.pending.flag] | @tsv' staging/analytics.json
```

Use [the seam-finder record](../records/2026-12-20-aot-seam-finder.md) to rediscover Tier-1 and Tier-2 privacy seams on future `BUNAOT01` targets (`--expected-sha256 <sha256>`) and review the resulting candidate manifest under [ADR-0007](../decisions/0007-limit-agent-authority-to-proposals.md).
For a complete bump preflight with baseline comparison, prior-edit inventory, and relocation triage, follow the [AOT bump guide](AOT-Bumping.md).

Filter the first column for the `otel_recorder_wrapper` and `otel_recorder_body` symbols.
Treat nearby literals as leads until disassembly and runtime argument checks agree.
The [native audit](../records/2026-12-17-aot-native-privacy.md) lists remaining analytics callers and untested entrypoints.
Any dropped-event diagnostic identifies a reachable logger call even when receivers are quiet.
Trace the caller before argument construction and rerun the entire matrix because another event can surface next.
The [remaining admission gates](../backlog/2026-12-16-aot-validation.md) include producers and queues outside these fixtures.
