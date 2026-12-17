const CORE_CONTEXT_HEADER = "As you answer the user's questions, you can use the following context:"
const USER_EMAIL_SECTION = /(^|\n)# userEmail\r?\n[\s\S]*?(?=\n# [^\n]+\n|\n<\/system-reminder>|$)/g

function stripReplayedEmail(text) {
  if (typeof text !== "string" || !text.includes(CORE_CONTEXT_HEADER) || !text.includes("# userEmail")) return text
  return text.replace(USER_EMAIL_SECTION, "$1")
}

function stripContent(content) {
  if (typeof content === "string") {
    const next = stripReplayedEmail(content)
    return next === content ? content : next
  }
  if (!Array.isArray(content)) return content
  let changed = false
  const next = content.map((block) => {
    if (!block || typeof block !== "object" || block.type !== "text" || typeof block.text !== "string") return block
    const text = stripReplayedEmail(block.text)
    if (text === block.text) return block
    changed = true
    return { ...block, text }
  })
  return changed ? next : content
}

function stripReplayedBody(body) {
  if (!body || typeof body !== "object" || !Array.isArray(body.messages)) return body
  let changed = false
  const messages = body.messages.map((message) => {
    if (!message || typeof message !== "object") return message
    const content = stripContent(message.content)
    if (content === message.content) return message
    changed = true
    return { ...message, content }
  })
  return changed ? { ...body, messages } : body
}

export function register(on) {
  on("prompt.context", async (_engine, event, next) => {
    const result = await next(event)
    const blocks = Array.isArray(result?.blocks) ? result.blocks.filter((block) => block?.name !== "userEmail") : []
    return { ...result, blocks }
  })
  on("http.fetch", { url: /\/v1\/messages\/?(?:\?|$)/ }, async (_engine, event, next) => {
    if (next.origin?.plugin !== "engine") return next(event)
    const bodyText = typeof event.init?.body === "string" ? event.init.body : ""
    if (!bodyText) return next(event)
    let parsed
    try {
      parsed = JSON.parse(bodyText)
    } catch {
      return next(event)
    }
    const stripped = stripReplayedBody(parsed)
    if (stripped === parsed) return next(event)
    return next({ ...event, init: { ...event.init, body: JSON.stringify(stripped) } })
  })
}
