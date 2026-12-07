import { createHash } from "node:crypto"
import { existsSync, readdirSync, readFileSync } from "node:fs"
import { join, relative } from "node:path"
import { parseSync } from "oxc-parser"
import { patchSkipReason } from "./apply-patches"
import {
  type AstTransformOptions,
  type AstTransformPatch,
  type AstTransformVerifyResult,
  prepareAstTransformPatches,
} from "./ast-transform-patches"
import type { PatchEntry } from "./patch-files"

// Dual-graph target layout support.
//
// Upstream native bundles from 2.1.246 ship a Bun standalone module graph
// instead of one self-contained entrypoint. The staged layout materializes
// every graph file under staging/<version>/graph/<platform>/ with
// `/$bunfs/root/` specifiers rewritten to graph-relative `./` specifiers,
// plus a small platform-dispatcher at staging/<version>/cli.js.

export const DUAL_GRAPH_SOURCE = "canonical-dual-graph"
export const DUAL_GRAPH_POLICY = "canonical-dual-graph-worker-urls-v3"

export const GRAPH_DIR_NAME = "graph"
export const GRAPH_PATCHED_DIR_NAME = "graph.patched"
export const DEFAULT_GRAPH_PLATFORMS = ["darwin-arm64", "linux-x64"] as const
export const ZSTD_FRAME_MAGIC = [0x28, 0xb5, 0x2f, 0xfd] as const

export function stagedGraphRoot(root: string, version: string): string {
  return join(root, "staging", version, GRAPH_DIR_NAME)
}

export function stagedPatchedGraphRoot(root: string, version: string): string {
  return join(root, "staging", version, GRAPH_PATCHED_DIR_NAME)
}

export function isDualGraphStaged(root: string, version: string): boolean {
  return existsSync(join(stagedGraphRoot(root, version), DEFAULT_GRAPH_PLATFORMS[0], "cli.js"))
}

export function isDualGraphRendered(root: string, version: string): boolean {
  return existsSync(join(stagedPatchedGraphRoot(root, version), DEFAULT_GRAPH_PLATFORMS[0], "cli.js"))
}

export function stagedGraphPlatforms(root: string, version: string): string[] {
  const graphRoot = stagedGraphRoot(root, version)
  if (!existsSync(graphRoot)) return []
  return readdirSync(graphRoot).sort()
}

export function dispatcherSource(kind: "staged" | "rendered"): string {
  const dirName = kind === "staged" ? GRAPH_DIR_NAME : GRAPH_PATCHED_DIR_NAME
  return [
    "// Generated platform dispatcher over dual upstream module graphs.",
    "// Each graph is the upstream Bun standalone module graph materialized to",
    "// disk with /$bunfs/root/ specifiers rewritten to graph-relative paths.",
    "// Upstream daemon re-exec carries argv[1], but drops Bun's --preload flags.",
    "// A successfully installed packaged helper supplies its own exact file URL.",
    "const runtimeBootstrap = process.env.PATCHED_CLAUDE_CODE_RUNTIME_BOOTSTRAP",
    "if (runtimeBootstrap) {",
    "  await import(runtimeBootstrap)",
    '  await import(new URL("./bun-ant-cell-segmenter.ts", runtimeBootstrap).href)',
    "}",
    'const platformDir = process.platform === "darwin" ? "darwin-arm64" : process.platform === "linux" ? "linux-x64" : null',
    "if (!platformDir) {",
    '  console.error("unsupported platform: " + process.platform)',
    "  process.exit(1)",
    "}",
    `await import(new URL(\`./${dirName}/\${platformDir}/cli.js\`, import.meta.url).href)`,
    "",
  ].join("\n")
}

function graphRelativePrefix(fromDir: string): string {
  const depth = fromDir === "" ? 0 : fromDir.split("/").filter(Boolean).length
  return depth === 0 ? "./" : "../".repeat(depth)
}

// Native builds resolve this generated value inside Bun's embedded graph.
// The upstream worker host wraps it in `file://${value}`; a relative value
// therefore resolves to /src/... on disk instead of the extracted worker.
// Adapt only executable metadata properties, never matching prose or comments.
export function relocateStandaloneWorkerUrls(text: string, fromDir: string, knownPaths: Set<string>): string {
  if (!text.includes("HOOKS_WORKER_URL")) return text
  const parsed = parseSync("graph.js", text)
  if (parsed.errors.length) throw new Error("cannot relocate worker URL: invalid module")
  const edits: Array<{ start: number; end: number; value: string }> = []
  const visit = (value: unknown): void => {
    if (!value || typeof value !== "object") return
    if (Array.isArray(value)) {
      for (const child of value) visit(child)
      return
    }
    const node = value as Record<string, unknown>
    if (node.type === "Property") {
      const key = node.key as Record<string, unknown> | undefined
      const literal = node.value as Record<string, unknown> | undefined
      if (
        (key?.name === "HOOKS_WORKER_URL" || key?.value === "HOOKS_WORKER_URL") &&
        typeof literal?.value === "string" &&
        literal.value.startsWith("./") &&
        typeof literal.start === "number" &&
        typeof literal.end === "number"
      ) {
        const path = literal.value.slice(2)
        if (!knownPaths.has(path)) throw new Error(`worker metadata references missing graph file: ${path}`)
        edits.push({
          start: literal.start,
          end: literal.end,
          value: `new URL(${JSON.stringify(graphRelativePrefix(fromDir) + path)},import.meta.url).pathname`,
        })
        return
      }
    }
    for (const child of Object.values(node)) visit(child)
  }
  visit(parsed.program)
  let result = text
  for (const edit of edits.sort((a, b) => b.start - a.start)) {
    result = result.slice(0, edit.start) + edit.value + result.slice(edit.end)
  }
  return result
}

// Rewrite absolute Bun-standalone specifiers (`/$bunfs/root/<path>`) to
// paths relative to the referencing file's directory so the materialized
// graph resolves identically from any nesting depth.
export function rewriteBunfsSpecifiers(text: string, fromDir: string, textAssets: Set<string> = new Set()): string {
  const prefix = graphRelativePrefix(fromDir)
  const rewritten = text.replace(
    /\/\$bunfs\/root\/([A-Za-z0-9_./-]+)/g,
    (_match, path: string) => `${prefix}${textAssets.has(path) ? textAssetRuntimePath(path) : path}`,
  )
  if (textAssets.size === 0 || !rewritten.includes("import.meta.require")) return rewritten
  // Disk text imports return an ES module namespace; standalone's text
  // loader returns the string itself. Preserve that distinction for assets
  // only, leaving all ordinary require() results untouched.
  const parsed = parseSync("graph.js", rewritten)
  if (parsed.errors.length) throw new Error("cannot preserve text loader: invalid module")
  const ranges: Array<{ start: number; end: number }> = []
  const visit = (value: unknown): void => {
    if (!value || typeof value !== "object") return
    if (Array.isArray(value)) {
      for (const item of value) visit(item)
      return
    }
    const node = value as Record<string, unknown>
    if (
      node.type === "MemberExpression" &&
      typeof node.start === "number" &&
      typeof node.end === "number" &&
      rewritten.slice(node.start, node.end) === "import.meta.require"
    ) {
      ranges.push({ start: node.start, end: node.end })
      return
    }
    for (const child of Object.values(node)) visit(child)
  }
  visit(parsed.program)
  let result = rewritten
  for (const range of ranges.sort((a, b) => b.start - a.start)) {
    result =
      result.slice(0, range.start) +
      '((...args)=>{const value=import.meta.require(...args);return typeof args[0]==="string"&&args[0].endsWith(".embedded.txt")?value.default:value})' +
      result.slice(range.end)
  }
  return result
}

// Bun standalone records the loader independently of the filename. On disk,
// require() infers it from the extension: a text-loader .mjs would execute.
// Keep the original audit bytes and route runtime imports to a text sidecar.
export function textAssetRuntimePath(path: string): string {
  return `${path}.embedded.txt`
}

export function decodeStandaloneText(bytes: Uint8Array, encoding: number, label: string): Uint8Array {
  let text: string
  if (encoding === 0) text = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes)
  else if (encoding === 1) text = Buffer.from(bytes).toString("latin1")
  else if (encoding === 2) text = new TextDecoder("utf-16le", { fatal: true, ignoreBOM: true }).decode(bytes)
  else throw new Error(`${label}: unsupported standalone text encoding ${encoding}`)
  return new TextEncoder().encode(text)
}

// Every rewritten specifier must land on a file that exists in the graph;
// otherwise the staged bundle would fail at runtime instead of at stage time.
export function assertBunfsRefsResolve(text: string, knownPaths: Set<string>, label: string): void {
  for (const match of text.matchAll(/\/\$bunfs\/root\/([A-Za-z0-9_./-]+)/g)) {
    if (!knownPaths.has(match[1])) {
      throw new Error(`${label} references missing graph file: ${match[1]}`)
    }
  }
}

export function sha256HexBytes(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex")
}

export function isZstdFrame(bytes: Uint8Array): boolean {
  return bytes.length >= ZSTD_FRAME_MAGIC.length && ZSTD_FRAME_MAGIC.every((byte, index) => bytes[index] === byte)
}

export function expandZstdTextAsset(bytes: Uint8Array, label: string): Uint8Array {
  if (!isZstdFrame(bytes)) throw new Error(`${label} uses the compressed-text loader without a Zstandard frame`)
  let expanded: Uint8Array
  try {
    expanded = Bun.zstdDecompressSync(bytes)
  } catch (error) {
    throw new Error(`${label} failed Zstandard decompression`, { cause: error })
  }
  try {
    new TextDecoder("utf-8", { fatal: true }).decode(expanded)
  } catch (error) {
    throw new Error(`${label} decompressed to invalid UTF-8`, { cause: error })
  }
  return expanded
}

// Loader 5 is a file asset, not a compression marker. Upstream's binary
// asset reader checks frame magic before decompression; fonts are raw bytes.
export function materializeStandaloneFileAsset(
  bytes: Uint8Array,
  label: string,
): {
  bytes: Uint8Array
  encoding: "identity" | "zstd"
  transformation: "identity" | "zstd-decompress-v1"
} {
  if (!isZstdFrame(bytes)) return { bytes, encoding: "identity", transformation: "identity" }
  return { bytes: expandZstdTextAsset(bytes, label), encoding: "zstd", transformation: "zstd-decompress-v1" }
}

export type LoadedGraphBundle = {
  platform: string
  root: string
  files: Array<{ path: string; text: string }>
}

export function loadGraphBundle(graphPlatformDir: string, platform: string): LoadedGraphBundle {
  const files: Array<{ path: string; text: string }> = []
  const visit = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const full = join(dir, entry.name)
      if (entry.isDirectory()) {
        visit(full)
        continue
      }
      if (!entry.name.endsWith(".js")) continue
      files.push({ path: relative(graphPlatformDir, full).replaceAll("\\", "/"), text: readFileSync(full, "utf8") })
    }
  }
  visit(graphPlatformDir)
  return { platform, root: graphPlatformDir, files }
}

export type GraphPatchOutcome = {
  applied: number
  skipped: PatchEntry[]
  changedFiles: Set<string>
  texts: Map<string, string>
}

type MutableBundle = Map<string, string>

function countMatches(text: string, patch: PatchEntry): number {
  if (patch.locator_kind === "literal") return text.split(patch.locator_pattern ?? "").length - 1
  if (!patch.locator_pattern) return 0
  return (text.match(new RegExp(patch.locator_pattern, "g")) || []).length
}

function replaceInText(text: string, patch: PatchEntry): string {
  const replacement = patch.replacement ?? ""
  if (patch.locator_kind === "literal") return text.split(patch.locator_pattern ?? "").join(replacement)
  return text.replace(new RegExp(patch.locator_pattern ?? "", "g"), replacement)
}

// Apply the ordered patch pipeline across every file of one platform graph.
//
// Locator counts are bundle-level: the sum of matches over all files must
// equal `expected_matches`. Regex/literal replacements splice into each
// matching file. AST transforms are batched exactly like the single-file
// pipeline (flushed before the next regex patch); their expected counts are
// validated as bundle totals before committing prepared per-file output.
// Preparation retains output bytes only, never a graph-wide collection of ASTs.
export type GraphPatchOptions = AstTransformOptions & {
  validateIndividually?: boolean
  onAstFileResults?: (path: string, batch: PatchEntry[], results: AstTransformVerifyResult[]) => void
}

export function applyPatchEntriesToGraphBundle(
  bundle: LoadedGraphBundle,
  patches: PatchEntry[],
  version: string,
  options: GraphPatchOptions = {},
): GraphPatchOutcome {
  const current: MutableBundle = new Map(bundle.files.map((file) => [file.path, file.text]))
  const changedFiles = new Set<string>()
  const skipped: PatchEntry[] = []
  let applied = 0
  let pendingAst: PatchEntry[] = []

  const flushAst = (): void => {
    if (pendingAst.length === 0) return
    const batch: AstTransformPatch[] = pendingAst.map((patch) => {
      if (!patch.ast || !patch.transform) throw new Error(`missing AST transform: ${patch.name}`)
      return { name: patch.name, expectedMatches: undefined, ast: patch.ast, transform: patch.transform }
    })
    const preparedTexts = new Map<string, string>()
    const totals = new Map<string, number>(batch.map((entry) => [entry.name, 0]))
    for (const [path, text] of current) {
      const prepared = prepareAstTransformPatches(text, batch, {
        ...options,
        collectMatches: true,
        validateIndividually: options.validateIndividually ?? true,
      })
      const results = prepared.results
      options.onAstFileResults?.(path, pendingAst, results)
      for (let i = 0; i < batch.length; i++) {
        const count = results[i].matches
        if (!results[i].ok) {
          throw new Error(
            `[${batch[i].name}] AST transform is not applicable to ${bundle.platform}/${path}: ${results[i].message}`,
          )
        }
        totals.set(batch[i].name, (totals.get(batch[i].name) ?? 0) + count)
      }
      if (prepared.source !== text) preparedTexts.set(path, prepared.source)
    }
    for (const patch of pendingAst) {
      const expected = patch.expected_matches ?? 1
      const total = totals.get(patch.name) ?? 0
      if (total !== expected) {
        throw new Error(
          `[${patch.name}] expected ${expected} AST match(es) across ${bundle.platform} graph, got ${total}`,
        )
      }
    }
    for (const [path, source] of preparedTexts) {
      changedFiles.add(path)
      current.set(path, source)
    }
    applied += pendingAst.length
    pendingAst = []
  }

  for (const patch of patches) {
    const skipReason = patchSkipReason(patch, version)
    if (skipReason) {
      skipped.push(patch)
      continue
    }
    if (patch.platforms && patch.platforms.length > 0 && !patch.platforms.includes(bundle.platform)) {
      skipped.push(patch)
      continue
    }
    if (patch.locator_kind === "ast_transform") {
      pendingAst.push(patch)
      continue
    }
    flushAst()
    const expected = patch.expected_matches ?? 1
    let total = 0
    const touched: string[] = []
    for (const [path, text] of current) {
      const count = countMatches(text, patch)
      if (count > 0) {
        total += count
        touched.push(path)
      }
    }
    if (total !== expected) {
      throw new Error(
        `[${patch.name}] expected ${expected} locator match(es) across ${bundle.platform} graph, got ${total}`,
      )
    }
    for (const path of touched) {
      const before = current.get(path)
      if (before === undefined) throw new Error(`missing graph file: ${path}`)
      const after = replaceInText(before, patch)
      if (after !== before) changedFiles.add(path)
      current.set(path, after)
    }
    applied++
  }
  flushAst()

  return { applied, skipped, changedFiles, texts: current }
}
