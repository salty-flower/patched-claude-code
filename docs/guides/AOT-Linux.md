# Build and test Claude Code 2.1.347 on Linux x64

## Experimental package only

The executable embeds the host policy.
The sibling plugin supplies optional prompt and Read changes through the official hooks.
This package does not meet [ADR-0014](../decisions/0014-enforce-privacy-outside-functional-mods.md).
Use isolated fixtures with synthetic data.
Keep the JS release on 2.1.337.

## Build from stock

Run from the repository root with Bun, just and a Linux x64 PTY.
The [format rule](../rules/AOT-Patches.md) pins the input.
On a cache miss the build downloads the official Linux binary and checks its SHA-256 before caching it.
A mismatched cache fails closed.

```sh
bun install --cwd tools --frozen-lockfile
just aot-build
just aot-verify
dist/aot/2.1.347/linux-x64/claude --version
```

For an offline build with dependencies installed, pass the same absolute stock path to
`just aot-build /path/to/claude` and `just aot-verify /path/to/claude`.
The full suite takes its stock control from `staging/2.1.347/platform-merge/linux-x64/claude`.
Place the original there for an offline suite.

Inspect `dist/aot/2.1.347/linux-x64/receipt.json` for the input, executable, embedded host source,
plugin file hashes and patch definitions.
Verification reconstructs the expected files without rewriting them.
Run `just aot-probe` separately to reproduce the historical marker-only executable at `claude.probe`.
It has no host privacy controls.

## Exercise the package

```sh
just aot-smoke
just aot-test
just typecheck
just check
```

The smoke test compares stock and patched startup, rebuilds offline in an empty directory and checks rejection of drift.
The full AOT suite rebuilds both artifacts and uses loopback receivers, dummy credentials and temporary homes.
The ordinary Linux x64 check and Linux tool-test CI include this suite.
The repository's Nix development shell provides actionlint for the full check.

The [PTY fixture](../../tools/test/aot/mods.test.ts) demonstrates plugin loading and the exact user settings.
For manual use, copy the packaged `mods` directory to a writable test location and pass its absolute path with `--plugin-dir`.
Claude can write declarations into the loaded directory.
Keep the checked package pristine.
The expanded text Read row includes the basename.
To replace one reviewed shared prompt section, set the following in the isolated home's `.claude/settings.json`.

```json
{
  "pluginConfigs": {
    "patched-claude-code": {
      "options": {
        "sectionId": "lean_body",
        "expectedSha256": "sha256-RplQ8k9Fh8umBDqFnOWcGLSTOYM3VpWZt+1WYfqZX6E=",
        "replacement": "AOT_REVIEWED_SECTION"
      }
    }
  }
}
```

The digest applies to the tested section in this fixture.
A missing or stale match leaves native text intact.
This subset omits the full structured override configuration and other Read output types.
Disabled Mods leave native behavior in place.

## Interpret privacy results

The [paired checks](../../tools/test/aot/privacy.test.ts) require positive stock log and metric batches,
raw prompt and response files and a failed first-party queue.
They compare those observations with patched runs while checking the answer and cost.
The restart case verifies history, and ordinary delegation checks delivery of the worker result.
The retry case requires a repeated stock log batch after a local 503.
A rejected module and a throwing handler have separate debug witnesses.

Run `just aot-producer-check` separately.
It currently fails because debug output still reports dropped events such as `user_prompt` or `plugin_loaded`.
This establishes that a logging call remains reachable.
It cannot identify all attributes constructed by its callers.
A clean run of this diagnostic alone would still leave the [remaining admission gates](../backlog/2026-12-16-aot-validation.md) open.
