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

function resolveModel(input, env) {
  const trimmed = String(input).trim()
  const has1m = /\[1m\]$/i.test(trimmed)
  const base = has1m ? trimmed.replace(/\[1m\]$/i, "").trim() : trimmed
  const lower = base.toLowerCase()
  let resolved = base
  if (lower === "sonnet" || lower === "opusplan") {
    resolved = String(env.ANTHROPIC_DEFAULT_SONNET_MODEL ?? "claude-sonnet-5-5").trim()
  } else if (lower === "opus" || lower === "best") {
    resolved = String(env.ANTHROPIC_DEFAULT_OPUS_MODEL ?? "claude-opus-5-5").trim()
  } else if (lower === "haiku") {
    resolved = String(env.ANTHROPIC_DEFAULT_HAIKU_MODEL ?? "claude-haiku-5-5").trim()
  } else if (lower === "fable") {
    resolved = String(env.ANTHROPIC_DEFAULT_FABLE_MODEL ?? "claude-fable-5-2").trim()
  }
  return { has1m, model: resolved.replace(/\[1m\]$/i, "").trim() }
}

export function register(on) {
  on("http.fetch", { url: /\/v1\/messages(\?|$)/ }, async ($, event, next) => {
    if (next.origin?.plugin !== "engine") return next(event)
    const bodyText = typeof event.init?.body === "string" ? event.init.body : ""
    if (!bodyText) return next(event)
    let url
    try {
      url = new URL(event.url)
    } catch {
      return next(event)
    }
    if (url.pathname !== "/v1/messages" && !url.pathname.endsWith("/v1/messages")) return next(event)
    let parsed
    try {
      parsed = JSON.parse(bodyText)
    } catch {
      return next(event)
    }
    if (
      !parsed ||
      typeof parsed !== "object" ||
      !Array.isArray(parsed.tools) ||
      !parsed.tools.some((tool) => tool && typeof tool === "object" && tool.type === "web_search_20250305")
    ) {
      return next(event)
    }

    let result
    try {
      result = await $.process.run(["sh", "-c", "env -0"])
    } catch {
      return next(event)
    }
    if (result.exitCode !== 0) return next(event)
    const env = parseEnv(result.stdout)
    const override = env.CLAUDE_CODE_WEB_SEARCH_MODEL
    if (!override) return next(event)
    const { has1m, model } = resolveModel(override, env)
    if (!model) return next(event)

    const headers = { ...(event.init?.headers ?? {}) }
    if (has1m && !env.CLAUDE_CODE_DISABLE_1M_CONTEXT) {
      const current = String(headers["anthropic-beta"] ?? "")
      if (!current.includes("context-1m-2025-08-07")) {
        headers["anthropic-beta"] = current ? `${current},context-1m-2025-08-07` : "context-1m-2025-08-07"
      }
    }
    return next({
      ...event,
      init: {
        ...event.init,
        headers,
        body: JSON.stringify({ ...parsed, model }),
      },
    })
  })
}
