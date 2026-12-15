// Local-prompt-ablation adapter.
//
// Patches `patches/local-prompt-ablation.toml` in memory against the cached
// staged graph, verifies static patch assertions, extracts the patched config,
// rewrite, and emit functions + every minified dependency they call, and
// exposes a typed runtime instantiation factory.

import { evaluateStaticPatchTests, type StaticPatchTest } from "../../lib/patch-tests"
import {
  type Adapter,
  AdapterResolutionError,
  adapterTargetVersion,
  type Platform,
  parseModuleNodes,
  type Resolved,
  ROOT,
  requireAnchorFile,
  requireMatchGroups,
  resolved,
} from "./core"
import { patchedFileText, patchFeatureGraph } from "./graph-cache"

const FEATURE = "local-prompt-ablation"
const PATCH_FILE = "local-prompt-ablation.toml"

export type PromptConfig = { strings: string[]; matched: Set<string> }
export type AblationScenario = {
  explicitLocalJson?: string
  allowServedToolText?: string
  cachedRemoteStrings: string[]
  modelMixStrings?: string[]
}

export type LocalPromptAblationBindings = {
  ownerFile: Resolved<string>
  configName: Resolved<string>
  rewriteName: Resolved<string>
  emitName: Resolved<string>
  configSource: Resolved<string>
  rewriteSource: Resolved<string>
  emitSource: Resolved<string>
  nativeEmitSignature: Resolved<string>
  rewriteContext: Resolved<string>
  parserName: Resolved<string>
  environmentName: Resolved<string>
  warningName: Resolved<string>
  analyticsName: Resolved<string>
  errorName: Resolved<string>
  cacheName: Resolved<string>
  cacheKeyName: Resolved<string>
  skipName: Resolved<string>
  sentinelName: Resolved<string>
  stateName: Resolved<string>
  modelMixStateName: Resolved<string | null>
}

const cache = new Map<string, LocalPromptAblationBindings>()

function declarations(source: string, platform: Platform, role: string): Array<{ name: string; source: string }> {
  const nodes = parseModuleNodes(source, FEATURE, platform, role, "local-prompt-ablation-native.js")
  const result: Array<{ name: string; source: string }> = []
  for (const node of nodes) {
    const id = node.id as { name?: string } | undefined
    if (node.type === "FunctionDeclaration" && typeof id?.name === "string") {
      result.push({ name: id.name, source: source.slice(node.start, node.end) })
    }
  }
  return result
}

function uniqueDeclaration(
  decls: Array<{ name: string; source: string }>,
  predicate: (source: string) => boolean,
  platform: Platform,
  role: string,
): { name: string; source: string } {
  const matches = decls.filter((decl) => predicate(decl.source))
  if (matches.length !== 1 || !matches[0]) {
    throw new AdapterResolutionError(
      matches.length === 0 ? "SYMBOL_MISSING" : "SYMBOL_AMBIGUOUS",
      FEATURE,
      platform,
      role,
      `expected 1 matching function declaration, found ${matches.length}`,
    )
  }
  return matches[0]
}

function load(platform: Platform): LocalPromptAblationBindings {
  const version = adapterTargetVersion()
  const key = `${ROOT}\0${version}\0${platform}`
  const hit = cache.get(key)
  if (hit) return hit

  const ctx = patchFeatureGraph(ROOT, version, platform, PATCH_FILE)
  const owner = requireAnchorFile(
    ctx.bundle.files,
    ["CLAUDE_CODE_REMOVE_PROMPT_STRINGS", "tengu_remove_prompt_strings_applied"],
    FEATURE,
    platform,
    "prompt ablation owner",
  )
  const patchedSource = patchedFileText(ctx, owner.path)
  const staticTests = ctx.active.flatMap((entry) => (entry.tests ?? []).filter((t) => t.kind === "static"))
  const renderedBundle = ctx.bundle.files.map((file) => ctx.outcome.texts.get(file.path) ?? file.text).join("\n")
  const failedStatic = evaluateStaticPatchTests(renderedBundle, staticTests as StaticPatchTest[]).filter((r) => !r.ok)
  if (failedStatic.length > 0) {
    throw new AdapterResolutionError(
      "LAYOUT_CHANGED",
      FEATURE,
      platform,
      "static patch assertions",
      failedStatic.map((r) => r.name).join(", "),
    )
  }

  const patchedDecls = declarations(patchedSource, platform, "patched ablation declarations")
  const nativeDecls = declarations(owner.text, platform, "native ablation declarations")
  const config = uniqueDeclaration(
    patchedDecls,
    (body) => body.includes("CLAUDE_CODE_REMOVE_PROMPT_STRINGS"),
    platform,
    "config function",
  )
  const rewrite = uniqueDeclaration(
    patchedDecls,
    (body) => body.includes("promptAblation") && body.includes("replaceAll"),
    platform,
    "rewrite function",
  )
  const nativeEmit = uniqueDeclaration(
    nativeDecls,
    (body) => body.includes("tengu_remove_prompt_strings_applied"),
    platform,
    "native emit function",
  )
  const emit = uniqueDeclaration(
    patchedDecls,
    (body) => body.startsWith(`function ${nativeEmit.name}(`),
    platform,
    "patched emit function",
  )

  const [parserName, environmentName] = requireMatchGroups(
    config.source,
    FEATURE,
    platform,
    "parser/environment",
    /([\w$]+)\(([\w$]+)\.CLAUDE_CODE_REMOVE_PROMPT_STRINGS,!1\)/,
  )
  const [warningName] = requireMatchGroups(
    config.source,
    FEATURE,
    platform,
    "warning logger",
    /([\w$]+)\(`prompt ablation: ignoring /,
  )
  const [analyticsName] = requireMatchGroups(
    nativeEmit.source,
    FEATURE,
    platform,
    "analytics emitter",
    /([\w$]+)\("tengu_remove_prompt_strings_applied",/,
  )
  const [errorName] = requireMatchGroups(
    rewrite.source,
    FEATURE,
    platform,
    "error handler",
    /matched:new Set\},([\w$]+)\([\w$]+\),e\}\}$/,
  )
  const [cacheName, cacheKeyName] = requireMatchGroups(
    config.source,
    FEATURE,
    platform,
    "remote cache",
    /([\w$]+)\(\)\?\.\[([\w$]+)\]/,
  )
  const [rewriteContext, skipName, sentinelName] = requireMatchGroups(
    rewrite.source,
    FEATURE,
    platform,
    "skip gate/sentinel",
    /^function [\w$]+\(e,([\w$]+)\)\{if\(([\w$]+)\(\1\)\|\|e===([\w$]+)\)return e;/,
  )
  const [stateName] = requireMatchGroups(
    rewrite.source,
    FEATURE,
    platform,
    "state accessor",
    /let [\w$]+=([\w$]+)\(\);try\{/,
  )
  const modelMixStateName = rewrite.source.match(/([\w$]+)\(\)\.modelMix\?\.mix\.removePromptStrings/)?.[1] ?? null
  const expectedCount = modelMixStateName ? 4 : 3
  if (ctx.active.length !== expectedCount) {
    throw new AdapterResolutionError(
      "LAYOUT_CHANGED",
      FEATURE,
      platform,
      "active patch count",
      `expected ${expectedCount} active patches, found ${ctx.active.length}`,
    )
  }

  const result: LocalPromptAblationBindings = {
    ownerFile: resolved(owner.path, owner.path, "owner file"),
    configName: resolved(config.name, owner.path, "config function"),
    rewriteName: resolved(rewrite.name, owner.path, "rewrite function"),
    emitName: resolved(emit.name, owner.path, "emit function"),
    configSource: resolved(config.source, owner.path, "config source"),
    rewriteSource: resolved(rewrite.source, owner.path, "rewrite source"),
    emitSource: resolved(emit.source, owner.path, "emit source"),
    nativeEmitSignature: resolved(
      nativeEmit.source.slice(0, nativeEmit.source.indexOf(")") + 1),
      owner.path,
      "native emit signature",
    ),
    rewriteContext: resolved(rewriteContext, owner.path, "rewrite context parameter"),
    parserName: resolved(parserName, owner.path, "parser"),
    environmentName: resolved(environmentName, owner.path, "environment"),
    warningName: resolved(warningName, owner.path, "warning logger"),
    analyticsName: resolved(analyticsName, owner.path, "analytics emitter"),
    errorName: resolved(errorName, owner.path, "error handler"),
    cacheName: resolved(cacheName, owner.path, "remote cache"),
    cacheKeyName: resolved(cacheKeyName, owner.path, "remote cache key"),
    skipName: resolved(skipName, owner.path, "native mode skip"),
    sentinelName: resolved(sentinelName, owner.path, "native sentinel"),
    stateName: resolved(stateName, owner.path, "state accessor"),
    modelMixStateName: resolved(modelMixStateName, owner.path, "modelMix state accessor"),
  }
  cache.set(key, result)
  return result
}

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
}

export type AblationRuntimeInstance = {
  config: () => PromptConfig
  rewrite: (text: string, context: unknown) => string
  state: { promptAblation?: PromptConfig }
  cacheReads: () => number
  analyticsCalls: Array<{ name: unknown; metadata: unknown }>
  errors: unknown[]
  modelMixReads: () => number
}

export type LocalPromptAblationHandles = {
  hasNativeModeGate: boolean
  hasModelMix: boolean
  rewritePreservesReplaceAll: boolean
  rewriteTracksMatched: boolean
  emitIsNoop: boolean
  emitMentionsTelemetry: boolean
  instantiate: (scenario: AblationScenario) => AblationRuntimeInstance
}

export function createLocalPromptAblationHandles(platform: Platform): LocalPromptAblationHandles {
  const b = load(platform)
  const instantiate = (scenario: AblationScenario): AblationRuntimeInstance => {
    const state: { promptAblation?: PromptConfig } = {}
    const analyticsCalls: Array<{ name: unknown; metadata: unknown }> = []
    const errors: unknown[] = []
    let cacheReads = 0
    let modelMixReads = 0
    const remoteCacheRead = () => {
      cacheReads++
      return { remove_prompt_strings: scenario.cachedRemoteStrings }
    }
    const factory = new Function(
      b.environmentName.value,
      "process",
      b.parserName.value,
      b.cacheName.value,
      b.cacheKeyName.value,
      b.warningName.value,
      b.analyticsName.value,
      b.errorName.value,
      b.skipName.value,
      b.sentinelName.value,
      b.stateName.value,
      ...(b.modelMixStateName.value ? [b.modelMixStateName.value] : []),
      `${b.configSource.value}\n${b.rewriteSource.value}\n${b.emitSource.value}\nreturn { config: ${b.configName.value}, rewrite: ${b.rewriteName.value} }`,
    ) as (...args: unknown[]) => { config: () => PromptConfig; rewrite: (text: string, context: unknown) => string }

    const fns = factory(
      { CLAUDE_CODE_REMOVE_PROMPT_STRINGS: scenario.explicitLocalJson },
      { env: { CLAUDE_CODE_ALLOW_SERVED_TOOL_TEXT: scenario.allowServedToolText } },
      (value: string) => JSON.parse(value),
      remoteCacheRead,
      "remove_prompt_strings",
      () => undefined,
      (name: unknown, metadata: unknown) => analyticsCalls.push({ name, metadata }),
      (error: unknown) => errors.push(error),
      (context: unknown) => record(context) && context.nativeSkip === true,
      Symbol("native-sentinel"),
      () => state,
      ...(b.modelMixStateName.value
        ? [
            () => {
              modelMixReads++
              return { modelMix: { mix: { removePromptStrings: scenario.modelMixStrings ?? [] } } }
            },
          ]
        : []),
    )

    return {
      config: fns.config,
      rewrite: fns.rewrite,
      state,
      cacheReads: () => cacheReads,
      analyticsCalls,
      errors,
      modelMixReads: () => modelMixReads,
    }
  }

  return {
    hasNativeModeGate: b.rewriteSource.value.includes(
      `if(${b.skipName.value}(${b.rewriteContext.value})||e===${b.sentinelName.value})return e;`,
    ),
    hasModelMix: b.modelMixStateName.value !== null,
    rewritePreservesReplaceAll: /([\w$]+)=\1\.replaceAll\([\w$]+,""\)/.test(b.rewriteSource.value),
    rewriteTracksMatched:
      b.rewriteSource.value.includes(".matched.has(") || b.rewriteSource.value.includes(".matched.add("),
    emitIsNoop: b.emitSource.value === `${b.nativeEmitSignature.value}{}`,
    emitMentionsTelemetry: b.emitSource.value.includes("tengu_remove_prompt_strings_applied"),
    instantiate,
  }
}

export const adapter: Adapter<LocalPromptAblationBindings> = {
  feature: FEATURE,
  platforms: ["darwin-arm64", "linux-x64"],
  load,
}
