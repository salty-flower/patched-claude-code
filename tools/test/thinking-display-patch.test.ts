import { afterAll, beforeAll, expect, test } from "bun:test"
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { parseSync } from "oxc-parser"
import { patchApplies } from "../lib/apply-patches"
import { patchOwnerFile, readGraph } from "./helpers/native-symbols"
import { loadPatchEntriesFromFile } from "../lib/patch-files"
import { targetVersion } from "../lib/target"
import { renderRunnableBundle } from "./helpers/render-runnable-bundle"

const ROOT = join(import.meta.dir, "..", "..")
const TARGET_VERSION = targetVersion()
const activeThinkingPatches = loadPatchEntriesFromFile(join(ROOT, "patches", "thinking-display.toml")).filter((patch) =>
  patchApplies(patch, TARGET_VERSION),
)

function liveThinkingCacheSize(platform: string): number {
  const allocation = activeThinkingPatches.find(
    (patch) =>
      patch.name.startsWith("thinking-render-live-row-cache-allocation-") &&
      (patch.platforms === undefined || patch.platforms.includes(platform)),
  )
  const allocatedSlots = allocation?.replacement?.match(/=\w+\((\d+)\)/)?.[1]
  if (allocatedSlots !== undefined) return Number(allocatedSlots)
  throw new Error(`no live-row cache allocation patch for ${platform}`)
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

function getFunctionSourceUntilNextDeclaration(body: string, signature: string): string {
  const start = body.indexOf(signature)
  expect(start).toBeGreaterThanOrEqual(0)
  const end = body.indexOf("function ", start + signature.length)
  expect(end).toBeGreaterThan(start)
  return body.slice(start, end)
}

test("thinking deltas update the stream handler's live thinking callback", () => {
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
})

test("main-screen thinking display uses the same live state as transcript rendering", () => {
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
})

test("live thinking memo updates its row when only the stream snapshot changes", () => {
  for (const [body, platform] of [
    [patched, "darwin-arm64"],
    [linuxPatched, "linux-x64"],
  ] as const) {
    const markerIndex = body.indexOf("__acc_streamingThinking?.thinking?.trim()&&e(n,")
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
    expect(nativeInputs.length).toBe(5)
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
    const label = "∴ Summary\n"
    expect(first.children?.[nativeInputs.length]).toMatchObject({ children: `${label}first` })
    expect(render(cache, firstSnapshot, ...stableInputs)).toBe(first)
    const next = render(cache, { thinking: "first second", isStreaming: true }, ...stableInputs)
    expect(next).not.toBe(first)
    expect(next.children?.[nativeInputs.length]).toMatchObject({ children: `${label}first second` })
    const blank = render(cache, { thinking: " \n\t", isStreaming: true }, ...stableInputs)
    expect(blank.children?.[nativeInputs.length]).toBeFalsy()
    const cleared = render(cache, null, ...stableInputs)
    expect(cleared.children?.[nativeInputs.length]).toBeUndefined()
    expect(cache.length).toBe(expectedAllocation)
  }
})

test("live thinking rendering is not suppressed by brief mode", () => {
  const marker =
    '__acc_streamingThinking?.thinking?.trim()&&e(n,{dimColor:!0,children:"\\u2234 Summary\\n"+__acc_streamingThinking.thinking})'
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
})

test("interrupt replaces live thinking with one preserved message", () => {
  for (const body of [patched, linuxPatched]) {
    expect(body.includes("isVirtual:!0})]});this.stream.setStreamingThinking(null);let{salvage:")).toBe(true)
    expect(body.includes("isVirtual:!0})]});let{salvage:")).toBe(false)
  }
})

test("completed summaries preserve native narration and render every nonblank body", () => {
  // The renderer's file comes from the patch that edits it. The symbols beside
  // it are still literal; deriving those needs more than a locator, and this
  // test is left as a partial migration rather than presented as complete.
  const rendererFile = (platform: "darwin-arm64" | "linux-x64"): string => {
    const entries = loadPatchEntriesFromFile(join(ROOT, "patches", "thinking-display.toml")).filter(
      (entry) =>
        entry.name.startsWith("thinking-render-expanded-") &&
        patchApplies(entry, TARGET_VERSION) &&
        (!entry.platforms || entry.platforms.includes(platform)),
    )
    if (entries.length !== 1) throw new Error(`${platform}: expected one renderer patch, found ${entries.length}`)
    return patchOwnerFile(readGraph(join(ROOT, "staging", TARGET_VERSION, "graph", platform)), entries[0]!).name
  }
  const fixtures = [
    [patched, "darwin-arm64", rendererFile("darwin-arm64"), "Cy", "unusedRendererSentinel", "jc", "$Zn", "if(!N&&!b){return null}", "JOi(ze)||Ze!==void 0"],
    [linuxPatched, "linux-x64", rendererFile("linux-x64"), "vy", "unusedRendererSentinel", "Uc", "QQn", "if(!N&&!b){return null}", "sxi(ze)||Ze!==void 0"],
  ] as const
  for (const [body, platform, chunk, unwrap, sentinel, markdown, glyph, gate, boundary] of fixtures) {
    const narration = "zd"
    const rendererName = platform === "darwin-arm64" ? "Ar" : "Ir"
    const continuation = "Jn"
    const native = readFileSync(join(ROOT, "staging", TARGET_VERSION, "graph", platform, chunk), "utf8")
    const componentParam = "d"
    expect(getFunctionSourceUntilNextDeclaration(body, `function ${narration}(${componentParam})`)).toBe(
      getFunctionSourceUntilNextDeclaration(native, `function ${narration}(${componentParam})`),
    )
    const thinkingCase = body.slice(body.indexOf('case"thinking":{if('))
    const completed = thinkingCase.slice(0, thinkingCase.indexOf('case"server_tool_use"'))
    expect(completed).not.toContain(gate)
    const thinkingParam = platform === "darwin-arm64" ? "a" : "l"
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
    expect(rendererSource).toContain("let Z=!0;")
    const empty = Symbol("empty memo")
    const jsx = (type: string, props: Record<string, unknown>) => ({ type, ...props })
    const renderer = new Function(
      "k",
      unwrap,
      continuation,
      sentinel,
      "e",
      "r",
      "g",
      "n",
      markdown,
      glyph,
      platform === "darwin-arm64" ? "Li" : "Hi",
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
}, 180_000)
