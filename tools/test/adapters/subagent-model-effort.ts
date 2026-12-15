// Subagent-model-effort adapter.
//
// Resolves both native seams exercised by `subagent-model-effort-runtime.test.ts`:
// 1. The patched Agent launcher's initialization + effort-calculation slice.
// 2. The native teammate launcher's `--effort` CLI flag serializer.

import { parseSync } from "oxc-parser"
import {
  type Adapter,
  AdapterResolutionError,
  adapterTargetVersion,
  type Platform,
  type Resolved,
  ROOT,
  requireActivePatch,
  requireAnchorFile,
  requireCapture,
  resolved,
} from "./core"
import { extractPatchedFunction, patchFeatureGraph } from "./graph-cache"

const FEATURE = "subagent-model-effort"
const PATCH_FILE = "subagent-model-effort.toml"

export type AgentDefinition = { effort?: string }
export type AgentLauncherResult = {
  absolute?: string
  relative?: string
  override?: string
  model?: string
  definition: AgentDefinition
  requestEffort?: string
  teammateEffort?: string
  adjustments: number[]
  resolutionEfforts: Array<string | undefined>
}

export type SubagentModelEffortBindings = {
  initialization: Resolved<string>
  calculation: Resolved<string>
  hasPolicyDeclaration: Resolved<boolean>
  input: Resolved<string>
  absolute: Resolved<string>
  model: Resolved<string>
  relative: Resolved<string>
  definition: Resolved<string>
  fork: Resolved<string>
  modelAlias: Resolved<string>
  modelFactsHelper: Resolved<string>
  modelFactsDetached: Resolved<string>
  requestEffort: Resolved<string>
  remote: Resolved<string>
  toolContext: Resolved<string>
  pickedEffortModelHelper: Resolved<string | null>
  teammateExpression: Resolved<string>
  teammateDefinition: Resolved<string>
  definitionPolicyHelper: Resolved<string | null>
  definitionPolicyParentReader: Resolved<string | null>
  relativeEffortFlag: Resolved<string>
  coordinatorGuard: Resolved<string>
  settings: Resolved<string>
  permissionEffortResolver: Resolved<string>
  nativeRelativeAdjustment: Resolved<string>
  usageCreditGuard: Resolved<string>
  restrictionNotice: Resolved<{ factory: string; progress: string } | null>
  modelUsageGuard: Resolved<string | null>
  teammateSerializer: Resolved<string>
  teammateChoiceExpression: Resolved<string>
  teammateExplicit: Resolved<string>
  teammateInherited: Resolved<string>
  teammateLevel: Resolved<string>
  teammateFlags: Resolved<string>
  teammateFormat: Resolved<string>
}

function load(platform: Platform): SubagentModelEffortBindings {
  const version = adapterTargetVersion()
  const ctx = patchFeatureGraph(ROOT, version, platform, PATCH_FILE)
  const patch = requireActivePatch(ctx.entries, version, FEATURE, platform, "agent-effective-effort-")
  const { file, patched: source } = extractPatchedFunction(ctx, patch)

  const cap = (text: string, role: string, pattern: RegExp) =>
    resolved(requireCapture(text, FEATURE, platform, role, pattern), file, role)

  const native = parseSync("agent-launcher.js", source).program.body[0]
  if (native?.type !== "FunctionDeclaration" || !native.body) {
    throw new AdapterResolutionError("LAYOUT_CHANGED", FEATURE, platform, "agent launcher", "not a FunctionDeclaration")
  }
  const [initializers, coordinatorGuard] = native.body.body
  if (initializers?.type !== "VariableDeclaration" || coordinatorGuard?.type !== "IfStatement") {
    throw new AdapterResolutionError(
      "LAYOUT_CHANGED",
      FEATURE,
      platform,
      "effort initialization",
      "shipped Agent effort initialization boundaries changed",
    )
  }
  const initialization = source.slice(initializers.start, coordinatorGuard.end)
  const effortStart = source.indexOf("if(patchedAgentEffort!==void 0")
  const policyDeclaration = native.body.body.find(
    (statement) =>
      statement.type === "VariableDeclaration" &&
      source.slice(statement.start, statement.end).includes('"inherit"') &&
      source.slice(statement.start, statement.end).includes("spawnedByWorkflowRunId"),
  )
  const tail = source.slice(effortStart).match(/;([\w$]+)=[\w$]+\?\.agentDefinition\?\?\1;/)
  if (effortStart < 0 || !tail || tail.index === undefined || !tail[1]) {
    throw new AdapterResolutionError(
      "LAYOUT_CHANGED",
      FEATURE,
      platform,
      "effort calculation",
      "shipped Agent effort calculation boundaries changed",
    )
  }
  const calculation = source.slice(policyDeclaration?.start ?? effortStart, effortStart + tail.index + tail[0].length)
  const definition = tail[1]

  const forkSelection = calculation.match(/let ([\w$]+)=([\w$]+)\?"inherit":([\w$]+),/)
  const modelFacts = calculation.match(
    /await ([\w$]+)\(\{agentDefinition:([\w$]+),model:([\w$]+),toolUseContext:([\w$]+),run:"spawn",detached:([\w$]+)/,
  )
  if (!forkSelection?.[2] || !forkSelection[3] || modelFacts?.[2] !== definition || !modelFacts[1] || !modelFacts[5]) {
    throw new AdapterResolutionError(
      "LAYOUT_CHANGED",
      FEATURE,
      platform,
      "model selection",
      "shipped Agent model selection changed",
    )
  }
  const toolContext = requireCapture(source, FEATURE, platform, "tool context", /effortState:([\w$]+)\.getAppState/)
  const notice = calculation.match(/onModelRestricted:([\w$]+)\(([\w$]+)\.agentType,([\w$]+)\)/)
  const usage = calculation.match(/=([\w$]+)\.model;if\(!([\w$]+)\(([\w$]+)\)\)[\w$]+\([\w$]+\);/)
  if (!policyDeclaration && (notice?.[2] !== definition || usage?.[3] !== definition)) {
    throw new AdapterResolutionError(
      "LAYOUT_CHANGED",
      FEATURE,
      platform,
      "model resolution",
      "expected the direct launcher to use the selected definition for restriction notices and usage tracking",
    )
  }
  const pickedEffortModel = calculation.match(/pickedEffortModel:([\w$]+)\(([\w$]+)\)/)
  if (pickedEffortModel && pickedEffortModel[2] !== toolContext) {
    throw new AdapterResolutionError(
      "LAYOUT_CHANGED",
      FEATURE,
      platform,
      "picked-effort model",
      "shipped Agent picked-effort model uses an unexpected context",
    )
  }
  const teammateFallback = source.match(/effort:(patchedAgentEffort\?\?(?:[\w$]+\?\?)?([\w$]+)\?\.effort)/)
  if (!teammateFallback?.[1] || !teammateFallback[2]) {
    throw new AdapterResolutionError(
      "SYMBOL_MISSING",
      FEATURE,
      platform,
      "teammate effort fallback",
      "shipped teammate effort fallback missing",
    )
  }
  const definitionPolicy =
    policyDeclaration &&
    source
      .slice(policyDeclaration.start, policyDeclaration.end)
      .match(/:([\w$]+)\(([\w$]+),\{parentModel:((?:[\w$]+\([\w$]+\)|[\w$]+\.loopModel)),callModel:([\w$]+),/)
  if (policyDeclaration && (!definitionPolicy?.[1] || !definitionPolicy[3] || definitionPolicy[2] !== definition)) {
    throw new AdapterResolutionError(
      "LAYOUT_CHANGED",
      FEATURE,
      platform,
      "definition policy",
      "shipped Agent definition policy changed",
    )
  }

  // Native teammate CLI serializer
  const teammateFile = requireAnchorFile(
    ctx.bundle.files,
    ["tmux_pane_id", '"--agent-id"'],
    FEATURE,
    platform,
    "teammate launcher",
  )
  const forwarded = [
    ...teammateFile.text.matchAll(
      /([\w$]+)\(\{planModeRequired:[\w$]+,permissionMode:[^,]+,proactivityLevel:[^,]+,autoPickedByLevel:[^,]+,sessionEffort:[\w$]+\([^;]+?\)\.sessionEffort,effort:[\w$]+\.effort,permissionRules:/g,
    ),
  ]
  if (forwarded.length !== 1 || !forwarded[0]?.[1]) {
    throw new AdapterResolutionError(
      "LAYOUT_CHANGED",
      FEATURE,
      platform,
      "teammate serializer call",
      `expected 1 forwarded call, found ${forwarded.length}`,
    )
  }
  const serializer = forwarded[0][1]
  const helper = parseSync("teammate-launcher.js", teammateFile.text).program.body.find(
    (node) => node.type === "FunctionDeclaration" && node.id?.name === serializer,
  )
  if (!helper) {
    throw new AdapterResolutionError(
      "SYMBOL_MISSING",
      FEATURE,
      platform,
      "teammate argument serializer",
      `function ${serializer} missing in ${teammateFile.path}`,
    )
  }
  const helperBody = teammateFile.text.slice(helper.start, helper.end)
  if ([...helperBody.matchAll(/"--effort"/g)].length !== 1) {
    throw new AdapterResolutionError(
      "LAYOUT_CHANGED",
      FEATURE,
      platform,
      "teammate --effort flag",
      "expected exactly one --effort flag in serializer",
    )
  }
  const choice = helperBody.match(
    /let ([\w$]+)=([\w$]+)\?\?\(([\w$]+)&&([\w$]+)\(\3\)\);if\(\1!==void 0\)([\w$]+)\.push\(([\w$]+)\("--effort",\1\)\);/,
  )
  if (!choice?.[0] || !choice[2] || !choice[3] || !choice[4] || !choice[5] || !choice[6]) {
    throw new AdapterResolutionError(
      "LAYOUT_CHANGED",
      FEATURE,
      platform,
      "teammate effort choice",
      "native teammate effort serialization changed",
    )
  }

  return {
    initialization: resolved(initialization, file, "initialization"),
    calculation: resolved(calculation, file, "calculation"),
    hasPolicyDeclaration: resolved(Boolean(policyDeclaration), file, "policy declaration"),
    input: cap(source, "Agent input", /agentInput:([\w$]+)/),
    absolute: cap(source, "absolute effort", /patchedAgentEffort=([\w$]+);if/),
    model: cap(source, "requested model", /;if\([^;]+\)([\w$]+)=patchedAgentEffort=/),
    relative: cap(source, "relative effort", /patchedAgentEffort=[\w$]+=([\w$]+)=void 0/),
    definition: resolved(definition, file, "agent definition"),
    fork: resolved(forkSelection[2], file, "fork flag"),
    modelAlias: resolved(forkSelection[3], file, "model alias"),
    modelFactsHelper: resolved(modelFacts[1], file, "model facts helper"),
    modelFactsDetached: resolved(modelFacts[5], file, "model facts detached"),
    requestEffort: cap(calculation, "request effort", /,([\w$]+)=[\w$]+\?void 0:[\w$]+\?\?[\w$]+;/),
    remote: cap(calculation, "remote predicate", /let [\w$]+=([\w$]+)\?void 0:/),
    toolContext: resolved(toolContext, file, "tool context"),
    pickedEffortModelHelper: resolved(pickedEffortModel?.[1] ?? null, file, "picked-effort model helper"),
    teammateExpression: resolved(teammateFallback[1], file, "teammate effort expression"),
    teammateDefinition: resolved(teammateFallback[2], file, "teammate definition"),
    definitionPolicyHelper: resolved(definitionPolicy?.[1] ?? null, file, "definition policy helper"),
    definitionPolicyParentReader: resolved(
      definitionPolicy?.[3]?.match(/^([\w$]+)\(/)?.[1] ?? null,
      file,
      "definition policy parent reader",
    ),
    relativeEffortFlag: cap(initialization, "relative effort flag", /,[\w$]+=([\w$]+)\(\)&&/),
    coordinatorGuard: cap(
      source,
      "coordinator guard",
      /if\(([\w$]+)\(\)&&[\w$]+\.CLAUDE_CODE_COORDINATOR_FORCE_WORKER_INHERIT_MODEL/,
    ),
    settings: cap(source, "settings", /if\([\w$]+\(\)&&([\w$]+)\.CLAUDE_CODE_COORDINATOR_FORCE_WORKER_INHERIT_MODEL/),
    permissionEffortResolver: cap(source, "permission effort resolver", /:([\w$]+)\(\{agentDefinition:[\w$]+,isFork:/),
    nativeRelativeAdjustment: cap(
      source,
      "native relative adjustment",
      /\?([\w$]+)\([\w$]+,[\w$]+\.subagentEffort,[\w$]+===/,
    ),
    usageCreditGuard: cap(calculation, "usage-credit guard", /if\(![\w$]+&&([\w$]+)\([\w$]+,[\w$]+\.rootToolSurface/),
    restrictionNotice: resolved(
      notice ? { factory: notice[1], progress: notice[3] } : null,
      file,
      "model restriction notification",
    ),
    modelUsageGuard: resolved(usage?.[2] ?? null, file, "model usage guard"),
    teammateSerializer: resolved(serializer, teammateFile.path, "teammate serializer"),
    teammateChoiceExpression: resolved(choice[0], teammateFile.path, "teammate choice expression"),
    teammateExplicit: resolved(choice[2], teammateFile.path, "teammate explicit effort"),
    teammateInherited: resolved(choice[3], teammateFile.path, "teammate inherited session effort"),
    teammateLevel: resolved(choice[4], teammateFile.path, "teammate level extractor"),
    teammateFlags: resolved(choice[5], teammateFile.path, "teammate flags array"),
    teammateFormat: resolved(choice[6], teammateFile.path, "teammate flag formatter"),
  }
}

export function createAgentLauncherRunner(platform: Platform): {
  hasPolicyDeclaration: boolean
  run: (
    effort?: string,
    coordinator?: boolean,
    relativeEnabled?: boolean,
    isFork?: boolean,
    policyEffort?: string,
  ) => Promise<AgentLauncherResult>
} {
  const b = load(platform)
  const run = async (
    effort?: string,
    coordinator = false,
    relativeEnabled = true,
    isFork = false,
    policyEffort?: string,
  ): Promise<AgentLauncherResult> => {
    const adjustments: number[] = []
    const resolutionEfforts: Array<string | undefined> = []
    const context = {
      getAppState: () => ({}),
      permissionLayers: [],
      loopModel: "parent-model",
      rootToolSurface: { mainLoopModel: "parent-model" },
    }
    const bindings: Record<string, unknown> = {
      [b.input.value]: { effort, model: "custom-worker" },
      [b.relativeEffortFlag.value]: () => relativeEnabled,
      [b.coordinatorGuard.value]: () => coordinator,
      [b.settings.value]: { CLAUDE_CODE_COORDINATOR_FORCE_WORKER_INHERIT_MODEL: true },
      [b.fork.value]: isFork,
      [b.permissionEffortResolver.value]: (options: {
        agentDefinition: AgentDefinition
        pickedEffortModel?: string
      }) => {
        if (b.pickedEffortModelHelper.value && options.pickedEffortModel !== "parent-model") {
          throw new Error(`unexpected pickedEffortModel: ${String(options.pickedEffortModel)}`)
        }
        return { agentDefinition: options.agentDefinition, subagentEffort: options.agentDefinition.effort }
      },
      [b.nativeRelativeAdjustment.value]: (_model: string, _base: string, direction: number) => {
        adjustments.push(direction)
        return direction === 1 ? "high" : "low"
      },
      [b.toolContext.value]: context,
      [b.teammateDefinition.value]: { effort: "medium" },
      [b.definition.value]: { effort: "medium" },
      [b.remote.value]: false,
      [b.modelFactsHelper.value]: async (options: {
        agentDefinition: AgentDefinition
        model?: string
        toolUseContext: unknown
        run: string
      }) => {
        if (options.toolUseContext !== context) throw new Error("unexpected toolUseContext")
        if (options.run !== "spawn") throw new Error(`unexpected run mode: ${options.run}`)
        resolutionEfforts.push(options.agentDefinition.effort)
        return { model: options.model && options.model !== "inherit" ? options.model : context.loopModel }
      },
      [b.modelFactsDetached.value]: false,
      [b.usageCreditGuard.value]: () => false,
    }
    if (b.restrictionNotice.value) {
      bindings[b.restrictionNotice.value.factory] = () => undefined
      bindings[b.restrictionNotice.value.progress] = undefined
    }
    if (b.modelUsageGuard.value) bindings[b.modelUsageGuard.value] = () => true
    if (b.definitionPolicyHelper.value) {
      bindings[b.definitionPolicyHelper.value] = (
        definition: AgentDefinition,
        options: { parentModel: string; callModel: string | undefined; inheritedLayers: unknown[]; isResume: boolean },
      ) => {
        const expectedCallModel = isFork ? "inherit" : coordinator ? undefined : "custom-worker"
        if (
          options.parentModel !== "parent-model" ||
          options.callModel !== expectedCallModel ||
          options.inheritedLayers !== context.permissionLayers ||
          options.isResume !== false
        ) {
          throw new Error(`unexpected definition policy options: ${JSON.stringify(options)}`)
        }
        return { definition: { ...definition, effort: policyEffort ?? definition.effort } }
      }
    }
    if (b.definitionPolicyParentReader.value) {
      bindings[b.definitionPolicyParentReader.value] = (actualContext: unknown) => {
        if (actualContext !== context) throw new Error("unexpected parent reader context")
        return "parent-model"
      }
    }
    if (b.pickedEffortModelHelper.value) {
      bindings[b.pickedEffortModelHelper.value] = (actualContext: unknown) => {
        if (actualContext !== context) throw new Error("unexpected picked-effort model context")
        return "parent-model"
      }
    }

    const result = (await new Function(
      ...Object.keys(bindings),
      `return (async()=>{${b.initialization.value}let ${b.modelAlias.value}=${b.model.value};${b.calculation.value}return {absolute:${b.absolute.value},relative:${b.relative.value},override:patchedAgentEffort,model:${b.model.value},definition:${b.definition.value},requestEffort:${b.requestEffort.value},teammateEffort:${b.teammateExpression.value}}})()`,
    )(...Object.values(bindings))) as Omit<AgentLauncherResult, "adjustments" | "resolutionEfforts">
    return { ...result, adjustments, resolutionEfforts }
  }
  return { hasPolicyDeclaration: b.hasPolicyDeclaration.value, run }
}

export function createTeammateEffortSerializer(
  platform: Platform,
): (override?: string, sessionEffort?: { value: string }) => Array<[string, string]> {
  const b = load(platform)
  return (override?: string, sessionEffort?: { value: string }) =>
    new Function(
      b.teammateExplicit.value,
      b.teammateInherited.value,
      b.teammateLevel.value,
      b.teammateFlags.value,
      b.teammateFormat.value,
      `${b.teammateChoiceExpression.value}return ${b.teammateFlags.value}`,
    )(
      override,
      sessionEffort,
      (session: { value: string }) => session.value,
      [],
      (flag: string, value: string) => [flag, value],
    ) as Array<[string, string]>
}

export const adapter: Adapter<SubagentModelEffortBindings> = {
  feature: FEATURE,
  platforms: ["darwin-arm64", "linux-x64"],
  load,
}
