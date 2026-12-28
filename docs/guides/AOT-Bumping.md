# Bumping the Linux x64 AOT Target

This guide is the repeatable preflight and anchoring workflow for a new upstream
Linux x64 `BUNAOT01` Claude Code release.
It automates seam rediscovery and prior-edit triage; it does not auto-admit a
release or replace the reviewed byte edits in
[`aot/targets/2.1.358/linux-x64.json`](../../aot/targets/2.1.358/linux-x64.json).

The [AOT Linux guide](AOT-Linux.md) covers candidate builds and the privacy
matrix.
The [AOT patch contract](../rules/AOT-Patches.md) and amended
[ADR-0014](../decisions/0014-enforce-privacy-outside-functional-mods.md) govern
admission.

## Reusable artifacts

- [`tools/debug/aot-seam-finder.ts`](../../tools/debug/aot-seam-finder.ts)
  rediscovers all Tier-2 structural choke points and Tier-1 sensitive surfaces
  from a stock ELF without executing it.
- [`tools/debug/aot-bump-preflight.ts`](../../tools/debug/aot-bump-preflight.ts)
  validates a new stock SHA-256, runs the seam locator, compares a prior
  saved baseline, inventories the prior `aotEdits` families from a receipt, and
  writes a deterministic bump report.
- [`docs/records/2026-12-26-aot-seam-baseline-2.1.358-linux-x64.json`](../records/2026-12-26-aot-seam-baseline-2.1.358-linux-x64.json)
  is the compact baseline for the Linux x64 `2.1.358` target.
- [`docs/records/2026-12-26-aot-seam-baseline-2.1.358-darwin-arm64.json`](../records/2026-12-26-aot-seam-baseline-2.1.358-darwin-arm64.json)
  is the compact baseline for the Darwin arm64 `2.1.358` Mach-O target.
- [`tools/debug/aot-egress-gate.ts`](../../tools/debug/aot-egress-gate.ts)
  runs a zero-MITM BoringSSL (`SSL_write` + `SSL_set_tlsext_host_name`) egress gate against an ephemeral local HTTPS stub and diffs observed SNIs, endpoints, headers, `/v1/messages` schema keys (`metadata`, `diagnostics`, `x-anthropic-billing-header`, core context sections), and secondary BoringSSL copies against [`docs/records/2026-12-28-aot-egress-baseline-2.1.358-darwin-arm64.json`](../records/2026-12-28-aot-egress-baseline-2.1.358-darwin-arm64.json).

Both scripts are read-only with respect to their input ELF and require an
explicit SHA-256 pin or oracle check where applicable.
None of them sets `releaseEligible` or modifies the builder.

## Preflight workflow

### 1. Stage and pin the new stock ELF

Put the official Linux x64 binary at the staging path and record its exact
SHA-256 before any analysis.
Use temporary homes, synthetic data, and loopback stubs only; never real
accounts or services.

```sh
mkdir -p staging/<version>/platform-merge/linux-x64
cp /path/to/official/claude staging/<version>/platform-merge/linux-x64/claude
sha256sum staging/<version>/platform-merge/linux-x64/claude
```

### 2. Run the deterministic bump preflight

```sh
bun tools/debug/aot-bump-preflight.ts \
  --version <version> \
  --stock staging/<version>/platform-merge/linux-x64/claude \
  --expected-sha256 <new-sha256> \
  --baseline docs/records/2026-12-26-aot-seam-baseline-2.1.358-linux-x64.json \
  --receipt dist/aot/2.1.358/linux-x64/receipt.json \
  --output staging/<version>/aot-bump-preflight.json \
  --summary
```

The equivalent recipe is `just aot-bump-preflight ...`.
The report embeds the full seam manifest (candidate function IDs, body ranges,
anchors, 53 external OTel recorder sites), the host preload report, the baseline
comparison, and the previous edit inventory.

Exit codes:

- `0`: all discovered seams resolved and no baseline regressions.
- `1`: invalid options, input, baseline, or image structure.
- `2`: one or more seams are `missing` or `ambiguous`.
- `3`: one or more previously resolved seams regressed.
  `--allow-unresolved` and `--allow-regressions` are triage-only escape hatches;
  do not use them in automated checks.

Use `--write-baseline <path>` after landing a target to emit the compact
baseline used by the next bump.
Do not hand-edit the generated baseline.

### 3. Re-anchor prior edits from seam evidence

The former exact-hex relocation helper was removed after the `2.1.353` trial
showed only a small fraction of short byte patterns remained uniquely
meaningful (many matched unrelated code). Use the preflight seam manifest and
`editInventory` instead:

1. Map each prior edit family to its seam ID and owning function/body range in
   the new seam manifest.
2. Disassemble the new candidate body with GNU `objdump` (raw binary backend,
   file-relative offsets) and verify instruction boundaries, registers, and
   continuation paths.
3. Rewrite the edit against the new body or mark it dead/obsolete with binary
   evidence for maintainer review.

Exact leftover `original` bytes are at most a lead; a short byte sequence can
be common in unrelated code, and an unchanged byte range can still have a new
meaning when surrounding code changes. Never select a site by raw hex match
alone.

### 4. Review seams and re-anchor the builder

Read the preflight JSON in this order:

1. `seamManifest.seams` — inspect `missing`/`ambiguous` entries first and
   disassemble every candidate `anchors` entry with GNU `objdump`.
2. `baselineComparison` — treat every regression or candidate-count change as an
   unresolved review item; record why it changed.
3. `editInventory` — check every prior `aotEdits` family against the new report.

Then update the target lockfile (`aot/targets/<version>/linux-x64.json`) and
point [`tools/patch/aot-linux.ts`](../../tools/patch/aot-linux.ts) at it in
family order:

1. Pinned target metadata: `version`, `platform`, `stock.path`, `stock.sha256`,
   `output.directory`, `probe.sha256`, `probe.moduleName`, `probe.marker`,
   `probe.source`, and `aot.fileOffset`.
2. Header/probe edits (`applyInProbe: true`) and engine `verifyOutput`
   assumptions in `tools/patch/aot/`.
3. Tier-2 structural choke-point edits (`sync`/`async` wrappers, pending enqueue,
   sink attachment, OTel recorder/provider/processor entries, feature helpers).
4. Baseline Tier-1 sensitive-producer edits and the added Tier-1 surface edits
   (OTel metrics/spans, profilers, trace propagation, exporters, spool/replay,
   error reporting).
5. Non-privacy functional and Mod-backed edits, plus `runtime/aot/manifest.toml` and
   package routes or `obligation_ids` when feature membership changes.
6. Update `aot/targets/<version>/<platform>.gdb-symbols.json` with the re-anchored GDB
   probe IDs (`observe.gdb` and paired GDB tests resolve breakpoints through
   `tools/test/aot/target-symbols.ts`, never literal target offsets), then update
   `tools/test/aot/smoke.test.ts` exact edit counts/spot checks and any paired
   tests whose witnesses changed.

Every edit must remain equal-length, uniquely named, and disjoint from every
other edit; `verifyOutput` enforces this.
Do not weaken producer privacy assertions to make a bump pass.

### 5. Rebuild, verify, and refresh evidence

```sh
just aot-probe
# Update probe.sha256 in aot/targets/<version>/linux-x64.json if the probe changed, then:
just aot-build
just aot-verify
just aot-smoke
just aot-producer-check
just aot-test
just typecheck
just check
bun test tools/test/aot-bump-preflight.test.ts
```

Update the backlog acceptance evidence (test count, `aotEdits` count,
executable/receipt SHA-256), the family maps, and the new seam baseline:

```sh
bun tools/debug/aot-bump-preflight.ts \
  --version <version> \
  --stock staging/<version>/platform-merge/linux-x64/claude \
  --expected-sha256 <new-sha256> \
  --write-baseline docs/records/<date>-aot-seam-baseline-<version>.json \
  --summary
```

For every unreachable or dead-code-eliminated branch, record the binary
evidence and defer any equivalence or retirement decision to the maintainer
under [ADR-0007](../decisions/0007-limit-agent-authority-to-proposals.md).
Keep `releaseEligible: false` until the accepted evidence gates are satisfied;
preflight success is a planning checkpoint, not release admission.

### 6. Run the BoringSSL TLS egress gate (Darwin arm64)

After building the patched Darwin arm64 candidate, run the zero-MITM BoringSSL egress gate against the previous version's baseline:

```sh
just aot-egress-gate --binary dist/aot/<version>/darwin-arm64/claude --version <version>
```

The gate exits `2` on any unexpected external SNI, new endpoint, new HTTP header, new `/v1/messages` body/metadata/diagnostics/billing-header key, new injected core context section, account email sentinel leak, newly embedded secondary BoringSSL copy, or newly embedded `$bunfs` native module (`.node`/`.dylib`/`.so`/`.wasm`).
After reviewing and accepting any intentional upstream additions, refresh the tracked baseline with `--write-baseline docs/records/<date>-aot-egress-baseline-<version>-darwin-arm64.json`.
