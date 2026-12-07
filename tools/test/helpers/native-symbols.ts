// Locate native symbols in a staged graph without naming a chunk file.
//
// A test that hardcodes `chunk-0sar3p2s.js` breaks on every bump for a reason
// that has nothing to do with what it checks. The chunk hash is an artifact of
// the build, not a fact about behavior. These helpers find the file that
// contains a semantic anchor instead.
//
// Anchors are literals the repo controls or upstream strings that carry meaning:
// a UI string, a protocol key, a setting name. A minified identifier is never an
// anchor; it is what these helpers are for finding.

import { existsSync, readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { prepareAstTransformPatches } from "../../lib/ast-transform-patches"
import type { PatchEntry } from "../../lib/patch-files"

export type GraphFile = { path: string; name: string; text: string }

/** Every JavaScript file in one staged platform graph, read once. */
export function readGraph(graphDir: string): GraphFile[] {
  if (!existsSync(graphDir)) throw new Error(`graph directory missing: ${graphDir}`)
  return readdirSync(graphDir)
    .filter((name) => name.endsWith(".js"))
    .map((name) => ({ path: join(graphDir, name), name, text: readFileSync(join(graphDir, name), "utf8") }))
}

/**
 * The one graph file that contains every anchor. Throws when zero or more than
 * one file qualifies, so a locator that stops being unique fails loudly instead
 * of silently picking a neighbour.
 */
export function fileWithAnchors(files: GraphFile[], anchors: string[], role: string): GraphFile {
  if (anchors.length === 0) throw new Error(`${role}: no anchors given`)
  const matches = files.filter((file) => anchors.every((anchor) => file.text.includes(anchor)))
  if (matches.length !== 1) {
    throw new Error(
      `${role}: expected one file containing [${anchors.join(", ")}], found ${matches.length}` +
        (matches.length > 0 ? ` (${matches.map((file) => file.name).join(", ")})` : ""),
    )
  }
  return matches[0]!
}

/**
 * The one graph file whose text matches every pattern. Use when the anchor is a
 * shape rather than a literal, such as a function signature.
 */
export function fileMatching(files: GraphFile[], patterns: RegExp[], role: string): GraphFile {
  if (patterns.length === 0) throw new Error(`${role}: no patterns given`)
  const matches = files.filter((file) => patterns.every((pattern) => pattern.test(file.text)))
  if (matches.length !== 1) {
    throw new Error(
      `${role}: expected one file matching [${patterns.map((p) => p.source).join(", ")}], found ${matches.length}`,
    )
  }
  return matches[0]!
}

/**
 * A named function's source, found by name. Fails when the name is absent or
 * appears more than once, so a rename or a duplicated declaration is reported.
 */
export function functionSource(text: string, name: string): string {
  const pattern = new RegExp(`function ${escapeRegExp(name)}\\(`)
  const matches = [...text.matchAll(new RegExp(pattern.source, "g"))]
  if (matches.length !== 1) {
    throw new Error(`expected one declaration of ${name}, found ${matches.length}`)
  }
  const start = matches[0]!.index!
  const next = text.indexOf("function ", start + 1)
  return text.slice(start, next === -1 ? undefined : next)
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

/**
 * The graph file a patch lands in, found by running its own locator. This is how
 * a test names the owner without hardcoding a chunk hash: the patch already says
 * where it applies, so asking it is the only source that stays true across
 * bumps.
 */
export function patchOwnerFile(files: GraphFile[], patch: PatchEntry): GraphFile {
  if (patch.locator_kind !== "ast_transform" || !patch.ast || !patch.transform) {
    throw new Error(`${patch.name}: owner lookup needs an ast_transform patch`)
  }
  // Every conjunctive literal in the match must appear in the file, so a file
  // missing one cannot own the patch. Parsing the whole graph instead would take
  // thirty seconds on a 2.1.332 platform.
  const literals = [
    patch.ast.match.string_literal,
    patch.ast.match.direct_string_literal,
    patch.ast.match.source,
    patch.ast.match.string,
    ...(patch.ast.match.strings ?? []),
  ].filter((value): value is string => typeof value === "string" && value.length > 0)
  const candidates = literals.length === 0
    ? files
    : files.filter((file) => literals.every((literal) => file.text.includes(literal)))
  const matches = candidates.filter((file) => {
    const result = prepareAstTransformPatches(
      file.text,
      [{ name: patch.name, expectedMatches: undefined, ast: patch.ast!, transform: patch.transform! }],
      { collectMatches: true, independent: true },
    ).results[0]
    return Boolean(result?.ok && result.matches > 0)
  })
  if (matches.length !== 1) {
    throw new Error(
      `${patch.name}: expected one owner file, found ${matches.length}` +
        (matches.length > 0 ? ` (${matches.map((file) => file.name).join(", ")})` : ""),
    )
  }
  return matches[0]!
}
