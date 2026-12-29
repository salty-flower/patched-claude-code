function parseEnv(text) {
  const env = {}
  for (const entry of text.split("\0")) {
    if (!entry) continue
    const index = entry.indexOf("=")
    if (index <= 0) continue
    env[entry.slice(0, index)] = entry.slice(index + 1)
  }
  return env
}

function isTruthyEnv(value) {
  return typeof value === "string" && value !== "" && value !== "0" && value.toLowerCase() !== "false"
}

function isOfficialEndpoint(url, env) {
  if (isTruthyEnv(env._CLAUDE_CODE_ASSUME_FIRST_PARTY_BASE_URL)) return true
  try {
    return new URL(url).hostname.toLowerCase() === "api.anthropic.com"
  } catch {
    return false
  }
}

function isFirstPartyProvider(env) {
  for (const key of [
    "CLAUDE_CODE_USE_BEDROCK",
    "CLAUDE_CODE_USE_VERTEX",
    "CLAUDE_CODE_USE_FOUNDRY",
    "CLAUDE_CODE_USE_ANTHROPIC_AWS",
    "CLAUDE_CODE_USE_ANTHROPIC_GOOGLE_CLOUD",
    "CLAUDE_CODE_USE_MANTLE",
  ]) {
    if (isTruthyEnv(env[key])) return false
  }
  return true
}

function stripSignedThinking(body) {
  if (!body || typeof body !== "object" || !Array.isArray(body.messages)) return body
  let changed = false
  const messages = body.messages.map((message) => {
    if (!message || typeof message !== "object" || message.role !== "assistant" || !Array.isArray(message.content)) {
      return message
    }
    const content = message.content.filter((block) => {
      if (!block || typeof block !== "object") return true
      if (block.type === "redacted_thinking") return false
      if (block.type === "thinking" && "signature" in block && block.signature) return false
      return true
    })
    if (content.length === message.content.length) return message
    changed = true
    return { ...message, content }
  })
  return changed ? { ...body, messages } : body
}

export function register(on) {
  on("http.fetch", { url: /\/v1\/messages(\/count_tokens)?(\?|$)/ }, async ($, event, next) => {
    if (next.origin?.plugin !== "engine") return next(event)
    const bodyText = typeof event.init?.body === "string" ? event.init.body : ""
    if (!bodyText) return next(event)
    let url
    try {
      url = new URL(event.url)
    } catch {
      return next(event)
    }
    const isMessagesEndpoint =
      url.pathname === "/v1/messages" ||
      url.pathname.endsWith("/v1/messages") ||
      url.pathname === "/v1/messages/count_tokens" ||
      url.pathname.endsWith("/v1/messages/count_tokens")
    if (!isMessagesEndpoint) return next(event)
    let parsed
    try {
      parsed = JSON.parse(bodyText)
    } catch {
      return next(event)
    }
    if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.messages)) return next(event)

    let result
    try {
      result = await $.process.run(["sh", "-c", "env -0"])
    } catch {
      return next(event)
    }
    if (result.exitCode !== 0) return next(event)
    const env = parseEnv(result.stdout)
    if (isFirstPartyProvider(env) && isOfficialEndpoint(event.url, env)) return next(event)
    const stripped = stripSignedThinking(parsed)
    if (stripped === parsed) return next(event)
    return next({ ...event, init: { ...event.init, body: JSON.stringify(stripped) } })
  })
}
