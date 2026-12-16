import { expect, test } from "bun:test"
import { existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { type AstMatch, prepareAstTransformPatches } from "../lib/ast-transform-patches"
import { loadPatchEntriesFromToml, type PatchEntry } from "../lib/patch-files"
import { targetVersion } from "../lib/target"
import { AdapterResolutionError, moduleExports, ROOT, requireExport, requireSymbol, resolved } from "./adapters/core"
import {
  candidateFilesForPatches,
  decodedAstMatchTokens,
  decodeJsEscapes,
  fileMatchesPatchPrefilter,
  safeAstMatchTokens,
  unanchorSourceRegex,
} from "./adapters/graph-cache"
import { hostGraphPlatform } from "./helpers/render-runnable-bundle"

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

test("safeAstMatchTokens separates raw-source tokens from escape-decoded AST value tokens", () => {
  expect(
    safeAstMatchTokens({
      node: "FunctionDeclaration",
      string: "raw.slice",
      strings: ["first", "second"],
      string_literal: "abcdef",
      function_name: "ry",
    }),
  ).toEqual(["raw.slice", "first", "second"])

  expect(
    decodedAstMatchTokens({
      node: "ObjectExpression",
      string_literal: "abcdef",
      object_property_direct: "isEnabled",
    }),
  ).toEqual(["isEnabled", "abcdef"])

  expect(decodeJsEscapes('return "abc\\x64ef\\u0067\\u{68}\\151\\\njk\\lm"')).toBe('return "abcdefghijklm"')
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
  // Escape decoding matches `\\u2234` against `"∴"` without scanning unrelated files.
  expect(candidateFilesForPatches(files, [noFilterPatch]).map((f) => f.path)).toEqual(["c.js"])
})

test("differential check: fileMatchesPatchPrefilter never drops a genuine AST match across JS escape forms", () => {
  const sources = [
    'function f(){return "abc\\x64ef"}',
    'function f(){return "abc\\u0064ef"}',
    'function f(){return "abc\\u{0064}ef"}',
    'function f(){return "abc\\144ef"}',
    'function f(){return "abc\\\ndef"}',
    'function f(){return "abc\\\r\ndef"}',
    '/* \\*/ const rx=/[\\\\]/; function f(){return "abc\\x64ef"}',
    'const s="\\\\x64"; function f(){return "abc\\x64ef"}',
    'function f(){return "say \\"hi\\"\\\\now"}',
    'function f(){return "\\uD83D\\uDE00"}',
    'function f(){return "\\u{1F600}"}',
    "function \\u0072y(e){return e}",
    "function/*c1*/*/*c2*/ry/*c3*/(e){return e}",
    "function wrap(o){return o.\\u0066oo(1)}",
    'const obj={"\\x62ar":1};',
    'const obj={plain:"\\x76alue"};',
  ]

  const matchSpecs: AstMatch[] = [
    { node: "StringLiteral", string_literal: "abcdef" },
    { node: "FunctionDeclaration", string_literal: "abcdef" },
    { node: "StringLiteral", string_literal: 'say "hi"\\now' },
    { node: "StringLiteral", string_literal: "😀" },
    { node: "FunctionDeclaration", function_name: "ry" },
    { node: "CallExpression", callee_property: "foo" },
    { node: "MemberExpression", member_property: "foo" },
    { node: "ObjectExpression", object_property_direct: "bar" },
    { node: "ObjectExpression", object_property: "plain", string_literal: "value" },
  ]

  let verifiedHits = 0
  for (const match of matchSpecs) {
    const patch: PatchEntry = {
      file: "diff.toml",
      featureName: "diff",
      name: "diff-probe",
      enabled: true,
      target_version: "2.1.332",
      locator_kind: "ast_transform",
      rationale: "differential prefilter test",
      rationale_ref: "reference/v2.1.88/sources/src/main.tsx#L1-L2",
      ast: { schema: 1, match },
      transform: { op: "insert_before_node", code: "" },
    }
    for (const source of sources) {
      const real = prepareAstTransformPatches(
        source,
        [{ name: patch.name, ast: { schema: 1, match }, transform: { op: "insert_before_node", code: "" } }],
        { collectMatches: true, validateIndividually: false },
      ).results[0]
      if (real && real.matches > 0) {
        verifiedHits++
        expect(fileMatchesPatchPrefilter(source, patch)).toBe(true)
      }
    }
  }
  expect(verifiedHits).toBeGreaterThanOrEqual(18)
})

test("requireExport parses real ES module exports and rejects local names, object keys, and renamed-away locals", () => {
  expect(() =>
    requireExport("Fil", "export {newName as FilNew};", "workflow-history", "linux-x64", "serialize"),
  ).toThrow(AdapterResolutionError)
  expect(() =>
    requireExport("Fil", "const Fil=()=>1;export {Fil as FilNew};", "workflow-history", "linux-x64", "serialize"),
  ).toThrow(AdapterResolutionError)
  expect(() => requireExport("Fil", "function Fil(){return 1}", "workflow-history", "linux-x64", "serialize")).toThrow(
    AdapterResolutionError,
  )
  expect(() =>
    requireExport("Fil", "export const table={Fil:1};", "workflow-history", "linux-x64", "serialize"),
  ).toThrow(AdapterResolutionError)

  expect(
    requireExport(
      "Fil",
      "const internal=()=>1;export {internal as Fil};",
      "workflow-history",
      "linux-x64",
      "serialize",
    ),
  ).toBe("Fil")
  expect(requireExport("Fil", "export function Fil(){return 1}", "workflow-history", "linux-x64", "serialize")).toBe(
    "Fil",
  )
  expect(requireExport("Fil", "export const {a:Fil}=src;", "workflow-history", "linux-x64", "serialize")).toBe("Fil")
  expect(requireExport("Fil", 'export * as Fil from "./sub.js";', "workflow-history", "linux-x64", "serialize")).toBe(
    "Fil",
  )
  expect([...moduleExports("export default function(){}", "workflow-history", "linux-x64", "default")]).toEqual([
    "default",
  ])
})

test("workflow-history probe accepts a candidate target version when spawned with an isolated env", () => {
  const fixture = mkdtempSync(join(tmpdir(), "workflow-probe-candidate-"))
  try {
    const graphDir = join(fixture, "graph")
    const homeDir = join(fixture, "home")
    mkdirSync(graphDir, { recursive: true })
    mkdirSync(homeDir, { recursive: true })
    writeFileSync(
      join(graphDir, "classifier.js"),
      "export function Ne(msg){return msg} export function Fil(msgs){return JSON.stringify({count:msgs.length})}",
    )
    writeFileSync(
      join(graphDir, "framing.js"),
      [
        "export function kur(msgs){return {kind:'relay',selection:{effectiveTurns:msgs.length,attributionLimitations:{},interactions:[]}}}",
        "export function $ui(relay){return JSON.stringify(relay.selection)}",
        "export function DLn(task){return task}",
      ].join("\n"),
    )
    writeFileSync(
      join(graphDir, "authoring.js"),
      "export function Xli(){return '# ref'} export function Jli(skill){return skill?'skill':'full'}",
    )
    writeFileSync(
      join(graphDir, "patched-workflow-history.js"),
      "export function captureWorkflowHistory(msgs){return msgs}",
    )

    const spec = JSON.stringify({
      classifierFile: "classifier.js",
      framingFile: "framing.js",
      authoringFile: "authoring.js",
      exports: {
        serialize: "Fil",
        user: "Ne",
        select: "kur",
        history: "$ui",
        task: "DLn",
        reference: "Xli",
        description: "Jli",
      },
    })
    const platform = hostGraphPlatform()
    const probePath = join(import.meta.dir, "helpers", "workflow-history-classifier-probe.ts")

    // Isolated env omitting TARGET_VERSION with candidate version 2.1.333 (ahead of DEFAULT_TARGET_VERSION).
    const isolated = Bun.spawnSync([process.execPath, probePath, graphDir, "2.1.333", platform, spec], {
      cwd: homeDir,
      env: { PATH: process.env.PATH ?? "/usr/bin:/bin", HOME: homeDir, TMPDIR: homeDir },
      timeout: 15_000,
    })
    expect({ exitCode: isolated.exitCode, stderr: isolated.stderr.toString() }).toEqual({ exitCode: 0, stderr: "" })
    expect(JSON.parse(isolated.stdout.toString())).toMatchObject({
      networkAttempts: 0,
      authoring: { reference: "# ref", fullDescription: "full", skillDescription: "skill" },
    })

    // Conflicting explicit TARGET_VERSION in env is still rejected.
    const mismatched = Bun.spawnSync([process.execPath, probePath, graphDir, "2.1.333", platform, spec], {
      cwd: homeDir,
      env: {
        PATH: process.env.PATH ?? "/usr/bin:/bin",
        HOME: homeDir,
        TMPDIR: homeDir,
        TARGET_VERSION: "2.1.332",
      },
      timeout: 15_000,
    })
    expect(mismatched.exitCode).not.toBe(0)
    expect(mismatched.stderr.toString()).toContain("probe was asked for 2.1.333")
  } finally {
    rmSync(fixture, { recursive: true, force: true })
  }
})

test("statusline footer suite passes against a clean staging root without graph.patched", () => {
  const version = targetVersion()
  const realGraphDir = join(ROOT, "staging", version, "graph")
  if (!existsSync(join(realGraphDir, "linux-x64", "cli.js"))) return

  const cleanRoot = mkdtempSync(join(tmpdir(), "patched-cc-clean-stage-"))
  try {
    const stagedVersionDir = join(cleanRoot, "staging", version)
    mkdirSync(stagedVersionDir, { recursive: true })
    symlinkSync(join(ROOT, "patches"), join(cleanRoot, "patches"))
    symlinkSync(realGraphDir, join(stagedVersionDir, "graph"))
    expect(existsSync(join(stagedVersionDir, "graph.patched"))).toBe(false)

    const run = Bun.spawnSync(
      [process.execPath, "test", "--timeout", "0", join(import.meta.dir, "statusline-hide-builtin-footer-cli.test.ts")],
      {
        cwd: ROOT,
        env: {
          ...process.env,
          PATCHED_CC_ROOT: cleanRoot,
          TARGET_VERSION: version,
        },
        // The footer suite alone takes about a minute on a cold graph.
        // Let the parent report the child result and clean up after a timeout.
        timeout: 120_000,
      },
    )
    expect({
      exitCode: run.exitCode,
      hasPatchedGraph: existsSync(join(stagedVersionDir, "graph.patched")),
    }).toEqual({
      exitCode: 0,
      hasPatchedGraph: false,
    })
  } finally {
    rmSync(cleanRoot, { recursive: true, force: true })
  }
}, 135_000)
