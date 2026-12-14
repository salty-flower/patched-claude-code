import { describe, expect, test } from "bun:test"
import { readdirSync, readFileSync } from "node:fs"
import { join, relative } from "node:path"
import { findLayerBoundaryViolations, isLayer1TestPath } from "../lib/test-layer-boundary"

const ROOT = join(import.meta.dir, "..", "..")
const TEST_ROOT = join(ROOT, "tools", "test")

function collectTestSources(directory: string): string[] {
  const files: string[] = []
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name)
    if (entry.isDirectory()) {
      files.push(...collectTestSources(path))
    } else if (entry.name.endsWith(".ts")) {
      files.push(path)
    }
  }
  return files
}

describe("Layer-1 test boundary detector", () => {
  test("flags forbidden native-graph and AST-parser imports", () => {
    const bad = [
      `import { parseSync } from "oxc-parser"`,
      `import { parse } from "@babel/parser"`,
      `import { loadGraphBundle } from "../lib/graph-bundle"`,
      `import { readGraph } from "./helpers/native-symbols"`,
      `import { patchedEntryFunction } from "./helpers/patched-function"`,
    ]
    for (const snippet of bad) {
      const violations = findLayerBoundaryViolations("tools/test/sample.test.ts", snippet)
      expect(violations).toHaveLength(1)
      expect(violations[0]?.kind).toBe("forbidden-import")
    }
  })

  test("flags direct staged or patched graph path lookups", () => {
    const bad = [
      `const dir = join(ROOT, "staging", version, "graph", platform)`,
      `const dir = resolve(import.meta.dir, "../../staging/2.1.332/graph", platform)`,
      `const patched = join(entrypoint, "..", "graph.patched", platform)`,
      `const glob = new Bun.Glob("staging/2.1.332/graph/*.js")`,
    ]
    for (const snippet of bad) {
      const violations = findLayerBoundaryViolations("tools/test/sample.test.ts", snippet)
      expect(violations).toHaveLength(1)
      expect(violations[0]?.kind).toBe("direct-graph-path")
    }
  })

  test("allows non-graph metadata strings, CLI launches, and synthetic fixtures", () => {
    const ok = [
      `const integrity = computeRuntimeBundleIntegrity(bundle, "graph.patched")`,
      `const manifest = { runtime: { graphDirectory: "graph.patched" } }`,
      `const cli = join(ROOT, "staging", TARGET_VERSION, "cli.js")`,
      `import { adapter } from "./adapters/model-effort-session"`,
      `import { renderRunnableBundle } from "./helpers/render-runnable-bundle"`,
    ]
    for (const snippet of ok) {
      expect(findLayerBoundaryViolations("tools/test/sample.test.ts", snippet)).toEqual([])
    }
  })

  test("rejects syntax errors instead of passing silently", () => {
    expect(() => findLayerBoundaryViolations("tools/test/broken.ts", "const x = {")).toThrow("parse error")
  })

  test("classifies Layer-1 vs Layer-2 and infrastructure paths", () => {
    expect(isLayer1TestPath("tools/test/new-feature.test.ts")).toBe(true)
    expect(isLayer1TestPath("tools/test/adapters/new-feature.ts")).toBe(false)
    expect(isLayer1TestPath("tools/test/helpers/native-symbols.ts")).toBe(false)
    expect(isLayer1TestPath("tools/test/graph-bundle.test.ts")).toBe(false)
  })
})

test("no Layer-1 test file reads native graphs or imports AST/extraction helpers directly", () => {
  const layer1Files = collectTestSources(TEST_ROOT)
    .map((path) => ({ path, rel: relative(ROOT, path).replaceAll("\\", "/") }))
    .filter(({ rel }) => isLayer1TestPath(rel))
    .sort((a, b) => a.rel.localeCompare(b.rel))

  expect(layer1Files.length).toBeGreaterThan(20)

  const violations = layer1Files.flatMap(({ path, rel }) =>
    findLayerBoundaryViolations(rel, readFileSync(path, "utf8")),
  )
  expect(violations).toEqual([])
})
