// Thinking-summaries-request adapter.
//
// Resolves the patched interactive-default display resolver, its shared
// summary-setting helper, the disabled-thinking CLI caller guard, and the
// provider/capability display gates across three native graph modules.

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
  requireFunctionDeclaration,
  requireMatchGroups,
  requireSymbol,
  requireUniqueAstNode,
  resolved,
} from "./core"
import { anchoredOwnerFile, extractPatchedFunction, patchFeatureGraph } from "./graph-cache"

const FEATURE = "thinking-summaries-request"
const PATCH_FILE = "thinking-display.toml"
const PATCH_PREFIX = "thinking-display-interactive-default-"

export type ThinkingDisplay = "summarized" | "omitted" | "highlights"
export type ThinkingDisplayInput = {
  explicitDisplay?: ThinkingDisplay
  isNonInteractive: boolean
  outputFormat: string
  verbose: boolean
}
export type ThinkingDisplayResolver = (input: ThinkingDisplayInput) => ThinkingDisplay | undefined

type OwnerSymbols = {
  resolver: string
  settings: string
  summarySetting: string
  noninteractive: string
  capability: string
  displayGate: string
}

const OWNERS: Record<Platform, OwnerSymbols> = {
  "darwin-arm64": {
    resolver: "rda",
    settings: "Rt",
    summarySetting: "f1o",
    noninteractive: "R2s",
    capability: "Scn",
    displayGate: "Scn",
  },
  "linux-x64": {
    resolver: "maa",
    settings: "Rt",
    summarySetting: "yUr",
    noninteractive: "sWs",
    capability: "Vdn",
    displayGate: "Vdn",
  },
}

export type ThinkingSummariesRequestBindings = {
  ownerFile: Resolved<string>
  callerFile: Resolved<string>
  requestFile: Resolved<string>
  resolver: Resolved<string>
  settings: Resolved<string>
  summarySetting: Resolved<string>
  noninteractive: Resolved<string>
  displayGate: Resolved<string>
  resolverOriginal: Resolved<string>
  resolverPatched: Resolved<string>
  settingFunction: Resolved<string>
  noninteractiveFunction: Resolved<string>
  callerGuard: Resolved<string>
  callerBudget: Resolved<string>
  callerExplicit: Resolved<string>
  callerMark: Resolved<string>
  callerMode: Resolved<string>
  callerFormat: Resolved<string>
  callerVerbose: Resolved<string>
  displayGateSource: Resolved<string>
  gateBlocked: Resolved<string>
  gateSupports: Resolved<string>
  gateDirect: Resolved<string>
  gateAlternate: Resolved<string>
  eligibilitySource: Resolved<string>
  eligibleName: Resolved<string>
  enabledBinding: Resolved<string>
  gateBinding: Resolved<string>
  modelBinding: Resolved<string>
  cachedBinding: Resolved<string>
  cacheBinding: Resolved<string>
  keyBinding: Resolved<string>
  retryBinding: Resolved<string>
  displaySource: Resolved<string>
  displayName: Resolved<string>
  configBinding: Resolved<string>
  highlightsBinding: Resolved<string>
  enabledSource: Resolved<string>
  enabledName: Resolved<string>
  enabledConfig: Resolved<string>
  enabledDisabledEnv: Resolved<string>
}

function load(platform: Platform): ThinkingSummariesRequestBindings {
  const version = adapterTargetVersion()
  const owner = OWNERS[platform]
  const ctx = patchFeatureGraph(ROOT, version, platform, PATCH_FILE)
  const patch = requireActivePatch(ctx.entries, version, FEATURE, platform, PATCH_PREFIX)
  const ownerEntry = anchoredOwnerFile(ctx, patch)
  const fns = extractPatchedFunction(ctx, patch)

  requireSymbol(owner.settings, ownerEntry.original, FEATURE, platform, "settings reader")
  const ownerNodes = parseModuleNodes(
    ownerEntry.original,
    FEATURE,
    platform,
    "owner module",
    "thinking-request-native.js",
  )
  const resolverDecl = requireFunctionDeclaration(
    ownerEntry.original,
    ownerNodes,
    owner.resolver,
    FEATURE,
    platform,
    "resolver",
  )
  if (fns.original !== resolverDecl) {
    throw new AdapterResolutionError(
      "LAYOUT_CHANGED",
      FEATURE,
      platform,
      "resolver declaration",
      `patchedFunction original does not match function ${owner.resolver}`,
    )
  }
  const settingFunction = requireFunctionDeclaration(
    ownerEntry.original,
    ownerNodes,
    owner.summarySetting,
    FEATURE,
    platform,
    "summary setting helper",
  )
  const noninteractiveFunction = requireFunctionDeclaration(
    ownerEntry.original,
    ownerNodes,
    owner.noninteractive,
    FEATURE,
    platform,
    "noninteractive predicate",
  )

  const callerEntry = requireAnchorFile(
    ctx.bundle.files,
    ["thinkingDisplay", `${owner.resolver}({explicitDisplay:`],
    FEATURE,
    platform,
    "thinking caller",
  )
  const callerNodes = parseModuleNodes(callerEntry.text, FEATURE, platform, "caller module", "thinking-caller.js")
  const guard = requireUniqueAstNode(
    callerEntry.text,
    callerNodes,
    "IfStatement",
    (text) => /^if\([\w$]+\.type!=="disabled"\)/.test(text) && text.includes(`${owner.resolver}({explicitDisplay:`),
    FEATURE,
    platform,
    "disabled-thinking caller guard",
  ).text
  const [callerBudget] = requireMatchGroups(
    guard,
    FEATURE,
    platform,
    "caller budget",
    /^if\(([\w$]+)\.type!=="disabled"\)/,
  )
  const [callerExplicit, callerMark] = requireMatchGroups(
    guard,
    FEATURE,
    platform,
    "caller explicit/mark",
    /if\(([\w$]+)\)([\w$]+)\(!0\)/,
  )
  const [callerMode, callerFormat] = requireMatchGroups(
    guard,
    FEATURE,
    platform,
    "caller mode/format",
    /let [\w$]+=([\w$]+)\(\),[\w$]+=([\w$]+)\?\?"text"/,
  )
  const [callerVerbose] = requireMatchGroups(guard, FEATURE, platform, "caller verbose", /verbose:([\w$]+)/)

  const requestEntry = requireAnchorFile(
    ctx.bundle.files,
    ["withoutUpdates", '.display==="highlights"'],
    FEATURE,
    platform,
    "thinking request builder",
  )
  const requestNodes = parseModuleNodes(
    requestEntry.text,
    FEATURE,
    platform,
    "request builder",
    "thinking-request-builder.js",
  )
  const displayGateSource = requireFunctionDeclaration(
    requestEntry.text,
    requestNodes,
    owner.displayGate,
    FEATURE,
    platform,
    "display gate",
  )
  const [gateBlocked, gateSupports, gateDirect, gateAlternate] = requireMatchGroups(
    displayGateSource,
    FEATURE,
    platform,
    "display gate predicates",
    /return!([\w$]+)\(\)&&([\w$]+)\(e\)&&\(([\w$]+)\(\)\|\|([\w$]+)\(e\)\)/,
  )
  const eligibilitySource = requireUniqueAstNode(
    requestEntry.text,
    requestNodes,
    "VariableDeclarator",
    (text) =>
      /^[\w$]+=[\w$]+&&/.test(text) && text.includes(`&&${owner.displayGate}(`) && text.includes('==="withoutUpdates"'),
    FEATURE,
    platform,
    "display eligibility",
  ).text
  const [
    eligibleName,
    enabledBinding,
    gateBinding,
    modelBinding,
    cachedBinding,
    cacheBinding,
    keyBinding,
    retryBinding,
  ] = requireMatchGroups(
    eligibilitySource,
    FEATURE,
    platform,
    "display eligibility bindings",
    /^([\w$]+)=([\w$]+)&&([\w$]+)\(([\w$]+)\)&&!([\w$]+)\(([\w$]+),([\w$]+)\)&&\(([\w$]+)==="idle"\|\|\8==="withoutUpdates"\)$/,
  )
  const displaySource = requireUniqueAstNode(
    requestEntry.text,
    requestNodes,
    "VariableDeclarator",
    (text) =>
      /^[\w$]+=![\w$]+\?void 0:/.test(text) &&
      text.includes(`=!${eligibleName}?void 0:`) &&
      text.includes('.display==="highlights"'),
    FEATURE,
    platform,
    "display selection",
  ).text
  const [displayName, configBinding, highlightsBinding] = requireMatchGroups(
    displaySource,
    FEATURE,
    platform,
    "display selection bindings",
    /^([\w$]+)=![\w$]+\?void 0:([\w$]+)\.display==="highlights"&&([\w$]+)\(\)\?"omitted":/,
  )
  const enabledSource = requireUniqueAstNode(
    requestEntry.text,
    requestNodes,
    "VariableDeclarator",
    (text) => /^[\w$]+=[\w$]+\.type!=="disabled"&&!/.test(text),
    FEATURE,
    platform,
    "thinking enabled flag",
  ).text
  const [enabledName, enabledConfig, enabledDisabledEnv] = requireMatchGroups(
    enabledSource,
    FEATURE,
    platform,
    "thinking enabled bindings",
    /^([\w$]+)=([\w$]+)\.type!=="disabled"&&!([\w$]+)$/,
  )
  if (enabledName !== enabledBinding) {
    throw new AdapterResolutionError(
      "LAYOUT_CHANGED",
      FEATURE,
      platform,
      "enabled binding link",
      `expected enabled binding ${enabledBinding}, got ${enabledName}`,
    )
  }

  return {
    ownerFile: resolved(ownerEntry.file, ownerEntry.file, "owner file"),
    callerFile: resolved(callerEntry.path, callerEntry.path, "caller file"),
    requestFile: resolved(requestEntry.path, requestEntry.path, "request builder file"),
    resolver: resolved(owner.resolver, ownerEntry.file, "resolver"),
    settings: resolved(owner.settings, ownerEntry.file, "settings"),
    summarySetting: resolved(owner.summarySetting, ownerEntry.file, "summary setting"),
    noninteractive: resolved(owner.noninteractive, ownerEntry.file, "noninteractive"),
    displayGate: resolved(owner.displayGate, requestEntry.path, "display gate"),
    resolverOriginal: resolved(fns.original, ownerEntry.file, "original resolver"),
    resolverPatched: resolved(fns.patched, ownerEntry.file, "patched resolver"),
    settingFunction: resolved(settingFunction, ownerEntry.file, "setting helper source"),
    noninteractiveFunction: resolved(noninteractiveFunction, ownerEntry.file, "noninteractive source"),
    callerGuard: resolved(guard, callerEntry.path, "disabled caller guard"),
    callerBudget: resolved(callerBudget, callerEntry.path, "caller budget"),
    callerExplicit: resolved(callerExplicit, callerEntry.path, "caller explicit"),
    callerMark: resolved(callerMark, callerEntry.path, "caller mark"),
    callerMode: resolved(callerMode, callerEntry.path, "caller mode"),
    callerFormat: resolved(callerFormat, callerEntry.path, "caller format"),
    callerVerbose: resolved(callerVerbose, callerEntry.path, "caller verbose"),
    displayGateSource: resolved(displayGateSource, requestEntry.path, "display gate source"),
    gateBlocked: resolved(gateBlocked, requestEntry.path, "gate blocked"),
    gateSupports: resolved(gateSupports, requestEntry.path, "gate supports"),
    gateDirect: resolved(gateDirect, requestEntry.path, "gate direct"),
    gateAlternate: resolved(gateAlternate, requestEntry.path, "gate alternate"),
    eligibilitySource: resolved(eligibilitySource, requestEntry.path, "eligibility source"),
    eligibleName: resolved(eligibleName, requestEntry.path, "eligible name"),
    enabledBinding: resolved(enabledBinding, requestEntry.path, "enabled binding"),
    gateBinding: resolved(gateBinding, requestEntry.path, "gate binding"),
    modelBinding: resolved(modelBinding, requestEntry.path, "model binding"),
    cachedBinding: resolved(cachedBinding, requestEntry.path, "cached binding"),
    cacheBinding: resolved(cacheBinding, requestEntry.path, "cache binding"),
    keyBinding: resolved(keyBinding, requestEntry.path, "key binding"),
    retryBinding: resolved(retryBinding, requestEntry.path, "retry binding"),
    displaySource: resolved(displaySource, requestEntry.path, "display source"),
    displayName: resolved(displayName, requestEntry.path, "display name"),
    configBinding: resolved(configBinding, requestEntry.path, "config binding"),
    highlightsBinding: resolved(highlightsBinding, requestEntry.path, "highlights binding"),
    enabledSource: resolved(enabledSource, requestEntry.path, "enabled source"),
    enabledName: resolved(enabledName, requestEntry.path, "enabled name"),
    enabledConfig: resolved(enabledConfig, requestEntry.path, "enabled config"),
    enabledDisabledEnv: resolved(enabledDisabledEnv, requestEntry.path, "enabled disabled env"),
  }
}

export type ThinkingRequestHandles = {
  createResolver: (
    setting: boolean | undefined,
    patched?: boolean,
    readSettings?: () => void,
  ) => ThinkingDisplayResolver
  runSummarySettingHelper: (setting: boolean | undefined) => boolean
  patchedModifiesSummaryHelper: boolean
  runDisabledCallerGuard: (options: {
    setting: boolean | undefined
    explicitDisplay: ThinkingDisplay | undefined
    isNonInteractive: boolean
    outputFormat: string
    verbose: boolean
  }) => { result: Record<string, unknown>; resolverCalls: number }
  runDisplayGate: (options: { blocked: boolean; supported: boolean; direct: boolean; alternate: boolean }) => boolean
  runDisplayEligibility: (options: {
    thinkingEnabled: boolean
    allowed: boolean
    cached: boolean
    retry: string
    preference: ThinkingDisplay
    suppressHighlights: boolean
  }) => ThinkingDisplay | undefined
  runThinkingEnabled: (type: string, disabledEnv: boolean) => boolean
}

export function createThinkingRequestHandles(platform: Platform): ThinkingRequestHandles {
  const b = load(platform)

  const createResolver = (
    setting: boolean | undefined,
    patched = true,
    readSettings?: () => void,
  ): ThinkingDisplayResolver =>
    new Function(
      b.settings.value,
      `${b.settingFunction.value};${b.noninteractiveFunction.value};return (${
        patched ? b.resolverPatched.value : b.resolverOriginal.value
      });`,
    )(() => {
      readSettings?.()
      return setting === undefined ? {} : { showThinkingSummaries: setting }
    }) as ThinkingDisplayResolver

  const noninteractive = new Function(`${b.noninteractiveFunction.value};return ${b.noninteractive.value}`)() as (
    input: ThinkingDisplayInput,
  ) => boolean

  return {
    createResolver,
    runSummarySettingHelper: (setting) => {
      const fn = new Function(b.settings.value, `${b.settingFunction.value};return ${b.summarySetting.value}`)(() => ({
        showThinkingSummaries: setting,
      })) as () => boolean
      return fn()
    },
    patchedModifiesSummaryHelper: b.resolverPatched.value.includes(`function ${b.summarySetting.value}(`),
    runDisabledCallerGuard: ({ setting, explicitDisplay, isNonInteractive, outputFormat, verbose }) => {
      let resolverCalls = 0
      const display = createResolver(setting)
      const bindings: Record<string, unknown> = {
        [b.callerBudget.value]: { type: "disabled" },
        [b.callerExplicit.value]: explicitDisplay,
        [b.callerMark.value]: () => {},
        [b.callerMode.value]: () => isNonInteractive,
        [b.callerFormat.value]: outputFormat,
        [b.callerVerbose.value]: verbose,
        [b.resolver.value]: (input: ThinkingDisplayInput) => {
          resolverCalls++
          return display(input)
        },
        [b.noninteractive.value]: noninteractive,
      }
      const result = new Function(...Object.keys(bindings), `${b.callerGuard.value};return ${b.callerBudget.value}`)(
        ...Object.values(bindings),
      ) as Record<string, unknown>
      return { result, resolverCalls }
    },
    runDisplayGate: ({ blocked, supported, direct, alternate }) => {
      const bindings: Record<string, unknown> = {
        [b.gateBlocked.value]: () => blocked,
        [b.gateSupports.value]: () => supported,
        [b.gateDirect.value]: () => direct,
        [b.gateAlternate.value]: () => alternate,
      }
      const fn = new Function(...Object.keys(bindings), `${b.displayGateSource.value};return ${b.displayGate.value}`)(
        ...Object.values(bindings),
      ) as (model: string) => boolean
      return fn("fixture-model")
    },
    runDisplayEligibility: ({ thinkingEnabled, allowed, cached, retry, preference, suppressHighlights }) => {
      const bindings: Record<string, unknown> = {
        [b.enabledBinding.value]: thinkingEnabled,
        [b.gateBinding.value]: () => allowed,
        [b.modelBinding.value]: "fixture-model",
        [b.cachedBinding.value]: () => cached,
        [b.cacheBinding.value]: {},
        [b.keyBinding.value]: "display-rejected",
        [b.retryBinding.value]: retry,
        [b.configBinding.value]: { display: preference },
        [b.highlightsBinding.value]: () => suppressHighlights,
      }
      const fn = new Function(
        ...Object.keys(bindings),
        `let ${b.eligibilitySource.value},${b.displaySource.value};return ${b.displayName.value}`,
      )
      return fn(...Object.values(bindings)) as ThinkingDisplay | undefined
    },
    runThinkingEnabled: (type, disabledEnv) => {
      const fn = new Function(
        b.enabledConfig.value,
        b.enabledDisabledEnv.value,
        `let ${b.enabledSource.value};return ${b.enabledName.value}`,
      )
      return fn({ type, display: "summarized" }, disabledEnv) as boolean
    },
  }
}

export const adapter: Adapter<ThinkingSummariesRequestBindings> = {
  feature: FEATURE,
  platforms: ["darwin-arm64", "linux-x64"],
  load,
}
