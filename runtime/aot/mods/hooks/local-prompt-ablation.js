async function ensureLocalSource($) {
  const local = await $.env.get("CLAUDE_CODE_REMOVE_PROMPT_STRINGS")
  if (typeof local !== "undefined") return
  const allow = await $.env.get("CLAUDE_CODE_ALLOW_SERVED_TOOL_TEXT")
  if (allow === "1") return
  await $.env.set("CLAUDE_CODE_REMOVE_PROMPT_STRINGS", "[]")
}

export function register(on) {
  on("session.start", { cwd: /^/ }, async ($, event, next) => {
    await ensureLocalSource($)
    return next(event)
  })
  on("command.run", { command: /^/ }, async ($, event, next) => {
    await ensureLocalSource($)
    return next(event)
  })
  on("prompt.section", async ($, event, next) => {
    await ensureLocalSource($)
    return next(event)
  })
}
