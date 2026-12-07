# Review round 1: codex on the purge and verifier branch

Codex reviewed six commits on `refactor/dead-history-purge`. It reported ten
findings. All ten held up when re-checked; this note records what was fixed and
what was left open.

## Fixed

**The verifier accepted a binding the replacement removes.** Scope checking ran
against the source before the patch's own edit, so a name the replacement deleted
still looked bound. `effort-effective-suffix` replacing the body of `Rwn` is the
case: the original declares `f`, the replacement does not, and the check passed.
Scope is now resolved against the post-edit source.

**Only the first match was checked.** A patch with `expected_matches > 1` was
verified at its first site only. Every site is now checked.

**A failed second match vanished from the total.** Locator totals counted only
sites whose transform prepared successfully, so a second match whose exact `find`
text was absent disappeared and the expected total still passed. Matches are
counted before the transform outcome is consulted.

**`$` in an identifier was dropped.** The filter meant to discard spliced regex
backreferences also discarded `review$Missing`, which is a legal JavaScript
identifier. Names are now kept unless they look like a spliced capture.

**Literal and regex patches were counted as checked.** They never reach scope
analysis, so they are now counted as unchecked, which makes the summary's
unchecked number the whole gap.

**The generated-runtime import exemption matched a substring.** Any specifier
containing `patched-workflow-history` skipped both import checks, including a
typo. It now matches the exact specifier.

**The documented single-platform command failed.** `just symbol-verify 2.1.332
darwin-arm64` had no matching recipe. The recipe takes a platform argument.

**The record described the wrong thing.** It said the first committed verifier
reported the interrupt patch and that changing the offset turned it into a pass.
Neither committed version scope-checked that patch; it is a `replace_substring`
op and lands on the unchecked side. The false finding came from an uncommitted
draft. The record now says so.

**The initial purge commit misstated the replay versions.** An earlier draft
described both deleted suites as replaying 2.1.215 and older. The deleted
`/later` dispatcher selected a harness for 2.1.251, and the Ultracode replay
selected 2.1.238. Corrected in the revised purge commit message.

## Left open

**The resume runtime fixture still cannot tell raw from normalized.** The static
guarantee is restored: `resume-1m-model-defaults-static.test.ts` ties the strip
call to the normalized value through a backreference on both platforms. That is
the cheap stopgap Codex pointed out and is now in place.

What remains open is the behavioral check. The runtime fixture uses a canonical
model ID, so raw and normalized are identical and it cannot distinguish the two
paths. Closing that needs a fixture whose transcript model is an alias driven
through the resolver's configured or fallback input, and it must fail under the
raw-strip mutation. Changing the transcript model string alone would not
establish that.

## What this round says about the branch

Every finding was in the verifier or in a claim about the purge, not in the
patches themselves. The verifier is now narrower and more honest about what it
covers: it checks fewer patches than it first appeared to, and says which ones it
skips.

The lesson from both rounds is the same. A check that reports a finding has to
be checked as hard as the code it accuses, and a claim that coverage transferred
has to be tested by breaking the thing the old test caught.
