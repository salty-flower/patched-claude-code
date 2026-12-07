#!/usr/bin/env bun
// Verify that every identifier a patch injects resolves to a real binding in
// the rendered target.
//
// `just verify` proves a locator still matches. It does not prove the code the
// locator injects still refers to anything: an injected snippet can keep
// matching, keep compiling, and silently read `undefined` after upstream
// rebinds the name it relies on.
//
// This checks three things for every active patch:
//
//   1. A bare (non-capture, non-repo-owned) identifier must have a binding in
//      the scope of the node the patch matched, in the staged target.
//   2. A named import the patch adds must point at a file that exists, and the
//      file must export the imported name.
//   3. A patch that uses a bare name must be bounded before the next patch
//      release, so the next target re-anchors it instead of inheriting it.
//
// Usage: bun run tools/patch/verify-rendered-symbols.ts --version <ver> [--platform <p>]

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { dirname, join, posix } from "node:path"
import { parse } from "@babel/parser"
import traverse from "@babel/traverse"
import { inc, satisfies, subset, valid } from "semver"
import { prepareAstTransformPatches } from "../lib/ast-transform-patches"
import { createCommand, runCli } from "../lib/cli"
import { loadGraphBundle, stagedGraphRoot } from "../lib/graph-bundle"
import { loadPatchEntriesFromDirectory, type PatchEntry } from "../lib/patch-files"
import { matchingPatchesForFile } from "../lib/patch-prefilter"
import {
  collectWriteTargetIdentifiers,
  type Fragment,
  fragmentIdentifiers,
  injectedFragment,
  isActiveAt,
  requiresTargetBounds,
} from "../lib/patch-symbols"
import { WORKFLOW_HISTORY_MODULE } from "../lib/workflow-history-runtime"

const ROOT = process.env.PATCHED_CC_ROOT ?? join(import.meta.dir, "..", "..")
const PLATFORMS = ["darwin-arm64", "linux-x64"] as const

type Args = {
  version: string
  platform?: string
  resultFile?: string
}

export type SymbolFinding = {
  patch: string
  platform: string
  file: string
  kind: "unbound-identifier" | "bad-import" | "unbounded-bare-name" | "unanalysable" | "no-match"
  detail: string
}

export type SymbolReport = {
  schema: 1
  version: string
  checked: number
  findings: SymbolFinding[]
}

function parseArgs(argv: string[]): Args {
  const program = createCommand("verify-rendered-symbols")
    .requiredOption("--version <ver>", "target version to verify")
    .option("--platform <platform>", "check one platform")
    .option("--result-file <path>", "write the machine-readable report")
    .parse(argv, { from: "user" })
  const options = program.opts<{ version: string; platform?: string; resultFile?: string }>()
  if (!valid(options.version)) throw new Error("--version must be an explicit semver")
  return {
    version: options.version,
    ...(options.platform ? { platform: options.platform } : {}),
    ...(options.resultFile ? { resultFile: options.resultFile } : {}),
  }
}

// Resolve every reference or write target in `range` against the exact lexical
// scope at that identifier's own AST position, so bindings declared inside a
// nested block or inner function in the injected fragment cannot mask an
// unbound reference elsewhere in the same fragment. When `names` contains
// synthetic point-query identifiers absent from `range` (e.g. `{start,end}`
// zero-width offset checks), resolve those against scopes strictly enclosing
// `range.start`.
export function unboundInScope(source: string, range: { start: number; end: number }, names: string[]): string[] {
  if (names.length === 0) return []
  let ast: ReturnType<typeof parse>
  try {
    ast = parse(source, { sourceType: "module", errorRecovery: false })
  } catch {
    return names
  }
  const wanted = new Set(names)
  const seenInRange = new Set<string>()
  const unbound = new Set<string>()

  if (range.start < range.end) {
    const checkWriteTargets = (node: unknown, hasBinding: (name: string) => boolean) => {
      for (const target of collectWriteTargetIdentifiers(node)) {
        if (target.start === null || target.end === null) continue
        if (target.start < range.start || target.end > range.end) continue
        if (!wanted.has(target.name)) continue
        seenInRange.add(target.name)
        if (!hasBinding(target.name)) unbound.add(target.name)
      }
    }

    traverse(ast, {
      ReferencedIdentifier(path) {
        const { start, end, name } = path.node
        if (typeof start !== "number" || typeof end !== "number") return
        if (start < range.start || end > range.end) return
        if (!wanted.has(name)) return
        seenInRange.add(name)
        if (!path.scope.hasBinding(name, true)) unbound.add(name)
      },
      AssignmentExpression(path) {
        checkWriteTargets(path.node.left, (name) => path.scope.hasBinding(name, true))
      },
      UpdateExpression(path) {
        checkWriteTargets(path.node.argument, (name) => path.scope.hasBinding(name, true))
      },
      ForInStatement(path) {
        if (path.node.left.type === "VariableDeclaration") return
        checkWriteTargets(path.node.left, (name) => path.scope.hasBinding(name, true))
      },
      ForOfStatement(path) {
        if (path.node.left.type === "VariableDeclaration") return
        checkWriteTargets(path.node.left, (name) => path.scope.hasBinding(name, true))
      },
    })
  }

  const remaining = [...wanted].filter((name) => !seenInRange.has(name))
  if (remaining.length > 0) {
    const boundAtInsertion = new Set<string>()
    traverse(ast, {
      enter(path) {
        if (typeof path.node.start !== "number" || typeof path.node.end !== "number") return
        const enclosesPoint = path.isProgram() || (path.node.start < range.start && path.node.end > range.start)
        if (!enclosesPoint) return
        for (const name of remaining) {
          if (path.scope.hasBinding(name, true)) boundAtInsertion.add(name)
        }
      },
    })
    for (const name of remaining) {
      if (!boundAtInsertion.has(name)) unbound.add(name)
    }
  }

  return [...wanted].filter((name) => unbound.has(name))
}

const workflowRuntimeExportsCache = new Map<string, Set<string> | null>()

function collectDeclaredBindingNames(pattern: unknown, out: Set<string>): void {
  for (const id of collectWriteTargetIdentifiers(pattern)) {
    out.add(id.name)
  }
}

type ExportResolutionContext = {
  graph?: Map<string, string>
  root: string
  memo: Map<string, Set<string> | null>
  ancestors: Set<string>
}

function resolveReexportTarget(
  fromModulePath: string,
  specifier: string,
  ctx: ExportResolutionContext,
): { exports: Set<string> | null; hitCycle: boolean } {
  if (!specifier.startsWith("./") && !specifier.startsWith("../")) {
    return { exports: null, hitCycle: false }
  }
  const normalizedFrom = fromModulePath.replaceAll("\\", "/")
  const nextPath = posix.normalize(posix.join(posix.dirname(normalizedFrom), specifier))
  if (nextPath === ".." || nextPath.startsWith("../")) {
    return { exports: null, hitCycle: false }
  }
  if (nextPath === WORKFLOW_HISTORY_MODULE) {
    return { exports: workflowHistoryRuntimeExports(ctx.root), hitCycle: false }
  }
  if (!ctx.graph) return { exports: null, hitCycle: false }
  if (ctx.memo.has(nextPath)) {
    return { exports: ctx.memo.get(nextPath) ?? null, hitCycle: false }
  }
  if (ctx.ancestors.has(nextPath)) {
    return { exports: null, hitCycle: true }
  }
  const nextText = ctx.graph.get(nextPath)
  if (nextText === undefined) {
    ctx.memo.set(nextPath, null)
    return { exports: null, hitCycle: false }
  }
  const nextAncestors = new Set(ctx.ancestors)
  nextAncestors.add(nextPath)
  return moduleRuntimeExportsInternal(nextPath, nextText, {
    ...ctx,
    ancestors: nextAncestors,
  })
}

function moduleRuntimeExportsInternal(
  modulePath: string,
  source: string,
  ctx: ExportResolutionContext,
  typescript = false,
): { exports: Set<string> | null; hitCycle: boolean } {
  let ast: ReturnType<typeof parse>
  try {
    ast = parse(source, {
      sourceType: "module",
      errorRecovery: false,
      plugins: typescript ? ["typescript"] : [],
    })
  } catch {
    return { exports: null, hitCycle: false }
  }
  const typeOnlyLocals = new Set<string>()
  const valueLocals = new Set<string>()
  const importedLocals = new Map<string, { source: string; imported: string }>()
  for (const statement of ast.program.body) {
    if (statement.type === "TSTypeAliasDeclaration" || statement.type === "TSInterfaceDeclaration") {
      typeOnlyLocals.add(statement.id.name)
    } else if (
      (statement.type === "FunctionDeclaration" ||
        statement.type === "ClassDeclaration" ||
        statement.type === "TSEnumDeclaration") &&
      statement.id
    ) {
      valueLocals.add(statement.id.name)
    } else if (statement.type === "VariableDeclaration") {
      for (const decl of statement.declarations) collectDeclaredBindingNames(decl.id, valueLocals)
    } else if (statement.type === "ImportDeclaration") {
      if (statement.importKind === "type") {
        for (const spec of statement.specifiers) typeOnlyLocals.add(spec.local.name)
        continue
      }
      for (const spec of statement.specifiers) {
        if (spec.type === "ImportSpecifier") {
          if (spec.importKind === "type") {
            typeOnlyLocals.add(spec.local.name)
            continue
          }
          const imported = spec.imported.type === "Identifier" ? spec.imported.name : spec.imported.value
          importedLocals.set(spec.local.name, { source: statement.source.value, imported })
        } else if (spec.type === "ImportDefaultSpecifier") {
          importedLocals.set(spec.local.name, { source: statement.source.value, imported: "default" })
        } else if (spec.type === "ImportNamespaceSpecifier") {
          importedLocals.set(spec.local.name, { source: statement.source.value, imported: "*" })
        }
      }
    }
  }

  const exported = new Set<string>()
  let hitCycle = false

  for (const statement of ast.program.body) {
    if (statement.type === "ExportDefaultDeclaration") {
      if (statement.declaration.type !== "TSDeclareFunction") {
        exported.add("default")
      }
      continue
    }
    if (statement.type === "ExportAllDeclaration") {
      if (statement.exportKind === "type") continue
      const resolved = resolveReexportTarget(modulePath, statement.source.value, ctx)
      if (resolved.hitCycle) hitCycle = true
      if (resolved.exports) {
        for (const name of resolved.exports) {
          if (name !== "default") exported.add(name)
        }
      }
      continue
    }
    if (statement.type !== "ExportNamedDeclaration") continue
    if (statement.exportKind === "type") continue
    if (statement.declaration) {
      const declared = statement.declaration
      if (
        declared.type === "TSTypeAliasDeclaration" ||
        declared.type === "TSInterfaceDeclaration" ||
        declared.type === "TSDeclareFunction"
      ) {
        continue
      }
      if ("id" in declared && declared.id && "name" in declared.id && typeof declared.id.name === "string") {
        exported.add(declared.id.name)
      }
      if (declared.type === "VariableDeclaration") {
        for (const declarator of declared.declarations) {
          collectDeclaredBindingNames(declarator.id, exported)
        }
      }
    }
    if (statement.source) {
      const resolved = resolveReexportTarget(modulePath, statement.source.value, ctx)
      if (resolved.hitCycle) hitCycle = true
      if (!resolved.exports) continue
      for (const specifier of statement.specifiers) {
        if (specifier.type === "ExportSpecifier") {
          if (specifier.exportKind === "type") continue
          if (!resolved.exports.has(specifier.local.name)) continue
          const name = specifier.exported.type === "Identifier" ? specifier.exported.name : specifier.exported.value
          exported.add(name)
        } else if (specifier.type === "ExportNamespaceSpecifier") {
          exported.add(specifier.exported.name)
        }
      }
      continue
    }
    for (const specifier of statement.specifiers) {
      if (specifier.type === "ExportSpecifier") {
        if (specifier.exportKind === "type") continue
        if (typeOnlyLocals.has(specifier.local.name) && !valueLocals.has(specifier.local.name)) {
          continue
        }
        const importedLocal = importedLocals.get(specifier.local.name)
        if (importedLocal && ctx.graph) {
          const resolved = resolveReexportTarget(modulePath, importedLocal.source, ctx)
          if (resolved.hitCycle) hitCycle = true
          if (!resolved.exports) continue
          if (importedLocal.imported !== "*" && !resolved.exports.has(importedLocal.imported)) continue
        }
        const name = specifier.exported.type === "Identifier" ? specifier.exported.name : specifier.exported.value
        exported.add(name)
      }
    }
  }
  if (!hitCycle) {
    ctx.memo.set(modulePath, exported)
  }
  return { exports: exported, hitCycle }
}

function moduleRuntimeExports(
  modulePath: string,
  source: string,
  options: {
    typescript?: boolean
    graph?: Map<string, string>
    root?: string
    memo?: Map<string, Set<string> | null>
  } = {},
): Set<string> | null {
  const normalizedPath = modulePath.replaceAll("\\", "/")
  const memo = options.memo ?? new Map<string, Set<string> | null>()
  if (memo.has(normalizedPath)) return memo.get(normalizedPath) ?? null
  return moduleRuntimeExportsInternal(
    normalizedPath,
    source,
    {
      graph: options.graph,
      root: options.root ?? ROOT,
      memo,
      ancestors: new Set([normalizedPath]),
    },
    options.typescript ?? false,
  ).exports
}

function workflowHistoryRuntimeExports(root: string): Set<string> | null {
  const runtimePath = join(root, "tools", "runtime", "workflow-history.ts")
  if (workflowRuntimeExportsCache.has(runtimePath)) {
    return workflowRuntimeExportsCache.get(runtimePath) ?? null
  }
  if (!existsSync(runtimePath)) {
    workflowRuntimeExportsCache.set(runtimePath, null)
    return null
  }
  const exports = moduleRuntimeExports(WORKFLOW_HISTORY_MODULE, readFileSync(runtimePath, "utf8"), {
    typescript: true,
    root,
  })
  workflowRuntimeExportsCache.set(runtimePath, exports)
  return exports
}

function parseFragmentImports(code: string): ReturnType<typeof parse>["program"]["body"] {
  try {
    return parse(code, { sourceType: "module", errorRecovery: false }).program.body
  } catch {
    // Substring, literal, and regex replacements often splice an `import` onto
    // an incomplete prefix/suffix such as `import{x}from"./c.js";function f(`.
    // Parse each matched import clause individually with Babel so partial
    // surrounding tokens never suppress import verification.
    const statements: ReturnType<typeof parse>["program"]["body"] = []
    const importClause =
      /\bimport\s*(?:type\s+)?(?:[\w$]+\s*,\s*)?(?:\*\s*as\s+[\w$]+|\{[^}]*\}|[\w$]+)?\s*(?:from\s*)?["'][^"']+["']\s*;?/g
    for (const match of code.matchAll(importClause)) {
      try {
        const parsed = parse(match[0], { sourceType: "module", errorRecovery: false })
        statements.push(...parsed.program.body)
      } catch {
        // Ignore non-import text that failed standalone module parsing.
      }
    }
    return statements
  }
}

export function importFindings(
  file: string,
  patch: PatchEntry,
  graph: Map<string, string>,
  root: string = ROOT,
  exportMemo?: Map<string, Set<string> | null>,
): SymbolFinding[] {
  const findings: SymbolFinding[] = []
  const fragment = injectedFragment(patch)
  if (!fragment?.code.includes("import")) return findings
  const statements = parseFragmentImports(fragment.code)
  const normalizedFile = file.replaceAll("\\", "/")
  for (const statement of statements) {
    if (statement.type !== "ImportDeclaration") continue
    const specifier = statement.source?.value
    if (typeof specifier !== "string" || specifier.length === 0) continue
    if (!specifier.startsWith("./") && !specifier.startsWith("../")) {
      findings.push({
        patch: patch.name,
        platform: "",
        file,
        kind: "bad-import",
        detail: `imports bare or non-relative specifier ${specifier}; graph imports must start with ./ or ../`,
      })
      continue
    }
    const targetPath = posix.normalize(posix.join(posix.dirname(normalizedFile), specifier))
    if (targetPath === ".." || targetPath.startsWith("../")) {
      findings.push({
        patch: patch.name,
        platform: "",
        file,
        kind: "bad-import",
        detail: `imports ${specifier}, which resolves outside the graph (${targetPath})`,
      })
      continue
    }
    // patched-workflow-history.js is emitted at the graph root by the renderer,
    // so validate imported names against tools/runtime/workflow-history.ts's
    // actual runtime value exports instead of skipping export verification.
    let exportedNames: Set<string> | null | undefined
    if (targetPath === WORKFLOW_HISTORY_MODULE) {
      exportedNames = workflowHistoryRuntimeExports(root)
      if (!exportedNames) {
        findings.push({
          patch: patch.name,
          platform: "",
          file,
          kind: "bad-import",
          detail: `imports ${specifier}, whose runtime source could not be loaded`,
        })
        continue
      }
    } else {
      const targetText = graph.get(targetPath)
      if (targetText === undefined) {
        findings.push({
          patch: patch.name,
          platform: "",
          file,
          kind: "bad-import",
          detail: `imports ${specifier} (resolved to ${targetPath}), which is not in the graph`,
        })
        continue
      }
      exportedNames = moduleRuntimeExports(targetPath, targetText, { graph, root, memo: exportMemo })
      if (!exportedNames) {
        findings.push({
          patch: patch.name,
          platform: "",
          file,
          kind: "bad-import",
          detail: `imports ${specifier}, which failed to parse as an ES module`,
        })
        continue
      }
    }
    for (const named of statement.specifiers) {
      if (named.type === "ImportSpecifier") {
        const imported = named.imported.type === "Identifier" ? named.imported.name : named.imported.value
        if (!exportedNames.has(imported)) {
          findings.push({
            patch: patch.name,
            platform: "",
            file,
            kind: "bad-import",
            detail: `${specifier} does not export ${imported}`,
          })
        }
      } else if (named.type === "ImportDefaultSpecifier") {
        if (!exportedNames.has("default")) {
          findings.push({
            patch: patch.name,
            platform: "",
            file,
            kind: "bad-import",
            detail: `${specifier} does not export default`,
          })
        }
      }
    }
  }
  return findings
}

function boundedBeforeNextRelease(version: string, range: string | undefined): boolean {
  if (!range || !valid(version)) return false
  const next = inc(version, "patch")
  if (!next || !satisfies(version, range)) return false
  return subset(range, `<${next}`)
}

// One pass per file: parse each candidate once and run every pending patch
// against it. Scanning per patch instead would re-parse the same chunk for each
// of the ~170 active entries.
// Match every AST patch against every file in one batched call per file, then
// verify each individual match. A patch may legitimately match more than once,
// so every site is checked, not just the first.
type MatchSite = {
  patch: PatchEntry
  path: string
  // Source after this patch's own edit, so a name the edit removes no longer
  // appears to be bound.
  patchedSource: string
  // Range the replacement occupies in patchedSource.
  start: number
  end: number
}

export function checkPlatform(
  root: string,
  version: string,
  platform: string,
  patches: PatchEntry[],
): { checked: number; unchecked: string[]; findings: SymbolFinding[] } {
  const graphRoot = join(stagedGraphRoot(root, version), platform)
  if (!existsSync(join(graphRoot, "cli.js"))) {
    throw new Error(`no staged graph for ${version}/${platform}`)
  }
  const bundle = loadGraphBundle(graphRoot, platform)
  const graph = new Map(bundle.files.map((file) => [file.path, file.text]))
  const exportMemo = new Map<string, Set<string> | null>()
  const findings: SymbolFinding[] = []
  const unchecked: string[] = []

  const active = patches.filter((patch) => patch.enabled && (!patch.platforms || patch.platforms.includes(platform)))
  type ConfiguredAstPatch = PatchEntry & {
    ast: NonNullable<PatchEntry["ast"]>
    transform: NonNullable<PatchEntry["transform"]>
  }
  const astPatches = active.filter(
    (patch): patch is ConfiguredAstPatch =>
      patch.locator_kind === "ast_transform" && Boolean(patch.ast) && Boolean(patch.transform),
  )
  const otherPatches = active.filter((patch) => patch.locator_kind !== "ast_transform")

  const sites = new Map<string, MatchSite[]>()
  const totals = new Map<string, number>()
  // A site can match the locator and still fail its transform, for example when
  // the exact `find` text is absent. That is a real failure the renderer
  // rejects, so it is reported even when the overall match count is right.
  const failedTransforms = new Map<string, string[]>()
  if (astPatches.length > 0) {
    // Only patches whose fragment is scope-checked AND references external bare
    // identifiers need a per-site patched source; when `external` is empty,
    // `unboundInScope` returns `[]` without reading `patchedSource`.
    const needsScopeSource = new Set(
      astPatches
        .filter((patch) => {
          try {
            const fragment = injectedFragment(patch)
            return fragment !== undefined && fragment.kind !== "substring" && fragmentIdentifiers(fragment).length > 0
          } catch {
            return false
          }
        })
        .map((patch) => patch.name),
    )
    for (const [path, text] of graph) {
      const candidatePatches = matchingPatchesForFile(text, astPatches)
      if (candidatePatches.length === 0) continue
      const fileBatch = candidatePatches.map((patch) => ({
        name: patch.name,
        expectedMatches: undefined as number | undefined,
        ast: patch.ast,
        transform: patch.transform,
      }))
      const prepared = prepareAstTransformPatches(text, fileBatch, {
        collectMatches: true,
        independent: true,
        validateIndividually: false,
      })
      for (let i = 0; i < fileBatch.length; i++) {
        const result = prepared.results[i]
        const patch = candidatePatches[i]
        if (!result || !patch || result.matches === 0) continue
        // A failed transform still matched; counting it keeps a second bad site
        // from hiding behind a passing first one.
        totals.set(patch.name, (totals.get(patch.name) ?? 0) + result.matches)
        if (!result.ok) {
          const list = failedTransforms.get(patch.name) ?? []
          list.push(`${path}: ${result.message}`)
          failedTransforms.set(patch.name, list)
          continue
        }
        const ranges = result.matchRanges ?? []
        const firstRange = ranges[0]
        if (!firstRange) continue
        if (!needsScopeSource.has(patch.name)) {
          const list = sites.get(patch.name) ?? []
          list.push({ patch, path, patchedSource: "", start: firstRange.start, end: firstRange.end })
          sites.set(patch.name, list)
          continue
        }
        const single = prepareAstTransformPatches(
          text,
          [{ name: patch.name, expectedMatches: undefined, ast: patch.ast, transform: patch.transform }],
          { collectMatches: true, independent: false },
        )
        const patchedSource = single.source
        // Use the ranges the replacements occupy after the edit, not the
        // matched nodes: an insert lands after its node, and earlier edits in
        // the same patch shift later sites.
        const editRanges = single.results[0]?.editRanges ?? ranges
        for (const range of editRanges) {
          const list = sites.get(patch.name) ?? []
          list.push({ patch, path, patchedSource, start: range.start, end: range.end })
          sites.set(patch.name, list)
        }
      }
    }
  }

  let checked = 0
  for (const patch of astPatches) {
    const failed = failedTransforms.get(patch.name)
    if (failed && failed.length > 0) {
      findings.push({
        patch: patch.name,
        platform,
        file: "?",
        kind: "no-match",
        detail: `locator matched but the transform failed at ${failed.join("; ")}`,
      })
      continue
    }
    const total = totals.get(patch.name) ?? 0
    if (total !== (patch.expected_matches ?? 1)) {
      findings.push({
        patch: patch.name,
        platform,
        file: "?",
        kind: "no-match",
        detail: `locator matched ${total} node(s) across the bundle; expected ${patch.expected_matches ?? 1}`,
      })
      continue
    }
    const patchSites = sites.get(patch.name) ?? []
    const firstSite = patchSites[0]
    if (!firstSite) {
      findings.push({
        patch: patch.name,
        platform,
        file: "?",
        kind: "no-match",
        detail: "locator did not match any graph file",
      })
      continue
    }
    let fragment: Fragment | undefined
    let external: string[]
    try {
      fragment = injectedFragment(patch)
      if (!fragment) continue
      external = fragmentIdentifiers(fragment)
    } catch (error) {
      findings.push({
        patch: patch.name,
        platform,
        file: firstSite.path,
        kind: "unanalysable",
        detail: (error as Error).message,
      })
      continue
    }
    const checkImportsAcrossSites = (matchedSites: ReadonlyArray<MatchSite>) => {
      for (const sitePath of new Set(matchedSites.map((site) => site.path))) {
        findings.push(...importFindings(sitePath, patch, graph, root, exportMemo).map((f) => ({ ...f, platform })))
      }
    }
    if (fragment.kind === "substring") {
      unchecked.push(patch.name)
      checkImportsAcrossSites(patchSites)
      continue
    }
    checked++
    if (
      requiresTargetBounds(fragment, external) &&
      !boundedBeforeNextRelease(version, patch.applies_to ?? patch.target_version)
    ) {
      findings.push({
        patch: patch.name,
        platform,
        file: firstSite.path,
        kind: "unbounded-bare-name",
        detail: `injects [${external.join(",")}] with range ${patch.applies_to ?? "(file default)"}`,
      })
    }
    for (const site of patchSites) {
      const unbound = unboundInScope(site.patchedSource, { start: site.start, end: site.end }, external)
      if (unbound.length > 0) {
        findings.push({
          patch: patch.name,
          platform,
          file: site.path,
          kind: "unbound-identifier",
          detail: `no binding for [${unbound.join(",")}] at the replacement site`,
        })
      }
    }
    checkImportsAcrossSites(patchSites)
  }

  // Literal and regex patches never reach scope analysis, so they are counted
  // as unchecked rather than checked. Every matched file runs the import check.
  for (const patch of otherPatches) {
    let fragment: Fragment | undefined
    try {
      fragment = injectedFragment(patch)
    } catch (error) {
      findings.push({
        patch: patch.name,
        platform,
        file: "?",
        kind: "unanalysable",
        detail: (error as Error).message,
      })
      continue
    }
    if (!fragment) continue
    unchecked.push(patch.name)
    if (!fragment.code.includes("import")) continue
    const pattern = patch.locator_pattern ?? ""
    const regex = patch.locator_kind === "regex" ? new RegExp(pattern) : null
    for (const [path, text] of graph) {
      const hit = patch.locator_kind === "literal" ? text.includes(pattern) : Boolean(regex?.test(text))
      if (!hit) continue
      findings.push(...importFindings(path, patch, graph, root, exportMemo).map((f) => ({ ...f, platform })))
    }
  }

  return { checked, unchecked, findings }
}

function main(): number {
  const args = parseArgs(process.argv.slice(2))
  const patches = loadPatchEntriesFromDirectory(ROOT).filter((patch) => isActiveAt(patch, args.version))
  const platforms = args.platform ? [args.platform] : [...PLATFORMS]
  const findings: SymbolFinding[] = []
  const uncheckedNames: string[] = []
  let checked = 0
  for (const platform of platforms) {
    const result = checkPlatform(ROOT, args.version, platform, patches)
    checked += result.checked
    findings.push(...result.findings)
    uncheckedNames.push(...result.unchecked)
    Bun.gc(true)
  }

  const report: SymbolReport = { schema: 1, version: args.version, checked, findings }
  if (args.resultFile) {
    mkdirSync(dirname(args.resultFile), { recursive: true })
    writeFileSync(args.resultFile, `${JSON.stringify(report, null, 2)}\n`, { mode: 0o644 })
  }
  for (const finding of findings) {
    console.error(`[${finding.kind}] ${finding.platform} ${finding.patch} (${finding.file}): ${finding.detail}`)
  }
  const uncheckedNote =
    uncheckedNames.length > 0
      ? `; ${uncheckedNames.length} substring replacement(s) not scope-checked: ${[...new Set(uncheckedNames)].join(",")}`
      : ""
  console.error(
    `rendered symbols: ${checked} patch(es) checked on ${platforms.join(", ")}; ${findings.length} finding(s)${uncheckedNote}`,
  )
  return findings.length === 0 ? 0 : 1
}

if (import.meta.main) runCli(main)
