# Claude Code 2.1.347 runtime probes

## Artifact and observation limits

These observations extend the [Linux baseline](2026-12-16-aot-linux-baseline.md).
The [migration survey](../research/2026-12-16-aot-migration.md) maps them to existing obligations.
All Linux calls used disposable homes, synthetic credentials, loopback model responses and local receivers.
No production account, enterprise policy or real cost was exercised.
The probe preload only prints a marker.
A successful request proves neither privacy nor parity.

| Input | SHA-256 |
| --- | --- |
| Stock Linux x64 | `4e4eea994ca6eb684ac161b897e1871aa286d900b57cd7a0a813c96cdc394fb9` |
| Linux marker fixture | `7fc1ea86a96f6e69cfe360e0b2901fc3e27d6e75239021bf7c49b9ca5b0fdcf1` |
| Stock Darwin arm64 | `5dc9dac5dede526b8c9fc7b8cceebc3c8b731f0bf705ba59b569897412894e57` |
| Embedded Mod declarations, decompressed on Linux | `1bb768dd3388cce997c691ce74d9695150005ed30e1b51417c86da95ab0e3661` |

The two module tables had 161 and 163 records respectively, including six and seven empty JavaScript records.
Both contained byte-identical `claude-code.d.ts-ca86dd51.txt.zst`.
Line references below use those declarations, independent of the published website or the older JS graph.
They describe supported interfaces and cannot establish which hooks run.

The Darwin Mach-O has **three** consecutive mappings for the logical Bun payload.
The first `__BUN,__bun_data` starts at file offset 65,699,840.
`__BUN_CODE,__bun_code` begins at 121,487,360 and `__BUN_DATA,__bun_data` at 310,001,664.
The payload ends at 323,982,844, before `__LINKEDIT` at 323,993,600.
The code signature starts at 324,364,144.
A section-name-only reader can select the wrong data region.
There was no Darwin execution, signature verification or Keychain access on this Linux host.

## Automated controls

Run `bun tools/debug/check-aot-baseline.ts` with the [local inputs](2026-12-16-aot-linux-baseline.md#repeatable-receiver-checks).
Use `--original-only` for a stock-only reproduction.
The paired run matched on both executables in all cases below.
The checks expect the observed privacy failures and belong outside release admission.

| Input change | Observation at the receiver or filesystem |
| --- | --- |
| Enable OTel without content flags | Resource log and metric batches arrive without either synthetic text marker in the logs. |
| Enable only user prompt logging | Both the prompt and assistant response appear in the log batch. |
| Also explicitly enable assistant logging | Both remain visible. |
| Explicitly disable assistant logging while user logging stays on | Only the prompt remains visible. |
| Set raw API capture to a local directory | The request file contains the prompt and the response file contains the stub answer. |
| Disable all hooks with the Mod supplied | Both files and both OTLP streams remain observable. |
| Throw on a deliberately mismatched section ID in `prompt.compose` | Debug output confirms the hook was skipped. The normal request and both raw files still appear. |
| Unconditionally drop at `prompt.submit` | The user sees the reason and no Messages request arrives. OTLP logs and metrics still arrive. |
| Return HTTP 503 on the logs path | The receiver sees a repeated batch with the same SHA-256. The model turn succeeds. |

The content and file cases configure one-hour intervals and finish within the 20-second child timeout.
Export before exit is observable even at this interval.
The timing alone cannot distinguish a forced flush from another early export.
Debug output identified the built-in telemetry module, external log exporter initialization and first-party export failure.
The collector hook is destination-specific and some managed configurations can skip user hooks (lines 6420–6432).
The harness detects repeated OTLP batches independently of first-party queue files.

## Lifecycle and worker observations

The following were separate local experiments outside the automated checks.
To repeat the lifecycle comparison, keep the same home and working directory through a new session,
a second process with `--resume` and that session ID, then a fresh session without the ID.
Run this sequence with no Mod, a throwing compose handler and disabled hooks.
Use the raw capture and OTLP settings above and refuse external proxy tunnels locally.

Both executables returned the synthetic answer in each case.
Only the resumed request included the earlier prompt and answer.
All three launches reached the logs receiver.
A failed first-party export left newline-delimited event records in `.claude/telemetry/1p_failed_events.*.json`.
The immediate follow-up traces showed new write opens and no read of the prior files.
Holding the resumed Messages response for another 12 seconds with no user Mod gave the same result on both binaries.
This leaves delayed replay unresolved.
No successful replay control, native queue inspection or exhaustive startup producer inventory exists.

For the worker comparison, permit only Agent and Read in a synthetic turn with a local text file.
Have the stub request a general-purpose Sonnet agent at low effort under an Opus parent at high effort.
Return a Read tool call to the child, then answer the child and parent separately.
Compare no plugin, disabled hooks, a failing compose handler and an ordered section marker.
On both executables, captured child requests used Sonnet/low and included the file witness after Read.
Parent requests stayed on Opus/high.
The child JSONL retained the tool-result content without the top-level `toolUseResult` field.
The advertised Agent model enum contained sonnet, opus, haiku and fable.
It did not accept arbitrary IDs in the advertised schema.
This covers ordinary delegation only, with no proof for forks, teammates or every worker entrypoint.

## Prompt identity and request routing

An inline Mod tagged each section with its index, scope and ID.
Parent requests showed ordered shared then session markers, starting with `shared/lean_body`.
The sampled child prompt had none.
A separate Mod used Web Crypto SHA-256 over that section's UTF-8 text.
A matching SRI value selected a synthetic replacement on both executables.
Changing the expected digest suppressed the replacement and allowed the request.
The full vector also contains dynamic context, so equal output lengths do not establish byte equality.
The generic submit refusal above does not bind a preflight digest to the final composed vector.
See the [structured rule contract](../guides/System-Prompt-Overrides.md#selection-contract).

For routing, put two HTTP receivers on distinct loopback ports.
Set the global base URL and dummy key to the first, and the repository's model-specific base URL and key
for `claude_opus_5_5` to the second.
Set the model-specific context declaration to 163,840.
Stock and marker runs sent `claude-opus-5-5` to the global receiver with the global key.
The second saw no hits and JSON usage reported 1,000,000 context tokens.
A synthetic signed thinking block from the first turn reappeared on resume at the custom endpoint.
A fresh session omitted it.
This tests the Messages path, without exercising every SDK variant, token counting or actual compaction.

## Rendered rows and restart

On stock Linux in a 118 × 44 PTY, supply a single read-only stdio MCP echo fixture,
a one-line text file, and Read and AskUserQuestion.
The model stub requested Read then the MCP tool.
The interactive request advertised a four-item maximum for the questions array.
Print mode omitted that tool in the separate worker experiment.

In the default view the two calls collapsed into one group.
Ctrl+O exposed individual rows, consistent with the distinction between `ToolResult` and `ToolGroup`
(lines 15376–15457).
A diagnostic Mod wrapping the engine's row clipped the appended basename at the right edge.
A second fixture drew the one-line summary itself and included `(test.txt)` in the expanded row.
The first and last MCP text sentinels appeared in the expanded view even without a Mod.
Restarting with the saved session and the second Mod restored both expanded rows.
The diagnostic display markers were absent from the inspected native JSONL, which retained both tool results.
The custom row only handled this fixture.
It proves neither native layout parity nor general MCP truncation behavior.
