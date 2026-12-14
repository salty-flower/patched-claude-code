import { expect, test } from "bun:test"
import {
  createNotificationEffectRunners,
  inspectStatuslineEffortPayload,
  loadFooterSchema,
} from "./adapters/statusline-footer-control"

const platforms = ["darwin-arm64", "linux-x64"] as const

test("footer schema parses settings with the target graph's actual schema constructors", async () => {
  for (const platform of platforms) {
    const schema = await loadFooterSchema(platform)
    if (!schema) continue
    expect(schema.hideBuiltinFooter.safeParse(true).success).toBe(true)
    expect(schema.hideBuiltinFooter.safeParse("true").success).toBe(false)
    expect(schema.disabledFooter.safeParse(["footer", "effort_notification"])).toMatchObject({
      success: true,
      data: ["footer", "effort_notification"],
    })
    expect(schema.disabledFooter.safeParse(["not-a-footer-item"]).success).toBe(false)
  }
})

test("footer visibility invalidates notification memo callbacks and effect dependencies", () => {
  for (const platform of platforms) {
    for (const runner of createNotificationEffectRunners(platform)) {
      const visible = runner.run(false)
      visible.callback()
      expect(runner.events.at(-1)).toBe("add")
      const hidden = runner.run(true)
      expect(hidden.callback).not.toBe(visible.callback)
      expect(hidden.deps.at(-1)).toBe(true)
      hidden.callback()
      expect(runner.events.at(-1)).toBe("remove")
      const unchanged = runner.run(true)
      expect(unchanged.callback).toBe(hidden.callback)
      expect(unchanged.deps).toBe(hidden.deps)
      const restored = runner.run(false)
      restored.callback()
      expect(runner.events.at(-1)).toBe("add")
    }
  }
}, 60_000)

test("statusline effort_level and nested effort.level share one resolver", () => {
  // Substring assertions in the TOML cannot express this: they would still pass
  // if the flat field kept the right value while the nested one was replaced by
  // a constant. Backreferences make the two fields carry the same callee.
  for (const platform of platforms) {
    const payload = inspectStatuslineEffortPayload(platform)
    expect(payload.hasSharedResolver).toBe(true)
    expect(payload.callsSessionDirectly).toBe(false)
  }
})
