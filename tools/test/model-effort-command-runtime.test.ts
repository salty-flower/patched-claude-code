import { expect, test } from "bun:test"
import { readdirSync, readFileSync } from "node:fs"
import { join, resolve } from "node:path"
import { gte } from "semver"
import { loadPatchEntriesFromFile } from "../lib/patch-files"
import { targetVersion } from "../lib/target"
import { activePatch, captureIdentifier } from "./helpers/patch-contract"
import { patchedFunction } from "./helpers/patched-function"

type Update = { value?: string; ultracode?: boolean }
type Result = { message: string; effortUpdate?: Update }
type State = {
  sessionEffort: { kind: string; value?: string; steppedFrom?: string }
  ultracode: boolean
  effortByModel: Map<string, string>
  effortRevision: number
}

const patches = loadPatchEntriesFromFile(resolve(import.meta.dir, "../../patches/model-effort-ui.toml"))
const version = targetVersion()

for (const platform of ["darwin-arm64", "linux-x64"]) {
  test(`${platform}: ${version} effort command preserves independent ultracode and transactional model state`, async () => {
    const patch = activePatch(
      patches.filter((entry) => entry.lineage !== "model-effort-command-import"),
      version,
      platform,
      "model-effort-command-",
    )
    const current = activePatch(patches, version, platform, "model-effort-current-")
    const commandName = patch.ast?.match.function_name
    const currentName = current.ast?.match.function_name
    // Preserve the real signature and native fallback when a target prepends its override.
    // Reconstructing a body would discard the transactional remote/Ultracode path.
    let native: string | undefined
    if (commandName && currentName) {
      const graph = resolve(import.meta.dir, `../../staging/${version}/graph`, platform)
      const candidates = readdirSync(graph)
        .filter((file) => file.endsWith(".js"))
        .map((file) => readFileSync(join(graph, file), "utf8"))
        .filter((source) => source.includes(`function ${commandName}(`) && source.includes(`function ${currentName}(`))
      if (candidates.length !== 1) throw new Error(`expected one native effort module, got ${candidates.length}`)
      native = candidates[0]
    }
    const source = native ? patchedFunction(native, patch).patched : patch.replacement
    const currentSource = native ? patchedFunction(native, current).patched : current.replacement
    if (!source || !currentSource) throw new Error("command replacements missing")
    const binding = (role: string, pattern: RegExp) => captureIdentifier(source, role, pattern)
    let state: State = {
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
      update: (change: Update) => void,
    ): Promise<Result> => {
      dispatched++
      persisted = persist
      const toggle = parseToggle(text)
      const change = toggle === undefined ? { value: text === "auto" ? undefined : text } : { ultracode: toggle }
      update(change)
      return failure ? { message: "Failed to save" } : { message: "Applied", effortUpdate: change }
    }
    const bindings: Record<string, unknown> = {
      [binding("remote detector", /if\(([\w$]+)\(\)(?:!==null\)return patchedNative|===null&&)/)]: () =>
        remote ? "remote" : null,
      [captureIdentifier(currentSource, "active ultracode", /\+\(([\w$]+)\([\w$]+,t\)\?/)]: (enabled: boolean) =>
        enabled,
      [binding("active model", /const model=([\w$]+)\(\)/)]: () => "opus",
      [binding("session resolver", /current=([\w$]+)\.session\(model\)/)]: resolver,
      [binding("toggle parser", /([\w$]+)\(e\.trim\(\)\.toLowerCase\(\)\)/)]: parseToggle,
      [binding("native dispatcher", /result=await ([\w$]+)\(e,t/)]: dispatcher,
      [binding("native reset", /ultracode===void 0\)([\w$]+)\(\)/)]: () => {},
      [binding("native effort constructor", /ultracode===void 0\?([\w$]+)\([\w$]+\.value(?:,[\w$]+\.steppedFrom)?\)/)]:
        (value?: string, steppedFrom?: string) => {
          nativeEffortCalls.push({ value, steppedFrom })
          return value === undefined
            ? { kind: "default" }
            : { kind: "level", value, ...(steppedFrom && { steppedFrom }) }
        },
      [binding(
        "native effort equality",
        /(?:if\(|return )([\w$]+)\([\w$]+(?:\.sessionEffort,[\w$]+|,\{sessionEffort:)/,
      )]: (left: unknown, right: unknown) => {
        if (gte(version, "2.1.325")) {
          const previous = left as State
          const next = right as Pick<State, "sessionEffort" | "ultracode">
          return (
            JSON.stringify(previous.sessionEffort) === JSON.stringify(next.sessionEffort) &&
            (previous.ultracode ?? false) === (next.ultracode ?? false)
          )
        }
        return JSON.stringify(left) === JSON.stringify(right)
      },
    }
    const runtimeCommandName = binding("command", /^async function ([\w$]+)\(/)
    const runtimeCurrentName = captureIdentifier(currentSource, "current reporter", /^function ([\w$]+)\(/)
    const runtime = new Function(
      ...Object.keys(bindings),
      `${source}\n${currentSource}\nreturn {command:${runtimeCommandName},current:${runtimeCurrentName}}`,
    )(...Object.values(bindings)) as {
      command: (
        text: string,
        context: object,
        set: (update: (state: State) => State) => void,
        persist: boolean,
      ) => Promise<Result>
      current: (effort: string | undefined, model: string, ultracode: boolean) => Result
    }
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
    // The native 2.1.325 constructor also records where an effort adjustment began.
    // Verify the real command forwards that context while predecessor targets keep their one-argument contract.
    const steppedFrom = gte(version, "2.1.325") ? "xhigh" : undefined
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
    const guard = activePatch(patches, version, platform, "model-effort-slider-guard-")
    const wrapper = guard.ast?.match.function_name
    if (!wrapper || guard.transform?.op !== "replace_substring") throw new Error("slider guard anchor missing")
    const anchor = guard.transform.find
    const graph = resolve(import.meta.dir, `../../staging/${version}/graph`, platform)
    const candidates = readdirSync(graph)
      .filter((file) => file.endsWith(".js"))
      .map((file) => readFileSync(join(graph, file), "utf8"))
      .filter((source) => source.includes(anchor))
    if (candidates.length !== 1) throw new Error(`expected one native slider module, got ${candidates.length}`)
    const native = candidates[0]
    if (native === undefined) throw new Error("native slider module missing")
    const status = captureIdentifier(
      native,
      "current-status component",
      /[\w$]+==="current"\|\|[\w$]+==="status"\)return e\(([\w$]+),/,
    )
    const guarded = patchedFunction(native, guard).patched
    const memo = captureIdentifier(guarded, "slider memo allocator", /\{let [\w$]+=([\w$]+)\(4\);/)
    let effective: { cli: boolean; value?: string } = { cli: true, value: "low" }
    const onDone = () => {}
    const render = new Function(memo, "patchedEffort", "e", status, `${guarded};return ${wrapper};`)(
      () => [],
      { session: () => effective },
      (component: string, props: unknown) => ({ component, props }),
      "native-current-status",
    ) as (props: { onDone: () => void }) => { component: string; props: unknown }
    expect(render({ onDone })).toEqual({ component: "native-current-status", props: { onDone } })
    effective = { cli: false, value: undefined }
    expect(render({ onDone })).toEqual({ component: "native-current-status", props: { onDone } })
  })
}
