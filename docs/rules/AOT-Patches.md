# AOT patch contract

## Target and release boundary

Only the Linux x64 ELF for Claude Code 2.1.347 is supported by this experimental builder.
Require SHA-256 `4e4eea994ca6eb684ac161b897e1871aa286d900b57cd7a0a813c96cdc394fb9` from the [official manifest](https://downloads.claude.ai/claude-code-releases/2.1.347/manifest.json) before parsing or executing stock.
Preserve its embedded runtime because the [public runtime comparison](../records/2026-12-16-bun-external-aot.md) does not establish compatibility.
Keep [JS extraction](Native-Bundle-Extraction.md) separate.
Darwin arm64 requires a Mach-O writer, signing verification and native runtime evidence.
No Darwin artifact or cross-platform claim is admitted.

## One feature per record

Declare one `[[patches]]` per feature in [patches.toml](../../runtime/aot/patches.toml).
Match `name` to the original TOML stem and preserve an exact `rationale_ref` path and line range from that file.
Reject references outside the read-only v2.1.88 corpus or beyond the source file.
Set `expected_matches = 1`.
Use the reviewed `locator_pattern` and repository-relative replacement within `runtime/aot/`.

| Feature | Locator | Required observation |
| --- | --- | --- |
| anti-trace | compileExecArgv and pinned AOT offsets | One embedded host module, one preload argument and the [reviewed producer](../records/2026-12-16-aot-producers.md) and [Tier-1 surface edits](../records/2026-12-20-aot-tier1-surfaces.md) independent of plugin loading |
| system-prompt-section-overrides | prompt.compose | One shared section with matching ID and digest changes once per request |
| file-read-path-context | ui.render | One Read result row preserves the native summary and adds the basename for text, image, notebook, parts and PDF; grouped, narrow and expanded views match stock |
| later-command | session.start | One `/later` command with the reviewed name and description registered through `$.command.register` and shown once in native suggestions |
| per-model-endpoint | http.fetch | Model request URLs and credentials follow sanitized model env values before send; paired beta create and beta count_tokens move while the model body is preserved |
| local-prompt-ablation | session.start | One literal local admission write supplies an empty local list when local JSON is absent unless the exact served-text opt-in is 1 |
| per-model-context-window | turn.step | One model-specific token declaration updates the global fallback before measurement; known-model catalog policy remains host-owned |
| resume-1m-model-defaults | http.fetch | A matching configured default alias adds the 1m beta unless disabled; paired resume keeps the model and disable policy |
| signature-block-custom-endpoint | http.fetch | Custom endpoints strip signed and redacted thinking while official first-party endpoints keep them |
| web-search-model | http.fetch | A WebSearch side query uses the reviewed env override model while main turns keep their model |
| account-email-context | prompt.context | Core userEmail context and replayed core sections are omitted while explicit user text, project instructions, auth and login remain |
| ask-user-question-unlimited | tool.describe | One `AskUserQuestion` description addition preserves native prompt text and exposes unbounded batching alongside paired standard/extended schema controls |
| channel-access | tool.offer | One `AskUserQuestion` offer override preserves normal offers and restores `isOffered: true` when the native offer hides the tool |
| model-effort-capabilities | session.start | Custom slot `SUPPORTED_CAPABILITIES`, `EFFORT_LEVEL`-implied effort caps, and tier declarations translate into `CLAUDE_CODE_MODEL_CAPABILITIES` before native capability checks while preserving explicit user overrides |

Keep the registration module limited to dispatch.
Resolve Read basenames from the matching Read input in `session.messages` by `tool_use_id`, falling back to `output.file.filePath`; image results omit `filePath`.
Verify all hook registrations with a configured witness.
Several records may share a hook event when each file registers one matcher; the witness checks the exact event multiset.
Reject duplicate, missing, misrouted or unanchored records.
In-image family policy edits are additive, family-named receipt entries with equal-length stock originals and paired stock/patched runtime probes; they do not alter existing producer edits or privacy checks.
Executable caves live in disjoint verified stock-zero padding ranges, and any static RW state table must use verified stock-zero RW alignment padding storing plain non-GC bytes rather than mutating sealed AOT JS object shapes.
Extend the reviewed route set, receipt and paired runtime tests together when adding a feature.
Record remaining loss after native client, history or restore boundaries in the [routing-context family map](../records/2026-12-17-aot-routing-context-family-map.md), agent/workflow history boundaries in the [native agent history family map](../records/2026-12-17-aot-native-agent-history.md), picker/effort boundaries in the [native picker and effort family map](../records/2026-12-19-aot-native-picker-effort.md), footer/statusline boundaries in the [native statusline family map](../records/2026-12-19-aot-native-statusline.md), and thinking-display boundaries in the [native thinking display family map](../records/2026-12-19-aot-native-thinking.md).

## Verification and admission

Verify one ELF container, its owning load and AOT mapping, the original entry point, prior module table,
the two header changes, producer edits, appended module and argument, and all unaffected bytes.
Record each in-place AOT edit in `receipt.json` under `aotEdits` with its unique name, absolute ELF file offset and equal-length original and patched hex strings across strictly disjoint byte intervals.
Check both byte sequences against stock and output, then compare the entire arena against stock with only those edits applied.
Keep the marker probe limited to the two header edits and its original preload.
Reject alternate inputs, pre-existing preloads and unexpected plugin files.
Rebuild from pinned stock during verification and compare the binary, packaged plugin and receipt byte for byte.
Require the [Linux suite](../guides/AOT-Linux.md) with unpatched positive controls.
Before bumping a Linux x64 `BUNAOT01` target, run the [AOT bump preflight guide](../guides/AOT-Bumping.md); preflight and relocation output are planning evidence only and do not relax these gates.

Keep the executable responsible for mandatory privacy even if functional Mods are missing, disabled or failing.
Never count configuration suppression, a quiet receiver or a discarded event as proof of producer removal or choke-point isolation.
Run the strict producer assertion in the ordinary Linux suite because the first dropped event can mask later callers.
Pair the uninstrumented runs with [native probes](../records/2026-12-17-aot-native-privacy.md) on the same executable bytes.
Require a live mapping witness, stock producer and queue hits, and a complete exit trace for every negative observation.
Enforce the [ADR-0014 Two-Tier AOT amendment](../decisions/0014-enforce-privacy-outside-functional-mods.md#aot-two-tier-amendment-2026-12-20):
- **Tier 1 (strict pre-construction blocking):** keep pre-construction edits and paired stock/patched builder controls for every sensitive or low-cardinality producer (prompts, assistant responses, raw API/tool contents, auth/credentials, local files/settings, all OTel recorder sites, metrics/spans, local profilers, outbound trace propagation, error reporting, exporters, and spools); check both recorder entries (`0x9586390` and `0x95863ba`) because compiled callers can bypass the wrapper.
- **Tier 2 (zero-effect sink, queue, and dispatch isolation):** enforce entry/init guards at every structural choke point (`0x8e68732` sync wrapper, `0x8e6880a` pending enqueue, `0x8f5cc94` sink attachment, `0x8f5cde2`/`0x8f5ce00` async wrapper, `0x9586390`/`0x95863ba` recorder wrapper/body, `0x8efba84`/`0x8fa9814` OTel `BatchLogRecordProcessor` constructor/enqueue, and `runtime/aot/anti-trace.js`).
  Paired GDB and queue controls must prove zero pending-queue pushes, zero sink attachments, zero inline or wrapper sink dispatches, zero OTel enqueues, zero spool writes, and zero telemetry network traffic on patched while positively witnessing `AOT-T2` choke-point entries; transient in-memory `{ ... }` arguments at anonymous `tengu_*` callers are explicitly surrendered under Tier 2.
Require paired controls with telemetry enabled and disabled and verify both `smoke.test.ts` Tier-1 and Tier-2 reverted-edit drift checks.
Treat unobserved workers, unpatched Tier-1 surfaces, and unwitnessed Tier-1 static branches without explicit maintainer acknowledgement as open evidence.
Keep `releaseEligible` false while any amended [ADR-0014](../decisions/0014-enforce-privacy-outside-functional-mods.md) obligation is unresolved.
The [inventory](../research/2026-12-16-aot-obligations.tsv) records proposals only.
A portable candidate still requires runtime evidence, a partial route must specify its loss,
and native-required means host authority or a native implementation is required.
Only the maintainer can accept equivalence or retirement.

## Packaging admission

`just aot-package <version> <release_id>` MUST rebuild from the pinned stock ELF in a temporary directory and verify the clean build before writing any package output.
Repeated packaging of the same inputs MUST produce byte-identical archive, manifest, and raw SHA-256 files.
Packaging MUST reject stock SHA-256 mismatches, unsupported versions or platforms, unexpected payload files, and drift in an existing repository build.
The package MUST contain `claude`, `mods/`, `receipt.json`, and `manifest.json` under one versioned root, and MUST write the manifest and raw SHA-256 beside the archive.
The packed `manifest.json` MUST bind the stock input hash and size, receipt hash, executable hash, mods file hashes, `aotEdits`, and `patches`, and the beside-archive manifest MUST additionally bind the archive hash and size.
The archive MUST use deterministic ordering, zero timestamps and owners, and fixed modes so rebuilding yields identical bytes.
By default packaging MUST fail closed unless `receipt.releaseEligible === true`; a false, missing, or non-boolean value MUST block artifact creation.
`--experimental` MAY allow a false `releaseEligible` only to write a local experimental artifact whose base name ends in `-experimental` and whose manifest sets `experimental: true`, `releaseTag: null`, and `admission: "experimental-local-only"`.
Experimental output MUST NOT be treated as a release tag, published as a release asset, or used to claim [ADR-0014](../decisions/0014-enforce-privacy-outside-functional-mods.md) admission.
Packaging MUST NOT change `receipt.releaseEligible`, the AOT build, or any in-image edits.
On a cache miss for the default stock path, the official 2.1.347 Linux x64 ELF MAY be downloaded and MUST be cached under gitignored `staging/` only after matching the pinned SHA-256; a supplied stock path MUST work offline.
Only `2.1.347` on Linux x64 is supported, and the JS release remains `2.1.337`.
See the [artifact guide](../guides/AOT-Linux-Artifact.md) for installation and verification.
