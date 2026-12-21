# Linux x64 2.1.347 AOT release admission

## Maintainer acknowledgement

On 2026-12-21 the sole maintainer explicitly acknowledged the remaining AOT admission decisions under [ADR-0007](../decisions/0007-limit-agent-authority-to-proposals.md) and the [ADR-0014 Two-Tier amendment](../decisions/0014-enforce-privacy-outside-functional-mods.md#aot-two-tier-amendment-2026-12-20) by accepting `a1a`, `a1b`, and `a1c`, after previously accepting `a2` and `a3`.
The machine-readable decision manifest is [2026-12-21-aot-release-admission.json](2026-12-21-aot-release-admission.json) with SHA-256 `5a96edd566e010f98d7465fa63065f4ab0f959f21fa324ad3a8e21cea2f9ded5`.

| ID | Acknowledged disposition |
| --- | --- |
| `a1a` | OAuth sign-in/refresh/callback (`bc1d461`, `fb64c37`, `100c03d8` and related login/refresh/callback/tenant auth callers) accepted as statically pre-construction blocked at Tier 1 because stock flows target hardcoded first-party OAuth endpoints. |
| `a1b` | Six offline-blocked `feedback_survey` sites accepted as statically pre-construction blocked with documented binary gates: long-context `107923bc`, `10792672`, `107928f8`; plugin survey `106ca72a`; memory survey `106c1c8c`, `106c1d3e`. |
| `a1c` | Datadog remote intake response/gzip-retry boundary, BigQuery OAuth 401 refresh recovery, dead-code `USER_TYPE=ant` metrics endpoint override, and unresolved static-census limits for computed targets and alternate runtime mappings accepted as offline boundaries. |
| `a2` | Blocked or scope-limited live worker paths accepted: daemon remoteControl live bridge, active scheduled cloud poll, Chrome AEAD `localPairing` sealed reply, CCR session-tunnel relay, `--attach-serve` post-gate link, remote-control/daemon live bridge, and self-hosted runner/proxy plus `--ant-*` tooling sharing the same patched image and Tier-2 choke points. |
| `a3` | `--voice-call-helper` accepted as a pre-telemetry blocked native `voice-call.node` path and excluded from automated tests. |

## Bound artifacts and pre-admission evidence

- Stock input: pinned Linux x64 2.1.347 `BUNAOT01`, SHA-256 `4e4eea994ca6eb684ac161b897e1871aa286d900b57cd7a0a813c96cdc394fb9`.
- Pre-admission patched executable: SHA-256 `b325c1022cab4221a343d117892c666447baa72335d6969f40a5e86b85925d57`.
- Pre-admission receipt: SHA-256 `e172604e63ad704c5493279f79e8ca8e835f0fc360ee93a618d90eccb3900e3e`.
- Receipt edit and feature inventory: `220` `aotEdits` and `14` patches.

The acknowledged evidence is recorded in the [native privacy audit](2026-12-17-aot-native-privacy.md), [analytics caller follow-up](2026-12-17-aot-analytics-callers.md), [Tier-1 surface closures](2026-12-20-aot-tier1-surfaces.md), [worker entrypoint audit](2026-12-20-aot-worker-entrypoints.md), [local recorder closures](2026-12-20-aot-local-tier1-recorders.md), [local survey closures](2026-12-20-aot-local-tier1-surveys.md), and [exporter and trace closures](2026-12-20-aot-local-tier1-exporters-trace.md).
The local closure work converted formerly static-only recorder, survey, exporter, and trace branches into paired stock/patched tests and fixed the `managed_settings_resolved` caller skip so it lands on the function epilogue at `0xde46b46` -> `0xde46bcd` instead of the post-call Promise `.catch` continuation.

## Admitted state

With the acknowledgement above, the builder receipt now records `releaseEligible: true` while the executable bytes remain unchanged at SHA-256 `b325c1022cab4221a343d117892c666447baa72335d6969f40a5e86b85925d57`.
The admitted receipt SHA-256 is `b0e338a0f01834960855f142d719b6d24199d565c9d8901c82d688b981d16d6e`.
`just aot-package` may now build the non-experimental private artifact without `--experimental`; fail-closed admission behavior for a false, missing, or non-boolean `releaseEligible` remains enforced by `assertAotPackagingAdmission` and the packaging suite.
Verification on the admitted build: `just aot-test` passed all 114 AOT tests (5 smoke, 57 strict/producer, 29 lifecycle/worker/surface, 19 local closure, 4 package), `bun run --cwd tools typecheck` passed, and Biome reported no findings across the AOT source and test files.
This admission is specific to Linux x64 2.1.347 and the bound hashes above; future target bumps must start with `releaseEligible: false` until the maintainer records fresh admission evidence.
The private repository is not published or pushed by this record.

## Post-cleanup architecture note

The subsequent [AOT architecture cleanup](2026-12-21-aot-arch-cleanup.md) replaced the legacy `runtime/aot/patches.toml` with `runtime/aot/manifest.toml`, split the builder into engine plus a pure-data target lockfile, and wired deterministic eligibility through `tools/patch/aot-admission.ts`.
The new normalized receipt no longer matches the admitted receipt hash above, and derived `releaseEligible` is currently `false` because 48 target-platform patch obligations remain open; this historical privacy admission record is retained unchanged and does not authorize a release of the post-cleanup artifact.
