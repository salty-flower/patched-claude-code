// Model-effort-command adapter.
//
// Resolves the patched `/effort` command handler, current-status reporter, and
// slider guard component from `patches/model-effort-ui.toml` plus every
// minified dependency they call.

import { patchApplies } from "../../lib/apply-patches"
import {
  type Adapter,
  AdapterResolutionError,
  adapterTargetVersion,
  type Platform,
  type Resolved,
  ROOT,
  requireActivePatch,
  requireCapture,
  requirePatch,
  resolved,
} from "./core"
import { anchoredOwnerFile, extractPatchedFunction, patchFeatureGraph } from "./graph-cache"

const FEATURE = "model-effort-command"
const PATCH_FILE = "model-effort-ui.toml"

export type EffortCommandUpdate = { value?: string; ultracode?: boolean }
export type EffortCommandResult = { message: string; effortUpdate?: EffortCommandUpdate }
export type EffortCommandState = {
  sessionEffort: { kind: string; value?: string; steppedFrom?: string }
  ultracode: boolean
  effortByModel: Map<string, string>
  effortRevision: number
}

export type ModelEffortCommandBindings = {
  commandSource: Resolved<string>
  currentSource: Resolved<string>
  sliderGuardSource: Resolved<string>
  command: Resolved<string>
  currentReporter: Resolved<string>
  remoteDetector: Resolved<string>
  activeUltracode: Resolved<string>
  activeModel: Resolved<string>
  sessionResolver: Resolved<string>
  toggleParser: Resolved<string>
  nativeDispatcher: Resolved<string>
  nativeReset: Resolved<string>
  nativeEffortConstructor: Resolved<string>
  nativeEffortEquality: Resolved<string>
  sliderWrapper: Resolved<string>
  currentStatusComponent: Resolved<string>
  sliderMemoAllocator: Resolved<string>
}

function load(platform: Platform): ModelEffortCommandBindings {
  const version = adapterTargetVersion()
  const ctx = patchFeatureGraph(ROOT, version, platform, PATCH_FILE)

  const commandPatch = requirePatch(
    ctx.entries,
    (entry) =>
      entry.lineage !== "model-effort-command-import" &&
      entry.name.startsWith("model-effort-command-") &&
      patchApplies(entry, version),
    FEATURE,
    platform,
    "model-effort-command",
  )
  const currentPatch = requireActivePatch(ctx.entries, version, FEATURE, platform, "model-effort-current-")
  const guardPatch = requireActivePatch(ctx.entries, version, FEATURE, platform, "model-effort-slider-guard-")

  const commandFn = extractPatchedFunction(ctx, commandPatch)
  const currentFn = extractPatchedFunction(ctx, currentPatch)
  const guardOwner = anchoredOwnerFile(ctx, guardPatch)
  const guardFn = extractPatchedFunction(ctx, guardPatch)

  const sliderWrapper = guardPatch.ast?.match.function_name
  if (!sliderWrapper) {
    throw new AdapterResolutionError(
      "LAYOUT_CHANGED",
      FEATURE,
      platform,
      "slider wrapper",
      `${guardPatch.name}: missing slider wrapper function_name`,
    )
  }

  const cap = (source: string, patchName: string, role: string, pattern: RegExp) =>
    resolved(requireCapture(source, FEATURE, platform, role, pattern), patchName, role)

  return {
    commandSource: resolved(commandFn.patched, commandFn.file, "command source"),
    currentSource: resolved(currentFn.patched, currentFn.file, "current reporter source"),
    sliderGuardSource: resolved(guardFn.patched, guardFn.file, "slider guard source"),
    command: cap(commandFn.patched, commandPatch.name, "command", /^async function ([\w$]+)\(/),
    currentReporter: cap(currentFn.patched, currentPatch.name, "current reporter", /^function ([\w$]+)\(/),
    remoteDetector: cap(
      commandFn.patched,
      commandPatch.name,
      "remote detector",
      /if\(([\w$]+)\(\)(?:!==null\)return patchedNative|===null&&)/,
    ),
    activeUltracode: cap(currentFn.patched, currentPatch.name, "active ultracode", /\+\(([\w$]+)\([\w$]+,t\)\?/),
    activeModel: cap(commandFn.patched, commandPatch.name, "active model", /const model=([\w$]+)\(\)/),
    sessionResolver: cap(
      commandFn.patched,
      commandPatch.name,
      "session resolver",
      /current=([\w$]+)\.session\(model\)/,
    ),
    toggleParser: cap(
      commandFn.patched,
      commandPatch.name,
      "toggle parser",
      /([\w$]+)\(e\.trim\(\)\.toLowerCase\(\)\)/,
    ),
    nativeDispatcher: cap(commandFn.patched, commandPatch.name, "native dispatcher", /result=await ([\w$]+)\(e,t/),
    nativeReset: cap(commandFn.patched, commandPatch.name, "native reset", /ultracode===void 0\)([\w$]+)\(\)/),
    nativeEffortConstructor: cap(
      commandFn.patched,
      commandPatch.name,
      "native effort constructor",
      /ultracode===void 0\?([\w$]+)\([\w$]+\.value(?:,[\w$]+\.steppedFrom)?\)/,
    ),
    nativeEffortEquality: cap(
      commandFn.patched,
      commandPatch.name,
      "native effort equality",
      /(?:if\(|return )([\w$]+)\([\w$]+(?:\.sessionEffort,[\w$]+|,\{sessionEffort:)/,
    ),
    sliderWrapper: resolved(sliderWrapper, guardFn.file, "slider wrapper"),
    currentStatusComponent: cap(
      guardOwner.original,
      guardPatch.name,
      "current-status component",
      /[\w$]+==="current"\|\|[\w$]+==="status"\)return e\(([\w$]+),/,
    ),
    sliderMemoAllocator: cap(guardFn.patched, guardPatch.name, "slider memo allocator", /\{let [\w$]+=([\w$]+)\(4\);/),
  }
}

export type EffortCommandDeps = {
  isRemote: () => string | null
  isUltracodeActive: (enabled: boolean) => boolean
  activeModel: () => string
  sessionResolver: {
    session: (
      model: string,
      operation?: string,
      value?: string,
    ) => {
      cli: boolean
      slug: string
      value: string | undefined
      source: string
      effortByModel: Map<string, string>
    }
  }
  parseToggle: (text: string) => boolean | undefined
  dispatchNative: (
    text: string,
    context: unknown,
    persist: boolean,
    update: (change: EffortCommandUpdate) => void,
  ) => Promise<EffortCommandResult>
  resetNative: () => void
  constructNativeEffort: (
    value?: string,
    steppedFrom?: string,
  ) => { kind: string; value?: string; steppedFrom?: string }
  effortEquals: (left: unknown, right: unknown) => boolean
}

export function createEffortCommandRuntime(
  platform: Platform,
  deps: EffortCommandDeps,
): {
  command: (
    text: string,
    context: object,
    set: (update: (state: EffortCommandState) => EffortCommandState) => void,
    persist: boolean,
  ) => Promise<EffortCommandResult>
  current: (effort: string | undefined, model: string, ultracode: boolean) => EffortCommandResult
} {
  const b = load(platform)
  const bindings: Record<string, unknown> = {
    [b.remoteDetector.value]: deps.isRemote,
    [b.activeUltracode.value]: deps.isUltracodeActive,
    [b.activeModel.value]: deps.activeModel,
    [b.sessionResolver.value]: deps.sessionResolver,
    [b.toggleParser.value]: deps.parseToggle,
    [b.nativeDispatcher.value]: deps.dispatchNative,
    [b.nativeReset.value]: deps.resetNative,
    [b.nativeEffortConstructor.value]: deps.constructNativeEffort,
    [b.nativeEffortEquality.value]: deps.effortEquals,
  }
  return new Function(
    ...Object.keys(bindings),
    `${b.commandSource.value}\n${b.currentSource.value}\nreturn {command:${b.command.value},current:${b.currentReporter.value}}`,
  )(...Object.values(bindings)) as {
    command: (
      text: string,
      context: object,
      set: (update: (state: EffortCommandState) => EffortCommandState) => void,
      persist: boolean,
    ) => Promise<EffortCommandResult>
    current: (effort: string | undefined, model: string, ultracode: boolean) => EffortCommandResult
  }
}

export function createSliderGuardRenderer(
  platform: Platform,
  getEffective: () => { cli: boolean; value?: string },
): (props: { onDone: () => void }) => { component: string; props: unknown } {
  const b = load(platform)
  return new Function(
    b.sliderMemoAllocator.value,
    "patchedEffort",
    "e",
    b.currentStatusComponent.value,
    `${b.sliderGuardSource.value};return ${b.sliderWrapper.value};`,
  )(
    () => [],
    { session: getEffective },
    (component: string, props: unknown) => ({ component, props }),
    "native-current-status",
  ) as (props: { onDone: () => void }) => { component: string; props: unknown }
}

export const adapter: Adapter<ModelEffortCommandBindings> = {
  feature: FEATURE,
  platforms: ["darwin-arm64", "linux-x64"],
  load,
}
