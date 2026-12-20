# Local stock/patched closures for Tier-1 exporters and first-party traceparent on 2.1.347

## Scope and artifact digests

This record closes the three static-only Tier-1 exporter and first-party trace-propagation branches previously left without live wire witnesses in [Tier-1 surface closures](2026-12-20-aot-tier1-surfaces.md) and [analytics callers](2026-12-17-aot-analytics-callers.md).
All verification runs offline against the pinned Linux x64 `2.1.347` stock ELF (`BUNAOT01`, SHA-256 `4e4eea994ca6eb684ac161b897e1871aa286d900b57cd7a0a813c96cdc394fb9`) and the output build (`dist/aot/2.1.347/linux-x64/claude`, executable SHA-256 `b325c1022cab4221a343d117892c666447baa72335d6969f40a5e86b85925d57`, admitted receipt SHA-256 `b0e338a0f01834960855f142d719b6d24199d565c9d8901c82d688b981d16d6e`, `releaseEligible: true`).
The rebuilt executable was re-verified after the `managed_settings_resolved` recorder-skip fix; the same three tests pass with 121 assertions.
No builder edits, preload edits, live accounts, or external network connections were used; all first-party and Datadog HTTPS endpoints are terminated on `127.0.0.1` via an ephemeral local CA (`NODE_EXTRA_CA_CERTS` and `SSL_CERT_FILE`) inside [tier1-exporter-trace-closures.test.ts](../../tools/test/aot/tier1-exporter-trace-closures.test.ts).

## Summary of closure status

| Target | Status | Stock witness (GDB + wire) | Patched result | Remaining offline boundary |
| --- | --- | --- | --- | --- |
| Datadog downstream (`fn#92659`, `fn#39102`, `fn#476727`, `fn#476725`) | Live-witnessed (GDB + wire) | All four patched bodies hit (`0x8fd5ca0`, `0xbc1101b`, `0xa7b649b`, `0xa8a5894`), `CONNECT http-intake.logs.us5.datadoghq.com:443`, `POST /api/v2/logs` with `dd-api-key` and `ddsource: "nodejs"` / `event:tengu_*` JSON batch | `["T1C live", "T1C exit 0"]`, zero proxy `CONNECT`s, zero `/api/v2/logs` requests | Live Datadog intake server responses (e.g. gzip-rejection retry fallback against remote intake) |
| BigQuery downstream (`fn#113827`, `fn#113875`, `fn#113927`, `fn#485063`, `fn#485064`, `fn#481418`, `fn#485066`, `fn#485067`) | Live-witnessed (GDB + wire) | All ten lifecycle breakpoints hit (`0x9e48d61` through `0xa9307b5`), `GET /api/claude_code/organizations/metrics_enabled`, `POST /api/claude_code/metrics` with `claude_code.{session.count,token.usage,cost.usage,active_time.total}`, debug `BigQuery metrics exported successfully` | `["T1C live", "T1C exit 0"]`, zero `metrics_enabled` or `metrics` requests, zero `BigQuery metrics` debug lines, preserved `total_cost_usd` and `usage` | Dead-code-eliminated `USER_TYPE=ant` / `ANT_CLAUDE_CODE_METRICS_ENDPOINT` override; OAuth 401 refresh recovery inside `postWithOAuth401Recovery` |
| First-party `traceparent` synthesis via `fn#71582` (`0x9dcd5ab` -> `0xb62e492`) | Live-witnessed (GDB + wire) | All ten propagation breakpoints hit (`0x966c844`, `0x9710260`, `0x92ac2b0`, `0x92ac305`, `0x9e2f0e8`, `0x9e2f125`, `0x9dcd4b6`, `0x9dcd5ab`, `0xb62e497`, `0x9dcd404`), fresh W3C `traceparent` emitted on both `/v1/messages` turns and HTTP MCP `tools/call` sharing one 32-hex `traceId` and three distinct 16-hex `spanId`s | `["T1C live", "T1C exit 0"]`, no `traceparent`/`tracestate`/`baggage` on `/v1/messages` or `/mcp`, zero `/v1/traces` exports | `tengu_osier_pylon_trace` is not a `traceparent` gate in `2.1.347` (see binary audit below); freshly synthesized local spans carry no `tracestate` unless inherited from inbound `TRACESTATE` |

## Target 1: Datadog downstream (`fn#92659`, `fn#39102`, `fn#476727`, `fn#476725`)

### 2.1.347 binary verification

- `fn#39084` (`0x8d7a67e`) and `fn#476727` (`0xa7b6645`) hardcode `https://http-intake.logs.us5.datadoghq.com/api/v2/logs`.
  Unlike browser RUM host lists (`DATADOG_INTAKE_HOSTS` in `fn#24627` at `0xb7c073b` and `fn#496828` at `0x10197603`), no environment variable redirects the CLI logs intake URL.
- `fn#92659` (`is_datadog_logs_enabled`, `0x8fd5c98`) checks `!isSinkKilled("datadog")` (`fn#28875`) and GrowthBook `getFeatureValueWithSource("tengu_log_datadog_events", false, undefined, true).value` (`fn#30258` / `fn#30842`).
- `fn#476733` (`initializeDatadog`, `0xa7b6c20`) checks `!is_1p_event_logging_disabled` (`fn#28526`) and `!fn#28828` (`0xa797888`, which blocks Datadog only when `CLAUDE_CODE_ENVIRONMENT_KIND === "byoc"` and `CLAUDE_CODE_BYOC_ENABLE_DATADOG` is falsy).
- `fn#476724` (`trackDatadogEvent`, `0xa7b4752`) calls `askResolverAheadOfLogs` (`fn#39107` -> `fn#476727`, `0xa7b6472`, edited at `0xa7b6495` as `datadog_flush_async`).
  At `0xa7b65f3`, `fn#476727` gates the DNS lookahead and env allowlist check (`fn#39102` at `0xbc11016`, called at `0xa7b6600` and `0xa7b6729`) behind `fn#8736` (`0x8d5cc3a`), which requires `CLAUDE_CODE_REMOTE` truthy and `CLAUDE_CODE_ENVIRONMENT_KIND` unset.
- Batch flush and shutdown route through `fn#39108` -> `fn#39095` -> `fn#476725` (`datadog_send_async`, `0xa8a5864`, edited at `0xa8a588b`), which reads `CLAUDE_CODE_GZIP_DATADOG_LOGS` and calls `axios.post("https://http-intake.logs.us5.datadoghq.com/api/v2/logs", ...)` (`0xa8a5915`) with `DD-API-KEY`.

### Fixture, flags, and paired observations

- **Fixture**: Isolated `HOME` with `.claude.json` setting `cachedGrowthBookFeatures: { tengu_log_datadog_events: true }`, loopback `ANTHROPIC_BASE_URL` API stub, `CLAUDE_CODE_DATADOG_FLUSH_INTERVAL_MS=50`, `CLAUDE_CODE_BYOC_ENABLE_DATADOG=1`, `CLAUDE_CODE_REMOTE=true`, and `HTTP_PROXY`/`HTTPS_PROXY` pointed at the local loopback TLS `CONNECT` proxy with ephemeral CA (`NODE_EXTRA_CA_CERTS`, `SSL_CERT_FILE`).
- **Stock witness**: Clean exit `0` returning `AOT_TIER1_CLOSURE_OK`; GDB hits `dd.is_enabled_body` (`0x8fd5ca0`), `dd.track_event` (`0xa7b475d`), `dd.init_body` (`0xa7b6c29`), `dd.flush_async_body` (`0xa7b649b`), `dd.flush_calls_allowed` (`0xa7b6600`), `dd.is_allowed_in_env_body` (`0xbc1101b`), `dd.send_async_body` (`0xa8a5894`), and `dd.send_axios_post` (`0xa8a5915`); loopback proxy captures `CONNECT http-intake.logs.us5.datadoghq.com:443` and `POST /api/v2/logs` with `dd-api-key` and JSON entries carrying `ddsource: "nodejs"` and `event:tengu_*` in `ddtags`.
- **Patched result**: Clean exit `0` returning `AOT_TIER1_CLOSURE_OK`; GDB records only `["T1C live", "T1C exit 0"]`; zero proxy `CONNECT` attempts and zero HTTP requests through the proxy.

## Target 2: BigQuery downstream export (`fn#113827`, `fn#113875`, `fn#113927`, `fn#485063`, `fn#485064`, `fn#481418`)

### 2.1.347 binary verification

- `ANT_CLAUDE_CODE_METRICS_ENDPOINT` appears in the string table (`str[96320]`) with **zero** code references in external `2.1.347`; the `USER_TYPE === 'ant'` branch from [bigqueryExporter.ts](../../reference/v2.1.88/sources/src/utils/telemetry/bigqueryExporter.ts#L49-L56) is dead-code-eliminated.
- `fn#113927` (`BigQueryMetricsExporter` constructor, `0xa92ded0`) unconditionally builds `this.endpoint = fn#4610().BASE_API_URL + "/api/claude_code/metrics"` (`0xa92df0b`..`0xa92df38`).
- `fn#4610` (`0x8e66dea`) validates `CLAUDE_CODE_CUSTOM_OAUTH_URL` against an internal allowlist (`0x8e66e49`..`0x8e66e7b`), rejecting arbitrary loopback URLs.
- Inside `fn#485064` (`BigQueryMetricsExporter.doExport`, `0xa92e366`), `fn#28359` (`0x937820e`) withholds credentials whenever `ANTHROPIC_BASE_URL` points to a host different from `BASE_API_URL` (`BigQuery metrics export: credential does not belong to the metrics endpoint host, skipping`), which prevented loopback-`ANTHROPIC_BASE_URL` tests from reaching the network request.
- Leaving `ANTHROPIC_BASE_URL` unset while routing `api.anthropic.com:443` through the local loopback TLS proxy satisfies both `dispatchHostMatchesEndpoint` and `fn#28359`, allowing `doExport` to call `fn#86438` -> `fn#481418` (`GET https://api.anthropic.com/api/claude_code/organizations/metrics_enabled`) and `postWithOAuth401Recovery` (`0xa92e756`, `POST https://api.anthropic.com/api/claude_code/metrics`) on graceful shutdown.

### Fixture, flags, and paired observations

- **Fixture**: Isolated `HOME` with `.claude.json` (`{ hasCompletedOnboarding: true }`), `ANTHROPIC_BASE_URL` unset, `ANTHROPIC_API_KEY=sk-ant-dummy-local`, `CLAUDE_CODE_ENABLE_TELEMETRY=1`, `OTEL_METRICS_EXPORTER=none`, and local loopback TLS `CONNECT` proxy serving `/v1/messages`, `GET /api/claude_code/organizations/metrics_enabled` (`{"metrics_logging_enabled": true}`), and `POST /api/claude_code/metrics` (`{"status": "ok"}`).
- **Stock witness**: Clean exit `0` returning `AOT_TIER1_CLOSURE_OK` with positive `total_cost_usd` and `usage`; GDB hits `bq.is_enabled_body` (`0x9e48d61`), `bq.reader_builder_body` (`0xa92ddcb`), `bq.exporter_ctor` (`0xa92ded6`), `bq.export_entry` (`0xa92e194`), `bq.do_export_entry` (`0xa92e371`), `bq.check_metrics_enabled_call` (`0xa92e5ed`), `bq.fetch_metrics_enabled_entry` (`0xa8e8b61`), `bq.post_metrics_call` (`0xa92e756`), `bq.force_flush_entry` (`0xa9308e3`), and `bq.shutdown_entry` (`0xa9307b5`); proxy captures both `GET /api/claude_code/organizations/metrics_enabled` and `POST /api/claude_code/metrics` containing `resource_attributes` (`service.name: "claude-code"`, `service.version: "2.1.347"`) and `claude_code.{session.count,token.usage,cost.usage,active_time.total}`; `--debug-file` logs `BigQuery metrics exported successfully` and `BigQuery metrics exporter shutdown complete`.
- **Patched result**: Clean exit `0` returning `AOT_TIER1_CLOSURE_OK` with positive `total_cost_usd` and `usage`; GDB records only `["T1C live", "T1C exit 0"]`; proxy receives zero `/api/claude_code/organizations/metrics_enabled`, zero `/api/claude_code/metrics`, zero `/api/event_logging/*`, and zero `/api/eval/*` requests; `--debug-file` contains zero `BigQuery metrics` lines.
- **Unreachable offline**: External `2.1.347` eliminates the `USER_TYPE=ant` / `ANT_CLAUDE_CODE_METRICS_ENDPOINT` branch at build time, and OAuth 401 refresh recovery inside `postWithOAuth401Recovery` requires a live OAuth session.

## Target 3: First-party `traceparent` synthesis (`fn#101537`, `fn#71582` at `0x9dcd5ab`, `fn#17919` at `0xb62e492`, `fn#71611`, `fn#7636`, `fn#482435`)

### 2.1.347 binary verification

- **`tengu_osier_pylon_trace` audit**: In `2.1.347`, `tengu_osier_pylon_trace` (`placed[15529]`) is referenced only in `fn#67255` (`0x95a5798`), which evaluates `!CLAUDE_CODE_REMOTE && (CLAUDE_CODE_ARTIFACT_VERIFY || getFeatureValueWithSource("tengu_osier_pylon_trace"))`.
  All five callers (`fn#74625`, `fn#67284`, `fn#168587` `"read viewers' runtime diagnostics"`, `fn#168595`, `fn#168594`) gate artifact viewer runtime diagnostics rather than W3C `traceparent` sampling.
- **Actual first-party `traceparent` gate and emission path**:
  - Recording spans are enabled via `fn#71576` (`0x92abf26`) -> `fn#71608` (`0x92ac14e`), which checks `ENABLE_BETA_TRACING_DETAILED` and GrowthBook `tengu_trace_lantern` (with `BETA_TRACING_ENDPOINT` initializing the tracer provider in `fn#485044`), without requiring `CLAUDE_CODE_ENHANCED_TELEMETRY_BETA`, `CLAUDE_CODE_PROPAGATE_TRACEPARENT`, or inbound `TRACEPARENT`.
  - On first-party API requests (`fn#29336` at `0x9d80d66` returning true when `ANTHROPIC_BASE_URL` is unset or `_CLAUDE_CODE_ASSUME_FIRST_PARTY_BASE_URL` is set), `fn#101537` (`0x9e2f090`) branches at `0x9e2f0e8 -> 0x9e2f122` into `fn#71582` (`get_trace_headers_for_span`, `0x9dcd4a4`), which calls `fn#17919` (`W3CTraceContextPropagator.inject`, `0xb62e492`) at `0x9dcd5ab` to serialize the active LLM span into `traceparent`.
  - On HTTP MCP `tools/call` requests, `fn#482435` (`0x971025b`) calls `fn#7636` (`should_propagate_traceparent`, true on native first-party endpoints even without `CLAUDE_CODE_PROPAGATE_TRACEPARENT`) and then `fn#71611` (`get_active_traceparent`, `0x92ac2a2`) -> `0x92ac305` -> `fn#71582` (`0x9dcd5ab` -> `0xb62e492`) to emit a child-span `traceparent` on `/mcp`.
  - Freshly synthesized local OTel spans carry no `traceState`, so `W3CTraceContextPropagator.inject` emits only `traceparent` (inbound `TRACESTATE` passthrough is already covered in [tier1-surfaces.test.ts](../../tools/test/aot/tier1-surfaces.test.ts)).

### Fixture, flags, and paired observations

- **Fixture**: Isolated `HOME` with `.claude.json` setting `cachedGrowthBookFeatures: { tengu_trace_lantern: true }`, `ANTHROPIC_BASE_URL` unset (routed via the local loopback TLS proxy for `api.anthropic.com`), `ENABLE_BETA_TRACING_DETAILED=1`, `BETA_TRACING_ENDPOINT` pointed at a loopback HTTP collector, an HTTP MCP stub (`mcp__tplocal__ping` on `127.0.0.1`), and **none** of `TRACEPARENT`, `TRACESTATE`, `BAGGAGE`, `CLAUDE_CODE_PROPAGATE_TRACEPARENT`, `CLAUDE_CODE_ENHANCED_TELEMETRY_BETA`, or `_CLAUDE_CODE_ASSUME_FIRST_PARTY_BASE_URL`.
- **Stock witness**: Clean exit `0` returning `AOT_TIER1_CLOSURE_OK` after completing the `mcp__tplocal__ping` tool turn; GDB hits `tr.should_propagate_body` (`0x966c844`), `tr.mcp_propagate` (`0x9710260`), `tr.get_active_tp_body` (`0x92ac2b0`), `tr.71611_calls_71582` (`0x92ac305`), `tr.api_is_1p_branch` (`0x9e2f0e8`), `tr.api_calls_71582` (`0x9e2f125`), `tr.71582_body` (`0x9dcd4b6`), `tr.71582_calls_b62e492` (`0x9dcd5ab`), `tr.w3c_inject_body` (`0xb62e497`), and `tr.record_llm_attempt_body` (`0x9dcd404`); wire capture confirms valid W3C `traceparent` headers on both `/v1/messages` turns and on HTTP MCP `tools/call` sharing one freshly minted 32-hex `traceId` with three distinct 16-hex `spanId`s, plus `/v1/traces` exports to `BETA_TRACING_ENDPOINT`.
- **Patched result**: Clean exit `0` returning `AOT_TIER1_CLOSURE_OK` after completing `mcp__tplocal__ping`; GDB records only `["T1C live", "T1C exit 0"]`; `traceparent`, `tracestate`, and `baggage` are absent on every `/v1/messages` and `/mcp` request; zero `/v1/traces` requests hit the collector.

## Verification commands and admission note

Verified locally with:

- `PATH=/nix/store/f7isadd9zq3kjlwn1jw8zpg3dc8yjsmd-gdb-17.2/bin:$PATH bun test tools/test/aot/tier1-exporter-trace-closures.test.ts`
- `bun run --cwd tools typecheck`
- `tools/node_modules/.bin/biome check tools/test/aot/tier1-exporter-trace-closures.test.ts`

On 2026-12-21 the sole maintainer accepted the remaining offline boundaries under [ADR-0007](../decisions/0007-limit-agent-authority-to-proposals.md) in the [AOT release admission record](2026-12-21-aot-release-admission.md); the bound receipt records `releaseEligible: true`.
