// Model-effort-session adapter.
//
// The behavior test asserts precedence and truthful unsupported state. Getting
// there needs the patched resolver's source plus the names of every dependency
// it calls; those names are minified and change per target, so they are resolved
// here rather than in the test.
//
// The test still supplies the dependency behavior — a fake session store, a fake
// capability check. Only the naming and function instantiation are the adapter's job.

import { gte } from "semver"
import {
  type Adapter,
  adapterTargetVersion,
  type Platform,
  type Resolved,
  ROOT,
  requireActivePatch,
  requireCapture,
  resolved,
} from "./core"
import { extractPatchedFunction, patchFeatureGraph } from "./graph-cache"

const FEATURE = "model-effort-session"
const PATCH_FILE = "model-effort-session.toml"

export type EffortValue = string | number
export type EffortResult = {
  slug: string
  value: EffortValue | undefined
  source: string
  cli: boolean
  effortByModel: Map<string, EffortValue>
}
export type EffortSessionResolver = (
  model: string,
  operation?: "set" | "clear",
  value?: EffortValue,
  fallback?: EffortValue,
  honorLaunchPin?: boolean,
  agentOverride?: EffortValue,
  carriedEffort?: EffortValue | null,
  withHold?: boolean | ((model: string) => EffortValue | undefined),
) => EffortResult
export type EffortTurnResolver = (
  model: string,
  fallback?: EffortValue,
  options?: {
    turnEffort?: EffortValue
    hookEffortValue?: EffortValue
    agentOverride?: EffortValue
    carriedEffort?: EffortValue | null
  },
) => EffortValue | undefined
export type EffortTable = { default?: string; byModel: Record<string, string> }
export type EffortSessionOwner = {
  effortByModel?: Map<string, EffortValue>
  effortLaunchValue?: EffortValue
  mainLoopEffortState: () => { settingsEffortTable?: EffortTable }
}

const RESOLVER_ROLES = [
  ["session owner", /const owner=([\w$]+)\(Symbol\.for/],
  ["model normalization", /slug=([\w$]+)\(modelName\)/],
  ["default model", /modelName=model\?\?[^;]*\?\?([\w$]+)\(\)/],
  ["environment effort", /const configured=(?:[\w$]+\(\)\?\.effort\?\?)?([\w$]+)\(\)/],
  ["model effort default", /chosen=([\w$]+)\(modelName,carriedEffort\);source="model default"/],
  ["capability", /if\(!([\w$]+)\(modelName\)\)\{chosen=/],
  ["organization normalization", /const normalized=([\w$]+)\(chosen,modelName\)/],
  ["per-model table predicate", /if\(([\w$]+)\(table\)&&!hasCarried\)nativeTable=table\.default/],
  ["table lookup", /nativeTable=([\w$]+)\(table,(?:slug|modelName)\)/],
  ["carried effort default", /carriedEffort===void 0\?([\w$]+)\(\):carriedEffort!==null/],
  ["wrapper carried default", /carriedEffort:[\w$]+=([\w$]+)\((?:[\w$]+\()?e\)/],
  [
    "with-hold predicate",
    /&&([\w$]+)\(modelName(?:,typeof withHold==="function"\?withHold:void 0)?\)!==void 0\)nativeTable=void 0/,
  ],
  ["numeric capability", /let __acc_numeric=([\w$]+)\(e\)!==null/],
  ["hook normalizer", /\?([\w$]+)\([\w$]+\):[\w$]+;return/],
  ["native model normalization", /e=([\w$]+)\(e\);let __acc_numeric/],
  ["organization effort", /const configured=([\w$]+)\(\)\?\.effort/],
  [
    "organization restriction",
    /(?:else if\(|source=)([\w$]+)\(modelName\)(?:\)\{chosen=[\w$]+\("medium"|\?"limited by organization")/,
  ],
] as const

export type ResolverRole = (typeof RESOLVER_ROLES)[number][0]

export type ModelEffortSessionBindings = {
  suffixSource: Resolved<string>
  name: Resolved<string>
  suffixResolver: Resolved<string>
  label: Resolved<string>
  normalize: Resolved<string>
  resolverSource: Resolved<string>
  resolver: Resolved<string>
  effortLock: Resolved<string | null>
} & Record<ResolverRole, Resolved<string>>

function load(platform: Platform): ModelEffortSessionBindings {
  const version = adapterTargetVersion()
  const ctx = patchFeatureGraph(ROOT, version, platform, PATCH_FILE)

  const suffixPatch = requireActivePatch(ctx.entries, version, FEATURE, platform, "effort-effective-suffix-")
  const { patched: suffixPatched } = extractPatchedFunction(ctx, suffixPatch)
  const capSuffix = (role: string, pattern: RegExp) =>
    resolved(requireCapture(suffixPatched, FEATURE, platform, role, pattern, "LAYOUT_CHANGED"), suffixPatch.name, role)

  const resolverPatch = requireActivePatch(ctx.entries, version, FEATURE, platform, "effort-session-resolver-")
  const { patched: resolverPatched } = extractPatchedFunction(ctx, resolverPatch)
  const resolverBase = requireCapture(resolverPatched, FEATURE, platform, "resolver", /^function ([\w$]+)\(/)

  const roleBindings = {} as Record<ResolverRole, Resolved<string>>
  for (const [role, pattern] of RESOLVER_ROLES) {
    roleBindings[role] = resolved(
      requireCapture(resolverPatched, FEATURE, platform, role, pattern, "SYMBOL_MISSING"),
      resolverPatch.name,
      role,
    )
  }

  return {
    effortLock: resolved(
      gte(version, "2.1.337")
        ? requireCapture(resolverPatched, FEATURE, platform, "effort lock", /,locked=([\w$]+)\(modelName\)/)
        : null,
      resolverPatch.name,
      "effort lock",
    ),
    suffixSource: resolved(suffixPatched, suffixPatch.name, "suffix source"),
    name: capSuffix("suffix name", /^function ([\w$]+)\(/),
    suffixResolver: capSuffix("suffix resolver", /const actual=([\w$]+)\.session\(/),
    label: capSuffix("suffix label", /" with "\+([\w$]+)\(/),
    normalize: capSuffix("suffix normalize", /" with "\+[\w$]+\(([\w$]+)\(/),
    resolverSource: resolved(resolverPatched, resolverPatch.name, "resolver source"),
    resolver: resolved(`${resolverBase}.session`, resolverPatch.name, "resolver"),
    ...roleBindings,
  }
}

export type SuffixRunner = (model: string, fallback?: string, turn?: string, resolved?: string | null) => string

export function createSuffixRunner(
  platform: Platform,
  deps: {
    session: (model: string) => { value: string | undefined; source: string; slug: string; locked?: boolean }
    label?: (value: string) => string
    normalize?: (value: string) => string
  },
): SuffixRunner {
  const b = load(platform)
  return new Function(
    b.suffixResolver.value,
    b.label.value,
    b.normalize.value,
    `${b.suffixSource.value};return ${b.name.value};`,
  )(
    { session: deps.session },
    deps.label ?? ((value: string) => value),
    deps.normalize ?? ((value: string) => value),
  ) as SuffixRunner
}

export type EffortSessionDeps = {
  environment: Record<string, string>
  sessionOwner: () => EffortSessionOwner
  normalizeModel: (model: string) => string
  defaultModel: () => string
  environmentEffort: () => EffortValue | null | undefined
  modelEffortDefault: (model: string, carried: EffortValue | null | undefined) => EffortValue | undefined
  supportsEffort: (model: string) => boolean
  organizationNormalize: (value: EffortValue, model: string) => EffortValue
  isEmptyPerModelTable: (table: EffortTable) => boolean
  lookupTable: (table: EffortTable, slug: string) => string | undefined
  carriedEffortDefault: () => EffortValue | null | undefined
  withHoldPredicate: (model: string, carried?: (model: string) => EffortValue | undefined) => EffortValue | undefined
  effortLock: (model: string) => EffortValue | undefined
  numericCapability: (model: string) => { numeric: true } | null
  hookNormalizer: (value: EffortValue) => EffortValue
  organizationEffort: () => { effort?: EffortValue } | undefined
  organizationRestricted: (model: string) => boolean
}

export function createEffortSessionHandles(
  platform: Platform,
  deps: EffortSessionDeps,
): { read: EffortSessionResolver; turn: EffortTurnResolver } {
  const b = load(platform)
  const bindings: Record<string, unknown> = {
    [b["session owner"].value]: deps.sessionOwner,
    [b["model normalization"].value]: deps.normalizeModel,
    [b["default model"].value]: deps.defaultModel,
    [b["environment effort"].value]: deps.environmentEffort,
    [b["model effort default"].value]: deps.modelEffortDefault,
    [b.capability.value]: deps.supportsEffort,
    [b["organization normalization"].value]: deps.organizationNormalize,
    [b["per-model table predicate"].value]: deps.isEmptyPerModelTable,
    [b["table lookup"].value]: deps.lookupTable,
    [b["carried effort default"].value]: deps.carriedEffortDefault,
    [b["wrapper carried default"].value]: deps.carriedEffortDefault,
    [b["with-hold predicate"].value]: deps.withHoldPredicate,
    [b["numeric capability"].value]: deps.numericCapability,
    [b["hook normalizer"].value]: deps.hookNormalizer,
    [b["native model normalization"].value]: deps.normalizeModel,
    [b["organization effort"].value]: deps.organizationEffort,
    [b["organization restriction"].value]: deps.organizationRestricted,
    process: { env: deps.environment },
  }
  const resolverName = b.resolver.value
  if (b.effortLock.value) bindings[b.effortLock.value] = deps.effortLock
  return new Function(
    ...Object.keys(bindings),
    `${b.resolverSource.value}return {read:${resolverName},turn:${resolverName.split(".")[0]}};`,
  )(...Object.values(bindings)) as { read: EffortSessionResolver; turn: EffortTurnResolver }
}

export const adapter: Adapter<ModelEffortSessionBindings> = {
  feature: FEATURE,
  platforms: ["darwin-arm64", "linux-x64"],
  load,
}
