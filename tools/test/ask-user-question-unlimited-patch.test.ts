import { expect, test } from "bun:test"
import { adapter } from "./adapters/ask-user-question-unlimited"

const platforms = ["darwin-arm64", "linux-x64"] as const

test("AskUserQuestion accepts an unbounded number of questions on every platform", () => {
  for (const platform of platforms) {
    const graph = adapter.load(platform).patchedText.value
    expect(graph).not.toContain("Questions to ask the user (1-4")
    expect(graph).not.toContain("The 1-4 questions and 2-4 options bounds are hard schema constraints")

    const descriptions = [
      "Questions to ask the user (one or more; no fixed maximum). Group related questions",
      "Questions to ask the user (one or more; no fixed maximum, most important first). Group related questions",
    ]
    for (const description of descriptions) {
      const descriptionIndex = graph.indexOf(description)
      expect(descriptionIndex).toBeGreaterThan(-1)
      const schemaPrefix = graph.slice(Math.max(0, descriptionIndex - 80), descriptionIndex)
      expect(schemaPrefix).toContain(".min(1).describe(")
      expect(schemaPrefix).not.toContain(".max(4)")
    }

    expect(graph).toContain("Each choice question still accepts 2-4 options.")
    expect(graph).toContain("Must have 2-4 options.")
  }
})

test("AskUserQuestion description and prompt expose the unbounded contract", () => {
  for (const platform of platforms) {
    const graph = adapter.load(platform).patchedText.value
    expect(graph).toContain("A call has no fixed question-count maximum.")
    expect(graph).toContain("Question batching:")
    expect(graph).toContain("A call may contain one or more questions with no fixed maximum.")
    expect(graph).toContain("Batch related questions into one call when they form a coherent set for the user.")
  }
})
