import { describe, expect, test } from "bun:test"
import { adapter, createThinkingRequestHandles } from "./adapters/thinking-summaries-request"
import { recordThinkingRequestRuntimeOracle } from "./helpers/runtime-oracle-checks"

const platforms = ["darwin-arm64", "linux-x64"] as const

test("current target must include the interactive summary feature on both platforms", () => {
  for (const platform of platforms) expect(adapter.load(platform).resolver.value).toBeTruthy()
})

for (const platform of platforms) {
  describe(platform, () => {
    const handles = createThinkingRequestHandles(platform)

    test("real resolver covers settings, explicit preference and interactive/noninteractive output matrix", () => {
      for (const setting of [undefined, true, false]) {
        const run = handles.createResolver(setting)
        const original = handles.createResolver(setting, false)
        for (const isNonInteractive of [false, true])
          for (const outputFormat of ["text", "json", "stream-json"]) {
            for (const verbose of [false, true])
              for (const explicitDisplay of [undefined, "summarized", "omitted", "highlights"] as const) {
                const input = { isNonInteractive, outputFormat, verbose, explicitDisplay }
                const expected =
                  explicitDisplay ??
                  (isNonInteractive
                    ? outputFormat === "text" || (outputFormat === "json" && !verbose)
                      ? "omitted"
                      : undefined
                    : setting === false
                      ? undefined
                      : "summarized")
                expect({ setting, input, result: run(input) }).toEqual({ setting, input, result: expected })
                if (isNonInteractive || explicitDisplay !== undefined || setting !== undefined) {
                  expect(run(input)).toBe(original(input))
                }
              }
          }
      }
      recordThinkingRequestRuntimeOracle("resolver-matrix", platform)
    })

    test("explicit and noninteractive branches never consult interactive settings", () => {
      const run = handles.createResolver(undefined, true, () => {
        throw new Error("unexpected settings lookup")
      })
      for (const isNonInteractive of [false, true])
        for (const explicitDisplay of ["summarized", "omitted", "highlights"] as const) {
          expect(run({ explicitDisplay, isNonInteractive, outputFormat: "text", verbose: false })).toBe(explicitDisplay)
        }
      for (const outputFormat of ["text", "json", "stream-json"])
        for (const verbose of [false, true]) {
          run({ isNonInteractive: true, outputFormat, verbose })
        }
      recordThinkingRequestRuntimeOracle("settings-isolation", platform)
    })

    test("shared summary-setting helper retains its original false-by-default semantics", () => {
      for (const setting of [undefined, true, false]) {
        expect(handles.runSummarySettingHelper(setting)).toBe(setting === true)
      }
      // Only the resolver function may change, never the shared helper used by routing/SDK paths.
      expect(handles.patchedModifiesSummaryHelper).toBe(false)
      recordThinkingRequestRuntimeOracle("setting-helper", platform)
    })

    test("native CLI caller keeps disabled thinking disabled and bypasses the display resolver", () => {
      for (const setting of [undefined, true, false])
        for (const explicitDisplay of [undefined, "summarized", "omitted", "highlights"] as const)
          for (const isNonInteractive of [false, true])
            for (const outputFormat of ["text", "json", "stream-json"])
              for (const verbose of [false, true]) {
                const { result, resolverCalls } = handles.runDisabledCallerGuard({
                  setting,
                  explicitDisplay,
                  isNonInteractive,
                  outputFormat,
                  verbose,
                })
                expect(result).toEqual(
                  isNonInteractive && (outputFormat === "text" || (outputFormat === "json" && !verbose))
                    ? { type: "disabled", display: "omitted", displayExplicit: false }
                    : { type: "disabled" },
                )
                expect(resolverCalls).toBe(0)
              }
      recordThinkingRequestRuntimeOracle("disabled-caller", platform)
    })

    test("native provider and capability display gates remain restrictive (separate from resolver)", () => {
      for (const blocked of [false, true])
        for (const supported of [false, true])
          for (const direct of [false, true])
            for (const alternate of [false, true]) {
              expect(handles.runDisplayGate({ blocked, supported, direct, alternate })).toBe(
                !blocked && supported && (direct || alternate),
              )
            }

      for (const thinkingEnabled of [false, true])
        for (const allowed of [false, true])
          for (const cached of [false, true])
            for (const retry of ["idle", "withoutUpdates", "withoutField", "spent"])
              for (const preference of ["summarized", "highlights", "omitted"] as const)
                for (const suppressHighlights of [false, true]) {
                  expect(
                    handles.runDisplayEligibility({
                      thinkingEnabled,
                      allowed,
                      cached,
                      retry,
                      preference,
                      suppressHighlights,
                    }),
                  ).toBe(
                    thinkingEnabled && allowed && !cached && (retry === "idle" || retry === "withoutUpdates")
                      ? preference === "highlights" && suppressHighlights
                        ? "omitted"
                        : preference
                      : undefined,
                  )
                }

      for (const type of ["disabled", "adaptive", "enabled"])
        for (const disabledEnv of [false, true]) {
          expect(handles.runThinkingEnabled(type, disabledEnv)).toBe(type !== "disabled" && !disabledEnv)
        }
      recordThinkingRequestRuntimeOracle("provider-capability-gates", platform)
    })
  })
}
