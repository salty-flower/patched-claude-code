// Statusline-footer-control adapter.
//
// Resolves the three native-graph seams tested by
// `statusline-hide-builtin-footer-cli.test.ts`:
// 1. Settings schema (`hideBuiltinFooter` + `disabledFooter`) and its imported
//    schema constructors.
// 2. Notification memo/effect visibility blocks (focused + default effort-level
//    and effort-notification).
// 3. Statusline JSON payload's shared `effort_level` / `effort.level` resolver.

import { join, posix } from "node:path"
import { prepareAstTransformPatches } from "../../lib/ast-transform-patches"
import type { PatchEntry } from "../../lib/patch-files"
import {
  type Adapter,
  AdapterResolutionError,
  adapterTargetVersion,
  type Platform,
  type Resolved,
  ROOT,
  requireActivePatch,
  requireAnchorFile,
  requireExport,
  requireMatchingFile,
  resolved,
} from "./core"
import { anchoredOwnerFile, extractPatchedFunction, patchedFileText, patchFeatureGraph } from "./graph-cache"
import { adapter as modelEffortSessionAdapter } from "./model-effort-session"

const FEATURE = "statusline-footer-control"
const PATCH_FILE = "statusline-footer-control.toml"

type HelperImport = { modulePath: string; exported: string; local: string }

type SplitMemoBlock = {
  variant: "focused" | "default"
  visibility: string
  callbackBlock: string
  dependencyBlock: string
  memo: string
  callback: string
  depsName: string
  inputs: string[]
  textBinding: string
  keyBinding: string
  predicate: string | null
}

type SingleMemoBlock = {
  visibility: string
  block: string
  memo: string
  callback: string
  depsName: string
  inputNames: string[]
  additionalName: string | null
}

export type StatuslineFooterControlBindings = {
  schemaFile: Resolved<string>
  schemaCode: Resolved<string | null>
  schemaImports: Resolved<HelperImport[]>
  notificationsFile: Resolved<string>
  splitEffortEffects: Resolved<SplitMemoBlock[]>
  effortNotificationEffect: Resolved<SingleMemoBlock>
  effortPayloadFile: Resolved<string>
  effortPayloadSnippet: Resolved<string>
  effortPayloadHasSharedResolver: Resolved<boolean>
  effortPayloadCallsSession: Resolved<boolean>
}

const cache = new Map<string, StatuslineFooterControlBindings>()

function load(platform: Platform): StatuslineFooterControlBindings {
  const version = adapterTargetVersion()
  const key = `${ROOT}\0${version}\0${platform}`
  const hit = cache.get(key)
  if (hit) return hit

  const ctx = patchFeatureGraph(ROOT, version, platform, PATCH_FILE)
  const bundle = ctx.bundle
  const active = ctx.active

  // 1. Settings schema (reuse the already-patched owner from `ctx`)
  const schemaPatch = active.find((patch) => patch.name.startsWith("statusline-footer-control-schema-"))
  const settingsFile = requireMatchingFile(
    bundle.files,
    [/hideVimModeIndicator:[\w$]+\(\)/],
    FEATURE,
    platform,
    "settings schema",
  )
  let schemaCode: string | null = null
  const schemaImports: HelperImport[] = []
  if (schemaPatch) {
    const renderedSchema = patchedFileText(ctx, settingsFile.path)
    const schemaStart = renderedSchema.indexOf("hideBuiltinFooter:")
    const schemaEndMarker = '.describe("Built-in footer items to hide when a custom status line is configured.")'
    const schemaEnd = renderedSchema.indexOf(schemaEndMarker, schemaStart)
    if (schemaStart < 0 || schemaEnd < 0) {
      throw new AdapterResolutionError("LAYOUT_CHANGED", FEATURE, platform, "rendered footer schema", "markers missing")
    }
    schemaCode = renderedSchema.slice(schemaStart, schemaEnd + schemaEndMarker.length)
    const booleanHelper = /hideBuiltinFooter:([\w$]+)\(\)/.exec(schemaCode)?.[1]
    const itemHelpers = /disabledFooter:([\w$]+)\((?:([\w$]+)\()?/.exec(schemaCode)
    if (!booleanHelper || !itemHelpers) {
      throw new AdapterResolutionError(
        "SYMBOL_MISSING",
        FEATURE,
        platform,
        "footer schema constructors",
        "helpers missing",
      )
    }
    const wanted = new Set([
      booleanHelper,
      ...itemHelpers.slice(1).filter((name): name is string => name !== undefined),
    ])
    const resolvedLocals = new Set<string>()
    for (const match of settingsFile.text.matchAll(/import\{([^}]+)\}from"([^"]+)"/g)) {
      if (!match[1] || !match[2]) continue
      const moduleRel = posix.normalize(posix.join(posix.dirname(settingsFile.path), match[2]))
      for (const binding of match[1].split(",")) {
        const [exported, local = exported] = binding.split(" as ")
        if (!local || !exported || !wanted.has(local)) continue
        const helperFile = bundle.files.find((file) => file.path === moduleRel)
        if (!helperFile) {
          throw new AdapterResolutionError(
            "OWNER_MISSING",
            FEATURE,
            platform,
            `schema helper module ${local}`,
            moduleRel,
          )
        }
        requireExport(exported, helperFile.text, FEATURE, platform, `schema helper export ${local}`, moduleRel)
        schemaImports.push({ modulePath: moduleRel, exported, local })
        resolvedLocals.add(local)
      }
    }
    if (resolvedLocals.size !== wanted.size) {
      throw new AdapterResolutionError(
        "SYMBOL_MISSING",
        FEATURE,
        platform,
        "footer schema constructors",
        `resolved ${resolvedLocals.size}/${wanted.size} schema constructors`,
      )
    }
  }

  // 2. Notification visibility effects — extract from the AST-bounded enclosing
  // function (~20 KB instead of 6 MB per patch).
  const notificationsFile = requireAnchorFile(
    bundle.files,
    ['text:"Deeper reasoning requested for this turn"'],
    FEATURE,
    platform,
    "notification effects",
  )
  const notifPatch = active.find(
    (entry) =>
      entry.name.startsWith("statusline-footer-control-effort-notification-2-") &&
      entry.ast?.match.node === "IfStatement",
  )
  if (!notifPatch?.ast || !notifPatch.transform) {
    throw new AdapterResolutionError(
      "PATCH_MISSING",
      FEATURE,
      platform,
      "effort-notification memo",
      "missing active patch",
    )
  }
  const extractNotifBlock = (patch: PatchEntry): string => {
    if (!patch.ast || !patch.transform) {
      throw new AdapterResolutionError("LAYOUT_CHANGED", FEATURE, platform, patch.name, "missing AST transform")
    }
    const source = extractPatchedFunction(ctx, patch).original
    const prepared = prepareAstTransformPatches(source, [
      { name: patch.name, ast: patch.ast, transform: patch.transform },
    ])
    const result = prepared.results[0]
    if (!result?.ok || result.start === undefined || result.end === undefined) {
      throw new AdapterResolutionError(
        "LAYOUT_CHANGED",
        FEATURE,
        platform,
        patch.name,
        result?.message ?? "prepare failed",
      )
    }
    return prepared.source.slice(result.start, prepared.source.length - (source.length - result.end))
  }
  const splitEffortEffects: SplitMemoBlock[] = []
  const versionSlug = version.replaceAll(".", "-")
  for (const variant of ["focused", "default"] as const) {
    const selected = [variant, `${variant}-deps`].map((suffix) => {
      const name = `statusline-footer-control-effort-level-${versionSlug}-${suffix}`
      const entry = active.find((candidate) => candidate.name === name || candidate.name === `${name}-${platform}`)
      if (!entry?.ast || !entry.transform) {
        throw new AdapterResolutionError("PATCH_MISSING", FEATURE, platform, `effort-level ${suffix}`, name)
      }
      return entry
    })
    const [callbackBlock, dependencyBlock] = selected.map(extractNotifBlock)
    if (!callbackBlock || !dependencyBlock) {
      throw new AdapterResolutionError("LAYOUT_CHANGED", FEATURE, platform, `${variant} effect cache`, "empty block")
    }
    const memo = /^if\(([\w$]+)\[/.exec(callbackBlock)?.[1]
    const callback = /\)([\w$]+)=\(\)=>/.exec(callbackBlock)?.[1]
    const dependencies = /\)([\w$]+)=\[([^\]]+)\]/.exec(dependencyBlock)
    const textBinding = /text:([\w$]+)/.exec(callbackBlock)?.[1]
    const keyBinding = /key:([\w$]+)/.exec(callbackBlock)?.[1]
    if (!memo || !callback || !dependencies?.[1] || !dependencies[2] || !textBinding || !keyBinding) {
      throw new AdapterResolutionError(
        "SYMBOL_MISSING",
        FEATURE,
        platform,
        `${variant} effort bindings`,
        "missing bindings",
      )
    }
    const visibility = "__acc_hide_effort_level"
    splitEffortEffects.push({
      variant,
      visibility,
      callbackBlock,
      dependencyBlock,
      memo,
      callback,
      depsName: dependencies[1],
      inputs: dependencies[2].split(",").filter((name) => name !== visibility),
      textBinding,
      keyBinding,
      predicate: /\.some\(([\w$]+)\)/.exec(callbackBlock)?.[1] ?? null,
    })
  }

  const notifBlock = extractNotifBlock(notifPatch)
  const notifMemo = /^if\(([\w$]+)\[/.exec(notifBlock)?.[1]
  const notifCallback = /\)([\w$]+)=\(\)=>/.exec(notifBlock)?.[1]
  const notifDeps = /},([\w$]+)=\[([^\]]+)\]/.exec(notifBlock)
  if (!notifMemo || !notifCallback || !notifDeps?.[1] || !notifDeps[2]) {
    throw new AdapterResolutionError(
      "SYMBOL_MISSING",
      FEATURE,
      platform,
      "effort-notification bindings",
      notifPatch.name,
    )
  }
  const notifVisibility = "__acc_hide_effort"
  const effortNotificationEffect: SingleMemoBlock = {
    visibility: notifVisibility,
    block: notifBlock,
    memo: notifMemo,
    callback: notifCallback,
    depsName: notifDeps[1],
    inputNames: notifDeps[2]
      .split(",")
      .filter((name) => name !== notifVisibility)
      .map((name) => name.replace(/\.length$/, "")),
    additionalName: /\.length&&([\w$]+)\(\)/.exec(notifBlock)?.[1] ?? null,
  }

  // 3. Statusline JSON payload effort_level + effort.level shared resolver
  const payloadPatch = requireActivePatch(ctx.entries, version, FEATURE, platform, "statusline-json-permission-mode-")
  const payloadOwner = anchoredOwnerFile(ctx, payloadPatch)
  const payloadSource = payloadOwner.patched
  const sharedResolverPattern =
    /effort_level:([\w$]+)\(([\w$]+)\)\?([\w$]+)\(\2,([\w$]+)\)\?\?null:null,\.\.\.\1\(\2\)&&\{effort:\{level:\3\(\2,\4\)}}/
  const payloadSnippet = /effort_level:[^,]+,\.\.\.[^\n]{0,220}/.exec(payloadSource)?.[0] ?? ""
  const sessionResolverBase = modelEffortSessionAdapter.load(platform).resolver.value.split(".")[0] ?? ""
  const callsSession = payloadSnippet.includes(`${sessionResolverBase}.session(`)

  const result: StatuslineFooterControlBindings = {
    schemaFile: resolved(settingsFile.path, settingsFile.path, "settings schema file"),
    schemaCode: resolved(schemaCode, settingsFile.path, "footer schema slice"),
    schemaImports: resolved(schemaImports, settingsFile.path, "footer schema imports"),
    notificationsFile: resolved(notificationsFile.path, notificationsFile.path, "notifications file"),
    splitEffortEffects: resolved(splitEffortEffects, notificationsFile.path, "split effort-level effects"),
    effortNotificationEffect: resolved(effortNotificationEffect, notificationsFile.path, "effort notification effect"),
    effortPayloadFile: resolved(payloadOwner.file, payloadOwner.file, "statusline payload file"),
    effortPayloadSnippet: resolved(payloadSnippet, payloadOwner.file, "effort payload snippet"),
    effortPayloadHasSharedResolver: resolved(
      sharedResolverPattern.test(payloadSource),
      payloadOwner.file,
      "shared effort resolver",
    ),
    effortPayloadCallsSession: resolved(callsSession, payloadOwner.file, "no direct session call"),
  }
  cache.set(key, result)
  return result
}

export type FooterSchema = {
  hideBuiltinFooter: { safeParse(value: unknown): { success: boolean; data?: unknown } }
  disabledFooter: { safeParse(value: unknown): { success: boolean; data?: unknown } }
}

export async function loadFooterSchema(platform: Platform): Promise<FooterSchema | null> {
  const b = load(platform)
  if (!b.schemaCode.value) return null
  const version = adapterTargetVersion()
  const graphDir = join(ROOT, "staging", version, "graph", platform)
  const helpers: Record<string, unknown> = {}
  const byModule = new Map<string, HelperImport[]>()
  for (const imp of b.schemaImports.value) {
    const list = byModule.get(imp.modulePath) ?? []
    list.push(imp)
    byModule.set(imp.modulePath, list)
  }
  for (const [modulePath, imports] of byModule) {
    const importedModule = (await import(join(graphDir, modulePath))) as Record<string, unknown>
    for (const imp of imports) {
      helpers[imp.local] = importedModule[imp.exported]
    }
  }
  return new Function(...Object.keys(helpers), `return ({${b.schemaCode.value}})`)(
    ...Object.values(helpers),
  ) as FooterSchema
}

export type NotificationEffectRunner = {
  label: string
  run: (hidden: boolean) => { callback: () => void; deps: unknown[] }
  events: string[]
}

export function createNotificationEffectRunners(platform: Platform): NotificationEffectRunner[] {
  const b = load(platform)
  const runners: NotificationEffectRunner[] = []

  for (const spec of b.splitEffortEffects.value) {
    const events: string[] = []
    let lastEffort: string | undefined
    const effortTextCache = {
      updateEffortText(text: string | undefined) {
        const changed = text !== lastEffort
        lastEffort = text
        return changed
      },
    }
    const values: unknown[] =
      spec.variant === "focused"
        ? [
            true,
            { getState: () => ({ notifications: { current: {}, queue: [] } }) },
            () => events.push("add"),
            () => events.push("remove"),
          ]
        : ["effort message", effortTextCache, () => events.push("add"), () => events.push("remove")]
    const bindings: Record<string, unknown> = Object.fromEntries(
      spec.inputs.map((name, index) => [name, values[index]]),
    )
    bindings[spec.textBinding] = "effort message"
    bindings[spec.keyBinding] = "effort-key"
    if (spec.predicate) bindings[spec.predicate] = () => true
    const render = new Function(
      spec.memo,
      spec.visibility,
      ...Object.keys(bindings),
      `let ${spec.callback},${spec.depsName};${spec.callbackBlock};${spec.dependencyBlock};return {callback:${spec.callback},deps:${spec.depsName}}`,
    ) as (...args: unknown[]) => { callback: () => void; deps: unknown[] }
    const slots: unknown[] = []
    runners.push({
      label: `effort-level:${spec.variant}`,
      events,
      run: (hidden: boolean) => render(slots, hidden, ...Object.values(bindings)),
    })
  }

  const notif = b.effortNotificationEffect.value
  const notifEvents: string[] = []
  const notifValues: unknown[] = [() => notifEvents.push("add"), () => notifEvents.push("remove"), ["ultrathink"]]
  const notifRender = new Function(
    notif.memo,
    notif.visibility,
    ...notif.inputNames,
    notif.additionalName ?? "unusedNativeGate",
    `let ${notif.callback},${notif.depsName};${notif.block};return {callback:${notif.callback},deps:${notif.depsName}}`,
  ) as (...args: unknown[]) => { callback: () => void; deps: unknown[] }
  const notifSlots: unknown[] = []
  runners.push({
    label: "effort-notification",
    events: notifEvents,
    run: (hidden: boolean) => notifRender(notifSlots, hidden, ...notifValues, () => true),
  })

  return runners
}

export function inspectStatuslineEffortPayload(platform: Platform): {
  hasSharedResolver: boolean
  callsSessionDirectly: boolean
} {
  const b = load(platform)
  return {
    hasSharedResolver: b.effortPayloadHasSharedResolver.value,
    callsSessionDirectly: b.effortPayloadCallsSession.value,
  }
}

export const adapter: Adapter<StatuslineFooterControlBindings> = {
  feature: FEATURE,
  platforms: ["darwin-arm64", "linux-x64"],
  load,
}
