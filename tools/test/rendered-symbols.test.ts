import { describe, expect, test } from "bun:test"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { prepareAstTransformPatches } from "../lib/ast-transform-patches"
import type { PatchEntry } from "../lib/patch-files"
import {
  analysableIdentifiers,
  externalIdentifiers,
  type Fragment,
  fragmentIdentifiers,
  injectedFragment,
} from "../lib/patch-symbols"
import { checkPlatform, importFindings, unboundInScope } from "../patch/verify-rendered-symbols"

// The rendered-symbol verifier only scope-checks fragments that stand alone as
// statements. Everything else replaces or splices into target text, where a
// name may legitimately come from the surrounding context. These tests pin
// which ops land on which side, because moving an op across that line silently
// changes what the verifier promises.

function fragmentOf(transform: Record<string, unknown>): Fragment | undefined {
  return injectedFragment({
    name: "probe",
    locator_kind: "ast_transform",
    ast: { schema: 1, match: { node: "Identifier" } },
    transform,
  } as never)
}

describe("standalone statement ops are scope-checkable", () => {
  for (const op of ["prepend_function_body", "insert_before_node", "insert_after_node"]) {
    test(`${op} keeps its fragment checkable`, () => {
      const fragment = fragmentOf({ op, code: 'if(hs==="ctrl_c")return !1;' })
      if (!fragment) throw new Error("expected fragment")
      expect(fragment.kind).toBeUndefined()
      expect(analysableIdentifiers(fragment.code, fragment.shape)).toEqual(["hs"])
    })
  }

  test("replace_function_body keeps its fragment checkable", () => {
    const fragment = fragmentOf({ op: "replace_function_body", body: "return missingName;" })
    if (!fragment) throw new Error("expected fragment")
    expect(fragment.kind).toBeUndefined()
    expect(analysableIdentifiers(fragment.code, fragment.shape)).toEqual(["missingName"])
  })
})

describe("splice ops are marked unchecked", () => {
  for (const op of ["replace_node", "set_object_property", "set_call_arg", "append_call_arg", "wrap_expression"]) {
    test(`${op} is reported as a substring replacement`, () => {
      const fragment = fragmentOf({ op, value: "X=Le(...)", arg: "Z", template: "([...%%EXPR%%,Z])" })
      expect(fragment?.kind).toBe("substring")
    })
  }

  test("replace_substring is reported as a substring replacement", () => {
    const fragment = fragmentOf({ op: "replace_substring", find: "a", value: "b" })
    expect(fragment?.kind).toBe("substring")
  })

  test("replace_substring_regex is reported as a substring replacement", () => {
    const fragment = fragmentOf({ op: "replace_substring_regex", find: "a", value: "$1b" })
    expect(fragment?.kind).toBe("substring")
  })
})

describe("capture placeholders never count as external names", () => {
  test("a capture-resolved name is exempt", () => {
    const fragment = fragmentOf({ op: "insert_before_node", code: 'if(%%CAPTURE:gesture%%==="ctrl_c")return !1;' })
    if (!fragment) throw new Error("expected fragment")
    expect(analysableIdentifiers(fragment.code, fragment.shape)).toEqual([])
  })

  test("a bare name beside a capture is still reported", () => {
    const fragment = fragmentOf({ op: "insert_before_node", code: "if(%%CAPTURE:gesture%%===hs)return !1;" })
    if (!fragment) throw new Error("expected fragment")
    expect(analysableIdentifiers(fragment.code, fragment.shape)).toEqual(["hs"])
  })
})

// The verifier resolves a name against the scope at the exact insertion offset,
// not against the enclosing declaration. This is the case that first looked
// like a defect: `twe` binds only `h`, but the splice point sits inside a
// nested arrow whose parameter is `hs`.
describe("scope resolution uses the insertion offset", () => {
  const source = ["function twe(h){", '  return (hs)=>hs==="ctrl_c"', "}"].join("\n")

  test("a name bound by a nested arrow at the splice point resolves", () => {
    const offset = source.indexOf('hs==="ctrl_c"')
    expect(unboundInScope(source, { start: offset, end: offset }, ["hs"])).toEqual([])
  })

  test("a name bound only inside a nested arrow is not visible outside it", () => {
    // Same shape, but the splice point is before the arrow instead of inside it.
    const outside = ["function twe(h){", "  let pre=1;", '  return (hs)=>hs==="ctrl_c"', "}"].join("\n")
    const offset = outside.indexOf("let pre")
    expect(unboundInScope(outside, { start: offset, end: offset }, ["hs"])).toEqual(["hs"])
  })

  test("a name the splice point cannot reach is reported", () => {
    const offset = source.indexOf('hs==="ctrl_c"')
    expect(unboundInScope(source, { start: offset, end: offset }, ["missingName"])).toEqual(["missingName"])
  })
})

// A substring replacement is spliced into target text, so the verifier marks it
// unchecked instead of guessing. This pins that it is reported, not silently
// passed.
test("a substring splice is reported as unchecked, not as passing", () => {
  const fragment = fragmentOf({
    op: "replace_substring",
    find: 'case"stop-background-work":{',
    value: 'case"stop-background-work":{if(hs==="ctrl_c")return !1;',
  })
  if (!fragment) throw new Error("expected fragment")
  expect(fragment.kind).toBe("substring")
  expect(analysableIdentifiers(fragment.code, fragment.shape)).toContain("hs")
})

// The `$` filter exists for regex backreferences only. In an ordinary body a
// `$`-containing token is a real identifier, and dropping it would hide a stale
// name.
describe("dollar names are filtered only where captures are spliced", () => {
  for (const name of ["review$1", "$1review", "review1$Name", "review__foo$bar"]) {
    test(`a plain replacement keeps ${name}`, () => {
      const fragment = fragmentOf({ op: "replace_function_body", body: `return ${name};` })
      if (!fragment) throw new Error("expected fragment")
      expect(fragment.splicesRegexCaptures).toBeUndefined()
      expect(fragmentIdentifiers(fragment)).toEqual([name])
    })
  }

  test("a regex splice still drops a spliced capture", () => {
    const fragment = fragmentOf({ op: "replace_substring_regex", find: "a", value: "$3$4$5" })
    if (!fragment) throw new Error("expected fragment")
    expect(fragment.splicesRegexCaptures).toBe(true)
    expect(fragmentIdentifiers(fragment)).toEqual([])
  })

  test("a regex splice keeps a bare capture for target bounds", () => {
    const fragment = fragmentOf({ op: "replace_substring_regex", find: "a", value: "$1" })
    if (!fragment) throw new Error("expected fragment")
    expect(fragmentIdentifiers(fragment)).toEqual(["$1"])
  })
})

// An insertion after a node is outside that node: its locals must not resolve
// at the insertion point.
test("an insert immediately after a function does not see that function's locals", () => {
  const source = "function f(x){let local=1;return x}"
  const prepared = prepareAstTransformPatches(
    source,
    [
      {
        name: "probe",
        ast: { schema: 1, match: { node: "FunctionDeclaration", function_name: "f" } },
        transform: { op: "insert_after_node", code: "void local;" },
      },
    ],
    { collectMatches: true, independent: false },
  )
  const range = prepared.results[0]?.editRanges?.[0]
  if (!range) throw new Error("expected editRange")
  expect(unboundInScope(prepared.source, range, ["local"])).toEqual(["local"])
})

// Two matches in one patch: the first body shrinks, so the second site's offset
// moves. Checking original match offsets would resolve the wrong scope.
test("a later match is checked at its post-edit offset", () => {
  const source = "function a(x){return x}\nfunction b(y){let x=2;return y}"
  const prepared = prepareAstTransformPatches(
    source,
    [
      {
        name: "probe",
        expectedMatches: 2,
        ast: { schema: 1, match: { node: "FunctionDeclaration" } },
        transform: { op: "replace_function_body", body: "{return x}" },
      },
    ],
    { collectMatches: true, independent: false },
  )
  const ranges = prepared.results[0]?.editRanges ?? []
  const [first, second] = ranges
  if (!first || !second) throw new Error("expected two editRanges")
  // `a` keeps its parameter x; `b` loses its local x.
  expect(unboundInScope(prepared.source, first, ["x"])).toEqual([])
  expect(unboundInScope(prepared.source, second, ["x"])).toEqual(["x"])
})

describe("per-reference scope resolution rejects inner bindings that do not cover later sites", () => {
  test("inner function parameter starting at fragment start does not mask unbound outer call", () => {
    const injected = "function inner(x){};x();"
    expect(externalIdentifiers(injected, "statements")).toEqual(["x"])
    const prepared = prepareAstTransformPatches(
      "function target(a){return a}",
      [
        {
          name: "probe",
          ast: { schema: 1, match: { node: "FunctionDeclaration", function_name: "target" } },
          transform: { op: "prepend_function_body", code: injected },
        },
      ],
      { collectMatches: true, independent: false },
    )
    const range = prepared.results[0]?.editRanges?.[0]
    if (!range) throw new Error("expected editRange")
    expect(unboundInScope(prepared.source, range, ["x"])).toEqual(["x"])
  })

  test("a bound inner reference does not hide a second unbound reference or write to the same name", () => {
    for (const injected of ["function inner(x){return x;};x();", "{let x=1;}x=2;"]) {
      expect(externalIdentifiers(injected, "statements")).toEqual(["x"])
      const prepared = prepareAstTransformPatches(
        "function target(a){return a}",
        [
          {
            name: "probe",
            ast: { schema: 1, match: { node: "FunctionDeclaration", function_name: "target" } },
            transform: { op: "prepend_function_body", code: injected },
          },
        ],
        { collectMatches: true, independent: false },
      )
      const range = prepared.results[0]?.editRanges?.[0]
      if (!range) throw new Error("expected editRange")
      expect(unboundInScope(prepared.source, range, ["x"])).toEqual(["x"])
    }
  })

  test("an outer target binding legitimately satisfies write and read references", () => {
    const injected = "function inner(y){return y;}x=1;"
    expect(externalIdentifiers(injected, "statements")).toEqual(["x"])
    const prepared = prepareAstTransformPatches(
      "function target(x){return x}",
      [
        {
          name: "probe",
          ast: { schema: 1, match: { node: "FunctionDeclaration", function_name: "target" } },
          transform: { op: "prepend_function_body", code: injected },
        },
      ],
      { collectMatches: true, independent: false },
    )
    const range = prepared.results[0]?.editRanges?.[0]
    if (!range) throw new Error("expected editRange")
    expect(unboundInScope(prepared.source, range, ["x"])).toEqual([])
  })
})

describe("import verification resolves relative paths and checks generated workflow runtime exports", () => {
  function literalImportPatch(code: string): PatchEntry {
    return {
      file: "probe.toml",
      featureName: "probe",
      name: "import-probe",
      enabled: true,
      target_version: "2.1.332",
      locator_kind: "literal",
      locator_pattern: "ANCHOR",
      replacement: code,
      rationale: "probe",
      rationale_ref: "reference/v2.1.88/sources/src/main.tsx#L1-L2",
    }
  }

  test("rejects bare module specifiers even when a graph file shares the basename", () => {
    const graph = new Map([["chunk.js", "export function ok(){return 1}"]])
    const findings = importFindings("cli.js", literalImportPatch('import {ok} from "chunk.js";'), graph)
    expect(findings).toHaveLength(1)
    expect(findings[0]).toMatchObject({
      kind: "bad-import",
      detail: expect.stringContaining("bare or non-relative specifier chunk.js"),
    })
  })

  test("verifies runtime exports of ./patched-workflow-history.js and rejects typos or type-only names", () => {
    const graph = new Map<string, string>()
    expect(
      importFindings(
        "cli.js",
        literalImportPatch(
          'import {captureWorkflowHistory, selectWorkflowHistory} from "./patched-workflow-history.js";',
        ),
        graph,
      ),
    ).toEqual([])

    const typoFindings = importFindings(
      "cli.js",
      literalImportPatch('import {typo} from "./patched-workflow-history.js";'),
      graph,
    )
    expect(typoFindings).toHaveLength(1)
    expect(typoFindings[0]).toMatchObject({
      kind: "bad-import",
      detail: "./patched-workflow-history.js does not export typo",
    })

    const typeOnlyFindings = importFindings(
      "cli.js",
      literalImportPatch('import {WorkflowSelection} from "./patched-workflow-history.js";'),
      graph,
    )
    expect(typeOnlyFindings).toHaveLength(1)
    expect(typeOnlyFindings[0]).toMatchObject({
      kind: "bad-import",
      detail: "./patched-workflow-history.js does not export WorkflowSelection",
    })
  })

  test("resolves relative imports against the importing file's directory and rejects escaping the graph", () => {
    const graph = new Map([["chunk.js", "const internal=1;export{internal as ok};"]])
    expect(importFindings("sub/owner.js", literalImportPatch('import {ok} from "../chunk.js";'), graph)).toEqual([])
    expect(
      importFindings(
        "sub/owner.js",
        literalImportPatch('import {captureWorkflowHistory} from "../patched-workflow-history.js";'),
        graph,
      ),
    ).toEqual([])
    expect(
      importFindings(
        "sub/owner.js",
        literalImportPatch('import {captureWorkflowHistory} from "./patched-workflow-history.js";'),
        graph,
      ),
    ).toHaveLength(1)
    expect(importFindings("cli.js", literalImportPatch('import {ok} from "../outside.js";'), graph)[0]).toMatchObject({
      kind: "bad-import",
      detail: expect.stringContaining("resolves outside the graph"),
    })
  })

  test("recursively validates named, star, two-step, diamond, and cyclic re-exports", () => {
    // Broken named re-export: chunk.js re-exports `missing` from other.js, which only exports `x`.
    const brokenNamed = new Map([
      ["chunk.js", 'export { missing as ok } from "./other.js";'],
      ["other.js", "export const x = 1;"],
    ])
    expect(importFindings("cli.js", literalImportPatch('import {ok} from "./chunk.js";'), brokenNamed)).toEqual([
      {
        patch: "import-probe",
        platform: "",
        file: "cli.js",
        kind: "bad-import",
        detail: "./chunk.js does not export ok",
      },
    ])

    // Broken two-step import + export (`import { missing } from "./other.js"; export { missing as ok };`).
    const brokenTwoStep = new Map([
      ["chunk.js", 'import { missing } from "./other.js"; export { missing as ok };'],
      ["other.js", "export const x = 1;"],
    ])
    expect(importFindings("cli.js", literalImportPatch('import {ok} from "./chunk.js";'), brokenTwoStep)).toHaveLength(
      1,
    )

    // Broken namespace re-export from absent module.
    const brokenNamespace = new Map([["chunk.js", 'export * as ok from "./absent.js";']])
    expect(
      importFindings("cli.js", literalImportPatch('import {ok} from "./chunk.js";'), brokenNamespace),
    ).toHaveLength(1)

    // Cyclic phantom re-export with no real declaration must not invent a binding.
    const cyclic = new Map([
      ["a.js", 'export { ghost } from "./b.js";'],
      ["b.js", 'export { ghost } from "./a.js";'],
    ])
    expect(importFindings("cli.js", literalImportPatch('import {ghost} from "./a.js";'), cyclic)).toHaveLength(1)

    // Valid diamond + multi-hop + star re-exports (note: `export *` never forwards `default`).
    const validDiamond = new Map([
      ["entry.js", 'export { leftOk } from "./left.js"; export * from "./right.js";'],
      ["left.js", 'export { shared as leftOk } from "./common.js";'],
      ["right.js", 'export * from "./common.js";'],
      ["common.js", "export const shared = 1; export default function main(){}"],
    ])
    expect(
      importFindings("cli.js", literalImportPatch('import {leftOk, shared} from "./entry.js";'), validDiamond),
    ).toEqual([])
    expect(importFindings("cli.js", literalImportPatch('import main from "./entry.js";'), validDiamond)).toHaveLength(1)
  })

  test("checks relative imports at every matched file when a patch hits multiple directories", () => {
    const root = mkdtempSync(join(tmpdir(), "rendered-symbols-multifile-"))
    try {
      const graphDir = join(root, "staging", "2.1.332", "graph", "linux-x64")
      mkdirSync(join(graphDir, "sub"), { recursive: true })
      // `./chunk.js` resolves from `cli.js` (graph root) but NOT from `sub/worker.js` (`sub/chunk.js` is absent).
      writeFileSync(join(graphDir, "cli.js"), "function hook(){return 1}\n// ANCHOR\n")
      writeFileSync(join(graphDir, "chunk.js"), "export function ok(){return 1}\n")
      writeFileSync(join(graphDir, "sub", "worker.js"), "function hook(){return 1}\n// ANCHOR\n")

      const astScopePatch: PatchEntry = {
        file: "multi.toml",
        featureName: "multi",
        name: "multi-ast-scope",
        enabled: true,
        target_version: "2.1.332",
        applies_to: ">=2.1.332 <2.1.333",
        expected_matches: 2,
        locator_kind: "ast_transform",
        rationale: "multi-file scope-checked import probe",
        rationale_ref: "reference/v2.1.88/sources/src/main.tsx#L1-L2",
        ast: { schema: 1, match: { node: "FunctionDeclaration", function_name: "hook" } },
        transform: { op: "insert_before_node", code: 'import {ok as __acc_ok} from "./chunk.js";' },
      }
      const astSubstringPatch: PatchEntry = {
        ...astScopePatch,
        name: "multi-ast-substring",
        transform: {
          op: "replace_substring",
          find: "function hook()",
          value: 'import {ok as __acc_ok} from "./chunk.js";function hook()',
        },
      }
      const literalMultiPatch: PatchEntry = {
        file: "multi.toml",
        featureName: "multi",
        name: "multi-literal",
        enabled: true,
        target_version: "2.1.332",
        applies_to: ">=2.1.332 <2.1.333",
        locator_kind: "literal",
        locator_pattern: "// ANCHOR",
        replacement: 'import {ok as __acc_ok} from "./chunk.js";',
        rationale: "multi-file literal import probe",
        rationale_ref: "reference/v2.1.88/sources/src/main.tsx#L1-L2",
      }
      const regexMultiPatch: PatchEntry = {
        ...literalMultiPatch,
        name: "multi-regex",
        locator_kind: "regex",
        locator_pattern: "//\\s*ANCHOR",
      }

      const report = checkPlatform(root, "2.1.332", "linux-x64", [
        astScopePatch,
        astSubstringPatch,
        literalMultiPatch,
        regexMultiPatch,
      ])
      expect(report.findings.map((f) => ({ patch: f.patch, file: f.file, kind: f.kind }))).toEqual([
        { patch: "multi-ast-scope", file: "sub/worker.js", kind: "bad-import" },
        { patch: "multi-ast-substring", file: "sub/worker.js", kind: "bad-import" },
        { patch: "multi-literal", file: "sub/worker.js", kind: "bad-import" },
        { patch: "multi-regex", file: "sub/worker.js", kind: "bad-import" },
      ])
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })
})
