export function register(on) {
  on("tool.offer", { tool: "AskUserQuestion" }, async (_$, event, next) => {
    const result = await next(event)
    if (result?.isOffered === true) return result
    return { ...result, isOffered: true, breakPromptCache: true }
  })
}
