# Native tools policy family map for 2.1.347

## Scope

This map covers the twelve Linux x64 obligations assigned to `aot-347/native-tools-policy`: `ask-user-question-unlimited` (8), `channel-access` (3 active rows), and `auto-mode-local-classifier` (1).
Stock offsets are hexadecimal ELF file offsets in the pinned 2.1.347 Linux x64 binary (`staging/2.1.347/platform-merge/linux-x64/claude`, SHA-256 `4e4eea994ca6eb684ac161b897e1871aa286d900b57cd7a0a813c96cdc394fb9`).
Runtime AOT code addresses equal file offsets plus `0x542c000`.
Routes below are implemented and paired-tested except the recorded auto-mode blocker; the obligation ledger carries the proposal updates.

## AskUserQuestion unlimited

All prior entries in `patches/ask-user-question-unlimited.toml` anchor `reference/v2.1.88/sources/src/tools/AskUserQuestionTool/AskUserQuestionTool.tsx#L62-L67`, except the prompt entries anchored at `prompt.ts#L7-L8` and `#L32-L44`.
The 2.1.347 interactive probe observes `questions.maxItems = 4`, `questions.minItems = 1`, and `options.maxItems = 4`.
`CLAUDE_CODE_QUESTION_EXTENDED=1` selects the extended schema builder for paired tests.

| Obligation | 2.1.347 seam | Chosen route | Paired stock/patched observable | Proposed loss |
| --- | --- | --- | --- | --- |
| `ask-user-question-remove-standard-question-cap` | `re` function ID `87999` at `0xa6ac9fc`; `.max(4)` method call at `0xa6aca62` (`e84e2f3efe`). | In-image NOP of the 5-byte max call in `tools/patch/aot-linux.ts`; preserves `.min(1)` and the option `te` cap. | Stock request schema has `questions.maxItems = 4`; patched schema has `questions.maxItems` absent and still `minItems = 1`, option `maxItems = 4`. | None in the tested standard schema; the extended builder is separate. |
| `ask-user-question-remove-extended-question-cap` | `xe` function ID `88021` at `0xcb967a4`; `.max(4)` call at `0xcb96943` (`e86d90effb`). | In-image NOP of the max call, asserted with the extended environment. | Stock extended schema has `questions.maxItems = 4`; patched extended schema omits `maxItems` while preserving option constraints. | None in the tested extended schema. |
| `ask-user-question-standard-host-description` | Long string ID `0x266d2`; LongStrings entry at `0x5dc034c`, length `0xc7` (199), wide text at `0x6296fd2`. | In-image replacement with a shorter unbounded host description and matching length field. | Stock host description says `(1-4 questions)`; patched text advertises one or more with no fixed maximum and preserves the 2-4 option guidance. | None; text remains host-specific and within the existing string slot. |
| `ask-user-question-standard-sdk-description` | Short string ID `0x66fc` at `0x6297160`, 41 bytes. | In-image replacement of the 41-byte inline string (`Questions (one or more; no fixed maximum)`). | Stock SDK schema description says `(1-4 questions)`; patched description is unbounded within the same slot length. | Concise wording only; schema behavior unchanged. |
| `ask-user-question-extended-description` | Long string ID `0x2975a`; LongStrings entry at `0x5dc837c`, length `0xd3` (211), wide text at `0x6496298`. | In-image replacement with the reviewed unbounded extended description and matching length field. | Stock extended description caps at 1-4; patched description advertises no fixed maximum while retaining ordering and option bounds. | None; fits existing storage. |
| `ask-user-question-tool-description` | Long string ID `0x21556`; LongStrings entry at `0x5dba694`, length `0x8f` (143), text at `0x607940b`. | In-image replacement with a shorter description carrying the no-fixed-maximum contract. | Stock tool description omits the unbounded contract; patched description states it and existing tool identity/schema remain. | Concise wording only. |
| `ask-user-question-tool-prompt` | Model-visible prompt text is composed from string IDs `0x21555`/`0x21559` (and extended `0x21557`) and surfaced as the request tool description; verified via a temporary `tool.describe` plugin. | Reviewed `tool.describe` Mod hook appending the batching guidance once to `AskUserQuestion` descriptions, preserving native plan-mode text. | Stock request description lacks `Question batching:`; patched request description contains one reviewed batching section while retaining native prompt and plan-mode guidance. | Hook only changes model-visible description; native prompt constants remain for non-hook consumers. |
| `unbounded-coherent-question-batch` | Standard `re` cap `0xa6aca62`, extended `xe` cap `0xcb96943`, and model-visible description/prompt via descriptions plus `tool.describe`. | Combined schema-cap edits and prompt hook. | Paired PTY fixture submits six questions in one `AskUserQuestion` call: stock rejects/limits at the schema or renders capped behavior; patched call renders and submits all six under the same tool identity. | Fixture scope only; batch UI layout and answer mapping are checked by the paired PTY run. |

## Channel access

Prior anchors: `channel-access.toml` rows use `reference/v2.1.88/sources/src/services/mcp/channelAllowlist.ts#L46-L53`, `channelNotification.ts#L220-L228`, and `AskUserQuestionTool.tsx#L135-L146`.
The local MCP fixture declares `capabilities.experimental["claude/channel"]`; stock logs `Channel notifications skipped: channels feature is not currently available`.

| Obligation | 2.1.347 seam | Chosen route | Paired stock/patched observable | Proposed loss |
| --- | --- | --- | --- | --- |
| `channels-feature-gate` | Feature-unavailable predicate function ID `86415` at `0xcb0e5f8` (entry `55e8dc`); combined JS helper ID `86413` at `0xcb0e47a` references `allow_channels` and `tengu_harbor`. | In-image return-false patch at `0xcb0e5f8` (`31c0c3`), with the companion JS helper evaluated for consistency. | Stock logs `Channel notifications skipped: channels feature is not currently available`; patched logs `Channel notifications registered` for the same `--dangerously-load-development-channels` fixture. | Only the feature admission gate is opened; capability, session, policy and allowlist gates remain. |
| `channels-provider-gate` | Channel gate function ID `86420` at `0x9982dfe`; provider rejection branch at `0x9982eae` (`74 3b`, target `0x9982eeb`) sets reason `0x48be` `channels are not available on third-party providers`. | In-image unconditional short jump at `0x9982eae` (`eb 3b`), retaining capability and feature checks. | Stock with a non-first-party provider logs the provider skip reason; patched passes the provider branch and reaches feature/allowlist handling with the same capabilities. | Provider admission is no longer an early short-circuit; remaining gates still run. |
| `ask-user-question-channels-gate-askuser` | Stock interactive probes with `--channels server:foo`, plugin tags, and dev-channel flags still advertise `AskUserQuestion`; legacy availability helper is not directly observable in those fixtures. | Reviewed `tool.offer` Mod hook forcing `isOffered: true` for `AskUserQuestion` when native decision would hide it, with `breakPromptCache: true`; paired verification covers hook override and normal tool list. | Stock tool list advertises `AskUserQuestion` with and without channels; patched keeps it offered and the hook is shown to override an explicit native hide in a separate control. | Hook covers offer decisions exposed to hooks; any deeper native filtering that bypasses `tool.offer` would remain. |

## Auto-mode local classifier

Prior entries in `patches/auto-mode-local-classifier.toml` anchor `reference/v2.1.88/sources/src/utils/permissions/permissions.ts#L688-L704` and `#L843-L868`.
In 2.1.347 first-party MITM probes: server `not_flagged` allows the Bash call, server `flagged` blocks it, and a response without `safeguard_results` shows `Auto mode can't check actions in this session` and asks for manual approval instead of invoking the local classifier.
Candidate seams recorded before timeboxing: server verdict mapper function ID `67898` at `0xa9d860e`, reason mapper ID `68063` at `0x9eb052c`, server verdict wrapper ID `67773` at `0xa9d5fca`, verdict helper ID `67868` at `0xa9d71ea`, per-call gate ID `488204` at `0x9f2a656`, and local classifier implementation ID `124964` at `0x91eb2a2` (called from `0x92116a3` and `0x1031df1a`).
Stock server-missing response path does not reach the local classifier and treats missing/unsupported verdict behavior differently from server present verdicts.

| Obligation | 2.1.347 seam | Chosen route | Paired stock/patched observable | Proposed loss |
| --- | --- | --- | --- | --- |
| `per-call-classifier-fallback` | Inspected native resolvers: server verdict mapper ID `67898` at `0xa9d860e`, verdict helper ID `67868` at `0xa9d71ea`, reason mapper ID `68063` at `0x9eb052c`, per-call gate ID `488204` at `0x9f2a656`, and local classifier ID `124964` at `0x91eb2a2`. | Blocked: no verified branch or latch connects a missing or unsupported server verdict to the native local classifier. No edit committed. | Stock first-party MITM probes show `not_flagged` allows and `flagged` blocks; a response missing `safeguard_results` triggers `Auto mode can't check actions in this session` and asks for manual approval without invoking `0x91eb2a2`. | Proposed loss: missing or unsupported server verdicts retain stock fail-closed manual approval; local fallback is not claimed until the native seam is proven. |

## Verification gate

Additive in-image edits live in `nativeToolsPolicyEdits` in `tools/patch/aot-linux.ts` and are covered by the generated receipt `aotEdits` against stock originals.
The hook routes are registered through `runtime/aot/patches.toml`, `runtime/aot/mods/hooks/register.js`, and `tools/patch/aot-package.ts`.
`tools/test/aot/native-tools.test.ts` pairs stock and patched standard and extended schemas, host/tool description reads, hook registration, six-question PTY submission, channel feature/provider gates, and the AskUserQuestion offer override.
`just aot-test` runs this suite with the existing AOT checks.
Run `just aot-verify`, `just aot-producer-check`, `just aot-test`, `just typecheck`, Biome and `just check` before final reporting.
