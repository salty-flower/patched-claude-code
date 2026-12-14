import { describe, expect, test } from "bun:test"
import { runWebSearchSelection } from "./adapters/web-search-model"

for (const platform of ["darwin-arm64", "linux-x64"] as const) {
  describe(platform, () => {
    test("native search expression preserves fallback branches and native flag bookkeeping", () => {
      for (const override of [undefined, "", "gpt-6-luna", "sonnet[1m]"]) {
        for (const haikuFlag of [false, true]) {
          const outcome = runWebSearchSelection(platform, { override, haikuFlag })
          for (const args of outcome.flagArgs) {
            expect(args).toEqual(["tengu_plum_vx3", false])
          }
          expect(outcome.calls).toEqual(
            override
              ? [...(outcome.selectionMode !== "inline" ? ["flag"] : []), "parse"]
              : ["flag", haikuFlag ? "small" : "main"],
          )
          if (outcome.selectionMode === "shared") {
            const native = outcome.nativeResult as { useHaiku: boolean; model: string }
            expect(outcome.patchedResult).toEqual({
              useHaiku: haikuFlag,
              model: override ? `resolved:${override}` : native.model,
            })
          } else {
            expect(outcome.patchedResult).toBe(override ? `resolved:${override}` : outcome.nativeResult)
          }
        }
      }
    })
  })
}
