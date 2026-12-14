// AST-based Layer-1 test boundary scanner.
//
// Layer-1 tests assert user-visible behavior and must not read staged or
// patched native module graphs directly or parse minified bundle JavaScript
// inline. Target-sensitive file lookup and symbol extraction belong in Layer-2
// adapters under `tools/test/adapters/`.

import { parseSync } from "oxc-parser"

export type BoundaryViolationKind = "forbidden-import" | "direct-graph-path"

export type BoundaryViolation = {
  file: string
  line: number
  kind: BoundaryViolationKind
  detail: string
}

const LAYER2_PREFIXES = ["tools/test/adapters/"] as const

const LAYER2_EXACT = new Set<string>([
  "tools/test/check-adapters.ts",
  "tools/test/helpers/native-symbols.ts",
  "tools/test/helpers/patched-function.ts",
  "tools/test/helpers/patch-contract.ts",
  "tools/test/helpers/render-runnable-bundle.ts",
  "tools/test/helpers/keychain-graph-harness.ts",
])

// Tooling, renderer, verifier, and policy tests that intentionally exercise
// graph/patch infrastructure rather than Claude Code feature behavior.
export const INFRASTRUCTURE_ALLOWLIST = new Set<string>([
  "tools/test/adapter-boundary.test.ts",
  "tools/test/adapter-core.test.ts",
  "tools/test/apply-patches.test.ts",
  "tools/test/ast-transform-patches.test.ts",
  "tools/test/ci-workflow.test.ts",
  "tools/test/cli-parser-refactor.test.ts",
  "tools/test/graph-bundle.test.ts",
  "tools/test/justfile.test.ts",
  "tools/test/keychain-graph-harness.test.ts",
  "tools/test/packaged-launcher-integrity.test.ts",
  "tools/test/patch-contract.test.ts",
  "tools/test/patch-obligations.test.ts",
  "tools/test/patch-test-target-policy.test.ts",
  "tools/test/prompt-catalog.test.ts",
  "tools/test/release-workflow.test.ts",
  "tools/test/render-patched-cli.test.ts",
  "tools/test/render-runnable-bundle.test.ts",
  "tools/test/rendered-symbols.test.ts",
  "tools/test/run-patch-obligation-evidence.test.ts",
  "tools/test/run-patch-obligation-evidence.ts",
  "tools/test/run-patch-tests-cli.test.ts",
  "tools/test/run-patch-tests.ts",
  "tools/test/test-version-dispatch.test.ts",
  "tools/test/tool-contracts.test.ts",
  "tools/test/verify-graph-file.test.ts",
  "tools/test/verify-patches-cli.test.ts",
])

export function isLayer1TestPath(relativePath: string): boolean {
  const normalized = relativePath.replaceAll("\\", "/")
  if (!normalized.startsWith("tools/test/") || !normalized.endsWith(".ts")) return false
  if (LAYER2_EXACT.has(normalized)) return false
  if (LAYER2_PREFIXES.some((prefix) => normalized.startsWith(prefix))) return false
  if (INFRASTRUCTURE_ALLOWLIST.has(normalized)) return false
  return true
}

const FORBIDDEN_PACKAGES = new Set(["oxc-parser", "@babel/parser"])
const FORBIDDEN_MODULE_SUFFIXES = [
  "/lib/graph-bundle",
  "/helpers/native-symbols",
  "/native-symbols",
  "/helpers/patched-function",
  "/patched-function",
]

function isForbiddenImportSource(specifier: string): boolean {
  if (FORBIDDEN_PACKAGES.has(specifier)) return true
  const stripped = specifier.replace(/\.ts$/, "")
  return FORBIDDEN_MODULE_SUFFIXES.some((suffix) => stripped.endsWith(suffix))
}

const PATH_OR_FS_CALLEES = new Set(["join", "resolve", "readdirSync", "readFileSync", "existsSync", "file", "Glob"])

function lineOf(source: string, offset: number): number {
  let line = 1
  for (let i = 0; i < offset && i < source.length; i++) {
    if (source.charCodeAt(i) === 10) line++
  }
  return line
}

function stringFragments(node: unknown): string[] {
  if (!node || typeof node !== "object") return []
  const record = node as Record<string, unknown>
  if (record.type === "Literal" && typeof record.value === "string") return [record.value]
  if (record.type === "StringLiteral" && typeof record.value === "string") return [record.value]
  if (record.type === "TemplateLiteral" && Array.isArray(record.quasis)) {
    return (record.quasis as Array<{ value?: { raw?: string; cooked?: string } }>)
      .map((quasi) => quasi.value?.cooked ?? quasi.value?.raw ?? "")
      .filter(Boolean)
  }
  return []
}

function calleeName(callee: unknown): string | null {
  if (!callee || typeof callee !== "object") return null
  const record = callee as Record<string, unknown>
  if (record.type === "Identifier" && typeof record.name === "string") return record.name
  if (record.type === "MemberExpression" && !record.computed) {
    const prop = record.property as { type?: string; name?: string } | undefined
    if (prop?.type === "Identifier" && typeof prop.name === "string") return prop.name
  }
  return null
}

/**
 * Scan one TypeScript source file for Layer-1 boundary violations.
 * Throws on syntax errors so unparseable files cannot bypass the guard.
 */
export function findLayerBoundaryViolations(file: string, source: string): BoundaryViolation[] {
  const parsed = parseSync(file, source, { lang: "ts", sourceType: "module" })
  if (parsed.errors.length > 0) {
    throw new Error(`${file}: parse error — ${parsed.errors[0]?.message ?? "unknown"}`)
  }
  const violations: BoundaryViolation[] = []

  const visit = (value: unknown): void => {
    if (!value || typeof value !== "object") return
    if (Array.isArray(value)) {
      for (const item of value) visit(item)
      return
    }
    const node = value as Record<string, unknown>
    const start = typeof node.start === "number" ? node.start : 0

    if (node.type === "ImportDeclaration") {
      const mod = node.source as { value?: unknown } | undefined
      if (typeof mod?.value === "string" && isForbiddenImportSource(mod.value)) {
        violations.push({
          file,
          line: lineOf(source, start),
          kind: "forbidden-import",
          detail: `imports ${mod.value} directly in Layer-1 test`,
        })
      }
    }

    if (node.type === "CallExpression" || node.type === "NewExpression") {
      const name = calleeName(node.callee)
      if (name && PATH_OR_FS_CALLEES.has(name) && Array.isArray(node.arguments)) {
        const fragments = node.arguments.flatMap((arg) => stringFragments(arg))
        const joined = fragments.join("/")
        if (fragments.some((fragment) => fragment.includes("graph.patched"))) {
          violations.push({
            file,
            line: lineOf(source, start),
            kind: "direct-graph-path",
            detail: `${name}(...) accesses graph.patched directly in Layer-1 test`,
          })
        } else if (
          (fragments.some((fragment) => fragment === "staging" || fragment.includes("staging/")) &&
            fragments.some((fragment) => fragment === "graph" || fragment.includes("/graph"))) ||
          /(?:^|\/)staging\/.*\/graph(?:\/|$)/.test(joined)
        ) {
          violations.push({
            file,
            line: lineOf(source, start),
            kind: "direct-graph-path",
            detail: `${name}(...) accesses staged graph directory directly in Layer-1 test`,
          })
        }
      }
    }

    for (const child of Object.values(node)) {
      if (child && typeof child === "object") visit(child)
    }
  }

  visit(parsed.program)
  return violations
}
