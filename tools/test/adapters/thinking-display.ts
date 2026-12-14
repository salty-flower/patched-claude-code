// Thinking-display adapter.
//
// Patches `patches/thinking-display.toml` candidate files in memory against the
// staged graph and validates every native thinking-stream, live-memo,
// interrupt-clear, narration, and completed-summary renderer symbol.

import { parseSync } from "oxc-parser"
import {
  type Adapter,
  AdapterResolutionError,
  adapterTargetVersion,
  type Platform,
  type Resolved,
  ROOT,
  requireActivePatch,
  requireAnchorFile,
  requireSymbol,
  resolved,
} from "./core"
import { anchoredOwnerFile, patchedFileText, patchFeatureGraph } from "./graph-cache"

const FEATURE = "thinking-display"
const PATCH_FILE = "thinking-display.toml"

type PlatformDisplaySymbols = {
  mainSignature: string
  reader: string
  focus: string
  turn: string
  children: string
  unwrap: string
  markdown: string
  glyph: string
  gate: string
  boundary: string
  narration: string
  rendererName: string
  continuation: string
  componentParam: string
  thinkingParam: string
  extraHook: string
}

const SYMBOLS: Record<Platform, PlatformDisplaySymbols> = {
  "darwin-arm64": {
    mainSignature: "function _9e(m)",
    reader: "Le",
    focus: "B",
    turn: "L",
    children: "fe,je,Be,St,et",
    unwrap: "Cy",
    markdown: "jc",
    glyph: "$Zn",
    gate: "if(!N&&!b){return null}",
    boundary: "JOi(ze)||Ze!==void 0",
    narration: "zd",
    rendererName: "Ar",
    continuation: "Jn",
    componentParam: "d",
    thinkingParam: "a",
    extraHook: "Li",
  },
  "linux-x64": {
    mainSignature: "function rYe(m)",
    reader: "He",
    focus: "H",
    turn: "B",
    children: "ge,We,Be,St,et",
    unwrap: "vy",
    markdown: "Uc",
    glyph: "QQn",
    gate: "if(!N&&!b){return null}",
    boundary: "sxi(ze)||Ze!==void 0",
    narration: "zd",
    rendererName: "Ir",
    continuation: "Jn",
    componentParam: "d",
    thinkingParam: "l",
    extraHook: "Hi",
  },
}

const LIVE_THINKING_MARKER =
  '__acc_streamingThinking?.thinking?.trim()&&e(n,{dimColor:!0,children:"\\u2234 Summary\\n"+__acc_streamingThinking.thinking})'

function functionUntilNextDeclaration(body: string, signature: string, platform: Platform, role: string): string {
  const start = body.indexOf(signature)
  if (start < 0) {
    throw new AdapterResolutionError("SYMBOL_MISSING", FEATURE, platform, role, `missing signature ${signature}`)
  }
  const end = body.indexOf("function ", start + signature.length)
  if (end <= start) {
    throw new AdapterResolutionError(
      "LAYOUT_CHANGED",
      FEATURE,
      platform,
      role,
      `no following declaration after ${signature}`,
    )
  }
  return body.slice(start, end)
}

function getLiveThinkingDeltaCase(body: string, platform: Platform): string {
  let searchFrom = 0
  while (true) {
    const callbackIndex = body.indexOf(".onStreamingThinking?.(", searchFrom)
    if (callbackIndex === -1) break
    const deltaIndex = body.lastIndexOf('case"thinking_delta":{', callbackIndex)
    if (deltaIndex !== -1) {
      const nextCaseIndex = body.indexOf('case"', deltaIndex + 'case"thinking_delta":{'.length)
      if (nextCaseIndex > deltaIndex) {
        const deltaCase = body.slice(deltaIndex, nextCaseIndex)
        if (callbackIndex < deltaIndex + deltaCase.length) return deltaCase
      }
    }
    searchFrom = callbackIndex + 1
  }
  throw new AdapterResolutionError(
    "LAYOUT_CHANGED",
    FEATURE,
    platform,
    "thinking_delta case",
    "could not find thinking_delta case with live thinking callback",
  )
}

export type ThinkingDisplayBindings = {
  streamFile: Resolved<string>
  liveRowFile: Resolved<string>
  interruptFile: Resolved<string>
  rendererFile: Resolved<string>
  deltaCase: Resolved<string>
  thinkingDelta: Resolved<string>
  callbackDelta: Resolved<string>
  mainOwnerSource: Resolved<string>
  liveMemoAllocationVar: Resolved<string>
  liveMemoAllocatedSlots: Resolved<number>
  liveMemoRowSource: Resolved<string>
  liveMemoNativeInputs: Resolved<string[]>
  liveMemoProviderFn: Resolved<string>
  liveMemoProviderCtx: Resolved<string>
  liveMemoProviderVal: Resolved<string>
  liveWrapperSource: Resolved<string>
  interruptPreservesMessage: Resolved<boolean>
  interruptStrippedOldShape: Resolved<boolean>
  narrationUnchanged: Resolved<boolean>
  completedSection: Resolved<string>
  rendererSource: Resolved<string>
  rendererName: Resolved<string>
  unwrap: Resolved<string>
  continuation: Resolved<string>
  markdown: Resolved<string>
  glyph: Resolved<string>
  extraHook: Resolved<string>
  thinkingParam: Resolved<string>
  gate: Resolved<string>
  boundaryPresent: Resolved<boolean>
  boundaryUnchained: Resolved<boolean>
  mainStreamExpectation: Resolved<{ stream: string; reader: string; children: string }>
}

const cache = new Map<string, ThinkingDisplayBindings>()

function load(platform: Platform): ThinkingDisplayBindings {
  const version = adapterTargetVersion()
  const key = `${ROOT}\0${version}\0${platform}`
  const hit = cache.get(key)
  if (hit) return hit

  const ctx = patchFeatureGraph(ROOT, version, platform, PATCH_FILE)
  const sym = SYMBOLS[platform]

  const allocPatch = requireActivePatch(
    ctx.entries,
    version,
    FEATURE,
    platform,
    "thinking-render-live-row-cache-allocation-",
  )
  const expectedAllocation = allocPatch.replacement?.match(/=\w+\((\d+)\)/)?.[1]
  if (!expectedAllocation) {
    throw new AdapterResolutionError(
      "LAYOUT_CHANGED",
      FEATURE,
      platform,
      "live-row cache allocation",
      `cannot parse allocated slots from ${allocPatch.name}`,
    )
  }

  const patchedFiles = ctx.bundle.files.map((file) => ({ path: file.path, text: patchedFileText(ctx, file.path) }))
  const streamAnchor = requireAnchorFile(
    patchedFiles,
    ['case"thinking_delta":{', ".onStreamingThinking?.("],
    FEATURE,
    platform,
    "thinking stream handler",
  )
  const streamText = streamAnchor.text
  const deltaCase = getLiveThinkingDeltaCase(streamText, platform)
  const thinkingDelta = deltaCase.match(
    /,([A-Za-z_$][\w$]*)=typeof [A-Za-z_$][\w$]*\.thinking==="string"\?[A-Za-z_$][\w$]*\.thinking:""/,
  )?.[1]
  if (!thinkingDelta) {
    throw new AdapterResolutionError(
      "SYMBOL_MISSING",
      FEATURE,
      platform,
      "thinking delta binding",
      "missing thinking delta",
    )
  }
  const callbackUpdate = deltaCase.match(
    /\.onStreamingThinking\?\.\(\(([\w$]+)\)=>\(\{thinking:\(\1\?\.thinking\?\?""\)\+([\w$]+),isStreaming:!0}\)\)/,
  )
  if (!callbackUpdate?.[2]) {
    throw new AdapterResolutionError(
      "LAYOUT_CHANGED",
      FEATURE,
      platform,
      "live thinking callback",
      "missing onStreamingThinking callback update",
    )
  }

  const liveRowOwner = anchoredOwnerFile(ctx, allocPatch)
  const mainOwnerSource = functionUntilNextDeclaration(
    liveRowOwner.patched,
    sym.mainSignature,
    platform,
    "main-screen thinking",
  )
  const markerIndex = liveRowOwner.patched.indexOf("__acc_streamingThinking?.thinking?.trim()&&e(n,")
  if (markerIndex < 0) {
    throw new AdapterResolutionError("LAYOUT_CHANGED", FEATURE, platform, "live thinking marker", "marker missing")
  }
  const wrapperStart = liveRowOwner.patched.lastIndexOf("function ", markerIndex)
  const wrapperEnd = liveRowOwner.patched.indexOf("function ", markerIndex)
  if (wrapperStart < 0 || wrapperEnd <= markerIndex) {
    throw new AdapterResolutionError("LAYOUT_CHANGED", FEATURE, platform, "live thinking wrapper", "bounds missing")
  }
  const liveWrapperSource = liveRowOwner.patched.slice(wrapperStart, wrapperEnd)
  if (!liveWrapperSource.includes(LIVE_THINKING_MARKER)) {
    throw new AdapterResolutionError(
      "LAYOUT_CHANGED",
      FEATURE,
      platform,
      "brief-mode marker",
      "exact live marker missing",
    )
  }
  const allocation = /^function [\w$]+\([^)]*\)\{let ([\w$]+)=[\w$]+\((\d+)\)/.exec(liveWrapperSource)
  const row = /let ([\w$]+);if\([^;]+__acc_streamingThinking[^;]+;else \1=[^;]+;return \1/.exec(liveWrapperSource)
  if (!allocation?.[1] || !allocation[2] || !row?.[0]) {
    throw new AdapterResolutionError(
      "LAYOUT_CHANGED",
      FEATURE,
      platform,
      "live thinking memo",
      "missing live thinking memo allocation or output row",
    )
  }
  if (Number(allocation[2]) !== Number(expectedAllocation)) {
    throw new AdapterResolutionError(
      "LAYOUT_CHANGED",
      FEATURE,
      platform,
      "live thinking cache size",
      `expected ${expectedAllocation} memo slots, found ${allocation[2]}`,
    )
  }
  const inputs = /children:\[((?:[\w$]+,)+)__acc_streamingThinking/.exec(row[0])
  const provider = /([\w$]+)\(([\w$]+)\.Provider,\{value:([\w$]+),/.exec(row[0])
  if (!inputs?.[1] || !provider?.[1] || !provider[2] || !provider[3]) {
    throw new AdapterResolutionError(
      "LAYOUT_CHANGED",
      FEATURE,
      platform,
      "live row inputs",
      "missing live row inputs or provider",
    )
  }
  const nativeInputs = inputs[1].slice(0, -1).split(",")

  const interruptAnchor = requireAnchorFile(
    ctx.bundle.files,
    ["isVirtual:!0})]});let{salvage:"],
    FEATURE,
    platform,
    "interrupt handler",
  )
  const interruptText = patchedFileText(ctx, interruptAnchor.path)

  const rendererPatch = requireActivePatch(ctx.entries, version, FEATURE, platform, "thinking-render-expanded-")
  const rendererOwner = anchoredOwnerFile(ctx, rendererPatch)
  const completedAnchor = requireAnchorFile(
    ctx.bundle.files,
    ['case"thinking":{if(', 'case"server_tool_use"'],
    FEATURE,
    platform,
    "completed thinking switch",
  )
  const completedText = patchedFileText(ctx, completedAnchor.path)
  const boundaryAnchor = requireAnchorFile(ctx.bundle.files, [sym.boundary], FEATURE, platform, "thinking boundary")
  const boundaryText = patchedFileText(ctx, boundaryAnchor.path)

  const check = (value: string, text: string, role: string) => requireSymbol(value, text, FEATURE, platform, role)
  check(sym.unwrap, rendererOwner.patched, "thinking unwrap")
  check(sym.markdown, rendererOwner.patched, "thinking markdown")
  check(sym.glyph, rendererOwner.patched, "thinking glyph")
  check(sym.continuation, rendererOwner.patched, "thinking continuation")
  check(sym.extraHook, rendererOwner.patched, "thinking extra hook")

  const narrationPatched = functionUntilNextDeclaration(
    rendererOwner.patched,
    `function ${sym.narration}(${sym.componentParam})`,
    platform,
    "narration patched",
  )
  const narrationNative = functionUntilNextDeclaration(
    rendererOwner.original,
    `function ${sym.narration}(${sym.componentParam})`,
    platform,
    "narration native",
  )

  const thinkingCaseIdx = completedText.indexOf('case"thinking":{if(')
  const serverToolIdx = completedText.indexOf('case"server_tool_use"', thinkingCaseIdx)
  if (thinkingCaseIdx < 0 || serverToolIdx <= thinkingCaseIdx) {
    throw new AdapterResolutionError(
      "LAYOUT_CHANGED",
      FEATURE,
      platform,
      "completed thinking case",
      "switch bounds missing",
    )
  }
  const completedSection = completedText.slice(thinkingCaseIdx, serverToolIdx)

  const rendererRegion = functionUntilNextDeclaration(
    rendererOwner.patched,
    `function ${sym.rendererName}(${sym.componentParam})`,
    platform,
    "completed summary renderer",
  )
  const rendererAst = parseSync("thinking-renderer.js", rendererRegion, { lang: "js", sourceType: "module" })
  const rendererNode = rendererAst.program.body[0]
  if (rendererAst.errors.length > 0 || rendererNode?.type !== "FunctionDeclaration") {
    throw new AdapterResolutionError(
      "LAYOUT_CHANGED",
      FEATURE,
      platform,
      "completed summary renderer AST",
      "could not parse renderer FunctionDeclaration",
    )
  }
  const rendererSource = rendererRegion.slice(rendererNode.start, rendererNode.end)

  const result: ThinkingDisplayBindings = {
    streamFile: resolved(streamAnchor.path, streamAnchor.path, "stream handler file"),
    liveRowFile: resolved(liveRowOwner.file, liveRowOwner.file, "live thinking row file"),
    interruptFile: resolved(interruptAnchor.path, interruptAnchor.path, "interrupt handler file"),
    rendererFile: resolved(rendererOwner.file, rendererOwner.file, "completed renderer file"),
    deltaCase: resolved(deltaCase, streamAnchor.path, "thinking delta case"),
    thinkingDelta: resolved(thinkingDelta, streamAnchor.path, "thinking delta binding"),
    callbackDelta: resolved(callbackUpdate[2], streamAnchor.path, "callback delta binding"),
    mainOwnerSource: resolved(mainOwnerSource, liveRowOwner.file, "main-screen thinking component"),
    liveMemoAllocationVar: resolved(allocation[1], liveRowOwner.file, "live memo cache var"),
    liveMemoAllocatedSlots: resolved(Number(expectedAllocation), liveRowOwner.file, "live memo cache size"),
    liveMemoRowSource: resolved(row[0], liveRowOwner.file, "live memo row"),
    liveMemoNativeInputs: resolved(nativeInputs, liveRowOwner.file, "live memo inputs"),
    liveMemoProviderFn: resolved(provider[1], liveRowOwner.file, "live memo provider fn"),
    liveMemoProviderCtx: resolved(provider[2], liveRowOwner.file, "live memo provider ctx"),
    liveMemoProviderVal: resolved(provider[3], liveRowOwner.file, "live memo provider val"),
    liveWrapperSource: resolved(liveWrapperSource, liveRowOwner.file, "live thinking wrapper"),
    interruptPreservesMessage: resolved(
      interruptText.includes("isVirtual:!0})]});this.stream.setStreamingThinking(null);let{salvage:"),
      interruptAnchor.path,
      "interrupt clears streaming thinking",
    ),
    interruptStrippedOldShape: resolved(
      !interruptText.includes("isVirtual:!0})]});let{salvage:"),
      interruptAnchor.path,
      "interrupt old shape removed",
    ),
    narrationUnchanged: resolved(narrationPatched === narrationNative, rendererOwner.file, "narration unchanged"),
    completedSection: resolved(completedSection, completedAnchor.path, "completed thinking switch"),
    rendererSource: resolved(rendererSource, rendererOwner.file, "completed summary renderer source"),
    rendererName: resolved(sym.rendererName, rendererOwner.file, "completed summary renderer"),
    unwrap: resolved(sym.unwrap, rendererOwner.file, "unwrap helper"),
    continuation: resolved(sym.continuation, rendererOwner.file, "continuation symbol"),
    markdown: resolved(sym.markdown, rendererOwner.file, "markdown component"),
    glyph: resolved(sym.glyph, rendererOwner.file, "thinking glyph"),
    extraHook: resolved(sym.extraHook, rendererOwner.file, "extra hook"),
    thinkingParam: resolved(sym.thinkingParam, completedAnchor.path, "thinking param"),
    gate: resolved(sym.gate, completedAnchor.path, "collapsed gate"),
    boundaryPresent: resolved(boundaryText.includes(`${sym.boundary})`), boundaryAnchor.path, "boundary present"),
    boundaryUnchained: resolved(!boundaryText.includes(`${sym.boundary}&&`), boundaryAnchor.path, "boundary unchained"),
    mainStreamExpectation: resolved(
      { stream: `(${sym.focus}?${sym.turn}:null)?.stream`, reader: sym.reader, children: sym.children },
      liveRowOwner.file,
      "main-screen stream expectation",
    ),
  }
  cache.set(key, result)
  return result
}

export type LiveThinkingElement = { children?: unknown[] | string }

export type ThinkingDisplayHandles = {
  deltaCase: string
  thinkingDelta: string
  callbackDelta: string
  mainOwnerSource: string
  mainStreamExpectation: { stream: string; reader: string; children: string }
  liveWrapperSource: string
  liveMemoInputCount: number
  liveMemoAllocatedSlots: number
  createLiveRowRenderer: () => {
    cache: unknown[]
    render: (snapshot: { thinking: string; isStreaming: boolean } | null) => LiveThinkingElement
  }
  interruptPreservesMessage: boolean
  interruptStrippedOldShape: boolean
  narrationUnchanged: boolean
  completedSection: string
  thinkingParam: string
  collapsedGate: string
  boundaryPresent: boolean
  boundaryUnchained: boolean
  rendererSource: string
  renderCompletedSummary: (props: {
    param: { thinking: string }
    isTranscriptMode: boolean
    verbose: boolean
  }) => unknown
}

export function createThinkingDisplayHandles(platform: Platform): ThinkingDisplayHandles {
  const b = load(platform)
  const createLiveRowRenderer = () => {
    const jsx = (_type: unknown, props: LiveThinkingElement) => props
    const nativeInputs = b.liveMemoNativeInputs.value
    const fn = new Function(
      b.liveMemoAllocationVar.value,
      "__acc_streamingThinking",
      ...nativeInputs,
      b.liveMemoProviderVal.value,
      b.liveMemoProviderCtx.value,
      b.liveMemoProviderFn.value,
      "e",
      "n",
      b.liveMemoRowSource.value,
    ) as (...args: unknown[]) => LiveThinkingElement
    const memoCache = Array<unknown>(b.liveMemoAllocatedSlots.value)
    const stableInputs = [...nativeInputs.map(() => ({})), {}, { Provider: "provider" }, jsx, jsx, "text"]
    return {
      cache: memoCache,
      render: (snapshot: { thinking: string; isStreaming: boolean } | null) => fn(memoCache, snapshot, ...stableInputs),
    }
  }

  const empty = Symbol("empty memo")
  const jsx = (type: string, props: Record<string, unknown>) => ({ type, ...props })
  const completedRenderer = new Function(
    "k",
    b.unwrap.value,
    b.continuation.value,
    "unusedRendererSentinel",
    "e",
    "r",
    "g",
    "n",
    b.markdown.value,
    b.glyph.value,
    b.extraHook.value,
    `${b.rendererSource.value};return ${b.rendererName.value};`,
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

  return {
    deltaCase: b.deltaCase.value,
    thinkingDelta: b.thinkingDelta.value,
    callbackDelta: b.callbackDelta.value,
    mainOwnerSource: b.mainOwnerSource.value,
    mainStreamExpectation: b.mainStreamExpectation.value,
    liveWrapperSource: b.liveWrapperSource.value,
    liveMemoInputCount: b.liveMemoNativeInputs.value.length,
    liveMemoAllocatedSlots: b.liveMemoAllocatedSlots.value,
    createLiveRowRenderer,
    interruptPreservesMessage: b.interruptPreservesMessage.value,
    interruptStrippedOldShape: b.interruptStrippedOldShape.value,
    narrationUnchanged: b.narrationUnchanged.value,
    completedSection: b.completedSection.value,
    thinkingParam: b.thinkingParam.value,
    collapsedGate: b.gate.value,
    boundaryPresent: b.boundaryPresent.value,
    boundaryUnchained: b.boundaryUnchained.value,
    rendererSource: b.rendererSource.value,
    renderCompletedSummary: completedRenderer,
  }
}

export const adapter: Adapter<ThinkingDisplayBindings> = {
  feature: FEATURE,
  platforms: ["darwin-arm64", "linux-x64"],
  load,
}
