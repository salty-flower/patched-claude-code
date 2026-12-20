# ADR-0014: Enforce Artifact Privacy Independently of Functional Mods

## Status

Accepted as amended on 2026-12-20.
Original user requirements locked on 2026-10-05; the sole maintainer approved the [AOT Two-Tier amendment](#aot-two-tier-amendment-2026-12-20) on 2026-12-20 after [the architecture review](../research/2026-12-20-adr14-architecture-review.md).
Runtime implementation and maintainer admission evidence for Linux x64 2.1.347 are recorded in the [AOT release admission record](../records/2026-12-21-aot-release-admission.md).

## Context

The user requires all non-business telemetry paths to be unreachable,
including anonymous analytics, OTel, error reporting, and local trace capture.
Unreachable implementation may remain in the artifact.
The existing anti-trace patches restrict some sensitive content;
they do not establish this stronger requirement.

Functional Mods can intercept exposed events but may be disabled, fail to load,
time out, or fail before invoking the next handler.
A collector hook does not establish control over startup producers, buffers,
local files, or independent exporters.

## Decision

Keep mandatory privacy enforcement on the patched artifact side of the boundary.
Functional Mods cannot supply or override that guarantee.
Use unconditional host patches wherever the exact target retains reachable prohibited paths;
accept upstream removal only with source-path and runtime evidence.

The guarantee covers the shipped runtime, its host-owned child/worker paths,
and repository-owned packaged Mods.
It does not claim to prevent telemetry implemented independently by arbitrary external programs or third-party Mods.
An external client is not covered merely because the patched runtime starts it.

Block telemetry-specific attribute collection, payload construction, queues, retry spools,
file/console/Prometheus output, network export, and trace propagation.
Prevent initialization, reinitialization, shutdown flush, and replay of old telemetry queues.
A sink-only no-op is insufficient when caller arguments still construct telemetry payloads.

Preserve model/auth/tool traffic, native conversation history, functional token/cost accounting,
and user-visible error messages.
Keep source-level identity/prompt leakage controls separate from exporter suppression.
Keep Keychain isolation and custom-endpoint thinking normalization as distinct host guarantees.

The release contract crosses as requirement IDs, target version,
artifact/Mod hashes, source-to-sink evidence, and platform-specific receipts.
The release is ineligible when a required path is unresolved or a required probe was skipped.

## AOT Two-Tier Amendment (2026-12-20)

This amendment applies to compiled native AOT targets such as `BUNAOT01` binaries, where static and runtime analysis establishes that no pre-construction choke point exists for anonymous high-cardinality `tengu_*` analytics callers and that per-call-site construction blocking cannot be sustained across releases. The JS-bundle path retains the original single-tier requirement.

### Tier 1 — strict pre-construction blocking

Keep unconditional pre-construction blocking for every sensitive or low-cardinality producer:
prompts, assistant responses, API/tool contents, credentials and authentication, local files and settings,
OTel recorder events, metrics and spans, local profilers and frame timing, outbound trace propagation,
error reporting, console/Prometheus/OTLP exporters, pending queues, retry spools, and shutdown replay.
Host-owned child and worker entrypoints and the startup preload environment controls remain covered.
Tier 1 surfaces must not collect attributes, construct payloads, enqueue, store, or export;
paired stock/patched controls and structural receipts must evidence that.

### Tier 2 — zero-effect sink, queue, and dispatch isolation

For high-cardinality anonymous `tengu_*` direct analytics callers, enforce unconditional zero-effect isolation at the structural dispatch and queue choke points:
the sync wrapper `0x8e68732`, async wrapper `0x8f5cde2`, pending enqueue `0x8e6880a`, recorder wrapper/body `0x9586390`/`0x95863ba`, OTel processor constructors/enqueue, and the host preload.
Each choke point must return or resume before allocation, queue insertion, storage, or sink dispatch, covering all callers without per-call-site edits.
Transient in-memory evaluation of non-sensitive `{ ... }` arguments at direct `tengu_*` call sites is explicitly surrendered under this tier; those arguments must never be queued, retained, written, or exported.
Tier 2 does not weaken Tier 1 and does not allow configuration suppression, quiet receivers, or a discarded event to count as evidence.

### Admission under the amendment

For AOT artifacts, release eligibility requires:

- Tier 1 surfaces have pre-construction edits and paired stock/patched evidence, with explicit maintainer acknowledgement for branches that local fixtures cannot reach.
- Tier 2 structural choke points are entry-guarded, and paired GDB/queue/exporter controls show zero pending-queue pushes, zero spool writes, zero exporter or sink calls, and zero telemetry output or network traffic.
- All host-owned worker entrypoints and lifecycle paths run the same patched artifact and are covered or explicitly dispositioned by the maintainer.
- Business model/auth/tool/history/token/cost accounting and user-visible errors are preserved with Mods missing, disabled, throwing, or failing to load.

Only the sole maintainer may adopt or revise this amendment under [ADR-0007](0007-limit-agent-authority-to-proposals.md).

## Consequences

### Invariant upheld

- No covered non-business telemetry is collected, buffered, stored, or sent,
  even when environment/settings enable it or Mods are absent, disabled, or broken.
- Startup, child/worker execution, retries, resume, and shutdown cannot bypass the prohibition.
- Necessary business effects and native local history continue to work.
- Privacy admission binds to the exact released artifacts, independently of functional Mod availability.

### Invariant surrendered

- Telemetry-based diagnostics, analytics, and opt-in telemetry escape paths are unavailable in this patched runtime.
- The artifact may retain unreachable SDK/exporter implementations; physical byte removal is not promised.
- The artifact does not enforce a machine-wide network or data-loss policy for arbitrary external code.

### Owner

The sole maintainer owns privacy policy, host patches, repository-owned Mods,
cross-boundary evidence, and release acceptance.
CI performs repeatable verification and packaging gates.
Agents propose implementations and findings; they cannot acknowledge retirement or equivalence.
See [ADR-0007](0007-limit-agent-authority-to-proposals.md).

### Cross-seam contract

Model requests and tool calls remain business inputs to deterministic host dispatch.
Neither model-authored text nor a Mod setting can reclassify a prohibited telemetry producer as business traffic.
Enforce this at reviewed source paths, not with a natural-language purpose label or model critic.
Use deterministic stubs and negative source/storage/export probes,
paired with successful model/auth/tool/history controls.

## Alternatives Considered

- **Functional Mod as the sole privacy guard:** rejected by the quality-attribute review;
  disabled/failed hooks and unexposed startup/storage paths break the unconditional guarantee.
- **Exporter or network suppression alone:** rejected because construction, queues, local output,
  and spool replay remain observable effects.
- **Disable all nonessential traffic with one configuration flag:** rejected as a guarantee;
  it is configurable and may also disable functional feature evaluation.
- **Remove every telemetry dependency physically:** unnecessary for the user's selected unreachable-path standard.

## Revisit Triggers

- A new target introduces a producer, storage path, exporter, worker entrypoint, or trace propagator.
- A functional Mod adds network, storage, or diagnostics behavior relevant to the covered guarantee.
- The user changes the guarantee to require physical removal or machine-wide enforcement.
