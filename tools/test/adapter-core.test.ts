import { expect, test } from "bun:test"
import { loadPatchEntriesFromToml } from "../lib/patch-files"
import { AdapterResolutionError, requireSymbol, resolved } from "./adapters/core"
import { candidateFilesForPatches, safeAstMatchTokens, unanchorSourceRegex } from "./adapters/graph-cache"

// The adapter boundary exists so a bump reports a broken binding as
// (feature, platform, role) instead of a stack trace per test file. These tests
// pin the ways it can fail to do that: a symbol that is not in the file it
// was resolved against, an error that does not name its role, or an unsound
// candidate prefilter that drops a real match.

test("a symbol present as a declaration resolves", () => {
  const source = "function qll(e){return e}"
  expect(requireSymbol("qll", source, "workflow-history", "darwin-arm64", "serialize")).toBe("qll")
})

test("a symbol present as a minified call expression or property key resolves", () => {
  expect(requireSymbol("qll", "var t={qll:1};", "f", "darwin-arm64", "r")).toBe("qll")
  expect(requireSymbol("qll", "export{qll as qll};", "f", "darwin-arm64", "r")).toBe("qll")
  expect(requireSymbol("Cy", "const s=Cy(d.param.thinking);", "thinking-display", "darwin-arm64", "unwrap")).toBe("Cy")
  expect(requireSymbol("Cy", "return !Cy(x)?null:x;", "thinking-display", "darwin-arm64", "unwrap")).toBe("Cy")
})

test("a stale symbol is reported with its role", () => {
  let caught: unknown
  try {
    requireSymbol("qll", "function other(e){return e}", "workflow-history", "linux-x64", "serialize")
  } catch (error) {
    caught = error
  }
  expect(caught).toBeInstanceOf(AdapterResolutionError)
  const failure = caught as AdapterResolutionError
  expect(failure.code).toBe("SYMBOL_MISSING")
  expect(failure.feature).toBe("workflow-history")
  expect(failure.platform).toBe("linux-x64")
  expect(failure.role).toBe("serialize")
  expect(failure.message).toContain("serialize")
})

test("a name that is only a prefix of a longer name does not resolve", () => {
  // `qllx` must not satisfy a lookup for `qll`.
  expect(() => requireSymbol("qll", "function qllx(e){return e}", "f", "darwin-arm64", "r")).toThrow(
    AdapterResolutionError,
  )
})

test("a number passes through without a text search", () => {
  expect(requireSymbol(4, "anything", "f", "darwin-arm64", "call count")).toBe(4)
})

test("a resolved value carries the file and role that produced it", () => {
  expect(resolved("qll", "chunk-a.js", "serialize")).toEqual({
    value: "qll",
    file: "chunk-a.js",
    role: "serialize",
  })
})

test("safeAstMatchTokens extracts safe ASCII runs and ignores escaped characters", () => {
  expect(
    safeAstMatchTokens({
      node: "StringLiteral",
      string_literal: "Questions to ask (1-4) — split into calls",
    }),
  ).toEqual(["Questions to ask (1-4) ", " split into calls"])

  // Short non-ASCII / escaped strings produce no unsafe tokens.
  expect(safeAstMatchTokens({ node: "StringLiteral", string_literal: "∴" })).toEqual([])
})

test("unanchorSourceRegex strips node anchors safely and refuses top-level alternations or negative lookarounds", () => {
  const simple = unanchorSourceRegex('^let ht=await \\$U\\(\\{run:"spawn"\\}\\)$')
  expect(simple).not.toBeNull()
  if (!simple) throw new Error("expected unanchored regex")
  expect(simple.test('function f(){let ht=await $U({run:"spawn"})}')).toBe(true)
  expect(simple.test('function f(){let ht=await $U({run:"other"})}')).toBe(false)

  expect(unanchorSourceRegex("^foo|^bar$")).toBeNull()
  expect(unanchorSourceRegex("^foo(?!bar)$")).toBeNull()
})

test("candidateFilesForPatches never drops matching files and falls back conservatively when no filter applies", () => {
  const files = [
    { path: "a.js", text: 'function ry(e){return "alpha"}' },
    { path: "b.js", text: 'function query(e){return "beta"}' },
    { path: "c.js", text: 'function other(e){return "\\u2234"}' },
  ]
  const [declPatch, noFilterPatch] = loadPatchEntriesFromToml(
    `
name = "prefilter-fixture"
target_version = "2.1.332"
rationale = "test candidate prefilter"
[[patches]]
name = "fn-decl"
applies_to = ">=2.1.332 <2.1.333"
locator_kind = "ast_transform"
rationale_ref = "reference/v2.1.88/sources/src/main.tsx#L1-L2"
[patches.ast]
schema = 1
match = { node = "FunctionDeclaration", function_name = "ry" }
[patches.transform]
op = "prepend_function_body"
code = ";"

[[patches]]
name = "unicode-only"
applies_to = ">=2.1.332 <2.1.333"
locator_kind = "ast_transform"
rationale_ref = "reference/v2.1.88/sources/src/main.tsx#L1-L2"
[patches.ast]
schema = 1
match = { node = "StringLiteral", string_literal = "∴" }
[patches.transform]
op = "replace_node"
value = '"x"'
`,
    "prefilter-fixture.toml",
  )

  if (!declPatch || !noFilterPatch) throw new Error("missing fixture patches")
  // `function ry(` narrows out `function query(` despite substring `ry`.
  expect(candidateFilesForPatches(files, [declPatch]).map((f) => f.path)).toEqual(["a.js"])
  // Unicode-only literal falls back conservatively to all files so `\\u2234` is never missed.
  expect(candidateFilesForPatches(files, [noFilterPatch]).map((f) => f.path)).toEqual(["a.js", "b.js", "c.js"])
})
