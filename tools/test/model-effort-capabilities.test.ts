import { expect, test } from "bun:test"
import {
  createCapabilityResolver,
  createEffortNormalizer,
  createRetryRecoveryHarness,
} from "./adapters/model-effort-capabilities"

for (const platform of ["darwin-arm64", "linux-x64"] as const) {
  test(`${platform}: active capability resolver accepts normalized firstParty declarations`, () => {
    const env: Record<string, string> = { MODEL: " GPT-5.6-Astra[1m] ", CAPS: "effort, MAX_EFFORT" }
    const run = createCapabilityResolver(platform, env, [{ modelEnvVar: "MODEL", capabilitiesEnvVar: "CAPS" }])
    expect(run("gpt-5.6-astra", "max_effort")).toBe(true)
    expect(run(" GPT-5.6-ASTRA[1m] ", "effort")).toBe(true)
    expect(run("gpt-5.6-astra", "xhigh_effort")).toBe(false)
    expect(run("other-model", "effort")).toBeUndefined()
    env.ANTHROPIC_CUSTOM_MODEL_OPTION = " GPT-5.6-Luna[1m] "
    env.ANTHROPIC_CUSTOM_MODEL_OPTION_EFFORT_LEVEL = " MAX "
    env.ANTHROPIC_CUSTOM_MODEL_OPTION_SUPPORTED_CAPABILITIES = "effort"
    expect(run("gpt-5.6-luna", "effort")).toBe(true)
    expect(run("gpt-5.6-luna", "max_effort")).toBe(true)
    expect(run("gpt-5.6-luna", "xhigh_effort")).toBe(false)
    env.ANTHROPIC_CUSTOM_MODEL_OPTION_2 = " GPT-5.6-Spark[1m] "
    env.ANTHROPIC_CUSTOM_MODEL_OPTION_2_EFFORT_LEVEL = " XHIGH "
    expect(run("gpt-5.6-spark[1m]", "effort")).toBe(true)
    expect(run("gpt-5.6-spark", "xhigh_effort")).toBe(true)
    delete env.ANTHROPIC_CUSTOM_MODEL_OPTION_2_EFFORT_LEVEL
    env.ANTHROPIC_CUSTOM_MODEL_OPTION_2_SUPPORTED_CAPABILITIES = " effort, MAX_EFFORT "
    expect(run("gpt-5.6-spark", "max_effort")).toBe(true)
    expect(run("gpt-5.6-spark", "xhigh_effort")).toBe(false)
    env.ANTHROPIC_CUSTOM_MODEL_OPTION_2_SUPPORTED_CAPABILITIES = ""
    expect(run("gpt-5.6-spark", "effort")).toBe(false)
    for (let slot = 3; slot <= 10; slot += 1) {
      const key = `ANTHROPIC_CUSTOM_MODEL_OPTION_${slot}`
      env[key] = ` Provider/Slot-${slot}[1M] `
      env[`${key}_EFFORT_LEVEL`] = " MAX "
      expect(run(`provider/slot-${slot}`, "effort")).toBe(true)
      expect(run(`provider/slot-${slot}`, "max_effort")).toBe(true)
      delete env[`${key}_EFFORT_LEVEL`]
      env[`${key}_SUPPORTED_CAPABILITIES`] = " effort, XHIGH_EFFORT "
      expect(run(`provider/slot-${slot}`, "xhigh_effort")).toBe(true)
      expect(run(`provider/slot-${slot}`, "max_effort")).toBe(false)
      env[`${key}_SUPPORTED_CAPABILITIES`] = ""
      expect(run(`provider/slot-${slot}`, "effort")).toBe(false)
    }
    env.ANTHROPIC_CUSTOM_MODEL_OPTION_11 = "provider/eleven"
    env.ANTHROPIC_CUSTOM_MODEL_OPTION_11_SUPPORTED_CAPABILITIES = "effort"
    expect(run("provider/eleven", "effort")).toBeUndefined()
  })

  test(`${platform}: active normalization preserves selected effort and organization policy`, () => {
    const make = (limit: boolean) =>
      createEffortNormalizer(platform, {
        applyOrganizationPolicy: (effort, model) => (limit && model === "restricted" ? "medium" : effort),
      })
    expect(make(false)("max", "custom")).toBe("max")
    expect(make(false)("xhigh", "custom")).toBe("xhigh")
    expect(make(true)("max", "restricted")).toBe("medium")
    expect(make(true)("xhigh", "restricted")).toBe("medium")
    expect(make(true)("max", "custom")).toBe("max")
  })

  test(`${platform}: active native rejection recovery queues one visible warning`, () => {
    const run = createRetryRecoveryHarness(platform)
    expect(run.retry("unrelated")).toBeNull()
    expect(run.latched).toEqual([])
    expect([...run.drain()]).toEqual([])
    if (run.hasOrganizationRecovery) {
      expect(run.retry("organization-cap")).toBe("retry:org-effort-cap:high")
      expect(run.latched).toEqual([])
      expect([...run.drain()]).toEqual([])
    }
    if (run.hasOrganizationSetting) {
      run.setOrganizationEffort("high")
      expect(run.retry("unsupported")).toBeNull()
      expect(run.latched).toEqual([])
      expect([...run.drain()]).toEqual([])
      run.setOrganizationEffort(undefined)
    }
    expect(run.retry("unsupported")).toBe("retry:effort-unsupported")
    expect(run.latched).toEqual(["alias", "resolved-model"])
    const messages = [...run.drain()]
    expect(messages).toHaveLength(1)
    expect(messages[0]?.level).toBe("warning")
    expect(messages[0]?.text).toBe(
      "Model alias rejected the effort parameter. Retrying without effort; the backend default is unknown. Effort stays disabled for this model in this session.",
    )
    expect([...run.drain()]).toEqual([])
    if (run.hasScopedRetry) {
      run.requestOptions.leavesEffortSupportAlone = true
      expect(run.retry("unsupported")).toBe("retry:effort-unsupported")
      expect(run.latched).toEqual(["alias", "resolved-model"])
      expect(run.scopedClears()).toBe(1)
      expect([...run.drain()]).toEqual([
        {
          text: "Model alias rejected the effort parameter. Retrying without effort; the backend default is unknown. Other requests to this model keep their effort setting.",
          level: "warning",
        },
      ])
      expect([...run.drain()]).toEqual([])
    }
  }, 20_000)
}
