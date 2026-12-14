import { expect, test } from "bun:test"
import { targetVersion } from "../lib/target"
import {
  createEffortCommandRuntime,
  createSliderGuardRenderer,
  type EffortCommandResult,
  type EffortCommandState,
  type EffortCommandUpdate,
} from "./adapters/model-effort-command"

const version = targetVersion()

for (const platform of ["darwin-arm64", "linux-x64"] as const) {
  test(`${platform}: ${version} effort command preserves independent ultracode and transactional model state`, async () => {
    let state: EffortCommandState = {
      sessionEffort: { kind: "level", value: "medium" },
      ultracode: true,
      effortByModel: new Map(),
      effortRevision: 0,
    }
    let cli = false
    let remote = false
    let failure = false
    let dispatched = 0
    let persisted: boolean | undefined
    let operations = 0
    const nativeEffortCalls: Array<{ value?: string; steppedFrom?: string }> = []
    const parseToggle = (text: string): boolean | undefined => {
      if (text === "ultracode" || text === "ultracode on") return true
      if (text === "ultracode off") return false
      return undefined
    }
    const resolver = {
      session(model: string, operation?: string, value?: string) {
        if (operation) {
          operations++
          if (operation === "clear") state.effortByModel.delete(model)
          else if (value !== undefined) state.effortByModel.set(model, value)
        }
        return {
          cli,
          slug: model,
          value: state.effortByModel.get(model),
          source: "session",
          effortByModel: state.effortByModel,
        }
      },
    }
    const dispatcher = async (
      text: string,
      _context: unknown,
      persist: boolean,
      update: (change: EffortCommandUpdate) => void,
    ): Promise<EffortCommandResult> => {
      dispatched++
      persisted = persist
      const toggle = parseToggle(text)
      const change = toggle === undefined ? { value: text === "auto" ? undefined : text } : { ultracode: toggle }
      update(change)
      return failure ? { message: "Failed to save" } : { message: "Applied", effortUpdate: change }
    }

    const runtime = createEffortCommandRuntime(platform, {
      isRemote: () => (remote ? "remote" : null),
      isUltracodeActive: (enabled) => enabled,
      activeModel: () => "opus",
      sessionResolver: resolver,
      parseToggle,
      dispatchNative: dispatcher,
      resetNative: () => {},
      constructNativeEffort: (value?: string, steppedFrom?: string) => {
        nativeEffortCalls.push({ value, steppedFrom })
        return value === undefined ? { kind: "default" } : { kind: "level", value, ...(steppedFrom && { steppedFrom }) }
      },
      effortEquals: (left: unknown, right: unknown) => {
        const previous = left as EffortCommandState
        const next = right as Pick<EffortCommandState, "sessionEffort" | "ultracode">
        return (
          JSON.stringify(previous.sessionEffort) === JSON.stringify(next.sessionEffort) &&
          (previous.ultracode ?? false) === (next.ultracode ?? false)
        )
      },
    })

    const run = (text: string) =>
      runtime.command(
        text,
        { effort: "medium", ultracode: state.ultracode, steppedFrom: "xhigh" },
        (update) => {
          state = update(state)
        },
        true,
      )

    await run("max")
    expect(state.effortByModel.get("opus")).toBe("max")
    expect(state.effortRevision).toBe(1)
    expect(state.ultracode).toBe(true)
    expect(state.sessionEffort.value).toBe("medium")
    expect(persisted).toBe(false)
    expect(runtime.current("medium", "opus", true).message).toContain("max for opus (session)")
    expect(runtime.current("medium", "opus", true).message).toContain("Ultracode on")
    await run("auto")
    expect(state.effortByModel.has("opus")).toBe(false)
    expect(state.effortRevision).toBe(2)
    expect(state.ultracode).toBe(true)

    cli = true
    const beforePin = dispatched
    expect((await run("low")).message).toContain("CLI --effort")
    expect(dispatched).toBe(beforePin)
    await run("ultracode off")
    expect(state.ultracode).toBe(false)
    expect(persisted).toBe(false)
    await run("ultracode on")
    expect(state.ultracode).toBe(true)
    expect(persisted).toBe(false)
    expect(state.effortRevision).toBe(2)
    expect(operations).toBe(2)
    expect(state.sessionEffort.value).toBe("medium")

    remote = true
    await run("low")
    expect(persisted).toBe(true)
    expect(state.sessionEffort.value).toBe("low")
    // The native constructor also records where an effort adjustment began.
    const steppedFrom = "xhigh"
    expect(nativeEffortCalls.at(-1)).toEqual({ value: "low", steppedFrom })
    expect(state.sessionEffort.steppedFrom).toBe(steppedFrom)
    expect(state.effortRevision).toBe(2)
    expect(operations).toBe(2)
    remote = false
    cli = false
    failure = true
    await run("high")
    expect(state.effortByModel.size).toBe(0)
    expect(state.effortRevision).toBe(2)
    expect(operations).toBe(2)
    expect(state.ultracode).toBe(true)

    // Native fallback changes state optimistically, then rolls it back on failure.
    const beforeFailure = structuredClone(state)
    await run("ultracode off")
    expect(persisted).toBe(false)
    expect(state).toEqual(beforeFailure)
    remote = true
    await run("max")
    expect(persisted).toBe(true)
    expect(state).toEqual(beforeFailure)
    expect(operations).toBe(2)
  })

  test(`${platform}: ${version} slider guard uses the native current-status component`, () => {
    let effective: { cli: boolean; value?: string } = { cli: true, value: "low" }
    const onDone = () => {}
    const render = createSliderGuardRenderer(platform, () => effective)
    expect(render({ onDone })).toEqual({ component: "native-current-status", props: { onDone } })
    effective = { cli: false, value: undefined }
    expect(render({ onDone })).toEqual({ component: "native-current-status", props: { onDone } })
  })
}
