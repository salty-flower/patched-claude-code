// Detect test code that branches on the target version to pick an
// implementation detail. A rename-only target bump should change the patch port
// and its ledger, not the executable test.
//
// Recognized forms:
//   1. a version comparison: `TARGET_VERSION === "x.y.z"`, range helpers,
//      roster membership, `switch (version)`
//   2. a version-keyed table read followed by a further selection:
//      `nativeFilesByVersion[version][platform]`, `exportsByVersion[version].darwin`
//
// Bindings are resolved lexically. A name is a carrier only where it actually
// binds a target version in that scope: the module constant, a parameter named
// for it, a const initialized from a carrier or from `targetVersion()`, or
// `options.version`. A local `const version = pkg.version` shadows the name and
// is not a carrier, nor is an alias derived from it.
//
// This module only reports; enforcement lives in the test that consumes it.

import { parseSync } from "oxc-parser"

export type VersionDispatchKind = "equality" | "range" | "membership" | "switch" | "table"

export type VersionDispatchFinding = {
  file: string
  line: number
  column: number
  kind: VersionDispatchKind
  expression: string
  // Syntactic identity: dispatch kind plus the normalized operands. Stable
  // across whitespace, comments, quote style, operand order and line moves;
  // changed by a different operand, operator, case label or property path.
  key: string
}

const SEMVER_LITERAL = /^\d+\.\d+\.\d+$/
const RANGE_HELPERS = new Set(["isVersionAtLeast", "isVersionBefore", "gte", "lt", "lte", "gt"])
const EQUALITY_OPERATORS = new Set(["===", "!==", "==", "!="])
const ORDERING_OPERATORS = new Set(["<", ">", "<=", ">="])
const VERSION_PARAMETERS = new Set(["version", "targetVersion"])
const VERSION_MEMBERS = new Set(["version"])
const OPTION_CARRIERS = new Set(["options", "opts", "args"])
const MODULE_CARRIER = "TARGET_VERSION"

type Node = Record<string, unknown> & { type?: string; start?: number; end?: number }
type Binding = "carrier" | "shadow"
type Scope = { parent?: Scope; bindings: Map<string, Binding> }

function children(node: Node): Node[] {
  const result: Node[] = []
  for (const [key, value] of Object.entries(node)) {
    // `__parent` is a back-reference installed by markParents; descending into
    // it would revisit the parent and never terminate.
    if (key.startsWith("__")) continue
    if (!value || typeof value !== "object") continue
    if (Array.isArray(value)) {
      for (const item of value) if (item && typeof item === "object") result.push(item as Node)
    } else if (typeof (value as Node).type === "string") {
      result.push(value as Node)
    }
  }
  return result
}

function walk(node: Node, visit: (node: Node) => void): void {
  visit(node)
  for (const child of children(node)) walk(child, visit)
}

function arrayOf(value: unknown): Node[] {
  return Array.isArray(value) ? value.filter((item): item is Node => Boolean(item) && typeof item === "object") : []
}

function identifierName(node: Node | undefined): string | undefined {
  return node?.type === "Identifier" && typeof node.name === "string" ? node.name : undefined
}

function isSemverLiteral(node: Node | undefined): boolean {
  return node?.type === "Literal" && typeof node.value === "string" && SEMVER_LITERAL.test(node.value)
}

function unwrapTypeOnly(node: Node | undefined): Node | undefined {
  let current = node
  while (current && (current.type === "TSAsExpression" || current.type === "TSSatisfiesExpression" || current.type === "TSNonNullExpression")) {
    current = current.expression as Node | undefined
  }
  return current
}

function isFactoryCall(node: Node | undefined): boolean {
  const current = unwrapTypeOnly(node)
  return Boolean(current && current.type === "CallExpression" && identifierName(current.callee as Node | undefined) === "targetVersion")
}

function lookup(scope: Scope, name: string): Binding | undefined {
  for (let current: Scope | undefined = scope; current; current = current.parent) {
    const binding = current.bindings.get(name)
    if (binding) return binding
  }
  return undefined
}

// A reference is a carrier when its name resolves to a carrier binding in an
// enclosing scope, or when it is `options.version`.
function isCarrierReference(node: Node | undefined, scope: Scope): boolean {
  const current = unwrapTypeOnly(node)
  if (!current) return false
  if (current.type === "Identifier") {
    const name = identifierName(current)
    if (!name) return false
    if (name === MODULE_CARRIER) return true
    return lookup(scope, name) === "carrier"
  }
  if (isFactoryCall(current)) return true
  if (current.type === "MemberExpression") {
    const property = current.property as Node | undefined
    const object = current.object as Node | undefined
    const propertyIsVersion = !current.computed && identifierName(property) && VERSION_MEMBERS.has(identifierName(property)!)
    const objectName = identifierName(object)
    return Boolean(propertyIsVersion && objectName && OPTION_CARRIERS.has(objectName))
  }
  return false
}

// A declarator's id may be an identifier or an array/object pattern. Only
// identifier names participate in carrier resolution; pattern elements are
// still collected so a destructured target version is not mistaken for a
// shadow.
function declaredNames(id: Node | undefined): string[] {
  if (!id) return []
  if (id.type === "Identifier") return typeof id.name === "string" ? [id.name] : []
  if (id.type === "ArrayPattern") {
    return arrayOf(id.elements).flatMap((element) => declaredNames(element))
  }
  if (id.type === "ObjectPattern") {
    return arrayOf(id.properties).flatMap((property) => declaredNames(property.value as Node | undefined))
  }
  return []
}

// `process.argv.slice(n)` and `Bun.argv.slice(n)` yield script arguments; a
// destructured `version` from there is a caller-supplied target version, not a
// shadow of it.
function isProcessArgv(node: Node | undefined): boolean {
  let current = unwrapTypeOnly(node)
  if (current && current.type === "CallExpression") {
    const callee = current.callee as Node | undefined
    if (callee?.type === "MemberExpression" && identifierName(callee.property as Node | undefined) === "slice") {
      current = unwrapTypeOnly(callee.object as Node | undefined)
    }
  }
  if (!current || current.type !== "MemberExpression") return false
  const object = current.object as Node | undefined
  const property = identifierName(current.property as Node | undefined)
  const processName = identifierName(object)
  return property === "argv" && (processName === "process" || processName === "Bun")
}

function classifyInitializer(init: Node | undefined, scope: Scope, name: string | undefined): Binding | undefined {
  if (!init) return undefined
  if (isFactoryCall(init)) return "carrier"
  if (isCarrierReference(init, scope)) return "carrier"
  if (isProcessArgv(init)) return "carrier"
  // A version-like name bound to anything else shadows the parameter.
  if (name && (VERSION_PARAMETERS.has(name) || VERSION_MEMBERS.has(name))) return "shadow"
  return undefined
}

function declareAll(scope: Scope, body: Node[]): void {
  for (const node of body) {
    if (node.type !== "VariableDeclaration") continue
    for (const declaration of arrayOf(node.declarations)) {
      if (declaration.type !== "VariableDeclarator") continue
      const names = declaredNames(declaration.id as Node | undefined)
      const init = declaration.init as Node | undefined
      for (const name of names) {
        const binding = classifyInitializer(init, scope, name)
        if (binding) scope.bindings.set(name, binding)
      }
    }
  }
}

function statementBody(node: Node): Node[] {
  if (node.type === "Program") return arrayOf(node.body)
  if (node.type === "BlockStatement") return arrayOf(node.body)
  return []
}

function functionScopeHost(node: Node): boolean {
  return node.type === "FunctionDeclaration" || node.type === "FunctionExpression" || node.type === "ArrowFunctionExpression"
}

function pushScope(node: Node, parent: Scope): Scope {
  const scope: Scope = { parent, bindings: new Map() }
  if (functionScopeHost(node)) {
    for (const param of arrayOf(node.params)) {
      const name = identifierName(param)
      if (name) scope.bindings.set(name, VERSION_PARAMETERS.has(name) || VERSION_MEMBERS.has(name) ? "carrier" : "shadow")
    }
    const body = node.body as Node | undefined
    if (body) declareAll(scope, body.type === "BlockStatement" ? arrayOf(body.body) : [])
  } else {
    declareAll(scope, statementBody(node))
  }
  return scope
}

// ---- normalized identity -------------------------------------------------

// Render an expression without layout, with type-only syntax removed and
// equality/ordering operands sorted so operand order is not identity.
function normalize(node: Node | undefined, depth = 0): string {
  const current = unwrapTypeOnly(node)
  if (!current || depth > 12) return "?"
  switch (current.type) {
    case "Identifier":
      return String(current.name ?? "?")
    case "Literal":
      return JSON.stringify(current.value)
    case "MemberExpression": {
      const object = normalize(current.object as Node | undefined, depth + 1)
      const property = current.property as Node | undefined
      return current.computed ? `${object}[${normalize(property, depth + 1)}]` : `${object}.${String(identifierName(property) ?? "?")}`
    }
    case "CallExpression":
      return `${normalize(current.callee as Node | undefined, depth + 1)}(${arrayOf(current.arguments).map((arg) => normalize(arg, depth + 1)).join(",")})`
    case "ArrayExpression":
      return `[${arrayOf(current.elements).map((item) => normalize(item, depth + 1)).join(",")}]`
    case "BinaryExpression": {
      const operator = String(current.operator ?? "?")
      const left = normalize(current.left as Node | undefined, depth + 1)
      const right = normalize(current.right as Node | undefined, depth + 1)
      const symmetric = EQUALITY_OPERATORS.has(operator) || ORDERING_OPERATORS.has(operator)
      const [a, b] = symmetric && left > right ? [right, left] : [left, right]
      return `(${a}${operator}${b})`
    }
    case "SwitchStatement": {
      const labels = arrayOf(current.cases).map((entry) => normalize((entry as Node).test as Node | undefined, depth + 1))
      return `switch(${normalize(current.discriminant as Node | undefined, depth + 1)}:${labels.join(",")})`
    }
    case "ArrowFunctionExpression":
    case "FunctionExpression": {
      // Alpha-rename bound parameters so a rename does not churn identity, but
      // keep the body: a changed operator or operand must change the key.
      return `fn(${normalizeFunctionBody(current, depth)})`
    }
    case "ConditionalExpression":
      return `(${normalize(current.test as Node | undefined, depth + 1)}?${normalize(current.consequent as Node | undefined, depth + 1)}:${normalize(current.alternate as Node | undefined, depth + 1)})`
    default:
      return String(current.type ?? "?")
  }
}

function normalizeFunctionBody(node: Node, _depth: number): string {
  const params = arrayOf(node.params).map((param) => identifierName(param) ?? "?")
  const body = node.body as Node | undefined
  const bindings = new Map(params.map((name, index) => [name, `$${index}`]))
  const rename = (value: unknown): string => {
    if (!value || typeof value !== "object") return "?"
    if (Array.isArray(value)) return `[${value.map(rename).join(",")}]`
    const record = value as Node
    if (record.type === "Identifier") return bindings.get(String(record.name ?? "")) ?? String(record.name ?? "?")
    if (record.type === "Literal") return JSON.stringify(record.value)
    if (record.type === "BinaryExpression") {
      // Keep the operator: `===` and `!==` are different dispatch, and losing it
      // would let a polarity flip hide behind an unchanged key.
      return `(${rename(record.left)}${String(record.operator ?? "?")}${rename(record.right)})`
    }
    return `${record.type ?? "?"}(${Object.keys(record)
      .sort()
      .filter((key) => key !== "type" && !key.startsWith("__"))
      .map((key) => rename(record[key]))
      .join("|")})`
  }
  return `${params.map((_, index) => `$${index}`).join(",")}:${rename(body)}`
}

// A table read counts when the version index is followed by a second computed
// index: `nativeFilesByVersion[version][platform]`. A lone `metadata[TARGET]`
// or `metadata[TARGET].upstream` reads provenance and stays out of the report.
function tableSelection(node: Node, scope: Scope): Node | undefined {
  if (node.type !== "MemberExpression" || node.computed !== true) return undefined
  const property = node.property as Node | undefined
  if (!isCarrierReference(property, scope)) return undefined
  const parent = (node as unknown as { __parent?: Node }).__parent
  if (!parent || parent.type !== "MemberExpression" || parent.computed !== true) return undefined
  return node
}

// ---- detection -----------------------------------------------------------

function classifyComparison(node: Node, scope: Scope): VersionDispatchKind | undefined {
  const operator = typeof node.operator === "string" ? node.operator : ""
  const left = node.left as Node | undefined
  const right = node.right as Node | undefined
  const carrier = isCarrierReference(left, scope) || isCarrierReference(right, scope)
  if (!carrier) return undefined
  const literal = isSemverLiteral(unwrapTypeOnly(left)) || isSemverLiteral(unwrapTypeOnly(right))
  if (!literal) return undefined
  if (EQUALITY_OPERATORS.has(operator)) return "equality"
  if (ORDERING_OPERATORS.has(operator)) return "range"
  return undefined
}

function classifyCall(node: Node, scope: Scope): VersionDispatchKind | undefined {
  const callee = node.callee as Node | undefined
  const args = arrayOf(node.arguments)

  const direct = identifierName(callee)
  if (direct && RANGE_HELPERS.has(direct)) {
    const hasCarrier = args.some((arg) => isCarrierReference(arg, scope))
    if (hasCarrier && args.some((arg) => isSemverLiteral(unwrapTypeOnly(arg)))) return "range"
  }

  const method = callee?.type === "MemberExpression" && !callee.computed ? identifierName(callee.property as Node | undefined) : undefined
  const receiver = callee?.type === "MemberExpression" ? (callee.object as Node | undefined) : undefined

  if (method === "includes") {
    if (isSemverArray(receiver) && args.some((arg) => isCarrierReference(arg, scope))) return "membership"
    if (isCarrierReference(receiver, scope) && args.some((arg) => isSemverLiteral(unwrapTypeOnly(arg)))) return "membership"
  }

  // `roster.some((supported) => supported === version)`: the callback compares
  // its own parameter against a carrier or a semver literal from the outer scope.
  if (method === "some" || method === "every" || method === "find") {
    const callback = args[0]
    if (!callback || (callback.type !== "ArrowFunctionExpression" && callback.type !== "FunctionExpression")) return undefined
    const inner = pushScope(callback, scope)
    let matched = false
    walk(callback, (entry) => {
      if (entry.type !== "BinaryExpression" || !EQUALITY_OPERATORS.has(String(entry.operator))) return
      const left = entry.left as Node | undefined
      const right = entry.right as Node | undefined
      const paramNames = new Set(arrayOf(callback.params).map(identifierName).filter(Boolean) as string[])
      const referencesParam = (value: Node | undefined) => {
        const name = identifierName(unwrapTypeOnly(value))
        return name !== undefined && paramNames.has(name)
      }
      // The non-parameter operand is what the roster entry is compared against.
      const otherSide = referencesParam(left) ? right : referencesParam(right) ? left : undefined
      if (!otherSide) return
      if (isSemverLiteral(unwrapTypeOnly(otherSide)) || isCarrierReference(otherSide, inner) || isCarrierReference(otherSide, scope))
        matched = true
    })
    if (matched) return "membership"
  }
  return undefined
}

function isSemverArray(node: Node | undefined): boolean {
  const current = unwrapTypeOnly(node)
  if (current?.type !== "ArrayExpression") return false
  const elements = arrayOf(current.elements)
  const literals = elements.filter((element) => isSemverLiteral(unwrapTypeOnly(element)))
  return literals.length > 0 && literals.length === elements.length
}

function classifySwitch(node: Node, scope: Scope): VersionDispatchKind | undefined {
  if (!isCarrierReference(node.discriminant as Node | undefined, scope)) return undefined
  const hasVersionCase = arrayOf(node.cases).some((entry) => isSemverLiteral(unwrapTypeOnly((entry as Node).test as Node | undefined)))
  return hasVersionCase ? "switch" : undefined
}

function lineColumn(source: string, offset: number): { line: number; column: number } {
  let line = 1
  let lineStart = 0
  for (let index = 0; index < offset && index < source.length; index++) {
    if (source.charCodeAt(index) === 10) {
      line++
      lineStart = index + 1
    }
  }
  return { line, column: offset - lineStart + 1 }
}

function markParents(node: Node, parent?: Node): void {
  ;(node as unknown as { __parent?: Node }).__parent = parent
  for (const child of children(node)) markParents(child, node)
}

// Parse one source file and return every version-dispatch site it contains.
// Parse failures throw: a file the guard cannot read must not silently pass.
export function findVersionDispatches(file: string, source: string): VersionDispatchFinding[] {
  const ast = parseSync(file, source, { lang: "ts", sourceType: "module" })
  if (ast.errors.length > 0) {
    throw new Error(`${file}: ${ast.errors.length} parse error(s); cannot audit version dispatch`)
  }
  const program = ast.program as unknown as Node
  markParents(program)

  const findings: VersionDispatchFinding[] = []
  const rootScope: Scope = { bindings: new Map([[MODULE_CARRIER, "carrier"]]) }

  const visit = (node: Node, scope: Scope): void => {
    let kind: VersionDispatchKind | undefined
    if (node.type === "BinaryExpression") kind = classifyComparison(node, scope)
    else if (node.type === "CallExpression") kind = classifyCall(node, scope)
    else if (node.type === "SwitchStatement") kind = classifySwitch(node, scope)
    else if (node.type === "MemberExpression") kind = tableSelection(node, scope) ? "table" : undefined

    if (kind) {
      const start = typeof node.start === "number" ? node.start : 0
      const { line, column } = lineColumn(source, start)
      findings.push({
        file,
        line,
        column,
        kind,
        expression: source.slice(start, typeof node.end === "number" ? node.end : start),
        key: `${file}\u0000${kind}\u0000${normalize(node)}`,
      })
    }

    if (node.type === "Program") {
      declareAll(scope, arrayOf(node.body))
      for (const statement of arrayOf(node.body)) visit(statement, scope)
      return
    }
    if (functionScopeHost(node)) {
      const inner = pushScope(node, scope)
      const body = node.body as Node | undefined
      if (body) {
        if (body.type === "BlockStatement") declareAll(inner, arrayOf(body.body))
        for (const child of arrayOf(body.body)) visit(child, inner)
      }
      return
    }
    if (node.type === "BlockStatement") {
      const inner = pushScope(node, scope)
      for (const child of arrayOf(node.body)) visit(child, inner)
      return
    }
    for (const child of children(node)) visit(child, scope)
  }

  visit(program, rootScope)
  return findings.sort((a, b) => a.line - b.line || a.column - b.column)
}

// Stable site identity for a baseline: the normalized dispatch structure.
export function findingFingerprint(finding: VersionDispatchFinding): string {
  return finding.key
}
