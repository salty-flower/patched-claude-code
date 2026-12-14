// Web-search-model adapter.
//
// Locates the native WebSearch model selection expression, verifies the patched
// module syntax and `patchedWebSearchModel` import-to-export linkage, and
// returns a typed runner for both the native and patched expressions.

import { posix } from "node:path"
import { applyPatchEntries } from "../../lib/apply-patches"
import type { PatchEntry } from "../../lib/patch-files"
import {
  type Adapter,
  AdapterResolutionError,
  adapterTargetVersion,
  type Platform,
  parseModuleNodes,
  type Resolved,
  ROOT,
  requireActivePatch,
  requireAnchorFile,
  requireExport,
  resolved,
} from "./core"
import { loadCachedPatchFile, loadStagedGraph } from "./graph-cache"

const FEATURE = "web-search-model"
const PATCH_FILE = "web-search-model.toml"

function literalPatch(entry: PatchEntry, platform: Platform): { locator: string; replacement: string } {
  if (entry.locator_kind !== "literal" || !entry.locator_pattern || entry.replacement === undefined) {
    throw new AdapterResolutionError(
      "LAYOUT_CHANGED",
      FEATURE,
      platform,
      "literal patch",
      `${entry.name}: expected literal`,
    )
  }
  return { locator: entry.locator_pattern, replacement: entry.replacement }
}

export type WebSearchModelBindings = {
  ownerFile: Resolved<string>
  locator: Resolved<string>
  replacement: Resolved<string>
  selectionMode: Resolved<"inline" | "split" | "shared">
  selected: Resolved<string>
  flagReader: Resolved<string>
  flagAssignment: Resolved<string | null>
  smallModel: Resolved<string>
  context: Resolved<string>
  parserModule: Resolved<string>
  parserExport: Resolved<string>
}

function load(platform: Platform): WebSearchModelBindings {
  const version = adapterTargetVersion()
  const entries = loadCachedPatchFile(ROOT, PATCH_FILE)
  const bundle = loadStagedGraph(ROOT, version, platform)
  const patch = requireActivePatch(entries, version, FEATURE, platform, "web-search-model-select-")
  const entry = literalPatch(patch, platform)

  const owner = requireAnchorFile(bundle.files, [entry.locator], FEATURE, platform, "web search owner")
  const source = owner.text

  const inlineSelection = entry.locator.match(
    /^([\w$]+)=([\w$]+)\("tengu_plum_vx3",!1\)\?([\w$]+)\(\):([\w$]+)\.mainLoopModel\(\)$/,
  )
  const splitSelection = entry.locator.match(/^([\w$]+)=([\w$]+)\?([\w$]+)\(\):([\w$]+)\.mainLoopModel\(\)$/)
  const sharedSelection = entry.locator.match(
    /^let ([\w$]+)=([\w$]+)\("tengu_plum_vx3",!1\);return\{useHaiku:\1,model:\1\?([\w$]+)\(\):([\w$]+)\.loopModel\(\)\}$/,
  )
  const selection = inlineSelection ?? splitSelection ?? sharedSelection
  if (!selection) {
    throw new AdapterResolutionError(
      "LAYOUT_CHANGED",
      FEATURE,
      platform,
      "model selection",
      "native WebSearch model selection shape changed",
    )
  }
  const selectionMode: "inline" | "split" | "shared" = sharedSelection ? "shared" : splitSelection ? "split" : "inline"
  const [, selected, flag, small, context] = selection
  const flagAssignment = splitSelection
    ? source.match(new RegExp(`\\b${flag?.replace(/\$/g, "\\$")}=([\\w$]+)\\("tengu_plum_vx3",!1\\)`))
    : undefined
  const flagReader = splitSelection ? flagAssignment?.[1] : flag
  if (!selected || !flagReader || !small || !context) {
    throw new AdapterResolutionError(
      "SYMBOL_MISSING",
      FEATURE,
      platform,
      "selection bindings",
      "missing selection binding",
    )
  }
  if (splitSelection && !source.includes(`leavesLimitStateAlone:${flag}?!0:void 0`)) {
    throw new AdapterResolutionError(
      "LAYOUT_CHANGED",
      FEATURE,
      platform,
      "limit-state bookkeeping",
      `missing leavesLimitStateAlone:${flag}?!0:void 0`,
    )
  }

  const patched = applyPatchEntries(
    source,
    entries.filter((candidate) => !candidate.platforms || candidate.platforms.includes(platform)),
    version,
  ).source
  const patchedNodes = parseModuleNodes(patched, FEATURE, platform, "patched module syntax", "web-search.js")
  try {
    new Bun.Transpiler({ loader: "js" }).transformSync(patched)
  } catch (error) {
    throw new AdapterResolutionError(
      "LAYOUT_CHANGED",
      FEATURE,
      platform,
      "transpiler check",
      error instanceof Error ? error.message : String(error),
    )
  }

  const imports: Array<{ parser: string; module: string }> = []
  for (const node of patchedNodes) {
    if (node.type !== "ImportDeclaration") continue
    const specifiers = Array.isArray(node.specifiers) ? (node.specifiers as Array<Record<string, unknown>>) : []
    const modSource = node.source as { value?: string } | undefined
    for (const specifier of specifiers) {
      const imported = specifier.imported as { type?: string; name?: string } | undefined
      const local = specifier.local as { name?: string } | undefined
      if (
        specifier.type === "ImportSpecifier" &&
        imported?.type === "Identifier" &&
        typeof imported.name === "string" &&
        local?.name === "patchedWebSearchModel" &&
        typeof modSource?.value === "string"
      ) {
        imports.push({ parser: imported.name, module: modSource.value })
      }
    }
  }
  if (imports.length !== 1 || !imports[0]) {
    throw new AdapterResolutionError(
      "SYMBOL_MISSING",
      FEATURE,
      platform,
      "parser import",
      `expected 1 patchedWebSearchModel import, found ${imports.length}`,
    )
  }
  const parserImport = imports[0]
  const resolvedParserPath = posix.normalize(posix.join(posix.dirname(owner.path), parserImport.module))
  const parserFile = bundle.files.find((file) => file.path === resolvedParserPath)
  if (!parserFile) {
    throw new AdapterResolutionError(
      "OWNER_MISSING",
      FEATURE,
      platform,
      "parser module",
      `missing imported module ${resolvedParserPath}`,
    )
  }
  requireExport(parserImport.parser, parserFile.text, FEATURE, platform, "parser export", "native-model-parser.js")

  return {
    ownerFile: resolved(owner.path, owner.path, "web search owner"),
    locator: resolved(entry.locator, owner.path, "selection locator"),
    replacement: resolved(entry.replacement, owner.path, "selection replacement"),
    selectionMode: resolved(selectionMode, owner.path, "selection mode"),
    selected: resolved(selected, owner.path, "selected model binding"),
    flagReader: resolved(flagReader, owner.path, "feature flag reader"),
    flagAssignment: resolved(flagAssignment?.[0] ?? null, owner.path, "split flag assignment"),
    smallModel: resolved(small, owner.path, "small model helper"),
    context: resolved(context, owner.path, "loop context"),
    parserModule: resolved(parserFile.path, parserFile.path, "parser module"),
    parserExport: resolved(parserImport.parser, parserFile.path, "parser export"),
  }
}

export type WebSearchRunOutcome = {
  selectionMode: "inline" | "split" | "shared"
  calls: string[]
  flagArgs: Array<[string, boolean]>
  patchedResult: unknown
  nativeResult: unknown
}

export function runWebSearchSelection(
  platform: Platform,
  options: { override: string | undefined; haikuFlag: boolean },
): WebSearchRunOutcome {
  const b = load(platform)
  const shared = b.selectionMode.value === "shared"

  const evalExpr = (expression: string) => {
    const calls: string[] = []
    const flagArgs: Array<[string, boolean]> = []
    const bindings: Record<string, unknown> = {
      process: { env: { CLAUDE_CODE_WEB_SEARCH_MODEL: options.override } },
      patchedWebSearchModel: (model: string) => {
        calls.push("parse")
        return `resolved:${model}`
      },
      [b.flagReader.value]: (key: string, fallback: boolean) => {
        flagArgs.push([key, fallback])
        calls.push("flag")
        return options.haikuFlag
      },
      [b.smallModel.value]: () => {
        calls.push("small")
        return "small-model"
      },
      [b.context.value]: {
        [shared ? "loopModel" : "mainLoopModel"]: () => {
          calls.push("main")
          return "main-model"
        },
      },
    }
    const body = shared
      ? expression
      : `let ${b.flagAssignment.value ? `${b.flagAssignment.value},` : ""}${expression};return ${b.selected.value}`
    const value = new Function(...Object.keys(bindings), body)(...Object.values(bindings))
    return { value, calls, flagArgs }
  }

  const patched = evalExpr(b.replacement.value)
  const native = evalExpr(b.locator.value)
  return {
    selectionMode: b.selectionMode.value,
    calls: patched.calls,
    flagArgs: patched.flagArgs,
    patchedResult: patched.value,
    nativeResult: native.value,
  }
}

export const adapter: Adapter<WebSearchModelBindings> = {
  feature: FEATURE,
  platforms: ["darwin-arm64", "linux-x64"],
  load,
}
