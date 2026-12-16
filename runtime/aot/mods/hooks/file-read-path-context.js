export function register(on) {
  on("ui.render", { component: "ToolResult" }, async (_engine, event, next) => {
    const { tool, output } = event.props
    if (tool !== "Read" || output?.type !== "text" || !output.file) return next(event)
    const { filePath, numLines } = output.file
    const name = filePath?.split("/").pop()
    if (!name || /[\p{Cc}\p{Cf}]/u.test(name) || !Number.isSafeInteger(numLines)) return next(event)
    return {
      type: "Text",
      children: [`  ⎿  Read ${numLines} ${numLines === 1 ? "line" : "lines"} (${name})`],
    }
  })
}
