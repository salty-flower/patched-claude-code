import { expect, test } from "bun:test"
import { createThinkingDisplayHandles } from "./adapters/thinking-display"

const platforms = ["darwin-arm64", "linux-x64"] as const

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

test("thinking deltas update the stream handler's live thinking callback", () => {
  for (const platform of platforms) {
    const h = createThinkingDisplayHandles(platform)
    expect(h.callbackDelta).toBe(h.thinkingDelta)
    expect(h.deltaCase).toMatch(new RegExp(`estimatedTokensDelta:[\\w$]+\\(${escapeRegExp(h.thinkingDelta)}\\)`))
  }
})

test("main-screen thinking display uses the same live state as transcript rendering", () => {
  for (const platform of platforms) {
    const h = createThinkingDisplayHandles(platform)
    const { stream, reader, children } = h.mainStreamExpectation
    expect(h.mainOwnerSource).toContain(`${reader}(${stream},gD)??fs`)
    expect(h.mainOwnerSource).toContain(`__acc_streamingThinking=${reader}(${stream},(state)=>state.streamingThinking)`)
    expect(h.mainOwnerSource).toContain(`children:[${children},__acc_streamingThinking?.thinking?.trim()`)
    expect(h.mainOwnerSource).not.toContain("Fe((V?H:null)?.stream,(state)=>state.streamingThinking)")
  }
})

test("live thinking memo updates its row when only the stream snapshot changes", () => {
  for (const platform of platforms) {
    const h = createThinkingDisplayHandles(platform)
    expect(h.liveMemoInputCount).toBe(5)
    const { cache, render } = h.createLiveRowRenderer()
    const firstSnapshot = { thinking: "first", isStreaming: true }
    const first = render(firstSnapshot)
    const label = "∴ Summary\n"
    expect(first.children?.[h.liveMemoInputCount]).toMatchObject({ children: `${label}first` })
    expect(render(firstSnapshot)).toBe(first)
    const next = render({ thinking: "first second", isStreaming: true })
    expect(next).not.toBe(first)
    expect(next.children?.[h.liveMemoInputCount]).toMatchObject({ children: `${label}first second` })
    const blank = render({ thinking: " \n\t", isStreaming: true })
    expect(blank.children?.[h.liveMemoInputCount]).toBeFalsy()
    const cleared = render(null)
    expect(cleared.children?.[h.liveMemoInputCount]).toBeUndefined()
    expect(cache.length).toBe(h.liveMemoAllocatedSlots)
  }
})

test("live thinking rendering is not suppressed by brief mode", () => {
  for (const platform of platforms) {
    const h = createThinkingDisplayHandles(platform)
    expect(h.liveWrapperSource).toContain("children:[")
    expect(h.liveWrapperSource).not.toContain("streamingThinking:null")
  }
})

test("interrupt replaces live thinking with one preserved message", () => {
  for (const platform of platforms) {
    const h = createThinkingDisplayHandles(platform)
    expect(h.interruptPreservesMessage).toBe(true)
    expect(h.interruptStrippedOldShape).toBe(true)
  }
})

test("completed summaries preserve native narration and render every nonblank body", () => {
  for (const platform of platforms) {
    const h = createThinkingDisplayHandles(platform)
    expect(h.narrationUnchanged).toBe(true)
    expect(h.completedSection).not.toContain(h.collapsedGate)
    expect(h.completedSection).toContain(`if(!${h.thinkingParam}.thinking.trim()){return null}`)
    expect(h.completedSection.indexOf(`param:${h.thinkingParam},model:`)).toBeLessThan(
      h.completedSection.indexOf(`if(!${h.thinkingParam}.thinking.trim())`),
    )
    expect(h.boundaryPresent).toBe(true)
    expect(h.boundaryUnchained).toBe(true)
    expect(h.rendererSource).toContain("let Z=!0;")

    for (const text of ["", " \n\t"]) {
      expect(
        h.renderCompletedSummary({ param: { thinking: text }, isTranscriptMode: false, verbose: false }),
      ).toBeNull()
    }
    for (const text of ["first reasoning\nsecond line", "later reasoning retained"]) {
      const output = h.renderCompletedSummary({ param: { thinking: text }, isTranscriptMode: false, verbose: false })
      expect(JSON.stringify(output)).toContain(JSON.stringify(text))
      expect(JSON.stringify(output)).toContain('"type":"markdown"')
    }
  }
})
