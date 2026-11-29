import { expect, test } from "bun:test"
import { join, resolve } from "node:path"
import { gte } from "semver"
import { loadPatchEntriesFromFile } from "../lib/patch-files"
import { targetVersion } from "../lib/target"
import { activePatch, captureIdentifier } from "./helpers/patch-contract"
import { patchedEntryFunction } from "./helpers/patched-function"

type EffortValue = string | number
type EffortResult = {
  slug: string
  value: EffortValue | undefined
  source: string
  cli: boolean
  effortByModel: Map<string, EffortValue>
}
type Resolver = (
  model: string,
  operation?: "set" | "clear",
  value?: EffortValue,
  fallback?: EffortValue,
  honorLaunchPin?: boolean,
  agentOverride?: EffortValue,
  carriedEffort?: EffortValue | null,
  withHold?: boolean,
) => EffortResult
type EffortTable = { default?: string; byModel: Record<string, string> }
type Owner = {
  effortByModel?: Map<string, EffortValue>
  effortLaunchValue?: EffortValue
  mainLoopEffortState: () => { settingsEffortTable?: EffortTable }
}

const patches = loadPatchEntriesFromFile(resolve(import.meta.dir, "../../patches/model-effort-session.toml"))
const root = join(import.meta.dir, "..", "..")

for (const platform of ["darwin-arm64", "linux-x64"]) {
  test(`${platform}: effective suffix reports resolved effort without losing its model-scoped source`, () => {
    const version = targetVersion()
    const patch = activePatch(patches, version, platform, "effort-effective-suffix-")
    const { patched: source } = patchedEntryFunction({
      graph: join(root, "staging", version, "graph", platform),
      entries: patches,
      version,
      platform,
      patch,
    })
    const name = captureIdentifier(source, "suffix function", /^function ([\w$]+)\(/)
    const resolver = captureIdentifier(source, "suffix resolver", /const actual=([\w$]+)\.session\(/)
    const label = captureIdentifier(source, "effort label", /" with "\+([\w$]+)\(/)
    const normalize = captureIdentifier(source, "effort normalization", /" with "\+[\w$]+\(([\w$]+)\(/)
    let selected: string | undefined = "medium"
    const suffix = new Function(resolver, label, normalize, `${source};return ${name};`)(
      { session: () => ({ value: selected, source: "this session", slug: "custom-model" }) },
      (value: string) => value,
      (value: string) => value,
    ) as (model: string, fallback?: string, turn?: string, resolved?: string | null) => string
    expect(suffix("custom-model", "high", "low")).toBe(" with medium effort (this session for custom-model)")
    if (gte(version, "2.1.318")) {
      expect(suffix("custom-model", "high", "low", "xhigh")).toBe(" with xhigh effort (this session for custom-model)")
      expect(suffix("custom-model", "high", "low", null)).toBe(" with medium effort (this session for custom-model)")
    }
    selected = undefined
    expect(suffix("custom-model")).toBe("")
  }, 120_000)

  test(`${platform}: shipped resolver enforces model/session precedence and truthful unsupported state`, () => {
    const patch = activePatch(patches, targetVersion(), platform, "effort-session-resolver-")
    // AST entries have no replacement text; read the patched function from the
    // staged graph so the test sees the shipped resolver, not the authored value.
    const { patched: source } = patchedEntryFunction({
      graph: join(root, "staging", targetVersion(), "graph", platform),
      entries: patches,
      version: targetVersion(),
      platform,
      patch,
    })
    const binding = (role: string, pattern: RegExp) => captureIdentifier(source, role, pattern)
    const resolverName = binding("resolver", /^function ([\w$]+)\(/).concat(".session")
    const environment: Record<string, string> = {
      ANTHROPIC_CUSTOM_MODEL_OPTION: " gpt-5.6-luna[1m] ",
      ANTHROPIC_CUSTOM_MODEL_OPTION_EFFORT_LEVEL: "max",
    }
    const state: {
      sessionEffort?: { kind: "default" | "inherit" | "level"; value?: EffortValue }
      settingsEffortTable?: EffortTable
      mainLoopModelForSession?: string
      mainLoopModel?: string
    } = {}
    let owner: Owner = { mainLoopEffortState: () => state }
    const unsupported = new Set<string>()
    let environmentEffort: EffortValue | null | undefined
    let modelDefault: EffortValue | undefined = "medium"
    let carriedEffortValue: EffortValue | null | undefined
    const numericModels = new Set<string>()
    const heldModels = new Set<string>()
    const organizationRestrictedModels = new Set<string>()
    const normalizeNumeric = (value: EffortValue) => (typeof value === "number" ? "high" : value)
    const normalize = (model: string) =>
      model.trim().toLowerCase() === "sonnet"
        ? "gpt-5.6-luna"
        : model
            .trim()
            .toLowerCase()
            .replace(/\[1m\]$/, "")
    const bindings: Record<string, unknown> = {
      [binding("session owner", /const owner=([\w$]+)\(Symbol\.for/)]: () => owner,
      [binding("model normalization", /slug=([\w$]+)\(modelName\)/)]: normalize,
      [binding("default model", /modelName=model\?\?[^;]*\?\?([\w$]+)\(\)/)]: () => "gpt-5.6-luna",
      [binding("environment effort", /const configured=(?:[\w$]+\(\)\?\.effort\?\?)?([\w$]+)\(\)/)]: () =>
        environmentEffort,
      [binding("model effort default", /chosen=([\w$]+)\(modelName,carriedEffort\);source="model default"/)]: (
        _model: string,
        carried: EffortValue | null | undefined,
      ) => carried ?? modelDefault,
      [binding("capability", /if\(!([\w$]+)\(modelName\)\)\{chosen=/)]: (model: string) =>
        !unsupported.has(normalize(model)),
      [binding("organization normalization", /const normalized=([\w$]+)\(chosen,modelName\)/)]: (value: EffortValue) =>
        value,
      [binding("per-model table predicate", /if\(([\w$]+)\(table\)&&!hasCarried\)nativeTable=table\.default/)]: (
        table: EffortTable,
      ) => Object.keys(table.byModel).length === 0,
      [binding("table lookup", /nativeTable=([\w$]+)\(table,slug\)/)]: (table: EffortTable, slug: string) =>
        table.byModel[slug] ?? table.default,
      [binding("carried effort default", /carriedEffort===void 0\?([\w$]+)\(\):carriedEffort!==null/)]: () =>
        carriedEffortValue,
      [binding("wrapper carried default", /carriedEffort:[\w$]+=([\w$]+)\((?:[\w$]+\()?e\)/)]: () => carriedEffortValue,
      [binding("with-hold predicate", /&&([\w$]+)\(modelName\)!==void 0\)nativeTable=void 0/)]: (model: string) =>
        heldModels.has(normalize(model)) ? "low" : undefined,
      [binding("numeric capability", /let __acc_numeric=([\w$]+)\(e\)!==null/)]: (model: string) =>
        numericModels.has(normalize(model)) ? { numeric: true } : null,
      [binding("hook normalizer", /\?([\w$]+)\([\w$]+\):[\w$]+;return/)]: normalizeNumeric,
      process: { env: environment },
    }
    if (gte(targetVersion(), "2.1.325")) {
      bindings[binding("native model normalization", /e=([\w$]+)\(e\);let __acc_numeric/)] = normalize
    }
    if (gte(targetVersion(), "2.1.332")) {
      bindings[binding("organization effort", /const configured=([\w$]+)\(\)\?\.effort/)] = () => undefined
      bindings[binding("organization restriction", /else if\(([\w$]+)\(modelName\)\)\{chosen=[\w$]+\("medium"/)] = (
        model: string,
      ) => organizationRestrictedModels.has(normalize(model))
    }
    // Execute both the active replacement and its public wrapper, not a reimplementation.
    const { read, turn } = new Function(
      ...Object.keys(bindings),
      `${source}return {read:${resolverName},turn:${resolverName.split(".")[0]}};`,
    )(...Object.values(bindings)) as {
      read: Resolver
      turn: (
        model: string,
        fallback?: EffortValue,
        options?: {
          turnEffort?: EffortValue
          hookEffortValue?: EffortValue
          agentOverride?: EffortValue
          carriedEffort?: EffortValue | null
        },
      ) => EffortValue | undefined
    }
    expect(read("sonnet")).toMatchObject({ slug: "gpt-5.6-luna", value: "max", source: "configured default" })
    for (let slot = 2; slot <= 10; slot += 1) {
      const key = `ANTHROPIC_CUSTOM_MODEL_OPTION_${slot}`
      environment[key] = ` Provider/Slot-${slot}[1m] `
      environment[`${key}_EFFORT_LEVEL`] = slot % 2 === 0 ? " XHIGH " : " LOW "
      expect(read(`provider/slot-${slot}`)).toMatchObject({
        value: slot % 2 === 0 ? "xhigh" : "low",
        source: "configured default",
      })
    }
    expect(read("provider/slot-10", "set", "high").value).toBe("high")
    expect(read("provider/slot-9").value).toBe("low")
    expect(read("provider/slot-10", "clear").value).toBe("xhigh")
    environment.ANTHROPIC_CUSTOM_MODEL_OPTION_11 = "provider/eleven"
    environment.ANTHROPIC_CUSTOM_MODEL_OPTION_11_EFFORT_LEVEL = "max"
    expect(read("provider/eleven").value).toBe("medium")
    expect(read("gpt-6-astra", "set", "low").value).toBe("low")
    expect(read("sonnet").value).toBe("max")
    // A subagent caller can pass the main loop's effort as fallback; slot defaults still win.
    expect(read("sonnet", undefined, undefined, "low").value).toBe("max")
    // An agent definition/tool override is distinct from an inherited fallback and wins over the slot default.
    expect(read("sonnet", undefined, undefined, "low", true, "xhigh")).toMatchObject({
      value: "xhigh",
      source: "agent override",
    })
    expect(read("GPT-5.6-LUNA[1m]", "set", "high").value).toBe("high")
    expect(read("gpt-6-astra").value).toBe("low")
    expect(read("sonnet").value).toBe("high")
    expect(read("sonnet", "clear").value).toBe("max")
    expect(read("gpt-6-astra").value).toBe("low")
    if (gte(targetVersion(), "2.1.332")) {
      organizationRestrictedModels.add("gpt-6-astra")
      expect(read("gpt-6-astra")).toMatchObject({ value: "medium", source: "limited by organization" })
      expect(turn("gpt-6-astra", "low")).toBe("medium")
      expect(turn("gpt-6-astra", "low", { hookEffortValue: "high" })).toBe("high")
      organizationRestrictedModels.clear()
    }
    const firstSession = owner
    owner = { mainLoopEffortState: () => state }
    expect(read("sonnet").value).toBe("max")
    expect(read("gpt-6-astra").value).toBe("medium")
    owner.effortLaunchValue = "low"
    expect(read("sonnet", "set", "high")).toMatchObject({ value: "low", source: "CLI --effort", cli: true })
    expect(owner.effortByModel?.size).toBe(0)
    expect(read("gpt-6-astra").value).toBe("low")
    owner = firstSession
    expect(read("gpt-6-astra").value).toBe("low")
    unsupported.add("gpt-5.6-luna")
    expect(read("sonnet")).toMatchObject({ value: undefined, source: "backend default (effort not supported)" })
    expect(read("gpt-6-astra").value).toBe("low")
    unsupported.clear()
    expect(turn("sonnet", "low", { turnEffort: "xhigh" })).toBe("xhigh")
    expect(turn("sonnet", "low", { turnEffort: "high", agentOverride: "max" })).toBe("max")
    state.sessionEffort = { kind: "inherit" }
    state.settingsEffortTable = { default: "high", byModel: { "other-model": "low" } }
    expect(read("other-model")).toMatchObject({ value: "low", source: "configured model default" })
    expect(read("unconfigured")).toMatchObject({ value: "high", source: "configured default" })
    environmentEffort = "xhigh"
    expect(read("unconfigured")).toMatchObject({ value: "xhigh", source: "environment default" })
    environmentEffort = null
    expect(read("unconfigured")).toMatchObject({ value: undefined, source: "effort omitted by environment" })
    environmentEffort = undefined
    unsupported.add("other-model")
    expect(read("other-model")).toMatchObject({ value: undefined, source: "backend default (effort not supported)" })
    unsupported.clear()

    // The public .session function has its own numeric-capability scope; no
    // wrapper-local variable is injected into this test's globals.
    numericModels.add("numeric-model")
    state.settingsEffortTable = undefined
    expect(read("numeric-model", "set", 42)).toMatchObject({ value: "high", source: "this session" })
    expect(read("numeric-model", "clear").value).toBe("medium")
    environmentEffort = null
    expect(read("numeric-model")).toMatchObject({ value: "medium", source: "model default" })
    expect(read("ordinary-model")).toMatchObject({ value: undefined, source: "effort omitted by environment" })
    expect(turn("numeric-model", undefined, { hookEffortValue: 42 })).toBe("high")
    environmentEffort = undefined

    // Explicit carried effort reaches the model-default helper through both
    // .session and the public wrapper. Explicit null rejects the carried value.
    expect(read("unconfigured", undefined, undefined, undefined, true, undefined, "low")).toMatchObject({
      value: "low",
      source: "session fallback",
    })
    carriedEffortValue = "xhigh"
    expect(turn("unconfigured")).toBe("xhigh")
    expect(turn("unconfigured", undefined, { carriedEffort: "low" })).toBe("low")
    expect(turn("unconfigured", undefined, { carriedEffort: null })).toBe("medium")
    carriedEffortValue = undefined

    // A native hold suppresses configured table values unless the caller
    // explicitly opts out of the hold or clears carried effort with null.
    state.settingsEffortTable = { default: "high", byModel: { "held-model": "xhigh" } }
    heldModels.add("held-model")
    expect(read("held-model", undefined, undefined, undefined, true, undefined, "low", true)).toMatchObject({
      value: "low",
      source: "session fallback",
    })
    expect(read("held-model", undefined, undefined, undefined, true, undefined, "low", false)).toMatchObject({
      value: "xhigh",
      source: "configured model default",
    })
    expect(read("held-model", undefined, undefined, undefined, true, undefined, null, true)).toMatchObject({
      value: "xhigh",
      source: "configured model default",
    })
    heldModels.clear()
    state.settingsEffortTable = undefined
    modelDefault = undefined
    expect(read("no-default").value).toBeUndefined()
  }, 120_000)
}
