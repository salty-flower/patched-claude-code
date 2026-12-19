# Bumping the Linux x64 AOT Target

This guide is the repeatable preflight and anchoring workflow for a new upstream
Linux x64 `BUNAOT01` Claude Code release.
It automates seam rediscovery and prior-edit triage; it does not auto-admit a
release or replace the reviewed byte edits in
[`tools/patch/aot-linux.ts`](../../tools/patch/aot-linux.ts).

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
- [`tools/debug/aot-relocate-edits.ts`](../../tools/debug/aot-relocate-edits.ts)
  scans prior `original` hex patterns from a receipt against the new ELF and
  classifies each edit as `unique`, `multiple`, or `missing` for triage.
- [`docs/records/2026-12-20-aot-seam-baseline-2.1.347.json`](../records/2026-12-20-aot-seam-baseline-2.1.347.json)
  is the compact baseline for the first Linux x64 `2.1.347` target.

All three scripts are read-only with respect to their input ELF and require an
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
  --baseline docs/records/2026-12-20-aot-seam-baseline-2.1.347.json \
  --receipt dist/aot/2.1.347/linux-x64/receipt.json \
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

### 3. Triage prior edits for relocation

```sh
bun tools/debug/aot-relocate-edits.ts \
  --stock staging/<version>/platform-merge/linux-x64/claude \
  --edits dist/aot/2.1.347/linux-x64/receipt.json \
  --expected-sha256 <new-sha256> \
  --output staging/<version>/aot-relocate-edits.json \
  --summary
```

The relocation report groups edits by exact `original` hex bytes:

- `unique`: one exact byte occurrence; inspect it as a candidate anchor, not an
  automatic replacement.
- `multiple`: more than `--max-matches` (default 8) occurrences or several
  candidates; use seam anchors and surrounding disassembly to choose.
- `missing`: the exact old byte sequence no longer exists; rewrite the seam
  against the new function body and record the reason.

Relocation alone cannot prove semantic equivalence: a short byte sequence can be
common in unrelated code, and an unchanged byte range can still have a new
meaning when surrounding code changes.
Verify instruction boundaries and live registers with `objdump` before editing.

### 4. Review seams and re-anchor the builder

Read the preflight JSON in this order:

1. `seamManifest.seams` — inspect `missing`/`ambiguous` entries first and
   disassemble every candidate `anchors` entry with GNU `objdump`.
2. `baselineComparison` — treat every regression or candidate-count change as an
   unresolved review item; record why it changed.
3. `editInventory` — check every prior `aotEdits` family against the new report.

Then update `tools/patch/aot-linux.ts` in family order:

1. Pinned constants: `stock`, `directory`, `inputHash`, `probeHash`, `version`,
   `aotFileOffset`, and the `staging/<version>` download path.
2. Header/probe edits and `verifyOutput` assumptions.
3. Tier-2 structural choke-point edits (`sync`/`async` wrappers, pending enqueue,
   sink attachment, OTel recorder/provider/processor entries, feature helpers).
4. Baseline Tier-1 sensitive-producer edits and the added Tier-1 surface edits
   (OTel metrics/spans, profilers, trace propagation, exporters, spool/replay,
   error reporting).
5. Non-privacy functional and Mod-backed edits, including `runtime/aot/patches.toml`
   and package routes when feature membership changes.
6. Update `tools/test/aot/smoke.test.ts` exact edit counts/spot checks and any
   paired tests whose offsets or witnesses changed.

Every edit must remain equal-length, uniquely named, and disjoint from every
other edit; `verifyOutput` enforces this.
Do not weaken producer privacy assertions to make a bump pass.

### 5. Rebuild, verify, and refresh evidence

```sh
just aot-probe
# Update probeHash in tools/patch/aot-linux.ts if the probe changed, then:
just aot-build
just aot-verify
just aot-smoke
just aot-producer-check
just aot-test
just typecheck
just check
bun test tools/test/aot-bump-preflight.test.ts tools/test/aot-relocate-edits.test.ts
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
