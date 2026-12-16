# Linux x64 2.1.347 AOT baseline

## What the controls establish

On 2026-12-16, the stock executable and a local marker-only preload fixture
both ran an inline `prompt.compose` Mod in print mode without a rollout override.
Both exported OTLP logs and metrics when explicitly enabled.
The marker fixture contains no privacy enforcement.

The initial manual comparison found identical bytes in all five executable ELF load segments.
A write trace showed the marker before the version string.
This leaves the ordering of earlier runtime initialization unresolved.
Both binaries displayed the interactive prompt in a 110 × 32 PTY with `--bare` and exited via `/exit`.
The PTY check used a dummy key and denied socket creation.

## Repeatable receiver checks

Run [check-aot-baseline.ts](../../tools/debug/check-aot-baseline.ts) from the repository root on Linux x64 with Bun, GNU timeout and strace.
The runner checks SHA-256 before executing temporary copies.
The original input is `staging/2.1.347/platform-merge/linux-x64/claude`.
Run `just aot-probe` to rebuild the paired fixture at `dist/aot/2.1.347/linux-x64/claude.probe`.
The repository ships neither binary.

```sh
bun tools/debug/check-aot-baseline.ts --original-only
bun tools/debug/check-aot-baseline.ts
```

Each case used a fresh home, dummy API key, no tools and a loopback model stub.
Every case returned the expected synthetic answer from one Messages request.
The stub inspected the system field for a unique marker and checked OTLP JSON resource batches.
The results below matched on both binaries.

| Print mode case | Marker in system prompt | OTLP batches observed |
| --- | --- | --- |
| No plugin | Absent | None |
| Inline Mod | Present | None |
| Inline Mod with `--bare` | Absent | None |
| Inline Mod with `disableAllHooks` | Absent | None |
| Explicit OTel | Absent | Logs and metrics |
| Explicit OTel with `CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC=1` | Absent | Logs and metrics |
| Explicit OTel with `DISABLE_TELEMETRY=1` | Absent | Logs and metrics |

The first four cases disabled nonessential traffic and omitted explicit OTel settings.
Only the middle three plugin cases supplied the inline Mod.
The bare-mode diagnostic explicitly reported that the unmanaged hooks module did not load.
The OTel cases used HTTP/JSON and 100 ms export intervals to expose the exporters during a short turn.
These are positive controls for the receiver, with no claim about default traffic or export frequency.

The runner points HTTP proxies at the local stub, rejects proxy tunneling and checks traced IP connect calls after execution.
This check provides no network isolation and cannot observe every transport or internal producer.
The [remaining work](../backlog/2026-12-16-aot-validation.md) includes local storage, workers and source-path evidence.
