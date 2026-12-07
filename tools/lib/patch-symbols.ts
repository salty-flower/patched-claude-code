import { parse } from "@babel/parser"
import traverse from "@babel/traverse"
import { satisfies, valid } from "semver"
import type { PatchEntry } from "./patch-files"

// Static symbol analysis for injected patch code.
//
// `just verify` proves a transform locator still matches. It cannot prove the
// code the transform injects still means what its author meant: a snippet that
// reads a bare minified name keeps matching and keeps compiling after upstream
// rebinds that name, then silently does nothing.
//
// This module answers one question: which identifiers does an injected fragment
// reference without declaring them? Callers decide what to do with the answer.

// `__expr__` stands in for the expression a `wrap_expression` template wraps;
// the placeholder is ours, so the template itself references no upstream name.
// `__pcc*` is the workflow-history runtime namespace this repo emits.
const REPO_OWNED = /^(?:__acc_\w+|__pcc\w*|patched[A-Z]\w*|_acc_\w+|__capture_\w+|__expr__)$/

// Language keywords and JS/Web globals. Babel does not report noncomputed
// property names as references, so ordinary member names do not belong here.
const ALLOWED_NAMES = new Set([
  // keywords and operators
  "true",
  "false",
  "null",
  "undefined",
  "this",
  "arguments",
  "typeof",
  "instanceof",
  "void",
  "new",
  "delete",
  "in",
  "of",
  "return",
  "if",
  "else",
  "for",
  "while",
  "do",
  "try",
  "catch",
  "finally",
  "throw",
  "switch",
  "case",
  "default",
  "break",
  "continue",
  "let",
  "const",
  "var",
  "function",
  "class",
  "extends",
  "super",
  "yield",
  "await",
  "async",
  "static",
  "get",
  "set",
  "import",
  "export",
  "from",
  "as",
  // global objects and functions
  "globalThis",
  "process",
  "console",
  "window",
  "document",
  "global",
  "module",
  "require",
  "exports",
  "String",
  "Number",
  "Boolean",
  "Object",
  "Array",
  "Math",
  "JSON",
  "Symbol",
  "Promise",
  "Map",
  "Set",
  "WeakMap",
  "WeakSet",
  "Date",
  "RegExp",
  "Error",
  "TypeError",
  "RangeError",
  "SyntaxError",
  "ReferenceError",
  "URIError",
  "EvalError",
  "AggregateError",
  "Function",
  "Proxy",
  "Reflect",
  "BigInt",
  "Intl",
  "URL",
  "URLSearchParams",
  "TextEncoder",
  "TextDecoder",
  "Buffer",
  "ArrayBuffer",
  "Uint8Array",
  "Infinity",
  "NaN",
  "performance",
  "WeakRef",
  "FinalizationRegistry",
  "setTimeout",
  "clearTimeout",
  "setInterval",
  "clearInterval",
  "queueMicrotask",
  "structuredClone",
  "encodeURIComponent",
  "decodeURIComponent",
  "isNaN",
  "isFinite",
  "parseInt",
  "parseFloat",
  "fetch",
  "AbortController",
  "AbortSignal",
  "crypto",
])

export function isActiveAt(patch: PatchEntry, version: string): boolean {
  if (!patch.enabled) return false
  const range = patch.applies_to ?? patch.target_version
  return valid(range) ? range === version : satisfies(version, range)
}

/** The JavaScript an operation injects and the syntactic shape it uses. */
export type Fragment = {
  code: string
  shape: "statements" | "expression" | "objectMember"
  regexSourceGroups?: string[]
  literalImportBindings?: string[]
  // `substring` fragments replace text in place. Their names may come from the
  // surrounding target context, which a standalone parse cannot see, so only
  // self-declared names are trustworthy there. `capture` fragments go through
  // %%CAPTURE%% and are resolved against the matched node instead.
  kind?: "capture" | "substring"
  // True when the op substitutes `$n` regex backreferences into `code`. Only
  // then can a `$`-containing token be a parse artifact rather than a real
  // identifier.
  splicesRegexCaptures?: boolean
}

export function injectedFragment(patch: PatchEntry): Fragment | undefined {
  if (patch.locator_kind !== "ast_transform") {
    if (patch.replacement === undefined || patch.locator_pattern === undefined) return undefined
    if (patch.locator_kind === "literal") {
      const imports = literalImportIdentifiers(patch.replacement)
      rejectBackreferences(imports.masked)
      return { code: patch.replacement, shape: "statements", literalImportBindings: imports.bindings }
    }
    rejectBackreferences(patch.replacement)
    return { code: patch.replacement, shape: "statements" }
  }

  const transform = patch.transform as
    | { op?: string; code?: string; value?: string; body?: string; arg?: string; template?: string; find?: string }
    | undefined
  if (!transform?.op) return undefined
  const statements = transform.code ?? transform.body
  switch (transform.op) {
    case "prepend_function_body":
    case "insert_before_node":
    case "insert_after_node":
    case "replace_function_body":
      return statements === undefined ? undefined : { code: statements, shape: "statements" }
    case "append_object_property":
      return statements === undefined ? undefined : { code: statements, shape: "objectMember" }
    case "replace_node":
    case "set_object_property":
    case "set_call_arg":
    case "append_call_arg":
    case "wrap_expression": {
      // These replace a node or an argument in place. A name in the replacement
      // can refer to whatever the surrounding target scope already binds, which
      // a standalone parse cannot see, so they share the substring limitation.
      const expression = transform.value ?? transform.arg ?? transform.template
      return expression === undefined ? undefined : { code: expression, shape: "expression", kind: "substring" }
    }
    case "replace_substring":
      return transform.value === undefined
        ? undefined
        : { code: transform.value, shape: "statements", kind: "substring" }
    case "replace_substring_regex": {
      if (transform.value === undefined) return undefined
      const references = replacementBackreferences(transform.value)
      const unsupported = references.filter((reference) => !/^\$[1-9]\d?$/.test(reference))
      if (unsupported.length > 0) {
        throw new Error(`replacement contains forbidden backreference(s): ${unsupported.join(",")}`)
      }
      // These groups retain upstream source, including any minified bindings.
      // They require the same target bounds as directly named upstream locals;
      // they never gain the identifier-capture exemption.
      return {
        code: transform.value,
        shape: "statements",
        kind: "substring",
        regexSourceGroups: references,
        splicesRegexCaptures: true,
      }
    }
    default:
      return undefined
  }
}

function rejectBackreferences(code: string): void {
  const backreferences = replacementBackreferences(code)
  if (backreferences.length > 0) {
    throw new Error(`replacement contains forbidden backreference(s): ${[...new Set(backreferences)].join(",")}`)
  }
}

function replacementBackreferences(code: string): string[] {
  return [...new Set([...code.matchAll(/\$(?:&|`|'|\d{1,2})/g)].map((match) => match[0]))]
}

function literalImportIdentifiers(code: string): { masked: string; bindings: string[] } {
  let ast: ReturnType<typeof parse>
  try {
    ast = parse(code, { sourceType: "module", errorRecovery: false })
  } catch {
    return { masked: code, bindings: [] }
  }
  const masked = code.split("")
  const bindings = new Set<string>()
  for (const statement of ast.program.body) {
    if (statement.type !== "ImportDeclaration") continue
    for (const specifier of statement.specifiers) {
      if (specifier.type !== "ImportSpecifier") continue
      for (const identifier of [specifier.imported, specifier.local]) {
        if (identifier.type !== "Identifier" || replacementBackreferences(identifier.name).length === 0) continue
        if (identifier.start == null || identifier.end == null) continue
        bindings.add(identifier.name)
        masked.fill(" ", identifier.start, identifier.end)
      }
    }
  }
  // Literal application uses split/join and cannot expand $n. Only parsed named
  // import identifier spans qualify; matching bytes elsewhere still fail.
  return { masked: masked.join(""), bindings: [...bindings] }
}

export function requiresTargetBounds(fragment: Fragment, external: string[]): boolean {
  return (
    external.length > 0 ||
    (fragment.regexSourceGroups?.length ?? 0) > 0 ||
    (fragment.literalImportBindings?.length ?? 0) > 0
  )
}

export type WriteTargetIdentifier = {
  name: string
  start: number | null
  end: number | null
}

/**
 * Collect variable identifiers mutated by an assignment LHS, destructuring
 * pattern, update expression, or for-in/for-of loop target. Member writes
 * (`obj.prop = 1`) are intentionally excluded here because `obj` and any
 * computed property expression are already visited as `ReferencedIdentifier`.
 */
export function collectWriteTargetIdentifiers(
  node: unknown,
  out: WriteTargetIdentifier[] = [],
): WriteTargetIdentifier[] {
  if (!node || typeof node !== "object") return out
  const record = node as Record<string, unknown>
  switch (record.type) {
    case "Identifier":
      if (typeof record.name === "string") {
        out.push({
          name: record.name,
          start: typeof record.start === "number" ? record.start : null,
          end: typeof record.end === "number" ? record.end : null,
        })
      }
      break
    case "AssignmentPattern":
      collectWriteTargetIdentifiers(record.left, out)
      break
    case "RestElement":
      collectWriteTargetIdentifiers(record.argument, out)
      break
    case "ArrayPattern":
      if (Array.isArray(record.elements)) {
        for (const element of record.elements) collectWriteTargetIdentifiers(element, out)
      }
      break
    case "ObjectPattern":
      if (Array.isArray(record.properties)) {
        for (const property of record.properties) {
          if (!property || typeof property !== "object") continue
          const item = property as Record<string, unknown>
          if (item.type === "RestElement") {
            collectWriteTargetIdentifiers(item.argument, out)
          } else if (item.type === "ObjectProperty") {
            collectWriteTargetIdentifiers(item.value, out)
          }
        }
      }
      break
    case "ParenthesizedExpression":
    case "TSAsExpression":
    case "TSTypeAssertion":
    case "TSNonNullExpression":
      collectWriteTargetIdentifiers(record.expression, out)
      break
  }
  return out
}

/**
 * Identifiers the snippet references or mutates without defining. Capture
 * placeholders are substituted with a legal identifier first so the parse
 * cannot fail on the `%%` delimiters.
 *
 * `splicesRegexCaptures` says whether the caller's op substitutes `$n`
 * backreferences into this code. Only then can a `$`-containing name be a
 * parse artifact rather than a real identifier: a plain body replacement may
 * legitimately reference `review$1`.
 */
export function externalIdentifiers(
  code: string,
  shape: Fragment["shape"] = "statements",
  splicesRegexCaptures = false,
): string[] {
  const substituted = code
    .replace(/%%CAPTURE:(\w+)%%/g, "__capture_$1")
    // `wrap_expression` templates carry a placeholder for the expression they
    // wrap, which is not valid JS on its own.
    .replace(/%%EXPR%%/g, "__expr__")
  // An injected fragment is not a program. Try the shapes the op implies first,
  // then fall back to the others: ops are loosely typed (a `replace_node` value
  // may be a statement), and the raw parse stays first so a genuinely malformed
  // snippet reports its own error rather than a wrapper's.
  const statements = [
    (body: string) => body,
    (body: string) => `async function __probe(){${body}}`,
    (body: string) => `function __probe(){${body}}`,
    (body: string) => `class __Probe{#t;async __probe(){${body}}}`,
  ]
  const expressions = [
    (body: string) => body,
    (body: string) => `(${body})`,
    (body: string) => `void (${body})`,
    (body: string) => `class __Probe{#t;__probe(){return (${body})}}`,
  ]
  const objectMembers = [(b: string) => `({${b}})`, (b: string) => `({${b}}) && 0`]
  const byShape: Record<Fragment["shape"], Array<(body: string) => string>> = {
    statements: [...statements, ...objectMembers, ...expressions],
    expression: [...expressions, ...statements, ...objectMembers],
    objectMember: [...objectMembers, ...statements, ...expressions],
  }
  let ast: ReturnType<typeof parse> | undefined
  let firstError = ""
  for (const wrap of byShape[shape]) {
    try {
      ast = parse(wrap(substituted), { sourceType: "module", errorRecovery: false })
      break
    } catch (error) {
      if (!firstError) firstError = (error as Error).message
    }
  }
  if (!ast) throw new Error(`injected transform code does not parse: ${firstError}`)

  const references = new Set<string>()
  traverse(ast, {
    ReferencedIdentifier(path) {
      const name = path.node.name
      if (!path.scope.hasBinding(name, true)) references.add(name)
    },
    AssignmentExpression(path) {
      for (const target of collectWriteTargetIdentifiers(path.node.left)) {
        if (!path.scope.hasBinding(target.name, true)) references.add(target.name)
      }
    },
    UpdateExpression(path) {
      for (const target of collectWriteTargetIdentifiers(path.node.argument)) {
        if (!path.scope.hasBinding(target.name, true)) references.add(target.name)
      }
    },
    ForInStatement(path) {
      if (path.node.left.type === "VariableDeclaration") return
      for (const target of collectWriteTargetIdentifiers(path.node.left)) {
        if (!path.scope.hasBinding(target.name, true)) references.add(target.name)
      }
    },
    ForOfStatement(path) {
      if (path.node.left.type === "VariableDeclaration") return
      for (const target of collectWriteTargetIdentifiers(path.node.left)) {
        if (!path.scope.hasBinding(target.name, true)) references.add(target.name)
      }
    },
  })

  // `replace_substring_regex` values carry `$1`.. `$9` backreferences. A clean
  // `$n` is meaningful: it retains upstream source, so it needs target bounds.
  // When captures are adjacent to source text, parsing can splice them into one
  // identifier (`$3$4$5`, `__acc_hide_effort$6`); those name nothing. That can
  // only happen for an op that substitutes captures, so the filter is gated on
  // it: elsewhere `review$1` is an ordinary identifier.
  const looksLikeCapture = (name: string) => /^\$\d+$/.test(name)
  const looksLikeSplice = (name: string) => /\$\d|\d\$|__\w+\$/.test(name)
  return [...references]
    .filter((name) => !splicesRegexCaptures || looksLikeCapture(name) || !looksLikeSplice(name))
    .filter((name) => !ALLOWED_NAMES.has(name) && !REPO_OWNED.test(name))
    .sort()
}

export function analysableIdentifiers(code: string, shape: Fragment["shape"], splicesRegexCaptures = false): string[] {
  try {
    return externalIdentifiers(code, shape, splicesRegexCaptures)
  } catch {
    return looseBareIdentifiers(code, splicesRegexCaptures)
  }
}

/** Identifiers a fragment references, with its own splice flag applied. */
export function fragmentIdentifiers(fragment: Fragment): string[] {
  return analysableIdentifiers(fragment.code, fragment.shape, fragment.splicesRegexCaptures ?? false)
}

/** Conservative fallback for intentionally partial replacement fragments. */
export function looseBareIdentifiers(code: string, splicesRegexCaptures = false): string[] {
  const substituted = code.replace(/%%CAPTURE:(\w+)%%/g, "__capture_$1").replace(/%%EXPR%%/g, "__expr__")
  if (
    !/(?:\$\{|=>|\b(?:if|for|while|switch|catch|with)\s*\(|\b(?:let|const|var|function|class)\s+[A-Za-z_$]|[A-Za-z_$][A-Za-z0-9_$]*\s*(?:\.|\?\.)[A-Za-z_$]|(?:\+\+|--)\s*[A-Za-z_$]|[A-Za-z_$][A-Za-z0-9_$]*\s*(?:\+\+|--)|(?:^|[;,(])\s*[A-Za-z_$][A-Za-z0-9_$]*\s*(?:[+\-*/%&|^]|\*\*|\?\?|\|\||&&)?=)/u.test(
      substituted,
    )
  )
    return []
  const executable = substituted
    .replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/gs, " ")
    .replace(/`(?:\\.|[^`\\])*`/gs, " ")
    // Regex literals: their bodies are patterns, not code. A body like
    // `/^\/later\s+(\d+)\s*([smhd])/` would otherwise report `smhd`.
    .replace(/\/(?![*/])(?:\\.|\[(?:\\.|[^\]\\])*\]|[^/\\\n])+\/[dgimsuvy]*/g, " ")
  const names = new Set<string>()
  for (const match of executable.matchAll(/[A-Za-z_$][A-Za-z0-9_$]*/g)) {
    const name = match[0]
    const start = match.index
    const before = executable.slice(0, start).trimEnd().at(-1)
    const after = executable
      .slice(start + name.length)
      .trimStart()
      .at(0)
    if (name === "$") continue
    if (splicesRegexCaptures && (name.includes("$") || /^\$\d+$/.test(name))) continue
    if (before === "." || before === "#" || after === ":") continue
    if (ALLOWED_NAMES.has(name) || REPO_OWNED.test(name)) continue
    names.add(name)
  }
  return [...names].sort()
}
