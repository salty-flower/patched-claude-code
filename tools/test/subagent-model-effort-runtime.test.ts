import { expect, test } from "bun:test"
import { lt } from "semver"
import { targetVersion } from "../lib/target"
import { createAgentLauncherRunner, createTeammateEffortSerializer } from "./adapters/subagent-model-effort"

for (const platform of ["darwin-arm64", "linux-x64"] as const) {
  test(`${platform}: shipped Agent launcher separates relative effort from absolute overrides`, async () => {
    const { hasPolicyDeclaration, run } = createAgentLauncherRunner(platform)
    // 2.1.337 passes the selected definition directly to model-facts resolution.
    expect(hasPolicyDeclaration).toBe(lt(targetVersion(), "2.1.337"))

    for (const [relative, direction, expected] of [
      ["lower", -1, "low"],
      ["higher", 1, "high"],
    ] as const) {
      expect(await run(relative)).toMatchObject({
        relative,
        absolute: undefined,
        override: undefined,
        definition: { effort: expected },
        requestEffort: expected,
        teammateEffort: "medium",
        adjustments: [direction],
        resolutionEfforts: ["medium"],
      })
      expect(await run(relative, false, false)).toMatchObject({
        absolute: undefined,
        relative: undefined,
        override: undefined,
        definition: { effort: "medium" },
        requestEffort: undefined,
        adjustments: [],
      })
    }
    expect(await run("xhigh")).toMatchObject({
      absolute: "xhigh",
      relative: undefined,
      override: "xhigh",
      definition: { effort: "xhigh" },
      requestEffort: "xhigh",
      teammateEffort: "xhigh",
      adjustments: [],
      resolutionEfforts: ["xhigh"],
    })
    expect(await run()).toMatchObject({
      definition: { effort: "medium" },
      teammateEffort: "medium",
      requestEffort: undefined,
    })
    if (hasPolicyDeclaration) {
      expect(await run(undefined, false, true, false, "low")).toMatchObject({
        definition: { effort: "low" },
        resolutionEfforts: ["low"],
      })
    } else {
      expect(await run(undefined, false, true, false, "low")).toMatchObject({
        definition: { effort: "medium" },
        resolutionEfforts: ["medium"],
      })
    }
    for (const effort of ["lower", "higher", "xhigh"]) {
      expect(await run(effort, true)).toMatchObject({
        absolute: undefined,
        relative: undefined,
        override: undefined,
        model: undefined,
        definition: { effort: "medium" },
        teammateEffort: "medium",
        requestEffort: undefined,
        adjustments: [],
      })
      expect(await run(effort, false, true, true)).toMatchObject({
        definition: { effort: "medium" },
        requestEffort: undefined,
        adjustments: [],
      })
    }
  }, 120_000)
}

for (const platform of ["darwin-arm64", "linux-x64"] as const) {
  test(`${platform}: native teammate process emits one effort flag with explicit precedence`, () => {
    const serialize = createTeammateEffortSerializer(platform)
    expect(serialize("high", { value: "low" })).toEqual([["--effort", "high"]])
    expect(serialize(undefined, { value: "low" })).toEqual([["--effort", "low"]])
    expect(serialize()).toEqual([])
  }, 120_000)
}
