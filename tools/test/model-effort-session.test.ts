import { expect, test } from "bun:test"
import { gte } from "semver"
import { targetVersion } from "../lib/target"
import {
  createEffortSessionHandles,
  createSuffixRunner,
  type EffortSessionOwner,
  type EffortTable,
  type EffortValue,
} from "./adapters/model-effort-session"

const supportsModelMixLocks = gte(targetVersion(), "2.1.337")

for (const platform of ["darwin-arm64", "linux-x64"] as const) {
  test(`${platform}: effective suffix reports resolved effort without losing its model-scoped source`, () => {
    let selected: string | undefined = "medium"
    let locked = false
    const suffix = createSuffixRunner(platform, {
      session: () => ({ value: selected, source: "this session", slug: "custom-model", locked }),
    })
    expect(suffix("custom-model", "high", "low")).toBe(" with medium effort (this session for custom-model)")
    expect(suffix("custom-model", "high", "low", "xhigh")).toBe(" with xhigh effort (this session for custom-model)")
    expect(suffix("custom-model", "high", "low", null)).toBe(" with medium effort (this session for custom-model)")
    if (supportsModelMixLocks) {
      locked = true
      expect(suffix("custom-model", "high", "low", "xhigh")).toBe("")
      locked = false
    }
    selected = undefined
    expect(suffix("custom-model")).toBe("")
  }, 120_000)

  test(`${platform}: shipped resolver enforces model/session precedence and truthful unsupported state`, () => {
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
    let owner: EffortSessionOwner = { mainLoopEffortState: () => state }
    const unsupported = new Set<string>()
    let environmentEffort: EffortValue | null | undefined
    let modelDefault: EffortValue | undefined = "medium"
    let carriedEffortValue: EffortValue | null | undefined
    const numericModels = new Set<string>()
    const heldModels = new Set<string>()
    const organizationRestrictedModels = new Set<string>()
    let modelMixLock: EffortValue | undefined
    const normalizeNumeric = (value: EffortValue) => (typeof value === "number" ? "high" : value)
    const normalize = (model: string) =>
      model.trim().toLowerCase() === "sonnet"
        ? "gpt-5.6-luna"
        : model
            .trim()
            .toLowerCase()
            .replace(/\[1m\]$/, "")

    // Execute both the active replacement and its public wrapper, not a reimplementation.
    const { read, turn } = createEffortSessionHandles(platform, {
      environment,
      sessionOwner: () => owner,
      normalizeModel: normalize,
      defaultModel: () => "gpt-5.6-luna",
      environmentEffort: () => environmentEffort,
      modelEffortDefault: (_model, carried) => carried ?? modelDefault,
      supportsEffort: (model) => !unsupported.has(normalize(model)),
      organizationNormalize: (value) => value,
      isEmptyPerModelTable: (table) => Object.keys(table.byModel).length === 0,
      lookupTable: (table, model) => table.byModel[normalize(model)] ?? table.default,
      carriedEffortDefault: () => carriedEffortValue,
      withHoldPredicate: (model, carried) =>
        carried ? carried(model) : heldModels.has(normalize(model)) ? "low" : undefined,
      effortLock: (model) => (organizationRestrictedModels.has(normalize(model)) ? "medium" : modelMixLock),
      numericCapability: (model) => (numericModels.has(normalize(model)) ? { numeric: true } : null),
      hookNormalizer: normalizeNumeric,
      organizationEffort: () => undefined,
      organizationRestricted: (model) => organizationRestrictedModels.has(normalize(model)),
    })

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
    organizationRestrictedModels.add("gpt-6-astra")
    expect(read("gpt-6-astra")).toMatchObject({ value: "medium", source: "limited by organization" })
    expect(turn("gpt-6-astra", "low")).toBe("medium")
    expect(turn("gpt-6-astra", "low", { hookEffortValue: "high" })).toBe("high")
    organizationRestrictedModels.clear()
    if (supportsModelMixLocks) {
      modelMixLock = "xhigh"
      expect(read("gpt-6-astra", "set", "high")).toMatchObject({ value: "xhigh", source: "locked by model mix" })
      expect(turn("gpt-6-astra", "low", { agentOverride: "max" })).toBe("xhigh")
      expect(turn("gpt-6-astra", "low", { hookEffortValue: "high" })).toBe("high")
      modelMixLock = undefined
      expect(read("gpt-6-astra").value).toBe("low")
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
    if (supportsModelMixLocks) {
      expect(read("held-model", undefined, undefined, undefined, true, undefined, "low", () => undefined).value).toBe(
        "xhigh",
      )
    }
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
