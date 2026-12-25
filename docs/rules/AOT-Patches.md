# AOT patch contract

## Target and release boundary

The builder supports two container backends for Claude Code 2.1.347: `elf64-x86_64` on Linux x64 and `macho64-arm64` on Darwin arm64.
The legacy JS bundle release path is retired; historical JS patch sources and tests remain in the repository for audit.
Require SHA-256 `4e4eea994ca6eb684ac161b897e1871aa286d900b57cd7a0a813c96cdc394fb9` on Linux x64 and `5dc9dac5dede526b8c9fc7b8cceebc3c8b731f0bf705ba59b569897412894e57` on Darwin arm64 from the [official manifest](https://downloads.claude.ai/claude-code-releases/2.1.347/manifest.json) before parsing or executing stock.
Preserve its embedded runtime because the [public runtime comparison](../records/2026-12-16-bun-external-aot.md) does not establish compatibility.
Keep [JS extraction](Native-Bundle-Extraction.md) separate.
Darwin arm64 carries the Mach-O container backend, deterministic ad-hoc code signing, header preload edits, the AArch64 Tier-2 and Tier-1 privacy edit groups, the seven AArch64 functional native edit groups, and the `explicit-macos-keychain` preload bridge plus 13-edit AArch64 native edit group documented in [the Darwin Keychain audit record](../records/2026-12-24-aot-darwin-keychain.md).
Its receipt derives `releaseEligible` fail-closed under [ADR-0007](../decisions/0007-limit-agent-authority-to-proposals.md) from [the Darwin admission record](../records/2026-12-25-aot-darwin-release-admission.json), [the Darwin oracle receipt](../records/2026-12-25-aot-darwin-oracle-receipt.json), and the canonical non-admission tracked tree digest `sourceTreeSha256` bound in [2.1.347.json](../../patch-obligations/versions/2.1.347.json).
Any un-admitted tree or missing acknowledgement drops Darwin `releaseEligible` back to `false` automatically, requiring `--platform darwin-arm64 --experimental` for local verification packages until re-admitted.

## One feature per record

Declare one `[[features]]` record per packaged JS module in [manifest.toml](../../runtime/aot/manifest.toml) under `schema = 1`.
Each record declares unique `name`, `kind` (`"preload"` or `"mod-hook"`), repository-relative `file` within `runtime/aot/`, `events`, optional `rationale_ref`, and non-empty `obligation_ids` referencing [registry.json](../../patch-obligations/registry.json).
Do not include legacy JS bundle fields (`locator_pattern`, `expected_matches`, `replacement`) or couple AOT manifest validation to `patches/*.toml`.
Require exactly one `"preload"` record (`anti-trace.js` with `events = []`), and require each `"mod-hook"` record (`mods/hooks/<name>.js`) to list the exact unique `on("...")` event registrations present in its module.
Reject any `rationale_ref` outside the read-only v2.1.88 corpus or beyond the target source file's line count.

| Feature | Kind | Subscribed events | Required observation |
| --- | --- | --- | --- |
| anti-trace | preload | none (`compileExecArgv` preload and pinned AOT offsets) | One embedded host module, one preload argument and the [reviewed producer](../records/2026-12-16-aot-producers.md) and [Tier-1 surface edits](../records/2026-12-20-aot-tier1-surfaces.md) independent of plugin loading |
| system-prompt-section-overrides | mod-hook | `prompt.compose` | One shared section with matching ID and digest changes once per request |
| file-read-path-context | mod-hook | `ui.render` | One Read result row preserves the native summary and adds the basename for text, image, notebook, parts and PDF; grouped, narrow and expanded views match stock |
| later-command | mod-hook | `session.start` | One `/later` command with the reviewed name and description registered through `$.command.register` and shown once in native suggestions |
| per-model-endpoint | mod-hook | `http.fetch` | Model request URLs and credentials follow sanitized model env values before send; paired beta create and beta count_tokens move while the model body is preserved |
| local-prompt-ablation | mod-hook | `session.start`, `command.run`, `prompt.section` | One literal local admission write supplies an empty local list when local JSON is absent unless the exact served-text opt-in is 1 |
| per-model-context-window | mod-hook | `session.start`, `command.run`, `prompt.compose`, `turn.step` | One model-specific token declaration updates the global fallback before measurement; known-model catalog policy remains host-owned |
| resume-1m-model-defaults | mod-hook | `http.fetch` | A matching configured default alias adds the 1m beta unless disabled; paired resume keeps the model and disable policy |
| signature-block-custom-endpoint | mod-hook | `http.fetch` | Custom endpoints strip signed and redacted thinking while official first-party endpoints keep them |
| web-search-model | mod-hook | `http.fetch` | A WebSearch side query uses the reviewed env override model while main turns keep their model |
| account-email-context | mod-hook | `prompt.context`, `http.fetch` | Core userEmail context and replayed core sections are omitted while explicit user text, project instructions, auth and login remain |
| ask-user-question-unlimited | mod-hook | `tool.describe` | One `AskUserQuestion` description addition preserves native prompt text and exposes unbounded batching alongside paired standard/extended schema controls |
| channel-access | mod-hook | `tool.offer` | One `AskUserQuestion` offer override preserves normal offers and restores `isOffered: true` when the native offer hides the tool |
| model-effort-capabilities | mod-hook | `session.start`, `prompt.compose` | Custom slot `SUPPORTED_CAPABILITIES`, `EFFORT_LEVEL`-implied effort caps, and tier declarations translate into `CLAUDE_CODE_MODEL_CAPABILITIES` before native capability checks while preserving explicit user overrides |

Keep the registration module limited to dispatch, importing and invoking every declared `mod-hook` module once.
Resolve Read basenames from the matching Read input in `session.messages` by `tool_use_id`, falling back to `output.file.filePath`; image results omit `filePath`.
Verify all hook registrations statically against the module AST and dynamically with a configured witness.
Several modules may subscribe to the same hook event, and one module may subscribe to multiple distinct events; the witness checks both per-module subscriptions and the aggregate event multiset.
Reject duplicate, missing, misrouted, unknown-obligation or unanchored records, as well as undeclared `mods/hooks/*.js` files.
In-image family policy edits are additive, family-named receipt entries with equal-length stock originals and paired stock/patched runtime probes; they do not alter existing producer edits or privacy checks.
Executable caves live in disjoint verified stock-zero padding ranges, and any static RW state table must use verified stock-zero RW alignment padding storing plain non-GC bytes rather than mutating sealed AOT JS object shapes.
Extend the reviewed route set, receipt and paired runtime tests together when adding a feature.
Record remaining loss after native client, history or restore boundaries in the [routing-context family map](../records/2026-12-17-aot-routing-context-family-map.md), agent/workflow history boundaries in the [native agent history family map](../records/2026-12-17-aot-native-agent-history.md), picker/effort boundaries in the [native picker and effort family map](../records/2026-12-19-aot-native-picker-effort.md), footer/statusline boundaries in the [native statusline family map](../records/2026-12-19-aot-native-statusline.md), and thinking-display boundaries in the [native thinking display family map](../records/2026-12-19-aot-native-thinking.md).

## Verification and admission

Verify one container (`elf64-x86_64` `.bun` load/`PT_BUN_AOT` mapping, or `macho64-arm64` contiguous `__BUN`/`__BUN_CODE`/`__BUN_DATA` segments plus `__LINKEDIT` and deterministic ad-hoc `LC_CODE_SIGNATURE`), the original entry point, prior module table,
the two header changes, producer edits, appended module and argument, and all unaffected bytes.
Record each in-place AOT edit in `receipt.json` under `aotEdits` with its unique name, absolute ELF file offset and equal-length original and patched hex strings across strictly disjoint byte intervals.
Check both byte sequences against stock and output, then compare the entire arena against stock with only those edits applied.
Keep the marker probe limited to the two header edits and its original preload.
Reject alternate inputs, pre-existing preloads and unexpected plugin files.
Rebuild from pinned stock during verification and compare the binary, packaged plugin and receipt byte for byte.
Require the [Linux suite](../guides/AOT-Linux.md) with unpatched positive controls.
Before bumping a Linux x64 `BUNAOT01` target, run the [AOT bump preflight guide](../guides/AOT-Bumping.md); preflight output is planning evidence only and does not relax these gates.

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
Keep `releaseEligible` false while any amended [ADR-0014](../decisions/0014-enforce-privacy-outside-functional-mods.md) or target-platform [patch obligation](Patch-Obligations.md) is unresolved.
Bind AOT realizations (`aot-preload`, `aot-mod`, `aot-native`), binary `aotEdits`, manifest `obligation_ids`, per-platform `platformAcknowledgements`, and hash-bound `aotAdmissionRecords` (including [the Linux admission record](../records/2026-12-22-aot-release-admission.json) and [the Darwin admission record](../records/2026-12-25-aot-darwin-release-admission.json)) in [2.1.347.json](../../patch-obligations/versions/2.1.347.json), and derive `releaseEligible` fail-closed through [aot-admission.ts](../../tools/patch/aot-admission.ts).
Bind new per-platform AOT decision acknowledgements (`schema: 2`) to the target version, platform, disposition, realizations, known loss, and evidence references so Linux acknowledgements cannot be replayed on Darwin, and verify `preAdmissionArtifact.receiptSha256` against the reconstructed `releaseEligible: false` receipt together with `sourceCommit`, `sourceTreeSha256`, dedicated admission filenames, live `evidenceDigests`, and a passing callback-backed schema-2 `oracleReceipt` on every post-`2026-12-22` or non-Linux admission record.
The [inventory](../research/2026-12-16-aot-obligations.tsv) records proposals only.
A portable candidate still requires runtime evidence, a partial route must specify its loss and remains blocked until acknowledged by the maintainer,
and native-required means host authority or a native implementation is required.
Only the maintainer can accept equivalence, partial-loss narrowing, or retirement.

## Packaging admission

`just aot-package <version> <release_id>` MUST rebuild from the pinned stock ELF in a temporary directory and verify the clean build before writing any package output.
Repeated packaging of the same inputs MUST produce byte-identical archive, manifest, and raw SHA-256 files.
Packaging MUST reject stock SHA-256 mismatches, unsupported versions or platforms, unexpected payload files, and drift in an existing repository build.
The package MUST contain `claude`, `mods/`, `receipt.json`, and `manifest.json` under one versioned root, and MUST write the manifest and raw SHA-256 beside the archive.
The packed `manifest.json` MUST bind the stock input hash and size, receipt hash, executable hash, mods file hashes, `aotEdits`, and `patches`, and the beside-archive manifest MUST additionally bind the archive hash and size.
Release builds MUST pass `--release-tag` and `--source-commit` together; the manifest MUST record both and the packager MUST reject mismatched tags, non-40-hex commits, or either flag alone.
The archive MUST use deterministic ordering, zero timestamps and owners, and fixed modes so rebuilding yields identical bytes.
By default packaging MUST fail closed unless `receipt.releaseEligible === true`; a false, missing, or non-boolean value MUST block artifact creation.
`--experimental` MAY allow a false `releaseEligible` only to write a local experimental artifact whose base name ends in `-experimental` and whose manifest sets `experimental: true`, `releaseTag: null`, `sourceCommit: null`, and `admission: "experimental-local-only"`.
Experimental output MUST NOT be treated as a release tag, published as a release asset, or used to claim [ADR-0014](../decisions/0014-enforce-privacy-outside-functional-mods.md) admission.
Packaging MUST NOT change `receipt.releaseEligible`, the AOT build, or any in-image edits.
On a cache miss for the default stock path, the official 2.1.347 native binary for the selected `--platform` (`linux-x64` default, or `darwin-arm64`) MAY be downloaded and MUST be cached under gitignored `staging/` only after matching the pinned SHA-256; a supplied stock path MUST work offline.
Both `linux-x64` (`223` edits) and `darwin-arm64` (`250` edits) on `2.1.347` are release-admitted when the checked-out non-admission tree matches the admitted `sourceTreeSha256`, and the legacy JS release path is retired.
The standalone [`.github/workflows/aot-release.yml`](../../.github/workflows/aot-release.yml) workflow is the only release publisher.
It MUST publish formal GitHub releases (`--latest`) only for dual-platform `aot-claude-code-<version>-patch.<n>` tags after both `linux-x64` (`ubuntu-24.04`) and `darwin-arm64` (`macos-15`) pass full verification, admission, and non-experimental packaging with `--release-tag` and `--source-commit`.
Single-platform `aot-claude-code-<version>-(linux-x64|darwin-arm64)-patch.<n>` tags MUST remain GitHub prereleases (`--prerelease --latest=false`), and the legacy `claude-code-*-patch.*` namespace MUST NEVER be reused.
See the [artifact guide](../guides/AOT-Linux-Artifact.md) for installation and verification.
