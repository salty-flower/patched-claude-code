import { afterAll, beforeAll, expect, test } from "bun:test"
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { parseSync } from "oxc-parser"
import { patchApplies } from "../lib/apply-patches"
import { loadPatchEntriesFromFile } from "../lib/patch-files"
import { targetVersion } from "../lib/target"
import { renderRunnableBundle } from "./helpers/render-runnable-bundle"

const ROOT = join(import.meta.dir, "..", "..")
const TARGET_VERSION = targetVersion()
const targetLabelsThinkingSummaries = ["2.1.304", "2.1.310", "2.1.318", "2.1.325", "2.1.332"].includes(TARGET_VERSION)
const targetUses332ThinkingLayout = TARGET_VERSION === "2.1.332"
const activeThinkingPatches = loadPatchEntriesFromFile(join(ROOT, "patches", "thinking-display.toml")).filter((patch) =>
  patchApplies(patch, TARGET_VERSION),
)
const targetUsesVersionLocalThinkingGraph = activeThinkingPatches.some(
  (patch) => patch.name.startsWith("thinking-render-live-delta-") && patch.target_version === TARGET_VERSION,
)
const targetClearsLiveThinkingWithStream = activeThinkingPatches.some(
  (patch) =>
    patch.name.startsWith("thinking-clear-live-on-interrupt-") &&
    patch.transform?.op === "insert_after_node" &&
    patch.transform.code === "this.stream.setStreamingThinking(null);",
)

function liveThinkingCacheSize(platform: string): number {
  const allocation = activeThinkingPatches.find(
    (patch) =>
      patch.name.startsWith("thinking-render-live-row-cache-allocation-") &&
      (patch.platforms === undefined || patch.platforms.includes(platform)),
  )
  const allocatedSlots = allocation?.replacement?.match(/=\w+\((\d+)\)/)?.[1]
  if (allocatedSlots !== undefined) return Number(allocatedSlots)
  return TARGET_VERSION === "2.1.289" ? 45 : 44
}

const tempDir = mkdtempSync(join(tmpdir(), "patched-cc-thinking-"))
let patched = ""
let linuxPatched = ""

beforeAll(async () => {
  const entrypoint = await renderRunnableBundle({
    root: ROOT,
    version: TARGET_VERSION,
    outDir: tempDir,
    patchFiles: ["thinking-display.toml"],
  })
  const graphDir = join(entrypoint, "..", "graph.patched", "darwin-arm64")
  patched = readdirSync(graphDir)
    .filter((file) => file.endsWith(".js"))
    .map((file) => readFileSync(join(graphDir, file), "utf8"))
    .join("\n")
  const linuxGraphDir = join(entrypoint, "..", "graph.patched", "linux-x64")
  linuxPatched = readdirSync(linuxGraphDir)
    .filter((file) => file.endsWith(".js"))
    .map((file) => readFileSync(join(linuxGraphDir, file), "utf8"))
    .join("\n")
}, 300_000)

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

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

function getThinkingDeltaCaseAt(body: string, deltaIndex: number): string {
  const nextCaseIndex = body.indexOf('case"', deltaIndex + 'case"thinking_delta":{'.length)
  expect(nextCaseIndex).toBeGreaterThan(deltaIndex)
  return body.slice(deltaIndex, nextCaseIndex)
}

function getLiveThinkingDeltaCase(body: string): string {
  let searchFrom = 0
  while (true) {
    const callbackIndex = body.indexOf(".onStreamingThinking?.(", searchFrom)
    if (callbackIndex === -1) break
    const deltaIndex = body.lastIndexOf('case"thinking_delta":{', callbackIndex)
    if (deltaIndex !== -1) {
      const deltaCase = getThinkingDeltaCaseAt(body, deltaIndex)
      if (callbackIndex < deltaIndex + deltaCase.length) return deltaCase
    }
    searchFrom = callbackIndex + 1
  }

  throw new Error("Could not find thinking_delta case with a live thinking callback")
}

function getStreamHandlerThinkingPatch(body: string): { callback: string; deltaCase: string } {
  let searchFrom = 0
  while (true) {
    const deltaIndex = body.indexOf('case"thinking_delta":{', searchFrom)
    if (deltaIndex === -1) break

    const functionStart = body.lastIndexOf("function ", deltaIndex)
    expect(functionStart).toBeGreaterThanOrEqual(0)

    const functionHead = body.slice(functionStart, deltaIndex)
    const callback = functionHead.match(/onStreamingThinking:([A-Za-z_$][\w$]*)/)?.[1]
    if (callback) {
      return { callback, deltaCase: getThinkingDeltaCaseAt(body, deltaIndex) }
    }

    searchFrom = deltaIndex + 1
  }

  throw new Error("Could not find stream handler thinking_delta case")
}

function getFunctionSourceUntilNextDeclaration(body: string, signature: string): string {
  const start = body.indexOf(signature)
  expect(start).toBeGreaterThanOrEqual(0)
  const end = body.indexOf("function ", start + signature.length)
  expect(end).toBeGreaterThan(start)
  return body.slice(start, end)
}

test("thinking deltas update the stream handler's live thinking callback", () => {
  if (targetUsesVersionLocalThinkingGraph) {
    for (const body of [patched, linuxPatched]) {
      const deltaCase = getLiveThinkingDeltaCase(body)
      const thinkingDelta = deltaCase.match(
        /,([A-Za-z_$][\w$]*)=typeof [A-Za-z_$][\w$]*\.thinking==="string"\?[A-Za-z_$][\w$]*\.thinking:""/,
      )?.[1]
      expect(thinkingDelta).toBeDefined()
      if (thinkingDelta === undefined) throw new Error("Missing thinking delta binding")
      const callbackUpdate = deltaCase.match(
        /\.onStreamingThinking\?\.\(\(([\w$]+)\)=>\(\{thinking:\(\1\?\.thinking\?\?""\)\+([\w$]+),isStreaming:!0}\)\)/,
      )
      expect(callbackUpdate?.[2]).toBe(thinkingDelta)
      expect(deltaCase).toMatch(new RegExp(`estimatedTokensDelta:[\\w$]+\\(${escapeRegExp(thinkingDelta)}\\)`))
    }
    return
  }

  const { callback, deltaCase } = getStreamHandlerThinkingPatch(patched)

  expect(deltaCase).toContain(`${callback}?.((J)=>({thinking:(J?.thinking??"")+w,isStreaming:!0}))`)
})

test("main-screen thinking display uses the same live state as transcript rendering", () => {
  if (targetUses332ThinkingLayout) {
    for (const [body, signature, reader, focus, turn, children] of [
      [patched, "function _9e(m)", "Le", "B", "L", "fe,je,Be,St,et"],
      [linuxPatched, "function rYe(m)", "He", "H", "B", "ge,We,Be,St,et"],
    ]) {
      const owner = getFunctionSourceUntilNextDeclaration(body, signature)
      const stream = `(${focus}?${turn}:null)?.stream`
      expect(owner).toContain(`${reader}(${stream},gD)??fs`)
      expect(owner).toContain(`__acc_streamingThinking=${reader}(${stream},(state)=>state.streamingThinking)`)
      expect(owner).toContain(`children:[${children},__acc_streamingThinking?.thinking?.trim()`)
      expect(owner).not.toContain("Fe((V?H:null)?.stream,(state)=>state.streamingThinking)")
    }
    return
  }
  if (TARGET_VERSION === "2.1.325") {
    for (const [body, signature, toolSelector] of [
      [patched, "function AAe(m)", "_D"],
      [linuxPatched, "function SCe(m)", "CD"],
    ]) {
      const owner = getFunctionSourceUntilNextDeclaration(body, signature)
      expect(owner).toContain(
        `Q=Fe((V?H:null)?.stream,${toolSelector})??pc,__acc_streamingThinking=Fe((V?H:null)?.stream,(state)=>state.streamingThinking),Z=W?H:null,`,
      )
      expect(owner).toContain(
        '__acc_streamingThinking?.thinking?.trim()&&e(n,{dimColor:!0,children:"\\u2234 Summary\\n"+__acc_streamingThinking.thinking})',
      )
      expect(owner).toContain("children:[oe,ee,ge,oo,ut,__acc_streamingThinking")
    }
    return
  }
  if (TARGET_VERSION === "2.1.318") {
    for (const [body, signature, toolSelector] of [
      [patched, "function Kbe(m)", "sU"],
      [linuxPatched, "function FSe(m)", "uU"],
    ]) {
      const owner = getFunctionSourceUntilNextDeclaration(body, signature)
      expect(owner).toContain(
        `X=He((V?H:null)?.stream,${toolSelector})??su,__acc_streamingThinking=He((V?H:null)?.stream,(state)=>state.streamingThinking),Z=W?H:null,`,
      )
      expect(owner).toContain(
        '__acc_streamingThinking?.thinking?.trim()&&e(n,{dimColor:!0,children:"\\u2234 Summary\\n"+__acc_streamingThinking.thinking})',
      )
      expect(owner).toContain("children:[se,te,ve,eo,dt,__acc_streamingThinking")
    }
    return
  }
  if (TARGET_VERSION === "2.1.310") {
    for (const [body, signature, subscription] of [
      [
        patched,
        "function Afe(m)",
        "W=xe((D?_:null)?.stream,rP)??Ec,__acc_streamingThinking=xe((D?_:null)?.stream,(state)=>state.streamingThinking),z=L?_:null,",
      ],
      [
        linuxPatched,
        "function Spe(m)",
        "W=xe((A?D:null)?.stream,rP)??Ec,__acc_streamingThinking=xe((A?D:null)?.stream,(state)=>state.streamingThinking),z=L?D:null,",
      ],
    ]) {
      const owner = getFunctionSourceUntilNextDeclaration(body, signature)
      expect(owner).toContain(subscription)
      expect(owner).toContain(
        '__acc_streamingThinking?.thinking?.trim()&&e(n,{dimColor:!0,children:"\\u2234 Summary\\n"+__acc_streamingThinking.thinking})',
      )
      expect(owner).toContain("hasToolsInProgress:x.focused.inProgressToolUseIDs.size>0")
    }
    return
  }
  if (TARGET_VERSION === "2.1.304") {
    // Audit each platform owner: thinking subscribes to the same focused stream
    // and external-store reader as native streamingToolUses, not an AppState hook.
    for (const [body, signature, subscription] of [
      [
        patched,
        "function Kce(m)",
        "G=xe((_?C:null)?.stream,lN)??sc,__acc_streamingThinking=xe((_?C:null)?.stream,(C)=>C.streamingThinking),z=D?C:null,",
      ],
      [
        linuxPatched,
        "function Uce(m)",
        "W=xe((A?E:null)?.stream,tN)??sc,__acc_streamingThinking=xe((A?E:null)?.stream,(T)=>T.streamingThinking),G=D?E:null,",
      ],
    ]) {
      const owner = getFunctionSourceUntilNextDeclaration(body, signature)
      expect(owner).toContain(subscription)
      expect(owner).toContain(
        '__acc_streamingThinking?.thinking?.trim()&&e(n,{dimColor:!0,children:"\\u2234 Summary\\n"+__acc_streamingThinking.thinking})',
      )
    }
    return
  }
  if (targetUsesVersionLocalThinkingGraph) {
    for (const body of [patched, linuxPatched]) {
      expect(body).toContain("(T)=>T.streamingThinking")
      expect(body).toContain(
        "__acc_streamingThinking?.thinking&&e(n,{dimColor:!0,children:__acc_streamingThinking.thinking})",
      )
    }
    return
  }
})

test("live thinking memo updates its row when only the stream snapshot changes", () => {
  if (isVersionBefore(TARGET_VERSION, "2.1.282")) return
  for (const [body, platform] of [
    [patched, "darwin-arm64"],
    [linuxPatched, "linux-x64"],
  ] as const) {
    const markerIndex = body.indexOf(
      targetLabelsThinkingSummaries
        ? "__acc_streamingThinking?.thinking?.trim()&&e(n,"
        : "__acc_streamingThinking?.thinking&&e(n,",
    )
    expect(markerIndex).toBeGreaterThanOrEqual(0)
    const start = body.lastIndexOf("function ", markerIndex)
    const end = body.indexOf("function ", markerIndex)
    const wrapper = body.slice(start, end)
    const allocation = /^function [\w$]+\([^)]*\)\{let ([\w$]+)=[\w$]+\((\d+)\)/.exec(wrapper)
    const row = /let ([\w$]+);if\([^;]+__acc_streamingThinking[^;]+;else \1=[^;]+;return \1/.exec(wrapper)
    if (!allocation || !row) throw new Error("Missing live thinking memo allocation or output row")
    const expectedAllocation = liveThinkingCacheSize(platform)
    expect(Number(allocation[2])).toBe(expectedAllocation)
    const inputs = /children:\[((?:[\w$]+,)+)__acc_streamingThinking/.exec(row[0])
    const provider = /([\w$]+)\(([\w$]+)\.Provider,\{value:([\w$]+),/.exec(row[0])
    if (!inputs || !provider) throw new Error("Missing live row inputs")
    const nativeInputs = inputs[1].slice(0, -1).split(",")
    expect(nativeInputs.length).toBe(
      ["2.1.318", "2.1.325", "2.1.332"].includes(TARGET_VERSION) ? 5 : TARGET_VERSION === "2.1.310" ? 4 : 3,
    )
    type Element = { children?: unknown[] | string }
    const jsx = (_type: unknown, props: Element) => props
    const render = new Function(
      allocation[1],
      "__acc_streamingThinking",
      ...nativeInputs,
      provider[3],
      provider[2],
      provider[1],
      "e",
      "n",
      row[0],
    ) as (...args: unknown[]) => Element
    const cache = Array<unknown>(expectedAllocation)
    const stableInputs = [...nativeInputs.map(() => ({})), {}, { Provider: "provider" }, jsx, jsx, "text"]
    const firstSnapshot = { thinking: "first", isStreaming: true }
    const first = render(cache, firstSnapshot, ...stableInputs)
    const label = targetLabelsThinkingSummaries ? "∴ Summary\n" : ""
    expect(first.children?.[nativeInputs.length]).toMatchObject({ children: `${label}first` })
    expect(render(cache, firstSnapshot, ...stableInputs)).toBe(first)
    const next = render(cache, { thinking: "first second", isStreaming: true }, ...stableInputs)
    expect(next).not.toBe(first)
    expect(next.children?.[nativeInputs.length]).toMatchObject({ children: `${label}first second` })
    if (targetLabelsThinkingSummaries) {
      const blank = render(cache, { thinking: " \n\t", isStreaming: true }, ...stableInputs)
      expect(blank.children?.[nativeInputs.length]).toBeFalsy()
    }
    const cleared = render(cache, null, ...stableInputs)
    expect(cleared.children?.[nativeInputs.length]).toBeUndefined()
    expect(cache.length).toBe(expectedAllocation)
  }
})

test("live thinking rendering is not suppressed by brief mode", () => {
  if (targetUsesVersionLocalThinkingGraph) {
    const marker = targetLabelsThinkingSummaries
      ? '__acc_streamingThinking?.thinking?.trim()&&e(n,{dimColor:!0,children:"\\u2234 Summary\\n"+__acc_streamingThinking.thinking})'
      : "__acc_streamingThinking?.thinking&&e(n,{dimColor:!0,children:__acc_streamingThinking.thinking})"
    for (const body of [patched, linuxPatched]) {
      const markerIndex = body.indexOf(marker)
      expect(markerIndex).toBeGreaterThanOrEqual(0)
      const functionStart = body.lastIndexOf("function ", markerIndex)
      const functionEnd = body.indexOf("function ", markerIndex)
      expect(functionStart).toBeGreaterThanOrEqual(0)
      expect(functionEnd).toBeGreaterThan(markerIndex)
      const wrapper = body.slice(functionStart, functionEnd)
      expect(wrapper).toContain("children:[")
      expect(wrapper).not.toContain("streamingThinking:null")
    }
    return
  }
})

test("interrupt replaces 2.1.233 live thinking with one preserved message", () => {
  if (!isVersionAtLeast(TARGET_VERSION, "2.1.233")) return

  if (TARGET_VERSION === "2.1.238") {
    expect(patched).toContain("isVirtual:!0})]);this.stream.setStreamingThinking(null);let{salvage:p}=")
    expect(patched).not.toContain("isVirtual:!0})]);let{salvage:p}=")
    return
  }

  if (TARGET_VERSION === "2.1.234") {
    expect(patched).toContain("isVirtual:!0})]);Js(null);let{salvage:")
    expect(patched).not.toContain("isVirtual:!0})]);El(null);let{salvage:")
    return
  }

  if (TARGET_VERSION === "2.1.241") {
    expect(patched).toContain("isVirtual:!0})]);this.stream.setStreamingThinking(null);let{salvage:p}=")
    expect(patched).not.toContain("isVirtual:!0})]);let{salvage:")
    return
  }

  if (TARGET_VERSION === "2.1.246") {
    expect(patched).toContain("isVirtual:!0})]);this.stream.setStreamingThinking(null);let{salvage:d}=")
    expect(patched).not.toContain("isVirtual:!0})]);let{salvage:d}=")
    return
  }

  if (TARGET_VERSION === "2.1.250") {
    expect(patched).toContain("isVirtual:!0})]);this.stream.setStreamingThinking(null);let{salvage:")
    expect(patched).not.toContain("isVirtual:!0})]);let{salvage:")
    return
  }

  if (targetClearsLiveThinkingWithStream) {
    if (isVersionAtLeast(TARGET_VERSION, "2.1.285")) {
      for (const body of [patched, linuxPatched]) {
        expect(body.includes("isVirtual:!0})]});this.stream.setStreamingThinking(null);let{salvage:")).toBe(true)
        expect(body.includes("isVirtual:!0})]});let{salvage:")).toBe(false)
      }
      return
    }
    expect(patched).toContain("isVirtual:!0})]);this.stream.setStreamingThinking(null);let{salvage:")
    expect(patched).not.toContain("isVirtual:!0})]);let{salvage:")
    return
  }

  expect(patched).toContain("isVirtual:!0})]);El(null);let{salvage:")
  expect(patched).not.toContain("isVirtual:!0})]);let{salvage:")
})

test("completed summaries preserve native narration and render every nonblank body", () => {
  if (!targetLabelsThinkingSummaries) return
  const fixtures =
    targetUses332ThinkingLayout
      ? [
          [patched, "darwin-arm64", "chunk-rknre3pa.js", "Cy", "unusedRendererSentinel", "jc", "$Zn", "if(!N&&!b){return null}", "JOi(ze)||Ze!==void 0"],
          [linuxPatched, "linux-x64", "chunk-bjbzb3zh.js", "vy", "unusedRendererSentinel", "Uc", "QQn", "if(!N&&!b){return null}", "sxi(ze)||Ze!==void 0"],
        ]
      : TARGET_VERSION === "2.1.325"
      ? [
          [
            patched,
            "darwin-arm64",
            "chunk-m2j2yfav.js",
            "s_",
            "v",
            "_d",
            "awn",
            "if(!F&&!T){return null}",
            "uks(Ne)||tt!==void 0",
          ],
          [
            linuxPatched,
            "linux-x64",
            "chunk-41bjgjv7.js",
            "s_",
            "k",
            "_d",
            "VSn",
            "if(!F&&!T){return null}",
            "Cks(Ne)||tt!==void 0",
          ],
        ]
      : TARGET_VERSION === "2.1.318"
        ? [
            [
              patched,
              "darwin-arm64",
              "chunk-dfyaw1n7.js",
              "kb",
              "w",
              "Bl",
              "Won",
              "if(!F&&!C){return null}",
              "t7o(Ae)||Ke!==void 0",
            ],
            [
              linuxPatched,
              "linux-x64",
              "chunk-wjygkcr4.js",
              "ES",
              "w",
              "Bl",
              "Pon",
              "if(!F&&!T){return null}",
              "TXo(Re)||Ve!==void 0",
            ],
          ]
        : TARGET_VERSION === "2.1.310"
          ? [
              [
                patched,
                "darwin-arm64",
                "chunk-cz421hr0.js",
                "F_",
                "b",
                "sl",
                "xKt",
                "if(!H&&!x){return null}",
                "HTo(Me)||Ge!==void 0",
              ],
              [
                linuxPatched,
                "linux-x64",
                "chunk-92hm4yb6.js",
                "N_",
                "S",
                "ol",
                "hqt",
                "if(!W&&!x){return null}",
                "sAo(Me)||Ge!==void 0",
              ],
            ]
          : [
              [
                patched,
                "darwin-arm64",
                "chunk-sv91xa9y.js",
                "o_",
                "b",
                "Ja",
                "Jjt",
                "if(!W&&!M){return null}",
                "ygo(Ie)||Ge!==void 0",
              ],
              [
                linuxPatched,
                "linux-x64",
                "chunk-45m6sbw9.js",
                "r_",
                "S",
                "Xa",
                "Fjt",
                "if(!W&&!b){return null}",
                "jmo(Ie)||Ge!==void 0",
              ],
            ]
  for (const [body, platform, chunk, unwrap, sentinel, markdown, glyph, gate, boundary] of fixtures) {
    const narration =
      targetUses332ThinkingLayout
        ? "zd"
        : TARGET_VERSION === "2.1.325"
        ? "td"
        : TARGET_VERSION === "2.1.318"
          ? platform === "darwin-arm64"
            ? "Cl"
            : "Sl"
          : TARGET_VERSION === "2.1.310"
            ? platform === "darwin-arm64"
              ? "pi"
              : "ci"
            : "li"
    const rendererName =
      targetUses332ThinkingLayout
        ? platform === "darwin-arm64" ? "Ar" : "Ir"
        : TARGET_VERSION === "2.1.325"
        ? platform === "darwin-arm64"
          ? "fr"
          : "gr"
        : TARGET_VERSION === "2.1.318"
          ? platform === "darwin-arm64"
            ? "dr"
            : "mr"
          : TARGET_VERSION === "2.1.310"
            ? "Ds"
            : "Bs"
    const continuation =
      targetUses332ThinkingLayout
        ? "Jn"
        : TARGET_VERSION === "2.1.325"
        ? platform === "darwin-arm64"
          ? "Cn"
          : "An"
        : TARGET_VERSION === "2.1.318"
          ? "xn"
          : TARGET_VERSION === "2.1.310"
            ? platform === "darwin-arm64"
              ? "En"
              : "vn"
            : "yn"
    const native = readFileSync(join(ROOT, "staging", TARGET_VERSION, "graph", platform, chunk), "utf8")
    const componentParam = targetUses332ThinkingLayout ? "d" : "m"
    expect(getFunctionSourceUntilNextDeclaration(body, `function ${narration}(${componentParam})`)).toBe(
      getFunctionSourceUntilNextDeclaration(native, `function ${narration}(${componentParam})`),
    )
    const thinkingCase = body.slice(body.indexOf('case"thinking":{if('))
    const completed = thinkingCase.slice(0, thinkingCase.indexOf('case"server_tool_use"'))
    expect(completed).not.toContain(gate)
    const thinkingParam = targetUses332ThinkingLayout ? (platform === "darwin-arm64" ? "a" : "l") : "d"
    expect(completed).toContain(`if(!${thinkingParam}.thinking.trim()){return null}`)
    expect(completed.indexOf(`param:${thinkingParam},model:`)).toBeLessThan(
      completed.indexOf(`if(!${thinkingParam}.thinking.trim())`),
    )
    expect(body).toContain(`${boundary})`)
    expect(body).not.toContain(`${boundary}&&`)

    const rendererRegion = getFunctionSourceUntilNextDeclaration(body, `function ${rendererName}(${componentParam})`)
    const rendererAst = parseSync("thinking-renderer.js", rendererRegion, { sourceType: "module" })
    expect(rendererAst.errors).toEqual([])
    const rendererNode = rendererAst.program.body[0]
    expect(rendererNode.type).toBe("FunctionDeclaration")
    const rendererSource = rendererRegion.slice(rendererNode.start, rendererNode.end)
    expect(rendererSource).toContain(
      targetUses332ThinkingLayout
        ? "let Z=!0;"
        : TARGET_VERSION === "2.1.325"
        ? "let Q=!0;"
        : TARGET_VERSION === "2.1.318"
          ? "let ee=!0;"
          : TARGET_VERSION === "2.1.310"
            ? "let X=!0;"
            : "let Z=!0;",
    )
    const empty = Symbol("empty memo")
    const jsx = (type: string, props: Record<string, unknown>) => ({ type, ...props })
    const renderer = new Function(
      targetUses332ThinkingLayout
        ? "k"
        : TARGET_VERSION === "2.1.325"
        ? platform === "darwin-arm64"
          ? "E"
          : "v"
        : TARGET_VERSION === "2.1.318"
          ? platform === "darwin-arm64"
            ? "b"
            : "S"
          : "w",
      unwrap,
      continuation,
      sentinel,
      "e",
      "r",
      targetUses332ThinkingLayout ? "g" : "s",
      "n",
      markdown,
      glyph,
      targetUses332ThinkingLayout ? (platform === "darwin-arm64" ? "Li" : "Hi") : "B",
      `${rendererSource};return ${rendererName};`,
    )(
      (size: number) => Array<unknown>(size).fill(empty),
      (text: string) => text,
      Symbol("continue"),
      empty,
      jsx,
      jsx,
      "box",
      "text",
      "markdown",
      "thinking-glyph",
      () => {},
    ) as (props: { param: { thinking: string }; isTranscriptMode: boolean; verbose: boolean }) => unknown
    for (const text of ["", " \n\t"]) {
      expect(renderer({ param: { thinking: text }, isTranscriptMode: false, verbose: false })).toBeNull()
    }
    for (const text of ["first reasoning\nsecond line", "later reasoning retained"]) {
      const output = renderer({ param: { thinking: text }, isTranscriptMode: false, verbose: false })
      expect(JSON.stringify(output)).toContain(JSON.stringify(text))
      expect(JSON.stringify(output)).toContain('"type":"markdown"')
    }
  }
})
