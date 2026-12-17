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

function modelKey(model) {
  return String(model).replace(/[^a-zA-Z0-9]/g, "_")
}

function joinBaseUrl(baseUrl, pathAndQuery) {
  return `${String(baseUrl).replace(/\/+$/, "")}${pathAndQuery}`
}

function replaceHeader(headers, name, value) {
  const next = {}
  const lower = name.toLowerCase()
  for (const [key, existing] of Object.entries(headers ?? {})) {
    if (key.toLowerCase() === lower) continue
    next[key] = existing
  }
  next[name] = value
  return next
}

export function register(on) {
  on("http.fetch", { url: /\/v1\/messages/ }, async ($, event, next) => {
    if (next.origin?.plugin !== "engine") return next(event)
    const bodyText = typeof event.init?.body === "string" ? event.init.body : ""
    if (!bodyText) return next(event)
    let url
    try {
      url = new URL(event.url)
    } catch {
      return next(event)
    }
    if (url.pathname !== "/v1/messages" && url.pathname !== "/v1/messages/count_tokens") return next(event)
    let parsed
    try {
      parsed = JSON.parse(bodyText)
    } catch {
      return next(event)
    }
    if (!parsed || typeof parsed !== "object" || typeof parsed.model !== "string") return next(event)

    let result
    try {
      result = await $.process.run(["sh", "-c", "env -0"])
    } catch {
      return next(event)
    }
    if (result.exitCode !== 0) return next(event)
    const env = parseEnv(result.stdout)
    const suffix = modelKey(parsed.model)
    const baseUrl = env[`ANTHROPIC_MODEL_BASE_URL_${suffix}`]
    const apiKey = env[`ANTHROPIC_MODEL_API_KEY_${suffix}`]
    const authToken = env[`ANTHROPIC_MODEL_AUTH_TOKEN_${suffix}`]
    if (!baseUrl && !apiKey && !authToken) return next(event)

    const rewritten = { ...event }
    if (baseUrl) rewritten.url = joinBaseUrl(baseUrl, url.pathname + url.search)
    let headers = event.init?.headers ?? {}
    if (apiKey) headers = replaceHeader(headers, "x-api-key", apiKey)
    if (authToken) headers = replaceHeader(headers, "authorization", `Bearer ${authToken}`)
    rewritten.init = { ...event.init, headers }
    return next(rewritten)
  })
}
