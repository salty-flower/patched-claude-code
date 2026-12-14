// Model-effort-capabilities adapter.
//
// Resolves the four patched effort-capability functions (explicit first-party
// declarations, reactive effort normalization, unsupported-retry notice queue
// and drain) plus every minified dependency they call.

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

const FEATURE = "model-effort-capabilities"
const PATCH_FILE = "model-effort-capabilities.toml"

export type ModelEffortCapabilitiesBindings = {
  capabilitySource: Resolved<string>
  capabilityName: Resolved<string>
  firstPartyGate: Resolved<string>
  capabilityTable: Resolved<string>
  normalizerSource: Resolved<string>
  normalizerName: Resolved<string>
  effortValidation: Resolved<string>
  organizationPolicy: Resolved<string>
  retrySource: Resolved<string>
  drainSource: Resolved<string>
  retryCallback: Resolved<string>
  requestOptions: Resolved<string>
  resolvedModel: Resolved<string>
  unsupportedErrorClassifier: Resolved<string>
  unsupportedModelLatch: Resolved<string>
  modelIdentity: Resolved<string>
  debugLogger: Resolved<string>
  retryTelemetry: Resolved<string>
  effortBetaDescriptor: Resolved<string>
  warningFactory: Resolved<string>
  pendingUpstreamWarning: Resolved<string>
  warningDrain: Resolved<string>
  organizationSetting: Resolved<string | null>
  scopedRetryClear: Resolved<string | null>
  scopedRetryState: Resolved<string | null>
  organizationRecovery: Resolved<string | null>
}

function load(platform: Platform): ModelEffortCapabilitiesBindings {
  const version = adapterTargetVersion()
  const ctx = patchFeatureGraph(ROOT, version, platform, PATCH_FILE)

  const extract = (prefix: string) => {
    const patch = requireActivePatch(ctx.entries, version, FEATURE, platform, prefix)
    return { patch, ...extractPatchedFunction(ctx, patch) }
  }

  const cap = (source: string, patchName: string, role: string, pattern: RegExp) =>
    resolved(requireCapture(source, FEATURE, platform, role, pattern), patchName, role)

  const capability = extract("explicit-capabilities-first-party-")
  const normalizer = extract("effort-reactive-capability-")
  const retry = extract("effort-retry-notice-queue-")
  const drain = extract("effort-retry-notice-drain-")

  const organizationSetting = retry.patched.match(/if\(([\w$]+)\(\)\?\.effort!==void 0\)return null;/)?.[1] ?? null
  const scopedRetry = retry.patched.match(/if\([\w$]+\.leavesEffortSupportAlone\)([\w$]+)\(([\w$]+),[\w$]+\);/)
  const organizationRecovery = retry.patched.match(/if\(![\w$]+\([\w$]+\)\)return ([\w$]+)\([\w$]+\);/)?.[1] ?? null

  return {
    capabilitySource: resolved(capability.patched, capability.file, "capability source"),
    capabilityName: cap(capability.patched, capability.patch.name, "capability resolver", /^function ([\w$]+)\(/),
    firstPartyGate: cap(capability.patched, capability.patch.name, "first-party guard", /if\(([\w$]+)\(\)\)return/),
    capabilityTable: cap(
      capability.patched,
      capability.patch.name,
      "capability declarations",
      /for\(const \{modelEnvVar,capabilitiesEnvVar\} of ([\w$]+)\)/,
    ),
    normalizerSource: resolved(normalizer.patched, normalizer.file, "normalizer source"),
    normalizerName: cap(normalizer.patched, normalizer.patch.name, "effort normalizer", /^function ([\w$]+)\(/),
    effortValidation: cap(
      normalizer.patched,
      normalizer.patch.name,
      "effort validation",
      /typeof [\w$]+==="string"&&([\w$]+)\(/,
    ),
    organizationPolicy: cap(
      normalizer.patched,
      normalizer.patch.name,
      "organization policy",
      /\)[\w$]+=([\w$]+)\([\w$]+,[\w$]+\)/,
    ),
    retrySource: resolved(retry.patched, retry.file, "retry callback source"),
    drainSource: resolved(drain.patched, drain.file, "warning drain source"),
    retryCallback: cap(retry.patched, retry.patch.name, "retry callback", /^([\w$]+)=/),
    requestOptions: cap(retry.patched, retry.patch.name, "request options", /\$\{([\w$]+)\.model\}/),
    resolvedModel: cap(retry.patched, retry.patch.name, "resolved model", /,([\w$]+)!==[\w$]+\.model/),
    unsupportedErrorClassifier: cap(retry.patched, retry.patch.name, "unsupported error classifier", /if\(!([\w$]+)\(/),
    unsupportedModelLatch: cap(
      retry.patched,
      retry.patch.name,
      "unsupported model latch",
      /([\w$]+)\([\w$]+\.model\),/,
    ),
    modelIdentity: cap(retry.patched, retry.patch.name, "model identity", /\{model:([\w$]+)\(/),
    debugLogger: cap(retry.patched, retry.patch.name, "debug logger", /return ([\w$]+)\(`\[effort\]/),
    retryTelemetry: cap(
      retry.patched,
      retry.patch.name,
      "retry telemetry",
      /,([\w$]+)\("tengu_effort_unsupported_retry"/,
    ),
    effortBetaDescriptor: cap(retry.patched, retry.patch.name, "effort beta descriptor", /\$\{([\w$]+)\.header\}/),
    warningFactory: cap(
      drain.patched,
      drain.patch.name,
      "warning factory",
      /yield ([\w$]+)\((?:__acc_notice,"warning"|\{content:__acc_notice,error:"warning"\})\)/,
    ),
    pendingUpstreamWarning: cap(
      drain.original,
      drain.patch.name,
      "pending upstream warning",
      /if\(([\w$]+)!==void 0\)/,
    ),
    warningDrain: cap(drain.patched, drain.patch.name, "warning drain", /^function\*([\w$]+)\(/),
    organizationSetting: resolved(organizationSetting, retry.file, "organization setting"),
    scopedRetryClear: resolved(scopedRetry?.[1] ?? null, retry.file, "scoped retry clear"),
    scopedRetryState: resolved(scopedRetry?.[2] ?? null, retry.file, "scoped retry state"),
    organizationRecovery: resolved(organizationRecovery, retry.file, "organization recovery"),
  }
}

export function createCapabilityResolver(
  platform: Platform,
  env: Record<string, string>,
  declarations: Array<{ modelEnvVar: string; capabilitiesEnvVar: string }>,
  isFirstParty: () => boolean = () => true,
): (model: string, capability: string) => boolean | undefined {
  const b = load(platform)
  return new Function(
    "process",
    b.capabilityTable.value,
    b.firstPartyGate.value,
    `${b.capabilitySource.value};return ${b.capabilityName.value};`,
  )({ env }, declarations, isFirstParty) as (model: string, capability: string) => boolean | undefined
}

export function createEffortNormalizer(
  platform: Platform,
  deps: {
    isValidEffort?: (effort: string) => boolean
    applyOrganizationPolicy: (effort: string, model: string) => string
  },
): (effort: string, model: string) => string {
  const b = load(platform)
  return new Function(
    b.effortValidation.value,
    b.organizationPolicy.value,
    `${b.normalizerSource.value};return ${b.normalizerName.value};`,
  )(deps.isValidEffort ?? (() => true), deps.applyOrganizationPolicy) as (effort: string, model: string) => string
}

export type RetryRecoveryHarness = {
  retry: (error: string) => string | null
  drain: () => Generator<{ text: string; level: string }>
  hasOrganizationSetting: boolean
  hasScopedRetry: boolean
  hasOrganizationRecovery: boolean
  scopedClears: () => number
  requestOptions: { model: string; leavesEffortSupportAlone: boolean }
  latched: string[]
  setOrganizationEffort: (effort: string | undefined) => void
}

export function createRetryRecoveryHarness(platform: Platform): RetryRecoveryHarness {
  const b = load(platform)
  const latched: string[] = []
  const requestOptions = { model: "alias", leavesEffortSupportAlone: false }
  let organizationEffort: string | undefined
  let scopedClears = 0

  const native: Record<string, unknown> = {
    [b.requestOptions.value]: requestOptions,
    [b.resolvedModel.value]: "resolved-model",
    [b.unsupportedErrorClassifier.value]: (error: string) => error === "unsupported",
    [b.unsupportedModelLatch.value]: (model: string) => latched.push(model),
    [b.modelIdentity.value]: (model: string) => model,
    [b.debugLogger.value]: () => {},
    [b.retryTelemetry.value]: () => {},
    [b.effortBetaDescriptor.value]: { header: "effort-test-beta" },
    [b.warningFactory.value]: (content: string | { content?: string; error?: string }, level?: string) => ({
      text: typeof content === "string" ? content : (content.content ?? ""),
      level: typeof content === "string" ? level : content.error,
    }),
    [b.pendingUpstreamWarning.value]: undefined,
  }
  if (b.organizationSetting.value) {
    native[b.organizationSetting.value] = () => ({ effort: organizationEffort })
  }
  const hasScopedRetry = Boolean(b.scopedRetryClear.value && b.scopedRetryState.value)
  if (b.scopedRetryClear.value && b.scopedRetryState.value) {
    const requestEffortState = Symbol("request-effort-state")
    native[b.scopedRetryState.value] = requestEffortState
    native[b.scopedRetryClear.value] = (state: unknown) => {
      if (state !== requestEffortState) throw new Error("unexpected request effort state passed to scoped clear")
      scopedClears++
    }
  }
  if (b.organizationRecovery.value) {
    native[b.organizationRecovery.value] = (error: string) =>
      error === "organization-cap" ? "retry:org-effort-cap:high" : null
  }

  const run = new Function(
    ...Object.keys(native),
    `let ${b.retrySource.value};${b.drainSource.value};return {retry:${b.retryCallback.value},drain:${b.warningDrain.value}};`,
  )(...Object.values(native)) as {
    retry: (error: string) => string | null
    drain: () => Generator<{ text: string; level: string }>
  }

  return {
    retry: run.retry,
    drain: run.drain,
    hasOrganizationSetting: b.organizationSetting.value !== null,
    hasScopedRetry,
    hasOrganizationRecovery: b.organizationRecovery.value !== null,
    scopedClears: () => scopedClears,
    requestOptions,
    latched,
    setOrganizationEffort: (effort) => {
      organizationEffort = effort
    },
  }
}

export const adapter: Adapter<ModelEffortCapabilitiesBindings> = {
  feature: FEATURE,
  platforms: ["darwin-arm64", "linux-x64"],
  load,
}
