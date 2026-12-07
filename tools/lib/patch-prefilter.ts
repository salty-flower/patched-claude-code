// Sound file-level prefilters for patch locators.
//
// Parsing every chunk of a ~3,700-file (~86 MB) graph into a full Babel AST
// costs tens of seconds and >12 GB RSS per platform. These helpers derive
// necessary conditions from a patch locator so non-matching files can be
// skipped before Babel parsing without ever dropping a genuine AST match.
//
// Raw node-slice predicates (`source`, `string`, `strings`, `source_regex`) are
// checked against raw file bytes, while AST-decoded value predicates
// (`string_literal`, `direct_string_literal`, identifier/property names, and
// `FunctionDeclaration` names) are checked after decoding JS escape sequences
// (`\xHH`, `\uHHHH`, `\u{H+}`, legacy octal, line continuations, and identity
// escapes).

import type { AstMatch } from "./ast-transform-patches"
import type { PatchEntry } from "./patch-files"

export type PrefilterFileEntry = { path: string; text: string }

const PLAIN_IDENTIFIER = /^[A-Za-z_$][\w$]*$/
const JS_ESCAPE_SEQUENCE =
  /\\(?:x([0-9a-fA-F]{2})|u\{([0-9a-fA-F]+)\}|u([0-9a-fA-F]{4})|([0-3][0-7]{0,2}|[4-7][0-7]?)|(\r\n|[\r\n\u2028\u2029])|([\s\S]))/g

const SINGLE_CHAR_ESCAPES: Record<string, string> = {
  n: "\n",
  r: "\r",
  t: "\t",
  b: "\b",
  f: "\f",
  v: "\v",
}

// Linear, non-backtracking JS whitespace + comment pattern for FunctionDeclaration headers.
const WS_OR_COMMENT = "(?:\\s|\\/\\*[^*]*\\*+(?:[^/*][^*]*\\*+)*\\/|\\/\\/[^\\r\\n\\u2028\\u2029]*)*"

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

/**
 * Decode JavaScript string and identifier escape sequences left-to-right so
 * Babel-decoded `StringLiteral.value` and `Identifier.name` predicates remain
 * sound even when the target source uses `\xHH`, `\uHHHH`, `\u{...}`, octal,
 * line-continuation, or identity escapes.
 */
export function decodeJsEscapes(text: string): string {
  if (!text.includes("\\")) return text
  return text.replace(
    JS_ESCAPE_SEQUENCE,
    (
      match,
      hex: string | undefined,
      unicodeCodePoint: string | undefined,
      unicodeUnit: string | undefined,
      octal: string | undefined,
      lineContinuation: string | undefined,
      other: string | undefined,
    ) => {
      if (hex !== undefined) return String.fromCharCode(Number.parseInt(hex, 16))
      if (unicodeCodePoint !== undefined) {
        const cp = Number.parseInt(unicodeCodePoint, 16)
        return cp <= 0x10ffff ? String.fromCodePoint(cp) : match
      }
      if (unicodeUnit !== undefined) return String.fromCharCode(Number.parseInt(unicodeUnit, 16))
      if (octal !== undefined) return String.fromCharCode(Number.parseInt(octal, 8))
      if (lineContinuation !== undefined) return ""
      if (other !== undefined) return SINGLE_CHAR_ESCAPES[other] ?? other
      return match
    },
  )
}

/**
 * Conjunctive substrings that MUST appear verbatim in the raw source slice of a
 * matched node (`match.source`, `match.string`, `match.strings`).
 */
export function rawAstMatchTokens(match: AstMatch): string[] {
  const tokens: string[] = []
  if (typeof match.source === "string" && match.source.length > 0) tokens.push(match.source)
  if (typeof match.string === "string" && match.string.length > 0) tokens.push(match.string)
  if (Array.isArray(match.strings)) {
    for (const s of match.strings) {
      if (typeof s === "string" && s.length > 0) tokens.push(s)
    }
  }
  return tokens
}

/**
 * Conjunctive substrings compared against Babel-decoded AST values
 * (`StringLiteral.value` or `Identifier.name`) that MUST appear in
 * `decodeJsEscapes(text)`.
 */
export function decodedAstMatchTokens(match: AstMatch): string[] {
  const tokens: string[] = []
  for (const field of [
    match.function_name,
    match.method_name,
    match.callee_property,
    match.object_property,
    match.object_property_direct,
    match.member_property,
    match.string_literal,
    match.direct_string_literal,
  ]) {
    if (typeof field === "string" && field.length > 0) tokens.push(field)
  }
  return tokens
}

/**
 * Raw-source tokens guaranteed to appear verbatim in `text` without decoding
 * escape sequences. Decoded-value fields (`string_literal`, `Identifier` names)
 * belong to `decodedAstMatchTokens` and must never be checked against raw bytes.
 */
export function safeAstMatchTokens(match: AstMatch): string[] {
  return rawAstMatchTokens(match)
}

/**
 * Turn an anchored node-level `source_regex` into a sound file-level prefilter
 * regex by stripping leading `^` and unescaped trailing `$` (only when there is
 * no top-level alternation `|` or negative lookaround that could depend on node
 * boundaries). Returns null when the regex cannot be safely unanchored.
 */
export function unanchorSourceRegex(sourceRegex: string): RegExp | null {
  let depth = 0
  let inClass = false
  for (let i = 0; i < sourceRegex.length; i++) {
    const ch = sourceRegex[i] ?? ""
    if (ch === "\\") {
      i++
      continue
    }
    if (inClass) {
      if (ch === "]") inClass = false
      continue
    }
    if (ch === "[") {
      inClass = true
      continue
    }
    if (ch === "(") {
      // Negative lookaheads/lookbehinds could behave differently on a larger string.
      if (sourceRegex.slice(i, i + 3) === "(?!" || sourceRegex.slice(i, i + 4) === "(?<!") return null
      depth++
      continue
    }
    if (ch === ")") {
      depth--
      continue
    }
    if (ch === "|" && depth === 0) return null
    if (ch === "^" && i > 0) return null
    if (ch === "$" && i < sourceRegex.length - 1) return null
  }
  let stripped = sourceRegex.startsWith("^") ? sourceRegex.slice(1) : sourceRegex
  if (stripped.endsWith("$")) {
    let backslashes = 0
    for (let i = stripped.length - 2; i >= 0 && stripped[i] === "\\"; i--) backslashes++
    if (backslashes % 2 === 0) stripped = stripped.slice(0, -1)
  }
  if (!stripped) return null
  try {
    return new RegExp(stripped)
  } catch {
    return null
  }
}

const unanchoredRegexCache = new Map<string, RegExp | null>()
const functionDeclRegexCache = new Map<string, RegExp>()

function cachedUnanchoredRegex(sourceRegex: string): RegExp | null {
  if (!unanchoredRegexCache.has(sourceRegex)) {
    unanchoredRegexCache.set(sourceRegex, unanchorSourceRegex(sourceRegex))
  }
  return unanchoredRegexCache.get(sourceRegex) ?? null
}

function cachedFunctionDeclRegex(name: string): RegExp {
  let cached = functionDeclRegexCache.get(name)
  if (!cached) {
    cached = new RegExp(`\\bfunction${WS_OR_COMMENT}(?:\\*${WS_OR_COMMENT})?${escapeRegExp(name)}${WS_OR_COMMENT}\\(`)
    functionDeclRegexCache.set(name, cached)
  }
  return cached
}

/**
 * Return false only when `text` provably cannot match `patch`'s locator.
 * Pass precomputed `decodedText = decodeJsEscapes(text)` when testing multiple
 * patches against the same file so escape decoding runs at most once per file.
 */
export function fileMatchesPatchPrefilter(text: string, patch: PatchEntry, decodedText?: string): boolean {
  if (patch.locator_kind === "literal") {
    return typeof patch.locator_pattern === "string" && patch.locator_pattern.length > 0
      ? text.includes(patch.locator_pattern)
      : true
  }
  if (patch.locator_kind === "regex") {
    return typeof patch.locator_pattern === "string" && patch.locator_pattern.length > 0
      ? new RegExp(patch.locator_pattern).test(text)
      : true
  }
  if (patch.locator_kind === "ast_transform" && patch.ast) {
    const match = patch.ast.match
    const rawTokens = rawAstMatchTokens(match)
    const decodedTokens = decodedAstMatchTokens(match)
    const sourceRegex = typeof match.source_regex === "string" ? cachedUnanchoredRegex(match.source_regex) : null
    if (rawTokens.length === 0 && decodedTokens.length === 0 && !sourceRegex) return true
    if (!rawTokens.every((token) => text.includes(token))) return false
    if (sourceRegex && !sourceRegex.test(text)) return false
    if (decodedTokens.length > 0) {
      const decoded = decodedText ?? decodeJsEscapes(text)
      if (!decodedTokens.every((token) => decoded.includes(token))) return false
      if (match.node === "FunctionDeclaration" && match.function_name && PLAIN_IDENTIFIER.test(match.function_name)) {
        if (!cachedFunctionDeclRegex(match.function_name).test(decoded)) return false
      }
    }
    return true
  }
  return true
}

/**
 * Filter `patches` down to those whose prefilter matches `text`, decoding JS
 * escape sequences in `text` at most once.
 */
export function matchingPatchesForFile<T extends PatchEntry>(text: string, patches: ReadonlyArray<T>): T[] {
  if (patches.length === 0) return []
  let decoded: string | undefined
  const matched: T[] = []
  for (const patch of patches) {
    if (
      decoded === undefined &&
      patch.locator_kind === "ast_transform" &&
      patch.ast &&
      decodedAstMatchTokens(patch.ast.match).length > 0
    ) {
      decoded = decodeJsEscapes(text)
    }
    if (fileMatchesPatchPrefilter(text, patch, decoded)) {
      matched.push(patch)
    }
  }
  return matched
}

/**
 * Sound superset of graph files that can match any patch in `patches`.
 * Any patch with no safe pre-filter triggers a full-graph fallback.
 */
export function candidateFilesForPatches<T extends PrefilterFileEntry>(
  files: ReadonlyArray<T>,
  patches: ReadonlyArray<PatchEntry>,
): T[] {
  if (patches.length === 0) return []
  const candidates: T[] = []
  for (const file of files) {
    let decoded: string | undefined
    const hit = patches.some((patch) => {
      if (
        decoded === undefined &&
        patch.locator_kind === "ast_transform" &&
        patch.ast &&
        decodedAstMatchTokens(patch.ast.match).length > 0
      ) {
        decoded = decodeJsEscapes(file.text)
      }
      return fileMatchesPatchPrefilter(file.text, patch, decoded)
    })
    if (hit) candidates.push(file)
  }
  return candidates
}
