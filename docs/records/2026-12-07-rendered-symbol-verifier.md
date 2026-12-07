# Rendered Symbol Verifier

## Why

`just verify` proves a patch locator still matches. It cannot prove the code the
locator injects still refers to anything. A snippet can keep matching, keep
compiling, and silently read `undefined` after upstream rebinds the name it
relies on.

The 2.1.263 teammate effort transform is the historical case. Authored when the
runner parameter was `s`, it injected `...s.effort!==void 0&&{...}`. From 2.1.268
the parameter is `n` and `s` is the destructured `taskId`, so `s.effort` has been
`undefined` ever since. The entry's static assertion pinned the injected text,
which of course was present.

`just symbol-verify <version>` reads the staged graph, finds where each active
patch lands, and asks whether every identifier the patch injects has a binding
the landing site can reach. For a site whose op replaces text, it checks the
source **after** that patch's own edit, so a name the replacement removes no
longer looks bound.

## What it checks

| Check | Applies to | Fails when |
| --- | --- | --- |
| Locator total | every `ast_transform` | matches across the bundle differ from `expected_matches`, or any matched site failed its transform |
| Unbound identifier | fragments that stand alone as statements | a referenced name has no binding at any match site, checked against the post-edit source at the replacement's own range |
| Import target | every patch that adds an `import` | the module is absent from the graph or lacks the named export |
| Unbounded bare name | fragments that stand alone as statements | a bare name is used outside a range that ends before the next patch release |

Every match site is checked, not just the first, so a patch with
`expected_matches > 1` is covered at each destination.

## What it cannot check

Ops that replace or splice into target text are counted as unchecked, not as
passing. A name in such a fragment may legitimately come from the surrounding
context, which a standalone parse cannot see: `X=Le(...)` and
`if(hs==="ctrl_c")` look identical to it.

That list covers `replace_substring`, `replace_substring_regex`,
`replace_node`, `set_object_property`, `set_call_arg`, `append_call_arg`, and
`wrap_expression`, plus every `literal` and `regex` patch. Those never reach
scope analysis and are counted as unchecked, so the summary's unchecked count is
the whole gap.

Scope checking covers `prepend_function_body`, `insert_before_node`,
`insert_after_node`, `append_object_property`, and `replace_function_body`.
`replace_with_consequent` has no authored fragment, so it contributes no names
to check.

The `checked` and unchecked counts are disjoint and together cover every active
patch on the platform, so the unchecked count is the whole gap.

## A false positive worth recording

An early uncommitted draft reported
`global-interrupt-cancel-only-2-1-332-darwin-arm64` as injecting an unbound
`hs`. That was wrong.

The patch splices `if(hs==="ctrl_c")return !1;` into `case"stop-background-work"`
inside `function twe(h)`. `twe` itself binds only `h`, so a check that asks
whether the matched node's own scope binds `hs` answers no. The splice point,
however, sits inside an arrow function nested in that switch, and `hs` is that
arrow's parameter. The name is live.

The draft required a candidate scope to enclose the whole matched node, which no
nested scope does. The current check resolves at each match site instead. Note
that neither committed verifier version ever scope-checked this patch: it is a
`replace_substring` op, so it lands on the unchecked side. The draft that
produced the false finding was never committed.

Keep this in mind when reading a finding: a finding means no scope at that
offset binds the name in the post-edit source.

## Usage

```sh
just symbol-verify 2.1.332
just symbol-verify 2.1.332 darwin-arm64     # one platform
bun run tools/patch/verify-rendered-symbols.ts --version 2.1.332 --result-file out.json
```

Exit code is 0 only when there are no findings. Unchecked patches do not fail
the run; they are reported on the summary line with their count and names.

## Relationship to the obligation ledger

`evidenceClass: "static"` records that a patch's bytes were inserted. It does
not record that the inserted code runs. `symbol-verify` narrows that gap for
fragments it can analyse, but it cannot replace a runtime check: it does not
know whether the bound value is the one the author meant, only that some
binding exists. Promote high-risk families to `runtime` or `real-os-runtime`
to close the rest.
