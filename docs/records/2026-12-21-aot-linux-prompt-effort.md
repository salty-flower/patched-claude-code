# Linux x64 2.1.347 prompt privacy and Agent effort

## Native selection before prompt hooks

Offsets are ELF file offsets in the [pinned target](../../aot/targets/2.1.347/linux-x64.json).
The [paired tests](../../tools/test/aot/native-tools.test.ts) exercise the following boundaries.

- Project thread formatter 32940 at `0xb9870b4..0xb98719c` reads `author_kind` at `0xb9870ba`,
  selects the member or owner label at `0xb9870d2` or `0xb987117`,
  then reads `author_id` at `0xb987137` and `0xb987161`.
  Calls at `0xb982ac9`, `0xb9871d2`, `0xb9872f0` and `0xb987372` share this entry.
  The 13-byte replacement saves RBX, resolves literal `0xec65` through `0x89f948e`, restores RBX and returns before either property read.
  GDB calls the formatter with a real JS environment object carrying synthetic author fields.
  Stock returns role-specific labels and the built image returns `the user` for both roles.
  This directly tests the formatter, without a live project relay or a matching account-ID fixture.
- WebSearch selector 43531 at `0x9a83a0a..0x9a83bc2` keeps the local fast-argument branch at `0x9a83a62`.
  The fallthrough at `0x9a83a64` jumps to 152 bytes of verified zero padding at `[0x114c3600,0x114c3698)`.
  The cave saves RSI in RBX as stock does at `0x9a83a6e`,
  builds the opt-in key with the existing ASCII helper at `0x114c2300` and reads raw process.env.
  Only a flat single-character string equal to `1` resumes the `tengu_sleepy_shore` lookup at `0x9a83a71` after resolving its key.
  Other values take the existing disabled return at `0x9a83adf`.
  The isolated native fixture includes only the selector edits and their ASCII helper cave.
  Cached mode description, system hint and addendum reach the loopback request on stock and exact opt-in.
  Missing, false, truthy words and padded values suppress all three.
  The packaged preload independently disables nonessential traffic, so explicit opt-in permits selection only where upstream configuration is available.
  A paired PTY run checks the local fast-argument schema on Opus 4.6, submits a stubbed turn and exits.
  During fixture development the unpinned first-party PTY intermittently crashed before the prompt.
  The previous packaged executable reproduced the fault at address `0x10` with `rip=code+0x10ef8d`.
  The cause remains unresolved.

## Partial Agent effort

The [picker tests](../../tools/test/aot/native-picker-effort.test.ts) exercise the existing [effort resolver](2026-12-19-aot-native-picker-effort.md).
At `0x92881d4`, the redirect to `0x114c2fa4` checks CLI, turn and model session state before calling the slot lookup at `0x114c2fc9`.
A Sonnet tier alias pointing to a custom slot sends global high on stock and slot medium on the built image, with high retained on the parent.
With a persisted `effortLevel: "high"` setting and no `CLAUDE_CODE_EFFORT_LEVEL` override, the slot alias applies medium on the built image; an explicit Agent `low` wins over the slot medium when the Agent schema exposes effort.
Forks inherit the custom parent model and its effort despite conflicting child inputs.
The remaining partial loss is narrower: both images still reject a direct custom model ID, and with `CLAUDE_CODE_EFFORT_LEVEL=high`, Agent omits effort from its schema and an explicit child `low` still yields slot medium; teammate overrides remain unverified.

## Missing server verdict

Additional static candidates for the [classifier investigation](2026-12-17-aot-native-tools-policy.md) are
`0x9ce9911` in 483221 (stream bookkeeping) and `0x10377235` in 497279 (same-turn verdict handling).
The latter follows calls at `0x10377202` and `0x10377215` to `0xc61d6e0` and `0xa69ab20`.
At `0x1037721f`, `jne 0x10377249` skips the `none` and `server_no_result` construction.
The fallthrough loads `edi = 0x21d53` at `0x10377235`, calls `0x89fa42d` and jumps to `0x10377310`.
Neither site proves a branch to 124964.
The direct call at `0x92116a3` is inside wrapper 135703 without an indexed direct caller.
It passes `lea edi,[r14+0xa]`, then stores the result at `[rcx+0x18]` after allocation.
The call at `0x1031df1a` is surrounded by transcript and compaction state in 497152.
These references alone do not establish a classifier argument contract or prove the callee's identity.
No fallback edit or new server-verdict runtime proof.

The historical admission record covers the previous executable and edit count.
It does not admit this build.
The rebuilt artifact for this work has 223 edits across 14 edit groups: executable SHA-256 `852fe243cdc719ad42478b423999482747d0de769f390658c3af352e0d7ef4e2` and receipt SHA-256 `3d2ab22f8cfac9de5adaaa7fcce240d19fc6031eb9211e5a48558f8cfe0c1a9c`.
