# Adapter stage: locating native symbols without chunk hashes

A chunk filename is a build artifact. A test that hardcodes `chunk-0sar3p2s.js`
fails on every bump for a reason unrelated to what it checks, and the failure
says nothing about behavior. This stage replaces those hardcodes where a better
source of truth exists.

## The helper

`tools/test/helpers/native-symbols.ts` provides four entry points:

| Function | Finds | Fails when |
| --- | --- | --- |
| `readGraph(dir)` | every `.js` file in one platform graph | the directory is absent |
| `patchOwnerFile(files, patch)` | the file a patch's locator lands in | the locator matches zero or several files |
| `fileWithAnchors(files, literals, role)` | the file containing every literal | zero or several files qualify |
| `fileMatching(files, patterns, role)` | the file matching every pattern | zero or several files qualify |

Every one throws rather than picking a neighbour, so a locator that stops being
specific is reported as a failure instead of silently resolving to the wrong
file.

Two limits are worth stating. `readGraph` reads top-level files only, while the
graph loader also walks nested directories; no current locator lives in one, but
a file placed there would be invisible to these helpers. And a unique match is
not proof of identity: a test that only checks one role can be satisfied by an
unreachable file carrying the same literals. The migrated tests also compare
declaration and call shapes against the rendered bundle, which rejected a
literal-only decoy, but neither check proves reachability.

## What moved

| File | Before | After |
| --- | --- | --- |
| `thinking-summaries-request.test.ts` | 6 chunk names in an owner table | owner file from the patch, two neighbours from anchors |
| `workflow-history-runtime.test.ts` | 6 chunk names across two platforms | runner and worker from patches, framing from an anchor |

## What did not move, and why

Nothing is left with a chunk hash. The two files that looked hardest were both
resolvable after all:

- `thinking-display-patch.test.ts` locates the renderer's file through
  `thinking-render-expanded`, which patches it.
- `helpers/workflow-history-classifier-probe.ts` locates its three modules
  through the `classifier-import`, `framing-import`, and `authoring-import`
  patches.

An earlier draft of this record claimed neither could be derived from a patch
locator. That was wrong: I had looked for patches that capture the *symbols*
under test, not patches that target the *files* they live in. The file is
derivable even when the symbol is not.

What is still literal in `thinking-display-patch.test.ts` is the symbol set
beside the filename: the completed-summary test names twenty native identifiers
per platform. Replacing only the filename would have left all twenty. It is
migrated anyway because the filename is free to remove, but the test should not
be read as having shed its symbol coupling.

The probe still names its export symbols (`serialize`, `user`, `select`,
`history`, `task`, `reference`, `description`) because those are not derivable
from a locator either. The caller now resolves the three filenames and passes
them as arguments; scanning the graph inside the probe exceeded its timeout.

## Scope note

The plan lists sixteen files for this stage and asks for two things: remove the
hash, and put target-sensitive extraction behind a boundary that reports its own
failures. The commits before this one did only the first. This section records
what the boundary is now and what it still is not.

### The boundary

`tools/test/adapters/core.ts` defines an `Adapter` and `AdapterResolutionError`,
which carries `(feature, platform, role)`. `just adapter-check <ver>` loads every
adapter for every platform and prints one line per broken role, before any test
runs.

`requireSymbol` is the part that earns the check. A file resolving correctly says
nothing about whether the names inside it still exist: the first version of the
workflow-history adapter loaded cleanly with a deliberately wrong export name.
Every literal symbol is now asserted against the file it came from.

### What is not done

Two adapters exist. The other eleven files the review named still extract native
bindings inline, with `new Function`, `parseSync`, and regex captures over
neighbouring functions. That extraction has to move behind a per-feature
interface before those files can be called migrated.

The plan's other boundary — a test-tree rule that rejects new graph reads in
Layer-1 files — is not built either. `adapter-check` reports broken bindings; it
does not prevent a new file from reading the graph directly.

### adapter-check is not lightweight for every adapter

The plan calls it a preflight to run before the test suite. That holds for an
adapter that resolves names from a passed-in graph, which takes about a second.
It does not hold for an adapter whose test executes the patched source: the only
way to get that source is `patchedEntryFunction`, which renders the patched graph
and takes about 54 seconds per platform.

`model-effort-session` is the second kind. Running both adapters on both
platforms therefore costs around two minutes, not the seconds a preflight is for.
Stated rather than hidden: for rendered-source adapters this check is a slow gate,
and the alternative — resolving only filenames — would not detect the stale-name
case it exists for.

So this stage is partially complete.
What exists: no chunk hashes, two adapters (`workflow-history` and `model-effort-session`), and `just adapter-check` naming broken roles.
What does not: the remaining eleven files' extraction, shared rendered-graph caching across adapters, and the Layer-1 rule that would keep direct graph reads from coming back.
`refactor/dead-history-purge` cuts off here; those remaining items move to a follow-up branch.
