import { afterAll, expect, test } from "bun:test"
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { patchApplies } from "../lib/apply-patches"
import { applyAstTransformPatches, prepareAstTransformPatches } from "../lib/ast-transform-patches"
import { loadPatchEntriesFromFile, type PatchEntry } from "../lib/patch-files"
import { targetVersion } from "../lib/target"
import { renderRunnableBundle } from "./helpers/render-runnable-bundle"

const ROOT = join(import.meta.dir, "..", "..")
const TARGET_VERSION = targetVersion()
const targetUsesEffortTextCache = TARGET_VERSION === "2.1.332"
const targetUsesSplitEffortMemo = ["2.1.318", "2.1.325", "2.1.332"].includes(TARGET_VERSION)
const statuslinePatches = loadPatchEntriesFromFile(join(ROOT, "patches", "statusline-footer-control.toml"))
const activeStatuslinePatches = statuslinePatches.filter((patch) => patchApplies(patch, TARGET_VERSION))
const targetUsesModernStatuslineGraph = activeStatuslinePatches.some(
  (patch) =>
    patch.name.startsWith("statusline-footer-control-cli-option-") &&
    patch.replacement?.includes('.addOption(new Y("--hide-builtin-footer [items]"') === true,
)

function patchAppliesToPlatform(patch: PatchEntry, platform: string): boolean {
  return patch.platforms === undefined || patch.platforms.includes(platform)
}

function activeStatuslinePatch(prefix: string, platform: string): PatchEntry | undefined {
  return activeStatuslinePatches.find(
    (patch) => patch.name.startsWith(prefix) && patchAppliesToPlatform(patch, platform),
  )
}

function activeStatuslineMemoIndex(patchName: string, fallback: number): number {
  const patch = activeStatuslinePatches.find((entry) => entry.name.startsWith(patchName))
  const indexes = [...JSON.stringify(patch?.transform ?? "").matchAll(/\[(\d+)\]/g)].map((match) => Number(match[1]))
  return indexes.length > 0 ? Math.max(...indexes) : fallback
}

const tempDir = mkdtempSync(join(tmpdir(), "patched-cc-statusline-"))

afterAll(() => {
  rmSync(tempDir, { recursive: true, force: true })
})

function compareVersions(left: string, right: string): number {
  const parts = (value: string) => value.split(".").map((part) => Number.parseInt(part, 10))
  const leftParts = parts(left)
  const rightParts = parts(right)

  for (let index = 0; index < Math.max(leftParts.length, rightParts.length); index += 1) {
    const leftPart = leftParts[index] ?? 0
    const rightPart = rightParts[index] ?? 0
    if (leftPart > rightPart) return 1
    if (leftPart < rightPart) return -1
  }

  return 0
}

function isVersionAtLeast(version: string, floor: string): boolean {
  return compareVersions(version, floor) >= 0
}

function isVersionBefore(version: string, ceiling: string): boolean {
  return compareVersions(version, ceiling) < 0
}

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
  if (isVersionBefore(TARGET_VERSION, "2.1.282")) return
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
      if (targetUsesSplitEffortMemo && focused) {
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
          const defaultValues: unknown[] = ["effort message", () => events.push("add"), () => events.push("remove")]
          if (targetUsesEffortTextCache) defaultValues.splice(1, 0, effortTextCache)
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
      if (!additionalName && !targetUsesSplitEffortMemo)
        throw new Error(`Missing native notification input: ${patch.name}`)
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

test("patched bundle exposes --hide-builtin-footer and wires it into statusLine.disabledFooter", async () => {
  const entrypoint = await renderRunnableBundle({
    root: ROOT,
    version: TARGET_VERSION,
    outDir: tempDir,
    patchFiles: ["statusline-footer-control.toml"],
  })
  const graphDir = join(entrypoint, "..", "graph.patched", "darwin-arm64")
  const patched = readdirSync(graphDir)
    .filter((file) => file.endsWith(".js"))
    .map((file) => readFileSync(join(graphDir, file), "utf8"))
    .join("\n")

  if (isVersionAtLeast(TARGET_VERSION, "2.1.181")) {
    expect(patched).toContain("--hide-builtin-footer")
    expect(patched).toContain(
      '["footer","permission_mode","mode","effort_notification","rate_limit_warning","clipboard_image_hint","teammate_idle_spacer"]',
    )
    if (targetUsesModernStatuslineGraph) {
      const linuxGraphDir = join(entrypoint, "..", "graph.patched", "linux-x64")
      const linuxPatched = readdirSync(linuxGraphDir)
        .filter((file) => file.endsWith(".js"))
        .map((file) => readFileSync(join(linuxGraphDir, file), "utf8"))
        .join("\n")
      for (const bundle of [patched, linuxPatched]) {
        expect(bundle).toContain('new Y("--hide-builtin-footer [items]","Hide built-in footer items").preset("all")')
        expect(bundle).toContain('globalThis.__acc_disabled_footer=e==="all"')
        expect(bundle).toMatch(/return __acc_hide_footer\?[\w$]+:[\w$]+}/)
        expect(bundle).toMatch(/effort_level:[\w$]+\(_e\)\?[\w$]+\(_e,[\w$]+\):null/)
        expect(bundle).toMatch(/permission_mode:[\w$]+,model:/)
        expect(bundle).toMatch(/globalThis\.__acc_rate_limit_warning=[\w$]+/)
        expect(bundle).toMatch(/__acc_hide_effort_level=[\w$]+\(\(E\)=>E\.settings\.statusLine\?\.hideBuiltinFooter/)
        expect(bundle).toMatch(/__acc_hide_effort=[\w$]+\(\(E\)=>E\.settings\.statusLine\?\.hideBuiltinFooter/)
        expect(bundle).toMatch(/__acc_hide_mode=[\w$]+\(\([\w$]+\)=>[\w$]+\.settings\.statusLine\?\.hideBuiltinFooter/)
        expect(bundle).toContain("globalThis.__acc_clipboard_image_available=!0")
        expect(bundle).toContain("statusLine:{disabledFooter:globalThis.__acc_disabled_footer}")
      }
      return
    }
    if (TARGET_VERSION === "2.1.263") {
      const linuxGraphDir = join(entrypoint, "..", "graph.patched", "linux-x64")
      const linuxPatched = readdirSync(linuxGraphDir)
        .filter((file) => file.endsWith(".js"))
        .map((file) => readFileSync(join(linuxGraphDir, file), "utf8"))
        .join("\n")
      for (const [bundle, option, footer, effort, permission, warning, selector] of [
        [patched, "z", "OEe:Rdo", "zh(jt)?NT(jt,at)", "I", "be", "U"],
        [linuxPatched, "q", "yDe:Ddo", "Wh(jt)?Mw(jt,at)", "H", "Se", "B"],
      ]) {
        expect(bundle).toContain(
          `new ${option}("--hide-builtin-footer [items]","Hide built-in footer items").preset("all")`,
        )
        expect(bundle).not.toContain('new Y("--hide-builtin-footer [items]"')
        expect(bundle).toContain('globalThis.__acc_disabled_footer=e==="all"')
        expect(bundle).toContain(`return __acc_hide_footer?${footer}}`)
        expect(bundle).toContain(`effort_level:${effort}:null`)
        expect(bundle).toContain(`permission_mode:${permission},model:`)
        expect(bundle).toContain(`globalThis.__acc_rate_limit_warning=${warning}`)
        expect(bundle).toContain(`__acc_hide_effort_level=${selector}((E)=>E.settings.statusLine?.hideBuiltinFooter`)
        expect(bundle).toContain(`__acc_hide_effort=${selector}((E)=>E.settings.statusLine?.hideBuiltinFooter`)
        expect(bundle).toContain("globalThis.__acc_clipboard_image_available=!0")
        expect(bundle).toContain("statusLine:{disabledFooter:globalThis.__acc_disabled_footer}")
      }
      expect(patched).toContain(
        'hideBuiltinFooter:O().optional().describe("Compatibility alias for hiding all built-in footer items.")',
      )
      expect(linuxPatched).toContain(
        'hideBuiltinFooter:P().optional().describe("Compatibility alias for hiding all built-in footer items.")',
      )
      return
    }
    if (TARGET_VERSION === "2.1.260") {
      expect(patched).toContain('globalThis.__acc_disabled_footer=e==="all"')
      expect(patched).toContain('new Y("--hide-builtin-footer [items]","Hide built-in footer items")')
      expect(patched).toContain(
        'hideBuiltinFooter:O().optional().describe("Compatibility alias for hiding all built-in footer items.")',
      )
      expect(patched).toContain("return __acc_hide_footer?mPe:Noo}")
      expect(patched).toContain("effort_level:eh(wt)?ET(wt,st):null")
      expect(patched).toContain("permission_mode:H,model:")
      expect(patched).toContain("globalThis.__acc_clipboard_image_available=!0")
      expect(patched).toContain("globalThis.__acc_rate_limit_warning=Se")
      expect(patched).toContain("__acc_hide_effort_level=U((E)=>E.settings.statusLine?.hideBuiltinFooter")
      expect(patched).toContain("__acc_hide_effort=U((E)=>E.settings.statusLine?.hideBuiltinFooter")
      expect(patched).toContain("statusLine:{disabledFooter:globalThis.__acc_disabled_footer}")
      const linuxGraphDir = join(entrypoint, "..", "graph.patched", "linux-x64")
      const linuxPatched = readdirSync(linuxGraphDir)
        .filter((file) => file.endsWith(".js"))
        .map((file) => readFileSync(join(linuxGraphDir, file), "utf8"))
        .join("\n")
      expect(linuxPatched).toContain('globalThis.__acc_disabled_footer=e==="all"')
      expect(linuxPatched).toContain('new Y("--hide-builtin-footer [items]","Hide built-in footer items")')
      expect(linuxPatched).toContain(
        'hideBuiltinFooter:P().optional().describe("Compatibility alias for hiding all built-in footer items.")',
      )
      expect(linuxPatched).toContain("return __acc_hide_footer?JRe:joo}")
      expect(linuxPatched).toContain("effort_level:Qg(Et)?ww(Et,st):null")
      expect(linuxPatched).toContain("permission_mode:H,model:")
      expect(linuxPatched).toContain("globalThis.__acc_clipboard_image_available=!0")
      expect(linuxPatched).toContain("globalThis.__acc_rate_limit_warning=be")
      expect(linuxPatched).toContain("__acc_hide_effort_level=B((E)=>E.settings.statusLine?.hideBuiltinFooter")
      expect(linuxPatched).toContain("__acc_hide_effort=B((E)=>E.settings.statusLine?.hideBuiltinFooter")
      expect(linuxPatched).toContain("statusLine:{disabledFooter:globalThis.__acc_disabled_footer}")
      return
    }
    if (TARGET_VERSION === "2.1.259") {
      expect(patched).toContain('globalThis.__acc_disabled_footer=e==="all"')
      expect(patched).toContain(
        'hideBuiltinFooter:M().optional().describe("Compatibility alias for hiding all built-in footer items.")',
      )
      expect(patched).toContain("return __acc_hide_footer?Rxe:BZt}")
      expect(patched).toContain("effort_level:Th(et)?YT(et,Fe):null")
      expect(patched).toContain("permission_mode:I,model:")
      expect(patched).toContain("globalThis.__acc_clipboard_image_available=!0")
      expect(patched).toContain("globalThis.__acc_rate_limit_warning=ue")
      expect(patched).toContain("__acc_hide_effort_level=W((E)=>E.settings.statusLine?.hideBuiltinFooter")
      expect(patched).toContain("__acc_hide_effort=W((E)=>E.settings.statusLine?.hideBuiltinFooter")
      const linuxGraphDir = join(entrypoint, "..", "graph.patched", "linux-x64")
      const linuxPatched = readdirSync(linuxGraphDir)
        .filter((file) => file.endsWith(".js"))
        .map((file) => readFileSync(join(linuxGraphDir, file), "utf8"))
        .join("\n")
      expect(linuxPatched).toContain('globalThis.__acc_disabled_footer=e==="all"')
      expect(linuxPatched).toContain(
        'hideBuiltinFooter:O().optional().describe("Compatibility alias for hiding all built-in footer items.")',
      )
      expect(linuxPatched).toContain("return __acc_hide_footer?Jxe:QZt}")
      expect(linuxPatched).toContain("effort_level:Sh(et)?Yw(et,Oe):null")
      expect(linuxPatched).toContain("permission_mode:P,model:")
      expect(linuxPatched).toContain("globalThis.__acc_clipboard_image_available=!0")
      expect(linuxPatched).toContain("globalThis.__acc_rate_limit_warning=ue")
      expect(linuxPatched).toContain("__acc_hide_effort_level=G((E)=>E.settings.statusLine?.hideBuiltinFooter")
      expect(linuxPatched).toContain("__acc_hide_effort=G((E)=>E.settings.statusLine?.hideBuiltinFooter")
      return
    }
    if (TARGET_VERSION === "2.1.258") {
      expect(patched).toContain(
        'hideBuiltinFooter:M().optional().describe("Compatibility alias for hiding all built-in footer items.")',
      )
      expect(patched).toContain("return __acc_hide_footer?hxe:lZt}")
      expect(patched).toContain("effort_level:yh(nt)?Nw(nt,Fe):null")
      expect(patched).toContain("permission_mode:I,model:")
      expect(patched).toContain("globalThis.__acc_clipboard_image_available=!0")
      expect(patched).toContain("globalThis.__acc_rate_limit_warning=ue")
      const linuxGraphDir = join(entrypoint, "..", "graph.patched", "linux-x64")
      const linuxPatched = readdirSync(linuxGraphDir)
        .filter((file) => file.endsWith(".js"))
        .map((file) => readFileSync(join(linuxGraphDir, file), "utf8"))
        .join("\n")
      expect(linuxPatched).toContain(
        'hideBuiltinFooter:O().optional().describe("Compatibility alias for hiding all built-in footer items.")',
      )
      expect(linuxPatched).toContain("return __acc_hide_footer?fxe:OZt}")
      expect(linuxPatched).toContain("effort_level:hh(nt)?Mw(nt,Oe):null")
      expect(linuxPatched).toContain("permission_mode:P,model:")
      expect(linuxPatched).toContain("globalThis.__acc_clipboard_image_available=!0")
      expect(linuxPatched).toContain("globalThis.__acc_rate_limit_warning=ue")
      expect(linuxPatched).toContain("__acc_hide_effort_level=G((E)=>E.settings.statusLine?.hideBuiltinFooter")
      expect(linuxPatched).not.toContain("__acc_hide_effort_level=z((E)=>E.settings.statusLine?.hideBuiltinFooter")
      expect(linuxPatched).toContain(
        '__acc_hide_effort=G((E)=>E.settings.statusLine?.hideBuiltinFooter||E.settings.statusLine?.disabledFooter?.includes("effort_notification"))',
      )
      expect(linuxPatched).not.toContain("__acc_hide_effort=z((E)=>E.settings.statusLine?.hideBuiltinFooter")
      return
    }
    if (TARGET_VERSION === "2.1.250") {
      expect(patched).toContain('globalThis.__acc_disabled_footer=t==="all"')
      expect(patched).toContain("__acc_hide_footer=Che?.hideBuiltinFooter")
      expect(patched).toContain("return __acc_hide_footer?null:jJe}")
      expect(patched).toContain("let Vs=!__acc_hide_mode&&jr&&Gr?")
      expect(patched).toContain("let Do=!__acc_hide_mode&&Gr&&Aa?")
      expect(patched).toContain("return{...Ca(d,Ne),...Yt&&{session_name:Yt},permission_mode:k,")
      expect(patched).toContain("effort_level:Rm(tt)?mS(tt,Ie):null")
      const linuxGraphDir = join(entrypoint, "..", "graph.patched", "linux-x64")
      const linuxPatched = readdirSync(linuxGraphDir)
        .filter((file) => file.endsWith(".js"))
        .map((file) => readFileSync(join(linuxGraphDir, file), "utf8"))
        .join("\n")
      expect(linuxPatched).toContain("return{...ka(d,He),...Yt&&{session_name:Yt},permission_mode:C,")
      expect(linuxPatched).toContain("effort_level:xm(tt)?fv(tt,Le):null")
      return
    }
    if (TARGET_VERSION === "2.1.246") {
      expect(patched).toContain('.option("--hide-builtin-footer [items]","Hide built-in footer items",(e)=>e??"all")')
      expect(patched).toContain(
        "globalThis.__acc_disabled_footer=H})():void 0,ie={sessionNoticesPoll:{pendingDeliveryUuids:[]},settings:lt()",
      )
      expect(patched).toContain(
        '__acc_hide_footer=sdt?.hideBuiltinFooter||sdt?.disabledFooter?.includes("footer")||globalThis.__acc_disabled_footer?.includes("footer")',
      )
      expect(patched).toContain("return __acc_hide_footer?_Y:ldt}")
      expect(patched).toContain("let Uo=!__acc_hide_mode&&nt&&je?")
      expect(patched).toContain("let oe=!__acc_hide_mode&&je&&fo?")
      expect(patched).toContain(
        '__acc_hide_effort_item=M((E)=>E.settings.statusLine?.disabledFooter?.includes("effort_notification"))',
      )
      expect(patched).toContain('if(!PT||__acc_hide_effort_level){Qr("effort-level");return}')
      expect(patched).toContain("globalThis.__acc_rate_limit_warning=s")
      expect(patched).toContain("globalThis.__acc_clipboard_image_available=u")
      expect(patched).toContain("effort_level:Cle(v)?UI(v,y):null")
      expect(patched).toContain(
        'permission_mode:t,clipboard_image:{available:globalThis.__acc_clipboard_image_available===!0,paste_shortcut:"ctrl+v"}',
      )
      expect(patched).toContain(
        'hideBuiltinFooter:a().optional().describe("Compatibility alias for hiding all built-in footer items."),disabledFooter:u(m(["footer","permission_mode","mode","effort_notification","rate_limit_warning","clipboard_image_hint","teammate_idle_spacer"])).optional()',
      )
      expect(patched).not.toContain(
        'hideBuiltinFooter:Bt().optional().describe("Compatibility alias for hiding all built-in footer items."),disabledFooter:ft(Dr(["footer","permission_mode","mode","effort_notification","rate_limit_warning","clipboard_image_hint","teammate_idle_spacer"])).optional()',
      )
      return
    }
    if (TARGET_VERSION === "2.1.241") {
      expect(patched).toContain(
        "globalThis.__acc_disabled_footer=H})():void 0,Rt={sessionNoticesPoll:{pendingDeliveryUuids:[]},settings:Qo()",
      )
      expect(patched).not.toContain(
        "globalThis.__acc_disabled_footer=H})():void 0,vt={sessionNoticesPoll:{pendingDeliveryUuids:[]},settings:Vo()",
      )
      expect(patched).toContain(
        'function ksy(G41){let __acc_hide_footer=Tt((FH)=>FH.settings.statusLine?.hideBuiltinFooter||FH.settings.statusLine?.disabledFooter?.includes("footer"))',
      )
      expect(patched).not.toContain("function wzg(L71){let __acc_hide_footer=_t(")
      expect(patched).toContain("return __acc_hide_footer?vZc:Dx0")
      expect(patched).not.toContain("return __acc_hide_footer?Pzc:nYE")
      expect(patched).toContain("function biy({mode:e,toolPermissionContext:t,showHint:r,denseShowHint:n")
      expect(patched).not.toContain("function g3g({mode:e,toolPermissionContext:t,showHint:r,denseShowHint:n")
      expect(patched).toContain("let zt=!__acc_hide_mode&&ke&&se?")
      expect(patched).not.toContain("let _r=!__acc_hide_mode&&ke&&ue?")
      expect(patched).toContain("let bt=!__acc_hide_mode&&se&&Kt?")
      expect(patched).not.toContain("let pt=!__acc_hide_mode&&ue&&or?")
      expect(patched).toContain(
        'hideBuiltinFooter:Bt().optional().describe("Compatibility alias for hiding all built-in footer items."),disabledFooter:ft(Dr(["footer","permission_mode","mode","effort_notification","rate_limit_warning","clipboard_image_hint","teammate_idle_spacer"])).optional()',
      )
      expect(patched).not.toContain(
        'hideBuiltinFooter:zt().optional().describe("Compatibility alias for hiding all built-in footer items."),disabledFooter:_t(Mr(["footer","permission_mode","mode","effort_notification","rate_limit_warning","clipboard_image_hint","teammate_idle_spacer"])).optional()',
      )
      expect(patched).toContain("O5=__acc_hide_effort_level?void 0:Nfg(Zl,id,Dh);")
      expect(patched).not.toContain("Qne=__acc_hide_effort_level?void 0:Zmh(lM,ywe,m3);")
      expect(patched).toContain(
        "__acc_hide_effort_all=Tt((I_)=>I_.settings.statusLine?.hideBuiltinFooter),__acc_hide_effort_item=Tt",
      )
      expect(patched).not.toContain("{addNotification:ir,removeNotification:ut}=hu();Cs.useEffect")
      expect(patched).toContain("globalThis.__acc_rate_limit_warning=i")
      expect(patched).toContain(
        'c?.disabledFooter?.includes("rate_limit_warning")||globalThis.__acc_disabled_footer?.includes("rate_limit_warning")',
      )
      expect(patched).not.toContain("let i=Fga(r,n);if(!i||i===e)return;e=i;let s=$up(r,n,o)")
      expect(patched).toContain("globalThis.__acc_clipboard_image_available=d")
      expect(patched).toContain(
        'h?.disabledFooter?.includes("clipboard_image_hint")||globalThis.__acc_disabled_footer?.includes("clipboard_image_hint")',
      )
      expect(patched).toContain("effort_level:QM(_)?lW(_,m):null")
      expect(patched).not.toContain("effort_level:MM(b)?nK(b,m):null")
      expect(patched).toContain(
        'permission_mode:t,clipboard_image:{available:globalThis.__acc_clipboard_image_available===!0,paste_shortcut:"ctrl+v"}',
      )
      expect(patched).not.toContain("return{...Sy(e,f),permission_mode:t,clipboard_image:")
      return
    }
    if (TARGET_VERSION === "2.1.238") {
      expect(patched).toContain(
        "globalThis.__acc_disabled_footer=H})():void 0,vt={sessionNoticesPoll:{pendingDeliveryUuids:[]},settings:Vo()",
      )
      expect(patched).toContain(
        'function wzg(L71){let __acc_hide_footer=_t((FH)=>FH.settings.statusLine?.hideBuiltinFooter||FH.settings.statusLine?.disabledFooter?.includes("footer"))',
      )
      expect(patched).toContain("return __acc_hide_footer?Pzc:nYE")
      expect(patched).toContain("function g3g({mode:e,toolPermissionContext:t,showHint:r,denseShowHint:n")
      expect(patched).toContain("let _r=!__acc_hide_mode&&ke&&ue?")
      expect(patched).toContain("let pt=!__acc_hide_mode&&ue&&or?")
      expect(patched).not.toContain("return __acc_hide_footer?null:VXw")
      return
    }
    if (TARGET_VERSION === "2.1.234") {
      expect(patched).toContain(
        "globalThis.__acc_disabled_footer=H})():void 0,Ot={sessionNoticesPoll:{pendingDeliveryUuids:[]},settings:Vo(),tasks:{},attentionBudget:d5o,proactivityLevel:q",
      )
      expect(patched).toContain(
        'hideBuiltinFooter:zt().optional().describe("Compatibility alias for hiding all built-in footer items."),disabledFooter:_t(Mr(["footer","permission_mode","mode","effort_notification","rate_limit_warning","clipboard_image_hint","teammate_idle_spacer"])).optional()',
      )
      expect(patched).toContain(
        'function Vos(PE1){let __acc_hide_footer=ft((se)=>se.settings.statusLine?.hideBuiltinFooter||se.settings.statusLine?.disabledFooter?.includes("footer"))',
      )
      expect(patched).toContain("return __acc_hide_footer?null:VXw")
      expect(patched).toContain("Qne=__acc_hide_effort_level?void 0:Zmh(lM,ywe,m3);")
      expect(patched).toContain(
        "__acc_hide_effort_all=ft((I_)=>I_.settings.statusLine?.hideBuiltinFooter),__acc_hide_effort_item=ft",
      )
      expect(patched).toContain("globalThis.__acc_rate_limit_warning=i")
      expect(patched).toContain(
        'c?.disabledFooter?.includes("rate_limit_warning")||globalThis.__acc_disabled_footer?.includes("rate_limit_warning")',
      )
      expect(patched).toContain("function wsg({mode:e,toolPermissionContext:t,showHint:r,denseShowHint:n")
      expect(patched).toContain("let Vt=!__acc_hide_mode&&Nt&&te?")
      expect(patched).toContain("let Ye=!__acc_hide_mode&&te&&St?")
      expect(patched).toContain("command_length:e.command?.length??0,padding:e.padding")
      expect(patched).toContain("effort_level:MM(b)?nK(b,m):null")
      expect(patched).toContain(
        'permission_mode:t,clipboard_image:{available:globalThis.__acc_clipboard_image_available===!0,paste_shortcut:"ctrl+v"}',
      )
      expect(patched).toContain("getCommandLength:()=>this.#t.statusLine?.command?.length??0")
      expect(patched).toContain("globalThis.__acc_clipboard_image_available=c")
      expect(patched).toContain('disabledFooter?.includes("clipboard_image_hint")')
      return
    }
    if (TARGET_VERSION === "2.1.273") {
      const linuxGraphDir = join(entrypoint, "..", "graph.patched", "linux-x64")
      const linuxPatched = readdirSync(linuxGraphDir)
        .filter((file) => file.endsWith(".js"))
        .map((file) => readFileSync(join(linuxGraphDir, file), "utf8"))
        .join("\n")
      // 2.1.273 re-minifies every upstream local our injections sit next to, so
      // the assertions below only pin bytes that are identical in both graphs:
      // repo-owned markers plus the store/statusLine wiring. Everything minified
      // is pinned per platform in the two tables that follow.
      for (const bundle of [patched, linuxPatched]) {
        expect(bundle).toContain('.argParser((e)=>{globalThis.__acc_disabled_footer=e==="all"?')
        expect(bundle).not.toContain('new Y("--hide-builtin-footer [items]"')
        expect(bundle).toContain("sessionNoticesPoll:{pendingDeliveryUuids:[]},settings:Ge(),tasks:{},attentionBudget:")
        expect(bundle).toContain("getCommandLength:()=>this.#t.statusLine?.command?.length??0")
        expect(bundle).toContain("command_length:e.command?.length??0,padding:e.padding")
        expect(bundle).not.toContain("command_length:e.command.length,padding:e.padding")
        expect(bundle).toContain(
          '(globalThis.__acc_clipboard_image_available=!0,!globalThis.__acc_disabled_footer?.includes("clipboard_image_hint")&&!globalThis.__acc_disabled_footer?.includes("footer"))',
        )
        expect(bundle).not.toContain("__cci")
        expect(bundle).toContain("statusLine:{disabledFooter:globalThis.__acc_disabled_footer}")
        expect(bundle).toContain(
          '__acc_hide_effort_level=B((E)=>E.settings.statusLine?.hideBuiltinFooter||E.settings.statusLine?.disabledFooter?.includes("effort_notification"))||globalThis.__acc_disabled_footer?.includes("effort_notification")||globalThis.__acc_disabled_footer?.includes("footer")',
        )
        expect(bundle).toContain(
          '__acc_hide_effort=B((E)=>E.settings.statusLine?.hideBuiltinFooter||E.settings.statusLine?.disabledFooter?.includes("effort_notification"))',
        )
        expect(bundle).toContain(
          '__acc_hide_mode=B((Bn)=>Bn.settings.statusLine?.hideBuiltinFooter||Bn.settings.statusLine?.disabledFooter?.includes("permission_mode")||Bn.settings.statusLine?.disabledFooter?.includes("mode"))||globalThis.__acc_disabled_footer?.includes("permission_mode")||globalThis.__acc_disabled_footer?.includes("mode")||globalThis.__acc_disabled_footer?.includes("footer")',
        )
        expect(bundle).not.toContain("__acc_hide_effort_level=U((E)=>")
        expect(bundle).not.toContain("__acc_hide_effort=U((E)=>")
        expect(bundle).not.toContain("__acc_hide_mode=U((Bn)=>")
        expect(bundle).not.toContain('disabledFooter:T(Y(["footer"')
        for (const item of ["footer", "permission_mode", "mode", "effort_notification", "rate_limit_warning"]) {
          expect(bundle).toContain(`disabledFooter?.includes("${item}")`)
        }
        // The clipboard hint is the one item 2.1.273 gates on the repo-owned
        // global directly instead of a statusLine selector.
        expect(bundle).toContain('__acc_disabled_footer?.includes("clipboard_image_hint")')
      }
      for (const [bundle, option, render, renderState, effortLevel, permissionMode, rateLimit, modeHint, schema] of [
        [
          patched,
          "q",
          "return __acc_hide_footer?FLe:Gbo}",
          'let qbo=Wbo,__acc_hide_footer=qbo?.hideBuiltinFooter||qbo?.disabledFooter?.includes("footer")||globalThis.__acc_disabled_footer?.includes("footer"),NLe=',
          "effort_level:Yy(De)?CC(De,ve):null",
          "return{...ll(e,ge),...Ke&&{session_name:Ke},permission_mode:n,model:",
          "globalThis.__acc_rate_limit_warning=Se",
          "toolPermissionContext:__acc_hide_mode?void 0:hSt,showHint:!__acc_hide_mode&&ESt,denseShowHint:!__acc_hide_mode&&ISt",
          'hideBuiltinFooter:I().optional().describe("Compatibility alias for hiding all built-in footer items."),disabledFooter:k(V(["footer","permission_mode","mode","effort_notification","rate_limit_warning","clipboard_image_hint","teammate_idle_spacer"])).optional().describe("Built-in footer items to hide when a custom status line is configured.")',
        ],
        [
          linuxPatched,
          "z",
          "return __acc_hide_footer?DLe:eSo}",
          'let Xbo=Jbo,__acc_hide_footer=Xbo?.hideBuiltinFooter||Xbo?.disabledFooter?.includes("footer")||globalThis.__acc_disabled_footer?.includes("footer"),ALe=',
          "effort_level:Ky(Me)?vA(Me,ve):null",
          "return{...al(e,ge),...Ve&&{session_name:Ve},permission_mode:n,model:",
          "globalThis.__acc_rate_limit_warning=be",
          "toolPermissionContext:__acc_hide_mode?void 0:Obt,showHint:!__acc_hide_mode&&WSt,denseShowHint:!__acc_hide_mode&&qSt",
          'hideBuiltinFooter:H().optional().describe("Compatibility alias for hiding all built-in footer items."),disabledFooter:C(q(["footer","permission_mode","mode","effort_notification","rate_limit_warning","clipboard_image_hint","teammate_idle_spacer"])).optional().describe("Built-in footer items to hide when a custom status line is configured.")',
        ],
      ]) {
        expect(bundle).toContain(
          `new ${option}("--hide-builtin-footer [items]","Hide built-in footer items").preset("all")`,
        )
        expect(bundle).toContain(render)
        expect(bundle).toContain(renderState)
        expect(bundle).toContain(effortLevel)
        expect(bundle).toContain(permissionMode)
        expect(bundle).toContain(rateLimit)
        expect(bundle).toContain(modeHint)
        expect(bundle).toContain(schema)
      }
      // Every 2.1.268 byte string below was rewritten by the 2.1.273 bump, so its
      // absence proves the table above pins the current graph and not the
      // predecessor's.
      for (const [bundle, render, renderState, effortLevel, permissionMode, modeHint, store] of [
        [
          patched,
          "return __acc_hide_footer?mOe:Fho}",
          'let Oho=Nho,__acc_hide_footer=Oho?.hideBuiltinFooter||Oho?.disabledFooter?.includes("footer")||globalThis.__acc_disabled_footer?.includes("footer"),cOe=',
          "effort_level:qh(_e)?FA(_e,V):null",
          "return{...Ia(e,U),...Pe&&{session_name:Pe},permission_mode:n,model:",
          "toolPermissionContext:__acc_hide_mode?void 0:pbt,showHint:!__acc_hide_mode&&Nbt,denseShowHint:!__acc_hide_mode&&Obt",
          "sessionNoticesPoll:{pendingDeliveryUuids:[]},settings:Ve()",
        ],
        [
          linuxPatched,
          "return __acc_hide_footer?LOe:jho}",
          'let Uho=Bho,__acc_hide_footer=Uho?.hideBuiltinFooter||Uho?.disabledFooter?.includes("footer")||globalThis.__acc_disabled_footer?.includes("footer"),DOe=',
          "effort_level:qh(_e)?$E(_e,q):null",
          "return{...Ha(e,U),...Pe&&{session_name:Pe},permission_mode:n,model:",
          "toolPermissionContext:__acc_hide_mode?void 0:gbt,showHint:!__acc_hide_mode&&Dbt,denseShowHint:!__acc_hide_mode&&Nbt",
          "sessionNoticesPoll:{pendingDeliveryUuids:[]},settings:qe()",
        ],
      ]) {
        expect(bundle).not.toContain(render)
        expect(bundle).not.toContain(renderState)
        expect(bundle).not.toContain(effortLevel)
        expect(bundle).not.toContain(permissionMode)
        expect(bundle).not.toContain(modeHint)
        expect(bundle).not.toContain(store)
      }
      // The Darwin rate-limit local kept its 2.1.268 minified name, so only the
      // Linux graph can show that the predecessor's helper was replaced.
      expect(linuxPatched).not.toContain("globalThis.__acc_rate_limit_warning=we")
      return
    }
    if (
      TARGET_VERSION === "2.1.282" ||
      TARGET_VERSION === "2.1.285" ||
      TARGET_VERSION === "2.1.289" ||
      TARGET_VERSION === "2.1.290" ||
      TARGET_VERSION === "2.1.293" ||
      TARGET_VERSION === "2.1.296" ||
      TARGET_VERSION === "2.1.301" ||
      TARGET_VERSION === "2.1.304" ||
      TARGET_VERSION === "2.1.310" ||
      TARGET_VERSION === "2.1.318" ||
      TARGET_VERSION === "2.1.325" ||
      targetUsesEffortTextCache
    ) {
      const versionSuffix = TARGET_VERSION.replaceAll(".", "-")
      const effortMemoSlot = activeStatuslineMemoIndex(`statusline-footer-control-effort-level-${versionSuffix}`, 370)
      const ultrathinkMemoSlot = activeStatuslineMemoIndex(
        `statusline-footer-control-effort-notification-${versionSuffix}`,
        117,
      )
      const linuxGraphDir = join(entrypoint, "..", "graph.patched", "linux-x64")
      const linuxPatched = readdirSync(linuxGraphDir)
        .filter((file) => file.endsWith(".js"))
        .map((file) => readFileSync(join(linuxGraphDir, file), "utf8"))
        .join("\n")
      for (const [platform, bundle] of [
        ["darwin-arm64", patched],
        ["linux-x64", linuxPatched],
      ] as const) {
        if (targetUsesEffortTextCache) {
          const constructor = platform === "darwin-arm64" ? "zs" : "Gs"
          expect(bundle).toContain(`new ${constructor}("--hide-builtin-footer [items]","Hide built-in footer items")`)
          const effortPayload = platform === "darwin-arm64"
            ? "effort_level:ev(ot)?E$(ot,Ce)??null:null"
            : "effort_level:ZE(nt)?b$(nt,Ae)??null:null"
          expect(bundle).toContain(effortPayload)
          for (const selector of ["__acc_hide_effort_level", "__acc_hide_effort"]) {
            expect(bundle).toContain(`let ${selector}=Y((state)=>state.settings.statusLine`)
            expect(bundle).not.toContain(`let ${selector}=q((state)=>state.settings.statusLine`)
          }
          expect(bundle).toContain("[449]?.[4]!==__acc_hide_effort_level")
          expect(bundle).toContain("[460]?.[4]!==__acc_hide_effort_level")
          expect(bundle).not.toContain("[435]?.[4]!==__acc_hide_effort_level")
          expect(bundle).not.toContain("[444]?.[3]!==__acc_hide_effort_level")
        }
        expect(bundle).toMatch(
          /new [\w$]+\("--hide-builtin-footer \[items\]","Hide built-in footer items"\)\.preset\("all"\)/,
        )
        expect(bundle).toContain('globalThis.__acc_disabled_footer=e==="all"')
        expect(bundle).toContain("statusLine:{disabledFooter:globalThis.__acc_disabled_footer}")
        expect(bundle).toContain(
          'globalThis.__acc_clipboard_image_available=!0,!__acc_clipboard_disabled?.includes("clipboard_image_hint")&&!__acc_clipboard_disabled?.includes("footer")',
        )
        expect(bundle).toMatch(/return __acc_hide_footer\?[\w$]+:[\w$]+}/)
        expect(bundle).toMatch(/command_length:[\w$]+\.command\?\.length\?\?0,padding:/)
        for (const selector of ["__acc_hide_effort_level", "__acc_hide_effort"]) {
          expect(bundle).toMatch(
            new RegExp(`${selector}=[\\w$]+\\(\\(state\\)=>state\\.settings\\.statusLine\\?\\.hideBuiltinFooter`),
          )
          expect(bundle).toContain(`,${selector}]`)
        }
        if (targetUsesSplitEffortMemo) {
          expect(bundle.match(/if\(__acc_hide_effort_level\|\|!/g)).toHaveLength(2)
          expect(bundle.match(/,__acc_hide_effort_level\]/g)).toHaveLength(2)
          expect(bundle).toMatch(/if\(__acc_hide_effort_level\|\|![\w$]+\)\{[\w$]+\([\w$]+\);return}/)
        } else {
          expect(bundle).toContain(`[${effortMemoSlot}]?.[3]!==__acc_hide_effort_level`)
          expect(bundle).toMatch(/if\(![\w$]+\|\|__acc_hide_effort_level\)\{[\w$]+\([\w$]+\);return}/)
        }
        expect(bundle).toContain(`[${ultrathinkMemoSlot}]?.[3]!==__acc_hide_effort`)
        expect(bundle).toContain("if(!__acc_hide_effort&&")
        expect(bundle).toMatch(/else [\w$]+\("ultrathink-active"\)/)
        expect(bundle).toMatch(
          /__acc_hide_mode=[\w$]+\(\(__acc_mode_state\)=>__acc_mode_state\.settings\.statusLine\?\.hideBuiltinFooter/,
        )
        expect(bundle).toMatch(/toolPermissionContext:__acc_hide_mode\?void 0:[\w$]+,showHint:!__acc_hide_mode&&\(/)
        expect(bundle).toContain(`${targetUsesEffortTextCache ? "showKeyHints" : "denseShowHint"}:!__acc_hide_mode&&(`)
        expect(bundle).toMatch(new RegExp(`if\\(!0\\|\\|[\\w$]+\\[${targetUsesEffortTextCache ? 39 : 38}\\]`))
        expect(bundle).toContain('__acc_rate_settings?.disabledFooter?.includes("rate_limit_warning")')
        expect(bundle).toContain('__acc_rate_settings?.disabledFooter?.includes("footer")')
        expect(bundle).toMatch(/__acc_remove_rate\("rate-limit-warning"\);[\w$]+=null;return}/)
        expect(bundle).toContain("__acc_rate_context.store.getState().settings?.statusLine")
        if (
          TARGET_VERSION === "2.1.289" ||
          TARGET_VERSION === "2.1.290" ||
          TARGET_VERSION === "2.1.293" ||
          TARGET_VERSION === "2.1.296" ||
          TARGET_VERSION === "2.1.301" ||
          TARGET_VERSION === "2.1.304" ||
          TARGET_VERSION === "2.1.310" ||
          TARGET_VERSION === "2.1.318" ||
          TARGET_VERSION === "2.1.325" ||
          targetUsesEffortTextCache
        ) {
          expect(bundle).toMatch(
            /effort_level:([\w$]+)\(([\w$]+)\)\?([\w$]+)\(\2,([\w$]+)\)\?\?null:null,\.\.\.\1\(\2\)&&\{effort:\{level:\3\(\2,\4\)}}/,
          )
          const effortPayload = /effort_level:[^,]+,\.\.\.[^\n]{0,220}/.exec(bundle)?.[0] ?? ""
          expect(effortPayload).not.toMatch(/(?:jE|Bv)\.session\(/)
          if (TARGET_VERSION === "2.1.293") {
            const currentEffort =
              platform === "darwin-arm64"
                ? "effort_level:QE(Ie)?hT(Ie,ke)??null:null,...QE(Ie)&&{effort:{level:hT(Ie,ke)}}"
                : "effort_level:Xv(Ie)?fC(Ie,ke)??null:null,...Xv(Ie)&&{effort:{level:fC(Ie,ke)}}"
            const previousEffort =
              platform === "darwin-arm64"
                ? "effort_level:xE(Ne)?LA(Ne,ke)??null:null,...xE(Ne)&&{effort:{level:LA(Ne,ke)}}"
                : "effort_level:Cv(Me)?MA(Me,ke)??null:null,...Cv(Me)&&{effort:{level:MA(Me,ke)}}"
            const currentAppStateHook = platform === "darwin-arm64" ? "q" : "V"
            const previousAppStateHook = platform === "darwin-arm64" ? "V" : "q"
            const selectorCode =
              '((state)=>state.settings.statusLine?.hideBuiltinFooter||state.settings.statusLine?.disabledFooter?.includes("effort_notification"))'
            expect(bundle).toContain(currentEffort)
            expect(bundle).not.toContain(previousEffort)
            for (const selector of ["__acc_hide_effort_level", "__acc_hide_effort"]) {
              expect(bundle).toContain(`let ${selector}=${currentAppStateHook}${selectorCode}`)
              expect(bundle).not.toContain(`let ${selector}=${previousAppStateHook}${selectorCode}`)
              expect(bundle).not.toContain(`let ${selector}=xe(`)
            }
            expect(bundle).toContain("permission_mode:n,model:{id:")
          }
          expect(/permission_mode:[\w$]+,model:\{id:/.test(bundle)).toBe(true)
          expect(/return\{permission_mode:[\w$]+,\.\.\./.test(bundle)).toBe(false)
        } else if (TARGET_VERSION === "2.1.285") {
          expect(bundle).toMatch(
            /effort_level:([\w$]+)\(([\w$]+)\)\?([\w$]+)\.session\(\2,"get",void 0,([\w$]+)\)\.value\?\?null:null,\.\.\.\1\(\2\)&&\{effort:\{level:\3\.session\(\2,"get",void 0,\4\)\.value}}/,
          )
          expect(/permission_mode:[\w$]+,model:\{id:/.test(bundle)).toBe(true)
          expect(/return\{permission_mode:[\w$]+,\.\.\./.test(bundle)).toBe(false)
        } else {
          expect(bundle).toMatch(
            /effort_level:([\w$]+)\(([\w$]+)\)\?([\w$]+)\.session\(\2,"get",void 0,([\w$]+)\)\.value\?\?null:null,\.\.\.\1\(\2\)&&\{effort:\{level:\3\.session\(\2,"get",void 0,\4\)\.value}}/,
          )
          expect(/return\{permission_mode:[\w$]+,\.\.\./.test(bundle)).toBe(true)
        }
      }
      return
    }
  }
}, 600_000)
