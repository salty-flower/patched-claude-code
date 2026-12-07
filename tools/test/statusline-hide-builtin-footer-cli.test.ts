import { afterAll, expect, test } from "bun:test"
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { patchApplies } from "../lib/apply-patches"
import { applyAstTransformPatches, prepareAstTransformPatches } from "../lib/ast-transform-patches"
import { loadPatchEntriesFromFile, type PatchEntry } from "../lib/patch-files"
import { targetVersion } from "../lib/target"

const ROOT = join(import.meta.dir, "..", "..")
const TARGET_VERSION = targetVersion()
const statuslinePatches = loadPatchEntriesFromFile(join(ROOT, "patches", "statusline-footer-control.toml"))
const activeStatuslinePatches = statuslinePatches.filter((patch) => patchApplies(patch, TARGET_VERSION))

function patchAppliesToPlatform(patch: PatchEntry, platform: string): boolean {
  return patch.platforms === undefined || patch.platforms.includes(platform)
}

function activeStatuslinePatch(prefix: string, platform: string): PatchEntry | undefined {
  return activeStatuslinePatches.find(
    (patch) => patch.name.startsWith(prefix) && patchAppliesToPlatform(patch, platform),
  )
}

const tempDir = mkdtempSync(join(tmpdir(), "patched-cc-statusline-"))

afterAll(() => {
  rmSync(tempDir, { recursive: true, force: true })
})

test("footer schema parses settings with the target graph's actual schema constructors", async () => {
  const platforms = ["darwin-arm64", "linux-x64"] as const
  const schemaPatches = platforms.map((platform) =>
    activeStatuslinePatch("statusline-footer-control-schema-", platform),
  )
  if (schemaPatches.every((patch) => patch === undefined)) return

  for (const [index, platform] of platforms.entries()) {
    const patch = schemaPatches[index]
    if (!patch) throw new Error(`No active footer schema patch in ${platform}`)
    const graphDir = join(ROOT, "staging", TARGET_VERSION, "graph", platform)
    const settingsSource = readdirSync(graphDir)
      .filter((file) => file.endsWith(".js"))
      .map((file) => readFileSync(join(graphDir, file), "utf8"))
      .find((source) => /hideVimModeIndicator:[\w$]+\(\)/.test(source))
    if (!settingsSource) throw new Error(`No settings schema in ${platform}`)
    if (!patch.ast || !patch.transform) throw new Error(`No footer schema transform in ${platform}`)
    // Resolve captures against the actual target before extracting the two added
    // schemas. This supports both array(enum(...)) and enum(...).array().
    const renderedSchema = applyAstTransformPatches(settingsSource, [
      { name: patch.name, expectedMatches: patch.expected_matches, ast: patch.ast, transform: patch.transform },
    ]).source
    const schemaStart = renderedSchema.indexOf("hideBuiltinFooter:")
    const schemaEndMarker = '.describe("Built-in footer items to hide when a custom status line is configured.")'
    const schemaEnd = renderedSchema.indexOf(schemaEndMarker, schemaStart)
    if (schemaStart < 0 || schemaEnd < 0) throw new Error(`No rendered footer schema in ${platform}`)
    const code = renderedSchema.slice(schemaStart, schemaEnd + schemaEndMarker.length)
    const booleanHelper = /hideBuiltinFooter:([\w$]+)\(\)/.exec(code)?.[1]
    const itemHelpers = /disabledFooter:([\w$]+)\((?:([\w$]+)\()?/.exec(code)
    if (!booleanHelper || !itemHelpers) throw new Error(`No footer schema constructors in ${platform}`)
    const wantedHelpers = new Set([booleanHelper, ...itemHelpers.slice(1).filter((name) => name !== undefined)])
    const helpers: Record<string, unknown> = {}
    for (const match of settingsSource.matchAll(/import\{([^}]+)\}from"([^"]+)"/g)) {
      const bindings = match[1].split(",").filter((binding) => {
        const [exported, local = exported] = binding.split(" as ")
        return wantedHelpers.has(local)
      })
      if (bindings.length === 0) continue
      const importedModule = await import(join(graphDir, match[2]))
      for (const binding of bindings) {
        const [exported, local = exported] = binding.split(" as ")
        helpers[local] = importedModule[exported]
      }
    }
    if (Object.keys(helpers).length !== wantedHelpers.size)
      throw new Error(`Incomplete footer schema constructors in ${platform}`)
    type Schema = { safeParse(value: unknown): { success: boolean; data?: unknown } }
    const schema = new Function(...Object.keys(helpers), `return ({${code}})`)(...Object.values(helpers)) as {
      hideBuiltinFooter: Schema
      disabledFooter: Schema
    }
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
  for (const platform of ["darwin-arm64", "linux-x64"]) {
    const graphDir = join(ROOT, "staging", TARGET_VERSION, "graph", platform)
    const source = readdirSync(graphDir)
      .filter((file) => file.endsWith(".js"))
      .map((file) => readFileSync(join(graphDir, file), "utf8"))
      .find((text) => text.includes('text:"Deeper reasoning requested for this turn"'))
    if (!source) throw new Error(`No notification effects in ${platform}`)
    for (const [lineage, visibility, focused] of [
      ["statusline-footer-control-effort-level", "__acc_hide_effort_level", true],
      ["statusline-footer-control-effort-notification", "__acc_hide_effort", false],
    ] as const) {
      if (focused) {
        for (const variant of ["focused", "default"] as const) {
          const selected = [variant, `${variant}-deps`].map((suffix) => {
            const name = `${lineage}-${TARGET_VERSION.replaceAll(".", "-")}-${suffix}`
            const entry = activeStatuslinePatches.find(
              (candidate) =>
                (candidate.name === name || candidate.name === `${name}-${platform}`) &&
                patchAppliesToPlatform(candidate, platform),
            )
            if (!entry?.ast || !entry.transform) throw new Error(`Missing split effort effect ${suffix}`)
            return { name: entry.name, ast: entry.ast, transform: entry.transform }
          })
          const [callbackBlock, dependencyBlock] = selected.map((patch) => {
            const prepared = prepareAstTransformPatches(source, [patch])
            const result = prepared.results[0]
            if (!result.ok || result.start === undefined || result.end === undefined) throw new Error(result.message)
            return prepared.source.slice(result.start, prepared.source.length - (source.length - result.end))
          })
          if (!callbackBlock || !dependencyBlock) throw new Error(`Missing ${variant} effect cache`)
          const memo = /^if\(([\w$]+)\[/.exec(callbackBlock)?.[1]
          const callback = /\)([\w$]+)=\(\)=>/.exec(callbackBlock)?.[1]
          const dependencies = /\)([\w$]+)=\[([^\]]+)\]/.exec(dependencyBlock)
          const text = /text:([\w$]+)/.exec(callbackBlock)?.[1]
          const key = /key:([\w$]+)/.exec(callbackBlock)?.[1]
          if (!memo || !callback || !dependencies || !text || !key) throw new Error("Missing split effort bindings")
          const events: string[] = []
          const inputs = dependencies[2].split(",").filter((name) => name !== visibility)
          let lastEffort: string | undefined
          const effortTextCache = {
            updateEffortText(text: string | undefined) {
              const changed = text !== lastEffort
              lastEffort = text
              return changed
            },
          }
          const defaultValues: unknown[] = ["effort message", effortTextCache, () => events.push("add"), () => events.push("remove")]
          const values: unknown[] =
            variant === "focused"
              ? [
                  true,
                  { getState: () => ({ notifications: { current: {}, queue: [] } }) },
                  () => events.push("add"),
                  () => events.push("remove"),
                ]
              : defaultValues
          const bindings: Record<string, unknown> = Object.fromEntries(
            inputs.map((name, index) => [name, values[index]]),
          )
          bindings[text] = "effort message"
          bindings[key] = "effort-key"
          const predicate = /\.some\(([\w$]+)\)/.exec(callbackBlock)?.[1]
          if (predicate) bindings[predicate] = () => true
          const render = new Function(
            memo,
            visibility,
            ...Object.keys(bindings),
            `let ${callback},${dependencies[1]};${callbackBlock};${dependencyBlock};return {callback:${callback},deps:${dependencies[1]}}`,
          ) as (...args: unknown[]) => { callback: () => void; deps: unknown[] }
          const slots: unknown[] = []
          const run = (hidden: boolean) => render(slots, hidden, ...Object.values(bindings))
          const visible = run(false)
          visible.callback()
          expect(events.at(-1)).toBe("add")
          const hidden = run(true)
          expect(hidden.callback).not.toBe(visible.callback)
          expect(hidden.deps.at(-1)).toBe(true)
          hidden.callback()
          expect(events.at(-1)).toBe("remove")
          const unchanged = run(true)
          expect(unchanged.callback).toBe(hidden.callback)
          expect(unchanged.deps).toBe(hidden.deps)
          const restored = run(false)
          restored.callback()
          expect(events.at(-1)).toBe("add")
        }
        continue
      }
      const patch = activeStatuslinePatches.find(
        (entry) =>
          entry.name.startsWith(`${lineage}-2-`) &&
          entry.ast?.match.node === "IfStatement" &&
          patchAppliesToPlatform(entry, platform),
      )
      if (!patch?.ast || !patch.transform) throw new Error(`No memo patch for ${lineage} in ${platform}`)
      const prepared = prepareAstTransformPatches(source, [
        { name: patch.name, ast: patch.ast, transform: patch.transform },
      ])
      const result = prepared.results[0]
      if (!result.ok || result.start === undefined || result.end === undefined) throw new Error(result.message)
      const block = prepared.source.slice(result.start, prepared.source.length - (source.length - result.end))
      const memo = /^if\(([\w$]+)\[/.exec(block)?.[1]
      const callback = /\)([\w$]+)=\(\)=>/.exec(block)?.[1]
      const dependencies = /},([\w$]+)=\[([^\]]+)\]/.exec(block)
      if (!memo || !callback || !dependencies) throw new Error(`Unrecognized memo shape: ${patch.name}`)
      const inputs = dependencies[2].split(",").filter((name) => name !== visibility)
      const inputNames = inputs.map((name) => name.replace(/\.length$/, ""))
      const events: string[] = []
      const add = () => events.push("add")
      const remove = () => events.push("remove")
      const inputValues = focused ? ["effort message", add, remove] : [add, remove, ["ultrathink"]]
      const additionalName = focused ? /key:([\w$]+),/.exec(block)?.[1] : /\.length&&([\w$]+)\(\)/.exec(block)?.[1]
      const render = new Function(
        memo,
        visibility,
        ...inputNames,
        additionalName ?? "unusedNativeGate",
        `let ${callback},${dependencies[1]};${block};return {callback:${callback},deps:${dependencies[1]}}`,
      ) as (...args: unknown[]) => { callback: () => void; deps: unknown[] }
      const slots: unknown[] = []
      const run = (hidden: boolean) => render(slots, hidden, ...inputValues, focused ? "effort-key" : () => true)
      const visible = run(false)
      visible.callback()
      expect(events.at(-1)).toBe("add")
      expect(visible.deps.at(-1)).toBe(false)
      const hidden = run(true)
      expect(hidden.callback).not.toBe(visible.callback)
      expect(hidden.deps).not.toBe(visible.deps)
      expect(hidden.deps.at(-1)).toBe(true)
      hidden.callback()
      expect(events.at(-1)).toBe("remove")
      const unchanged = run(true)
      expect(unchanged.callback).toBe(hidden.callback)
      expect(unchanged.deps).toBe(hidden.deps)
      const restored = run(false)
      restored.callback()
      expect(events.at(-1)).toBe("add")
    }
  }
}, 60_000)

test("statusline effort_level and nested effort.level share one resolver", () => {
  // Substring assertions in the TOML cannot express this: they would still pass
  // if the flat field kept the right value while the nested one was replaced by
  // a constant. Backreferences make the two fields carry the same callee.
  for (const platform of ["darwin-arm64", "linux-x64"] as const) {
    const graphDir = join(ROOT, "staging", TARGET_VERSION, "graph.patched", platform)
    const bundle = readdirSync(graphDir)
      .filter((file) => file.endsWith(".js"))
      .map((file) => readFileSync(join(graphDir, file), "utf8"))
      .join("\n")
    expect(bundle).toMatch(
      /effort_level:([\w$]+)\(([\w$]+)\)\?([\w$]+)\(\2,([\w$]+)\)\?\?null:null,\.\.\.\1\(\2\)&&\{effort:\{level:\3\(\2,\4\)}}/,
    )
    const effortPayload = /effort_level:[^,]+,\.\.\.[^\n]{0,220}/.exec(bundle)?.[0] ?? ""
    expect(effortPayload).not.toMatch(/(?:jE|Bv)\.session\(/)
  }
})
