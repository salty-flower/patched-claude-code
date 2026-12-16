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
| anti-trace | compileExecArgv | One embedded host module and one preload argument independent of plugin loading |
| system-prompt-section-overrides | prompt.compose | One shared section with matching ID and digest changes once per request |
| file-read-path-context | ui.render | One expanded text Read row includes the basename |

Keep the registration module limited to dispatch.
Verify both hook registrations with a configured witness.
Reject duplicate, missing, misrouted or unanchored records.
Extend the reviewed route set, receipt and paired runtime tests together when adding a feature.

## Verification and admission

Verify one ELF container, its owning load and AOT mapping, the original entry point, prior module table,
the two expected header changes, appended module and argument, and all unaffected bytes.
Reject alternate inputs, pre-existing preloads and unexpected plugin files.
Rebuild from pinned stock during verification and compare the binary, packaged plugin and receipt byte for byte.
Require the [Linux suite](../guides/AOT-Linux.md) with unpatched positive controls.

Keep the executable responsible for mandatory privacy even if functional Mods are missing, disabled or failing.
Never count configuration suppression, a quiet receiver or a discarded event as proof of producer removal.
Keep `releaseEligible` false while any [ADR-0014](../decisions/0014-enforce-privacy-outside-functional-mods.md) obligation is unresolved.
The [inventory](../research/2026-12-16-aot-obligations.tsv) records proposals only.
A portable candidate still requires runtime evidence, a partial route must specify its loss,
and native-required means host authority or a native implementation is required.
Only the maintainer can accept equivalence or retirement.
