// Per-model-context-window adapter.
//
// Patches `patches/per-model-context-window.toml` in memory, locates the
// patched context-window resolver, optional lazy initializer, and export block
// on both platforms, and injects the test harness into a rendered copy.

import { readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import {
  type Adapter,
  AdapterResolutionError,
  adapterTargetVersion,
  type Platform,
  type Resolved,
  ROOT,
  resolved,
} from "./core"
import { patchedFileText, patchFeatureGraph } from "./graph-cache"

const FEATURE = "per-model-context-window"
const PATCH_FILE = "per-model-context-window.toml"

const RESOLVER_PATTERN =
  /function ([A-Za-z_$][\w$]*)\([A-Za-z_$][\w$]*,[A-Za-z_$][\w$]*(?:,[A-Za-z_$][\w$]*(?:=\{context1mBeta:[^{}]+\})?)?\)\{let __acc_model_context_key=/

export type PerModelContextWindowBindings = {
  ownerFile: Resolved<string>
  resolver: Resolved<string>
  initializer: Resolved<string | null>
  hasExportBlock: Resolved<boolean>
}

const cache = new Map<string, PerModelContextWindowBindings>()

function load(platform: Platform): PerModelContextWindowBindings {
  const version = adapterTargetVersion()
  const key = `${ROOT}\0${version}\0${platform}`
  const hit = cache.get(key)
  if (hit) return hit

  const ctx = patchFeatureGraph(ROOT, version, platform, PATCH_FILE)
  const matches = [...ctx.outcome.changedFiles].filter((file) =>
    patchedFileText(ctx, file).includes("__acc_model_context_key"),
  )
  if (matches.length !== 1 || !matches[0]) {
    throw new AdapterResolutionError(
      matches.length === 0 ? "OWNER_MISSING" : "OWNER_AMBIGUOUS",
      FEATURE,
      platform,
      "context-window owner",
      `expected 1 patched file with __acc_model_context_key, found ${matches.length}`,
    )
  }
  const ownerFile = matches[0]
  const source = patchedFileText(ctx, ownerFile)
  const resolverMatch = source.match(RESOLVER_PATTERN)
  if (!resolverMatch?.[1] || resolverMatch.index === undefined) {
    throw new AdapterResolutionError(
      "SYMBOL_MISSING",
      FEATURE,
      platform,
      "context-window resolver",
      "could not locate graph context-window resolver",
    )
  }
  const initializer =
    source.slice(resolverMatch.index).match(/var ([A-Za-z_$][\w$]*)=[A-Za-z_$][\w$]*\(\(\)=>\{/)?.[1] ?? null
  const hasExportBlock = source.lastIndexOf("export{") !== -1
  if (!hasExportBlock) {
    throw new AdapterResolutionError(
      "LAYOUT_CHANGED",
      FEATURE,
      platform,
      "module export block",
      `could not locate graph module exports in ${ownerFile}`,
    )
  }

  const result: PerModelContextWindowBindings = {
    ownerFile: resolved(ownerFile, ownerFile, "context-window owner"),
    resolver: resolved(resolverMatch[1], ownerFile, "context-window resolver"),
    initializer: resolved(initializer, ownerFile, "lazy module initializer"),
    hasExportBlock: resolved(hasExportBlock, ownerFile, "module export block"),
  }
  cache.set(key, result)
  return result
}

export function injectContextWindowHarness(renderedEntrypoint: string, platform: Platform): string {
  const b = load(platform)
  const graphFile = join(renderedEntrypoint, "..", "graph.patched", platform, b.ownerFile.value)
  const source = readFileSync(graphFile, "utf8")
  const exportIndex = source.lastIndexOf("export{")
  if (exportIndex === -1) throw new Error("could not locate graph module exports")
  const policy = ",{context1mBeta:false,longContextCredits:false}"
  const resolver = b.resolver.value
  const init = b.initializer.value
  const harness = `${init ? `${init}();` : ""}console.log(JSON.stringify({alpha:${resolver}("alpha/model",[]${policy}),beta:${resolver}("beta-model",[]${policy}),tagged:${resolver}("alpha/model[1m]",[]${policy}),fallback:${resolver}("unconfigured-model",[]${policy})}));process.exit(0);`
  writeFileSync(graphFile, `${source.slice(0, exportIndex)}${harness}${source.slice(exportIndex)}`)
  return graphFile
}

export const adapter: Adapter<PerModelContextWindowBindings> = {
  feature: FEATURE,
  platforms: ["darwin-arm64", "linux-x64"],
  load,
}
