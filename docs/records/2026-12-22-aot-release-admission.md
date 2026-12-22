# Linux x64 2.1.347 AOT release admission (223-edit artifact)

The sole maintainer recorded this admission on 2026-12-22 for the Linux x64 2.1.347 AOT artifact containing 223 edits across 14 edit groups.
It supersedes the artifact binding in the historical [2026-12-21 admission record](2026-12-21-aot-release-admission.md), which remains unchanged.
The machine-readable decision manifest is [2026-12-22-aot-release-admission.json](2026-12-22-aot-release-admission.json).

All 155 Linux x64 platform obligations are dispositioned in [the 2.1.347 obligation ledger](../../patch-obligations/versions/2.1.347.json); the 14 Darwin-only obligations remain out of scope.
The maintainer accepted the remaining partial-loss, host-authority, equivalence, retirement, TUI, later-command, workflow-history, auto-mode, and prompt-privacy dispositions through the 2026-12-21/22 review, as reflected in the ledger acknowledgements.

- Stock input: pinned Linux x64 2.1.347 `BUNAOT01`, SHA-256 `4e4eea994ca6eb684ac161b897e1871aa286d900b57cd7a0a813c96cdc394fb9`.
- Pre-admission artifact executable: SHA-256 `852fe243cdc719ad42478b423999482747d0de769f390658c3af352e0d7ef4e2`.
- Pre-admission receipt: SHA-256 `3d2ab22f8cfac9de5adaaa7fcce240d19fc6031eb9211e5a48558f8cfe0c1a9c`.
- Admitted receipt: SHA-256 `e72d8fd8887dafbbb15838db5dd209ae849cfb242462806b31a9c2bd31c89ab4`, recording `releaseEligible: true`.
- Receipt edit and feature inventory: `223` `aotEdits` and `14` patches.

The admission is specific to Linux x64 2.1.347 and the bound artifact hashes; future target bumps must reset `releaseEligible` to false until fresh maintainer admission evidence is recorded.
