import { beforeAll, expect, test } from "bun:test"
import type { Platform } from "./adapters/core"
import { type AblationScenario, createLocalPromptAblationHandles } from "./adapters/local-prompt-ablation"
import { recordOracleCheck } from "./helpers/oracle-evidence"

const platforms: readonly Platform[] = ["darwin-arm64", "linux-x64"]

function withOracle(oracleId: string, check: string, platform: Platform, action: () => void): void {
  let outcome: "passed" | "failed" = "failed"
  try {
    action()
    outcome = "passed"
  } finally {
    recordOracleCheck({
      oracleIds: [oracleId],
      platform,
      evidenceClass: "runtime",
      check,
      outcome,
    })
  }
}

const sourceAdmissionCheck =
  "local-prompt-ablation-runtime.test.ts: native prompt deletion respects local source admission"
const telemetryCheck =
  "local-prompt-ablation-runtime.test.ts: native prompt deletion never records matching strings or emits analytics"

beforeAll(() => {
  for (const platform of platforms) createLocalPromptAblationHandles(platform)
}, 120_000)

test(sourceAdmissionCheck, () => {
  for (const platform of platforms) {
    withOracle("local-prompt-ablation/local-source-admission", sourceAdmissionCheck, platform, () => {
      const h = createLocalPromptAblationHandles(platform)
      expect(h.hasNativeModeGate).toBe(true)

      const denied = h.instantiate({ cachedRemoteStrings: ["REMOTE"] })
      expect(denied.rewrite(deniedScenarioInput, {})).toBe(deniedScenarioInput)
      expect(denied.cacheReads()).toBe(0)
      expect(denied.state.promptAblation?.strings).toEqual([])

      const explicitLocalInput = "LOCAL REMOTE LOCAL"
      const local = h.instantiate({
        explicitLocalJson: '["LOCAL"]',
        cachedRemoteStrings: ["REMOTE"],
      })
      expect(local.rewrite(explicitLocalInput, {})).toBe(" REMOTE ")
      expect(local.errors).toEqual([])
      expect(local.cacheReads()).toBe(0)
      expect(local.state.promptAblation?.strings).toEqual(["LOCAL"])

      const explicitEmpty = h.instantiate({
        explicitLocalJson: "[]",
        cachedRemoteStrings: ["REMOTE"],
      })
      expect(explicitEmpty.rewrite("REMOTE remains", {})).toBe("REMOTE remains")
      expect(explicitEmpty.cacheReads()).toBe(0)
      expect(explicitEmpty.state.promptAblation?.strings).toEqual([])

      const optedRemoteInput = "pre REMOTE|REMOTE post"
      const optedRemote = h.instantiate({
        allowServedToolText: "1",
        cachedRemoteStrings: ["REMOTE"],
      })
      expect(optedRemote.rewrite(optedRemoteInput, {})).toBe("pre | post")
      expect(optedRemote.cacheReads()).toBe(1)
      expect(optedRemote.state.promptAblation?.strings).toEqual(["REMOTE"])

      const deniedNonCanonical = h.instantiate({
        allowServedToolText: "true",
        cachedRemoteStrings: ["REMOTE"],
      })
      expect(deniedNonCanonical.rewrite("REMOTE remains", {})).toBe("REMOTE remains")
      expect(deniedNonCanonical.cacheReads()).toBe(0)

      const nativeModeSkipped = h.instantiate({ cachedRemoteStrings: ["REMOTE"] })
      expect(nativeModeSkipped.rewrite("REMOTE remains", { nativeSkip: true })).toBe("REMOTE remains")
      expect(nativeModeSkipped.cacheReads()).toBe(0)
      expect(nativeModeSkipped.state.promptAblation).toBeUndefined()

      if (h.hasModelMix) {
        const modelMixInput = "LOCAL MODEL_MIX REMOTE"
        for (const allowServedToolText of [undefined, "true"]) {
          const deniedMix = h.instantiate({
            allowServedToolText,
            cachedRemoteStrings: ["REMOTE"],
            modelMixStrings: ["MODEL_MIX"],
          })
          expect(deniedMix.rewrite(modelMixInput, {})).toBe(modelMixInput)
          expect(deniedMix.cacheReads()).toBe(0)
          expect(deniedMix.modelMixReads()).toBe(0)
          expect(deniedMix.errors).toEqual([])
        }

        const localWithModelMix = h.instantiate({
          explicitLocalJson: '["LOCAL"]',
          cachedRemoteStrings: ["REMOTE"],
          modelMixStrings: ["MODEL_MIX"],
        })
        expect(localWithModelMix.rewrite(modelMixInput, {})).toBe(" MODEL_MIX REMOTE")
        expect(localWithModelMix.modelMixReads()).toBe(0)
        expect(localWithModelMix.errors).toEqual([])

        const admittedMix = h.instantiate({
          allowServedToolText: "1",
          cachedRemoteStrings: ["REMOTE"],
          modelMixStrings: ["MODEL_MIX"],
        })
        expect(admittedMix.rewrite(modelMixInput, {})).toBe("LOCAL  ")
        expect(admittedMix.cacheReads()).toBe(1)
        expect(admittedMix.modelMixReads()).toBe(1)
        expect(admittedMix.errors).toEqual([])
        expect(admittedMix.analyticsCalls).toEqual([])
        expect(admittedMix.state.promptAblation?.matched.size).toBe(0)
      }
    })
  }
}, 60000)

test(telemetryCheck, () => {
  for (const platform of platforms) {
    withOracle("local-prompt-ablation/telemetry-unreachable", telemetryCheck, platform, () => {
      const h = createLocalPromptAblationHandles(platform)
      expect(h.rewritePreservesReplaceAll).toBe(true)
      expect(h.rewriteTracksMatched).toBe(false)
      expect(h.emitMentionsTelemetry).toBe(false)
      expect(h.emitIsNoop).toBe(true)

      const scenarios: Array<{ input: string; options: AblationScenario; expected: string }> = [
        {
          input: "LOCAL then LOCAL",
          options: { explicitLocalJson: '["LOCAL"]', cachedRemoteStrings: ["REMOTE"] },
          expected: " then ",
        },
        {
          input: "REMOTE and REMOTE",
          options: { allowServedToolText: "1", cachedRemoteStrings: ["REMOTE"] },
          expected: " and ",
        },
      ]
      if (h.hasModelMix) {
        scenarios.push({
          input: "MODEL_MIX and REMOTE",
          options: {
            allowServedToolText: "1",
            cachedRemoteStrings: ["REMOTE"],
            modelMixStrings: ["MODEL_MIX"],
          },
          expected: " and ",
        })
      }
      for (const scenario of scenarios) {
        const runtime = h.instantiate(scenario.options)
        expect(runtime.rewrite(scenario.input, {})).toBe(scenario.expected)
        expect(runtime.state.promptAblation?.matched).toBeInstanceOf(Set)
        expect(runtime.state.promptAblation?.matched.size).toBe(0)
        expect(runtime.analyticsCalls).toEqual([])
        expect(runtime.errors).toEqual([])
      }
    })
  }
}, 60000)

const deniedScenarioInput = "start REMOTE end"
