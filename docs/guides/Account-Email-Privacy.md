# Account Email and Outbound Context Privacy

## Endpoint and context boundary

Packaged AOT Mods split outbound sanitization along the first-party trust boundary so official sessions preserve their exact wire contract while non-official gateways and opt-in local context redaction drop unnecessary identity signals:

- **Default model-context email omission** (`account-email-context`):
  drops the harness-generated `userEmail` block in `prompt.context` and strips replayed `# userEmail` sections inside core `<system-reminder>` context on `/v1/messages` and `/v1/messages/count_tokens`,
  leaving authentication, session identity, and user-authored text untouched.
- **Third-party gateway sanitization** (`signature-block-custom-endpoint`):
  strips signed/redacted thinking, client correlation headers, `metadata.user_id`, `diagnostics`, and `x-anthropic-billing-header` on non-official custom endpoints (`ANTHROPIC_BASE_URL` or `ANTHROPIC_MODEL_BASE_URL_*`),
  leaving `api.anthropic.com`, `_CLAUDE_CODE_ASSUME_FIRST_PARTY_BASE_URL=1`, and managed cloud providers (`CLAUDE_CODE_USE_BEDROCK`, `CLAUDE_CODE_USE_VERTEX`, `CLAUDE_CODE_USE_FOUNDRY`, `CLAUDE_CODE_USE_ANTHROPIC_AWS`, `CLAUDE_CODE_USE_ANTHROPIC_GOOGLE_CLOUD`, `CLAUDE_CODE_USE_MANTLE`) unmodified.
- **Opt-in context switches** (`account-email-context`):
  suppress `# gitStatus` or replace host home directory prefixes (`$HOME`, `/Users/$USER`, `/home/$USER`) with `~` inside `prompt.context` and core `<system-reminder>` blocks without modifying user-typed prompts or code outside the core context reminder.

## Controls

Configure optional switches via environment variables or `.claude/settings.json` under `pluginConfigs["patched-claude-code"].options`:

| Env var | Plugin option (`patched-claude-code`) | Default | Effect |
| --- | --- | --- | --- |
| `CLAUDE_CODE_CUSTOM_ENDPOINT_KEEP_TELEMETRY=1` | `keepCustomEndpointTelemetry: true` | off | Keep session/Stainless headers, `metadata.user_id`, `diagnostics`, and `x-anthropic-billing-header` on custom endpoints (signed thinking is still stripped) |
| `CLAUDE_CODE_SUPPRESS_GIT_STATUS=1` | `suppressGitStatus: true` | off | Drop `gitStatus` from `prompt.context` and strip `# gitStatus` from core `<system-reminder>` blocks |
| `CLAUDE_CODE_REDACT_HOST_PATHS=1` | `redactHostPaths: true` | off | Replace `$HOME` and `/Users/<USER>` / `/home/<USER>` prefixes with `~` in `prompt.context` and core `<system-reminder>` blocks |

### Custom-endpoint fields stripped by default

- **Headers**: `x-claude-code-session-id`, `x-stainless-*`, `x-claude-code-sandy-plover`, `x-claude-1p-request-class`, `x-claude-code-request-class`, `x-claude-code-prompt-id`, `x-client-request-id` (`x-api-key`, `authorization`, `anthropic-beta`, `anthropic-version`, and custom headers remain intact)
- **Body**: `metadata.user_id` (`metadata` omitted when no sibling keys remain), `diagnostics`, standalone or leading `x-anthropic-billing-header:` entries in `system`, and signed `thinking` / `redacted_thinking` blocks

## Verification

Paired loopback checks exercise stock controls, custom gateways, `_CLAUDE_CODE_ASSUME_FIRST_PARTY_BASE_URL=1` first-party controls, subagent turns, resumed transcripts, and opt-in context redaction without live API traffic:

```sh
bun tools/patch/aot-linux.ts build
bun test tools/test/aot/routing-context.test.ts
```

Manifest and historical patch anchors: [`runtime/aot/manifest.toml`](../../runtime/aot/manifest.toml), [`patches/account-email-context.toml`](../../patches/account-email-context.toml), [`patches/signature-block-custom-endpoint.toml`](../../patches/signature-block-custom-endpoint.toml).
