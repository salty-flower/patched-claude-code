const BATCHING =
  "\nQuestion batching:\n- A call may contain one or more questions with no fixed maximum.\n- Batch related questions into one call when they form a coherent set for the user.\n"

export function register(on) {
  on("tool.describe", { tool: "AskUserQuestion" }, async (_$, event, next) => {
    const result = await next(event)
    const description = typeof result?.description === "string" ? result.description : event?.description
    if (typeof description !== "string" || description.includes("Question batching:")) return result
    return { ...result, description: description + BATCHING }
  })
}
