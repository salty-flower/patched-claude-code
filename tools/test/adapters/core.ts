// Adapter seam.
//
// A Layer-1 test asserts user-visible behavior and must not know a minified name
// or a chunk hash. A Layer-2 adapter owns the target-sensitive part: finding the
// native function, resolving its dependencies, and handing back something the
// test can drive.
//
// Nothing else lives here. An adapter that leaks a minified name into a Layer-1
// file defeats the boundary, and `check-adapters.ts` reports it.

import { join } from "node:path"
import { parseSync } from "oxc-parser"
import { patchApplies } from "../../lib/apply-patches"
import type { PatchEntry } from "../../lib/patch-files"
import { targetVersion } from "../../lib/target"
import { captureIdentifier } from "../helpers/patch-contract"
import type { GraphFileEntry } from "./graph-cache"

export const ROOT = process.env.PATCHED_CC_ROOT ?? join(import.meta.dir, "..", "..", "..")

export function adapterTargetVersion(): string {
  return process.env.TARGET_VERSION ?? targetVersion()
}

export type Platform = "darwin-arm64" | "linux-x64"
export const PLATFORMS: readonly Platform[] = ["darwin-arm64", "linux-x64"] as const

/** A binding the adapter could not resolve in the target bundle. */
export class AdapterResolutionError extends Error {
  readonly code:
    | "PATCH_MISSING"
    | "PATCH_AMBIGUOUS"
    | "OWNER_MISSING"
    | "OWNER_AMBIGUOUS"
    | "SYMBOL_MISSING"
    | "SYMBOL_AMBIGUOUS"
    | "LAYOUT_CHANGED"
  readonly feature: string
  readonly platform: Platform
  readonly role: string

  constructor(code: AdapterResolutionError["code"], feature: string, platform: Platform, role: string, detail: string) {
    super(`${feature} [${platform}] ${role}: ${code} — ${detail}`)
    this.name = "AdapterResolutionError"
    this.code = code
    this.feature = feature
    this.platform = platform
    this.role = role
  }
}

/** One resolved native binding, with enough provenance to explain a failure. */
export type Resolved<T> = {
  value: T
  file: string
  role: string
}

/**
 * What every adapter can answer without driving the bundle. `check-adapters.ts`
 * calls `features` and then `load` for each, so a bump produces one report
 * listing every broken role instead of a stack trace per test file.
 */
export type Adapter<T extends Record<string, Resolved<unknown>> = Record<string, Resolved<unknown>>> = {
  feature: string
  /** Platform selectors this adapter supports. */
  platforms: readonly Platform[]
  /** Load the bindings, or throw AdapterResolutionError naming the role. */
  load(platform: Platform): T
}

/** A patch entry the adapter expects to find exactly once for a platform. */
export function requirePatch(
  entries: PatchEntry[],
  applies: (entry: PatchEntry) => boolean,
  feature: string,
  platform: Platform,
  role: string,
): PatchEntry {
  const matches = entries.filter((entry) => entry.enabled && applies(entry) && ownsPlatform(entry, platform))
  const found = matches[0]
  if (matches.length === 0 || !found) {
    throw new AdapterResolutionError("PATCH_MISSING", feature, platform, role, "no active entry")
  }
  if (matches.length > 1) {
    throw new AdapterResolutionError(
      "PATCH_AMBIGUOUS",
      feature,
      platform,
      role,
      `${matches.length} active entries: ${matches.map((entry) => entry.name).join(", ")}`,
    )
  }
  return found
}

function ownsPlatform(entry: PatchEntry, platform: Platform): boolean {
  return !entry.platforms || entry.platforms.includes(platform)
}

/** Wrap a resolved value with the file and role it came from. */
export function resolved<T>(value: T, file: string, role: string): Resolved<T> {
  return { value, file, role }
}

/**
 * Assert that a minified name really exists in the file the adapter resolved.
 * Without this an adapter can name a stale symbol, load cleanly, and leave the
 * behavior test to fail later with a stack trace instead of a role.
 */
export function requireSymbol<T extends string | number>(
  value: T,
  text: string,
  feature: string,
  platform: Platform,
  role: string,
): T {
  if (typeof value === "number") return value
  // An identifier token (declaration, call, argument, property key, or export
  // name) bounded by non-identifier characters proves the symbol exists.
  const escaped = escapeRegExp(value)
  const patterns = [
    new RegExp(`function\\s*\\*?\\s*${escaped}\\(`),
    new RegExp(`(?:^|[^A-Za-z0-9_$.])${escaped}(?=$|[^A-Za-z0-9_$])`),
    new RegExp(`\\bas\\s+${escaped}(?=$|[^A-Za-z0-9_$])`),
  ]
  if (!patterns.some((pattern) => pattern.test(text))) {
    throw new AdapterResolutionError(
      "SYMBOL_MISSING",
      feature,
      platform,
      role,
      `no declaration or reference for ${value}`,
    )
  }
  return value
}

const moduleExportCache = new Map<string, Set<string>>()

function collectBindingPatternNames(pattern: unknown, out: Set<string>): void {
  if (!pattern || typeof pattern !== "object") return
  const node = pattern as Record<string, unknown>
  switch (node.type) {
    case "Identifier":
      if (typeof node.name === "string") out.add(node.name)
      break
    case "AssignmentPattern":
      collectBindingPatternNames(node.left, out)
      break
    case "RestElement":
      collectBindingPatternNames(node.argument, out)
      break
    case "ArrayPattern":
      if (Array.isArray(node.elements)) {
        for (const element of node.elements) collectBindingPatternNames(element, out)
      }
      break
    case "ObjectPattern":
      if (Array.isArray(node.properties)) {
        for (const prop of node.properties) {
          if (!prop || typeof prop !== "object") continue
          const p = prop as Record<string, unknown>
          if (p.type === "RestElement") {
            collectBindingPatternNames(p.argument, out)
          } else {
            collectBindingPatternNames(p.value, out)
          }
        }
      }
      break
  }
}

function exportedIdentifierName(node: unknown): string | null {
  if (!node || typeof node !== "object") return null
  const record = node as { type?: string; name?: string; value?: unknown }
  if (record.type === "Identifier" && typeof record.name === "string") return record.name
  if ((record.type === "Literal" || record.type === "StringLiteral") && typeof record.value === "string") {
    return record.value
  }
  return null
}

/**
 * Extract the runtime ES module export names declared by `source` via AST.
 * Unlike `requireSymbol`, local declarations, object keys, and `local` sides of
 * renamed `export { local as exported }` specifiers never count.
 */
export function moduleExports(
  source: string,
  feature: string,
  platform: Platform,
  role: string,
  filename = "native.js",
): Set<string> {
  const cached = moduleExportCache.get(source)
  if (cached) return cached
  const parsed = parseSync(filename, source, { lang: "js", sourceType: "module" })
  if (parsed.errors.length > 0) {
    throw new AdapterResolutionError(
      "LAYOUT_CHANGED",
      feature,
      platform,
      role,
      `parse failed: ${parsed.errors[0]?.message ?? "unknown"}`,
    )
  }
  const names = new Set<string>()
  for (const statement of parsed.program.body as unknown as Array<Record<string, unknown>>) {
    if (statement.type === "ExportDefaultDeclaration") {
      names.add("default")
      continue
    }
    if (statement.type === "ExportAllDeclaration") {
      const exported = exportedIdentifierName(statement.exported)
      if (exported) names.add(exported)
      continue
    }
    if (statement.type !== "ExportNamedDeclaration") continue
    const declaration = statement.declaration as Record<string, unknown> | null | undefined
    if (declaration) {
      if (declaration.type === "VariableDeclaration" && Array.isArray(declaration.declarations)) {
        for (const declarator of declaration.declarations) {
          if (declarator && typeof declarator === "object") {
            collectBindingPatternNames((declarator as Record<string, unknown>).id, names)
          }
        }
      } else {
        const id = declaration.id as { type?: string; name?: string } | null | undefined
        if (id?.type === "Identifier" && typeof id.name === "string") names.add(id.name)
      }
    }
    const specifiers = Array.isArray(statement.specifiers)
      ? (statement.specifiers as Array<Record<string, unknown>>)
      : []
    for (const specifier of specifiers) {
      const exported = exportedIdentifierName(specifier.exported)
      if (exported) names.add(exported)
    }
  }
  if (moduleExportCache.size >= 64) moduleExportCache.clear()
  moduleExportCache.set(source, names)
  return names
}

/** Assert that `source` genuinely exports `name` as an ES module export. */
export function requireExport<T extends string>(
  name: T,
  source: string,
  feature: string,
  platform: Platform,
  role: string,
  filename = "native.js",
): T {
  const exported = moduleExports(source, feature, platform, role, filename)
  if (!exported.has(name)) {
    throw new AdapterResolutionError("SYMBOL_MISSING", feature, platform, role, `module does not export ${name}`)
  }
  return name
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

/** Select the one active patch matching `prefix` for `(version, platform)`. */
export function requireActivePatch(
  entries: PatchEntry[],
  version: string,
  feature: string,
  platform: Platform,
  prefix: string,
  role: string = prefix,
): PatchEntry {
  return requirePatch(
    entries,
    (entry) => entry.name.startsWith(prefix) && patchApplies(entry, version),
    feature,
    platform,
    role,
  )
}

/** Wrap `captureIdentifier` so missing or ambiguous bindings name `(feature, platform, role)`. */
export function requireCapture(
  source: string,
  feature: string,
  platform: Platform,
  role: string,
  pattern: RegExp,
  code: AdapterResolutionError["code"] = "SYMBOL_MISSING",
): string {
  try {
    return captureIdentifier(source, role, pattern)
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error)
    throw new AdapterResolutionError(code, feature, platform, role, detail)
  }
}

/** Capture regex groups from `source` or throw `AdapterResolutionError`. */
export function requireMatchGroups(
  source: string,
  feature: string,
  platform: Platform,
  role: string,
  pattern: RegExp,
  code: AdapterResolutionError["code"] = "LAYOUT_CHANGED",
): string[] {
  const match = source.match(pattern)
  if (!match) {
    throw new AdapterResolutionError(code, feature, platform, role, `pattern ${pattern} did not match`)
  }
  return match.slice(1)
}

/** Locate the unique file containing every anchor string. */
export function requireAnchorFile(
  files: ReadonlyArray<GraphFileEntry>,
  anchors: string[],
  feature: string,
  platform: Platform,
  role: string,
): GraphFileEntry {
  if (anchors.length === 0) {
    throw new AdapterResolutionError("OWNER_MISSING", feature, platform, role, "no anchors given")
  }
  const matches = files.filter((file) => anchors.every((anchor) => file.text.includes(anchor)))
  const found = matches[0]
  if (matches.length === 0 || !found) {
    throw new AdapterResolutionError(
      "OWNER_MISSING",
      feature,
      platform,
      role,
      `no file contains [${anchors.join(", ")}]`,
    )
  }
  if (matches.length > 1) {
    throw new AdapterResolutionError(
      "OWNER_AMBIGUOUS",
      feature,
      platform,
      role,
      `${matches.length} files contain [${anchors.join(", ")}]: ${matches.map((f) => f.path).join(", ")}`,
    )
  }
  return found
}

/** Locate the unique file matching every pattern. */
export function requireMatchingFile(
  files: ReadonlyArray<GraphFileEntry>,
  patterns: RegExp[],
  feature: string,
  platform: Platform,
  role: string,
): GraphFileEntry {
  if (patterns.length === 0) {
    throw new AdapterResolutionError("OWNER_MISSING", feature, platform, role, "no patterns given")
  }
  const matches = files.filter((file) => patterns.every((pattern) => pattern.test(file.text)))
  const found = matches[0]
  if (matches.length === 0 || !found) {
    throw new AdapterResolutionError(
      "OWNER_MISSING",
      feature,
      platform,
      role,
      `no file matches [${patterns.map((p) => p.source).join(", ")}]`,
    )
  }
  if (matches.length > 1) {
    throw new AdapterResolutionError(
      "OWNER_AMBIGUOUS",
      feature,
      platform,
      role,
      `${matches.length} files match [${patterns.map((p) => p.source).join(", ")}]: ${matches.map((f) => f.path).join(", ")}`,
    )
  }
  return found
}

export type ParsedAstNode = { type: string; start: number; end: number; [key: string]: unknown }

/** Parse a module and collect every AST node with source spans. */
export function parseModuleNodes(
  source: string,
  feature: string,
  platform: Platform,
  role: string,
  filename = "native.js",
): ParsedAstNode[] {
  const parsed = parseSync(filename, source, { lang: "js", sourceType: "module" })
  if (parsed.errors.length > 0) {
    throw new AdapterResolutionError(
      "LAYOUT_CHANGED",
      feature,
      platform,
      role,
      `parse failed: ${parsed.errors[0]?.message ?? "unknown"}`,
    )
  }
  const collected: ParsedAstNode[] = []
  const visit = (value: unknown): void => {
    if (!value || typeof value !== "object") return
    if (Array.isArray(value)) {
      for (const item of value) visit(item)
      return
    }
    const node = value as ParsedAstNode
    if (typeof node.type === "string" && typeof node.start === "number" && typeof node.end === "number") {
      collected.push(node)
    }
    for (const child of Object.values(value)) {
      if (child && typeof child === "object") visit(child)
    }
  }
  visit(parsed.program)
  return collected
}

/** Extract the unique AST node of `type` satisfying `predicate`. */
export function requireUniqueAstNode(
  source: string,
  nodes: ReadonlyArray<ParsedAstNode>,
  type: string,
  predicate: (text: string, node: ParsedAstNode) => boolean,
  feature: string,
  platform: Platform,
  role: string,
): { node: ParsedAstNode; text: string } {
  const matches = nodes.filter((node) => node.type === type && predicate(source.slice(node.start, node.end), node))
  const node = matches[0]
  if (matches.length === 0 || !node) {
    throw new AdapterResolutionError("SYMBOL_MISSING", feature, platform, role, `no matching ${type} node`)
  }
  if (matches.length > 1) {
    throw new AdapterResolutionError(
      "SYMBOL_AMBIGUOUS",
      feature,
      platform,
      role,
      `expected 1 matching ${type} node, found ${matches.length}`,
    )
  }
  return { node, text: source.slice(node.start, node.end) }
}

/** Extract the unique FunctionDeclaration named `name` from `nodes`. */
export function requireFunctionDeclaration(
  source: string,
  nodes: ReadonlyArray<ParsedAstNode>,
  name: string,
  feature: string,
  platform: Platform,
  role: string,
): string {
  return requireUniqueAstNode(
    source,
    nodes,
    "FunctionDeclaration",
    (_text, node) => {
      const id = node.id as { name?: string } | undefined
      return id?.name === name
    },
    feature,
    platform,
    role,
  ).text
}
