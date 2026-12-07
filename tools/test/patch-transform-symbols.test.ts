import { expect, test } from "bun:test"
import { join } from "node:path"
import { inc, satisfies, subset, valid } from "semver"
import { applyPatchEntries } from "../lib/apply-patches"
import { loadPatchEntriesFromDirectory, type PatchEntry } from "../lib/patch-files"
import {
  analysableIdentifiers,
  externalIdentifiers,
  type Fragment,
  injectedFragment,
  isActiveAt,
  requiresTargetBounds,
} from "../lib/patch-symbols"
import { targetVersion } from "../lib/target"

const ROOT = join(import.meta.dir, "..", "..")

/**
 * The detector lives in tools/lib/patch-symbols.ts so the rendered-symbol
 * verifier can share it. These tests pin its behaviour on the exact snippets
 * that caused the silent no-op.
 *
 * The teammate in-process effort transform is the case: authored at 2.1.263
 * when the runner parameter was `s`, it injected `...s.effort!==void 0&&{...}`;
 * from 2.1.268 the parameter is `n` and `s` is the destructured `taskId`, so
 * `s.effort` has been `undefined` ever since. The entry's static assertion
 * pinned the injected text, which of course was present — it proved the text
 * was inserted, not that it referred to anything real.
 *
 * Injected code may only reference bindings whose meaning this repo controls:
 * a declared `%%CAPTURE:...%%`, a repo-owned name, a JS builtin, or a binding
 * the snippet declares itself. Anything else is an upstream minified name that
 * must be routed through a capture.
 */

test("the detector catches the historical silent no-op", () => {
  // The exact snippet the 2.1.263 teammate entry injected and kept injecting.
  const historical = "...s.effort!==void 0&&{effort:s.effort}"
  expect(externalIdentifiers(historical, "objectMember")).toEqual(["s"])

  // The 2.1.273 form names the config binding directly and is capped to one
  // release, so it is reported the same way — the gate is about noticing, and
  // the entry's scope is what makes a bare name acceptable.
  expect(externalIdentifiers("...n.effort!==void 0&&{effort:n.effort}", "objectMember")).toEqual(["n"])
})

test("the detector ignores self-declared bindings, captures, and builtins", () => {
  expect(
    externalIdentifiers(
      // biome-ignore lint/suspicious/noTemplateCurlyInString: snippet under test embeds a JS template literal
      'let P=arguments[2]?.input?.file_path,Z=P?` \xB7 ${String(P).split(/[\\\\/]/).pop()||String(P)}`:"";',
      "statements",
    ),
  ).toEqual([])
  expect(externalIdentifiers("effort:patchedAgentEffort??%%CAPTURE:agent%%?.effort", "objectMember")).toEqual([])
  expect(externalIdentifiers("agentOverride:%%CAPTURE:options%%.agentEffortValue", "objectMember")).toEqual([])
  expect(
    externalIdentifiers(
      "agentEffortValue:%%CAPTURE:context%%.permissionLayers?.reduce((value,layer)=>layer.patchedAgentOverride===true?layer.effort:value,void 0)",
      "objectMember",
    ),
  ).toEqual([])
  expect(
    externalIdentifiers(
      'for(let [__acc_a,__acc_b]of[["X","Y"]]){let __acc_c=process.env[__acc_a]?.trim();if(__acc_c&&e===__acc_c)return!0}',
      "statements",
    ),
  ).toEqual(["e"])
})

test("the detector catches computed, shorthand, out-of-scope, and misleadingly named references", () => {
  expect(externalIdentifiers("captured[s]", "expression")).toEqual(["captured", "s"])
  expect(externalIdentifiers("captured[value]", "expression")).toEqual(["captured", "value"])
  expect(externalIdentifiers("({s})", "expression")).toEqual(["s"])
  expect(externalIdentifiers("s.effort;(()=>{let s})()", "statements")).toEqual(["s"])
})

test("the detector catches assignment, destructuring, update, and loop write targets", () => {
  expect(externalIdentifiers("missing=1;", "statements")).toEqual(["missing"])
  expect(externalIdentifiers("missing+=1;", "statements")).toEqual(["missing"])
  expect(externalIdentifiers("missing??=fallback;", "statements")).toEqual(["fallback", "missing"])
  expect(externalIdentifiers("++missing;", "statements")).toEqual(["missing"])
  expect(externalIdentifiers("missing--;", "statements")).toEqual(["missing"])
  expect(externalIdentifiers("({a:missing=def,short,[computedKey]:target,...restObj}=rhs);", "statements")).toEqual([
    "computedKey",
    "def",
    "missing",
    "restObj",
    "rhs",
    "short",
    "target",
  ])
  expect(externalIdentifiers("[first=def,,...restArr]=rhs;", "statements")).toEqual(["def", "first", "restArr", "rhs"])
  expect(externalIdentifiers("for(missing of xs){}", "statements")).toEqual(["missing", "xs"])
  expect(externalIdentifiers("for([missing]in obj){}", "statements")).toEqual(["missing", "obj"])

  // Self-declared mutable locals and member property names must not be flagged.
  expect(
    externalIdentifiers("let local=0;local=1;++local;({a:local}=rhs);for(let item of xs){item=2;}", "statements"),
  ).toEqual(["rhs", "xs"])
  expect(externalIdentifiers("obj.prop=1;", "statements")).toEqual(["obj"])

  // Browser DOM global names in Babel's default global table must still count as bare names.
  expect(externalIdentifiers("status=1;", "statements")).toEqual(["status"])
  expect(externalIdentifiers("return name.effort;", "statements")).toEqual(["name"])
})

test("malformed fragments fail closed through the conservative fallback", () => {
  expect(() => externalIdentifiers("if(x){", "statements")).toThrow("injected transform code does not parse")
  expect(analysableIdentifiers("if(x){", "statements")).toEqual(["x"])
})

test("replacement backreferences are rejected rather than treated as captures", () => {
  for (const locator_kind of ["literal", "regex"] as const) {
    expect(() =>
      injectedFragment({
        locator_kind,
        locator_pattern: "return ([A-Za-z_$][A-Za-z0-9_$]*)",
        replacement: "return $1",
      } as PatchEntry),
    ).toThrow("forbidden backreference")
  }
})

test("AST regex source groups require target bounds even without detected bare names", () => {
  const fragment = injectedFragment({
    locator_kind: "ast_transform",
    transform: { op: "replace_substring_regex", find: "(.*)", value: "/*$1*/return %%CAPTURE:current%%" },
  } as PatchEntry)
  if (!fragment) throw new Error("expected fragment")
  const external = analysableIdentifiers(fragment.code, fragment.shape)
  expect(external).toEqual([])
  expect(fragment.regexSourceGroups).toEqual(["$1"])
  expect(requiresTargetBounds(fragment, external)).toBeTrue()
  expect(boundedBeforeNextRelease("2.1.282", ">=2.1.282 <2.1.283")).toBeTrue()
  expect(boundedBeforeNextRelease("2.1.282", ">=2.1.282")).toBeFalse()
})

test("literal named import dollar identifiers remain exact bytes and require target bounds", () => {
  const patch = {
    name: "literal-import",
    enabled: true,
    target_version: "2.1.282",
    applies_to: ">=2.1.282 <2.1.283",
    locator_kind: "literal",
    locator_pattern: "IMPORT_HERE",
    replacement: 'import{$4 as helper,other as $2}from"./chunk.js";',
  } as PatchEntry
  const fragment = injectedFragment(patch)
  if (!fragment || patch.replacement === undefined) throw new Error("expected literal fragment")
  expect(applyPatchEntries("IMPORT_HERE", [patch], "2.1.282").source).toBe(patch.replacement)
  expect(fragment.literalImportBindings).toEqual(["$4", "$2"])
  const external = analysableIdentifiers(fragment.code, fragment.shape)
  expect(external).toEqual([])
  expect(requiresTargetBounds(fragment, external)).toBeTrue()
  expect(boundedBeforeNextRelease("2.1.282", ">=2.1.282 <2.1.283")).toBeTrue()
  expect(boundedBeforeNextRelease("2.1.282", ">=2.1.282")).toBeFalse()
})

test("named imports cannot hide genuine replacement backreferences elsewhere", () => {
  for (const replacement of [
    'import{$4 as helper}from"./chunk.js";const value=$1;',
    'import{$4 as helper}from"./chunk.js";const value=$4;',
    'import{$4 as helper}from"./$1.js";',
    'import{$4 as helper}from"./chunk.js";/*$&*/',
    'import $4 from"./chunk.js";',
    'import*as $4 from"./chunk.js";',
  ]) {
    expect(() =>
      injectedFragment({ locator_kind: "literal", locator_pattern: "old", replacement } as PatchEntry),
    ).toThrow("forbidden backreference")
  }
  expect(() =>
    injectedFragment({
      locator_kind: "regex",
      locator_pattern: "(old)",
      replacement: 'import{$1 as helper}from"./chunk.js";',
    } as PatchEntry),
  ).toThrow("forbidden backreference")
})

test("AST regex source groups do not hide directly named or malformed references", () => {
  const fragment = injectedFragment({
    locator_kind: "ast_transform",
    transform: { op: "replace_substring_regex", find: "(.*)", value: "return $1+s.effort" },
  } as PatchEntry)
  if (!fragment) throw new Error("expected regex fragment")
  expect(analysableIdentifiers(fragment.code, fragment.shape)).toEqual(["$1", "s"])
  const malformed = { ...fragment, code: "$1;if(x){" }
  expect(analysableIdentifiers(malformed.code, malformed.shape)).toContain("x")
  expect(requiresTargetBounds(malformed, [])).toBeTrue()
  for (const value of ["return $&", "return $`", "return $'", "return $0"]) {
    expect(() =>
      injectedFragment({
        locator_kind: "ast_transform",
        transform: { op: "replace_substring_regex", find: "(.*)", value },
      } as PatchEntry),
    ).toThrow("forbidden backreference")
  }
})

test("target-release bounds exclude the next patch release", () => {
  expect(boundedBeforeNextRelease("2.1.273", ">=2.1.273 <2.1.274")).toBeTrue()
  expect(boundedBeforeNextRelease("2.1.273", "2.1.273")).toBeTrue()
  expect(boundedBeforeNextRelease("2.1.273", ">=2.1.263 <2.1.274")).toBeTrue()
  expect(boundedBeforeNextRelease("2.1.273", ">=2.1.273 <2.2.0")).toBeFalse()
})

test("substring and literal replacements expose retained locator names too", () => {
  const substring = injectedFragment({
    locator_kind: "ast_transform",
    transform: { op: "replace_substring", find: "return n.value", value: "return n.value+s.effort" },
  } as PatchEntry)
  expect(substring && externalIdentifiers(substring.code, substring.shape)).toEqual(["n", "s"])

  const literal = injectedFragment({
    locator_kind: "literal",
    locator_pattern: "return n.value",
    replacement: "return n.value+s.effort",
  } as PatchEntry)
  expect(literal && externalIdentifiers(literal.code, literal.shape)).toEqual(["n", "s"])
})

test("no patch active at the current target injects an unanchored bare name", () => {
  const version = targetVersion()
  const violations: string[] = []
  for (const patch of loadPatchEntriesFromDirectory(ROOT)) {
    if (!isActiveAt(patch, version)) continue
    let fragment: Fragment | undefined
    let external: string[]
    try {
      fragment = injectedFragment(patch)
      if (fragment === undefined) continue
      external = analysableIdentifiers(fragment.code, fragment.shape)
    } catch (error) {
      violations.push(`${patch.name}: injected code could not be analysed (${(error as Error).message})`)
      continue
    }
    if (!requiresTargetBounds(fragment, external)) continue
    // Directly named upstream locals are acceptable only when this range ends
    // before the next patch release. The next target must re-anchor them.
    if (!boundedBeforeNextRelease(version, patch.applies_to ?? patch.target_version)) {
      violations.push(
        `${patch.name}: injects bare [${external.join(",")}] or retains regex source groups [${fragment.regexSourceGroups?.join(",") ?? ""}] or literal import bindings [${fragment.literalImportBindings?.join(",") ?? ""}] with range ${patch.applies_to ?? "(file default)"}`,
      )
    }
  }
  expect(violations).toEqual([])
})

function boundedBeforeNextRelease(version: string, range: string | undefined): boolean {
  if (!range || !valid(version)) return false
  const next = inc(version, "patch")
  if (!next || !satisfies(version, range)) return false
  return subset(range, `<${next}`)
}
