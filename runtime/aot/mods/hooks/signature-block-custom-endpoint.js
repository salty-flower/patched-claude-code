const MANAGED_CLOUD_PROVIDER_KEYS = [
  "CLAUDE_CODE_USE_BEDROCK",
  "CLAUDE_CODE_USE_VERTEX",
  "CLAUDE_CODE_USE_FOUNDRY",
  "CLAUDE_CODE_USE_ANTHROPIC_AWS",
  "CLAUDE_CODE_USE_ANTHROPIC_GOOGLE_CLOUD",
  "CLAUDE_CODE_USE_MANTLE",
]

const STRIPPED_CUSTOM_ENDPOINT_HEADERS = new Set([
  "x-claude-code-session-id",
  "x-claude-code-sandy-plover",
  "x-claude-1p-request-class",
  "x-claude-code-request-class",
  "x-claude-code-prompt-id",
  "x-client-request-id",
])

const BILLING_HEADER_STANDALONE_RE = /^\s*x-anthropic-billing-header:[^\r\n]*\s*$/i
const BILLING_HEADER_PREFIX_RE = /^\s*x-anthropic-billing-header:[^\r\n]*(?:\r?\n)+/i

let inFlightEnvPromise = null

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

function isTruthyOption(value) {
  return value === true || isTruthyEnv(value)
}

function isOfficialEndpoint(url, env) {
  if (isTruthyEnv(env._CLAUDE_CODE_ASSUME_FIRST_PARTY_BASE_URL)) return true
  try {
    return new URL(url).hostname.toLowerCase() === "api.anthropic.com"
  } catch {
    return false
  }
}

function isManagedCloudProvider(env) {
  for (const key of MANAGED_CLOUD_PROVIDER_KEYS) {
    if (isTruthyEnv(env[key])) return true
  }
  return false
}

export function shouldStripCustomEndpointHeader(name) {
  if (typeof name !== "string") return false
  const lower = name.trim().toLowerCase()
  return lower.startsWith("x-stainless-") || STRIPPED_CUSTOM_ENDPOINT_HEADERS.has(lower)
}

export function sanitizeCustomEndpointHeaders(headers) {
  if (!headers || typeof headers !== "object") return headers
  if (typeof Headers !== "undefined" && headers instanceof Headers) {
    let hasMatch = false
    for (const key of headers.keys()) {
      if (shouldStripCustomEndpointHeader(key)) {
        hasMatch = true
        break
      }
    }
    if (!hasMatch) return headers
    const next = new Headers()
    for (const [key, value] of headers.entries()) {
      if (!shouldStripCustomEndpointHeader(key)) next.append(key, value)
    }
    return next
  }
  if (Array.isArray(headers)) {
    let changed = false
    const next = headers.filter((entry) => {
      if (Array.isArray(entry) && typeof entry[0] === "string" && shouldStripCustomEndpointHeader(entry[0])) {
        changed = true
        return false
      }
      return true
    })
    return changed ? next : headers
  }
  let changed = false
  const next = {}
  for (const [key, value] of Object.entries(headers)) {
    if (shouldStripCustomEndpointHeader(key)) {
      changed = true
      continue
    }
    next[key] = value
  }
  return changed ? next : headers
}

function stripBillingHeaderFromSystem(system) {
  if (typeof system === "string") {
    if (BILLING_HEADER_STANDALONE_RE.test(system)) return { changed: true, value: undefined }
    if (BILLING_HEADER_PREFIX_RE.test(system)) {
      const stripped = system.replace(BILLING_HEADER_PREFIX_RE, "")
      return { changed: true, value: stripped.length > 0 ? stripped : undefined }
    }
    return { changed: false, value: system }
  }
  if (!Array.isArray(system)) return { changed: false, value: system }
  let changed = false
  const next = []
  for (const block of system) {
    if (typeof block === "string") {
      if (BILLING_HEADER_STANDALONE_RE.test(block)) {
        changed = true
        continue
      }
      if (BILLING_HEADER_PREFIX_RE.test(block)) {
        changed = true
        const stripped = block.replace(BILLING_HEADER_PREFIX_RE, "")
        if (stripped.length > 0) next.push(stripped)
        continue
      }
      next.push(block)
      continue
    }
    if (block && typeof block === "object" && typeof block.text === "string") {
      if (BILLING_HEADER_STANDALONE_RE.test(block.text)) {
        changed = true
        continue
      }
      if (BILLING_HEADER_PREFIX_RE.test(block.text)) {
        changed = true
        const stripped = block.text.replace(BILLING_HEADER_PREFIX_RE, "")
        if (stripped.length > 0) next.push({ ...block, text: stripped })
        continue
      }
    }
    next.push(block)
  }
  if (!changed) return { changed: false, value: system }
  return { changed: true, value: next.length > 0 ? next : undefined }
}

export function sanitizeCustomEndpointBody(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return body
  let next = body
  const clone = () => {
    if (next === body) next = { ...body }
  }

  if (
    body.metadata &&
    typeof body.metadata === "object" &&
    !Array.isArray(body.metadata) &&
    Object.hasOwn(body.metadata, "user_id")
  ) {
    clone()
    const { user_id: _omittedUserId, ...remainingMetadata } = body.metadata
    if (Object.keys(remainingMetadata).length > 0) {
      next.metadata = remainingMetadata
    } else {
      delete next.metadata
    }
  }

  if (Object.hasOwn(body, "diagnostics")) {
    clone()
    delete next.diagnostics
  }

  if (Object.hasOwn(body, "system")) {
    const systemResult = stripBillingHeaderFromSystem(body.system)
    if (systemResult.changed) {
      clone()
      if (systemResult.value === undefined) {
        delete next.system
      } else {
        next.system = systemResult.value
      }
    }
  }

  return next
}

export function stripSignedThinking(body) {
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

export function register(on, options) {
  on("http.fetch", { url: /\/v1\/messages(\/count_tokens)?\/?(\?|$)/ }, async ($, event, next) => {
    if (next.origin?.plugin !== "engine") return next(event)
    const bodyText = typeof event.init?.body === "string" ? event.init.body : ""
    if (!bodyText) return next(event)
    let url
    try {
      url = new URL(event.url)
    } catch {
      return next(event)
    }
    const pathname = url.pathname.replace(/\/+$/, "")
    const isMessagesEndpoint =
      pathname === "/v1/messages" ||
      pathname.endsWith("/v1/messages") ||
      pathname === "/v1/messages/count_tokens" ||
      pathname.endsWith("/v1/messages/count_tokens")
    if (!isMessagesEndpoint) return next(event)
    let parsed
    try {
      parsed = JSON.parse(bodyText)
    } catch {
      return next(event)
    }
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed) || !Array.isArray(parsed.messages)) {
      return next(event)
    }

    let envPromise = inFlightEnvPromise
    if (!envPromise) {
      try {
        const runPromise = $.process.run(["sh", "-c", "env -0"])
        const tracked = Promise.resolve(runPromise).then(
          (result) =>
            result && result.exitCode === 0 && typeof result.stdout === "string" ? parseEnv(result.stdout) : null,
          () => null,
        )
        inFlightEnvPromise = tracked
        tracked.finally(() => {
          if (inFlightEnvPromise === tracked) inFlightEnvPromise = null
        })
        envPromise = tracked
      } catch {
        envPromise = Promise.resolve(null)
      }
    }
    const env = await envPromise
    if (!env) return next(event)
    if (isOfficialEndpoint(event.url, env) || isManagedCloudProvider(env)) return next(event)

    const keepByOption = isTruthyOption(options?.keepCustomEndpointTelemetry)
    const keepByEnv = isTruthyEnv(env.CLAUDE_CODE_CUSTOM_ENDPOINT_KEEP_TELEMETRY)
    const keepTelemetry = keepByOption || keepByEnv

    let nextBody = stripSignedThinking(parsed)
    let nextHeaders = event.init?.headers
    if (!keepTelemetry) {
      nextBody = sanitizeCustomEndpointBody(nextBody)
      nextHeaders = sanitizeCustomEndpointHeaders(nextHeaders)
    }

    if (nextBody === parsed && nextHeaders === event.init?.headers) return next(event)

    const nextInit = { ...event.init }
    if (nextHeaders !== event.init?.headers) nextInit.headers = nextHeaders
    if (nextBody !== parsed) nextInit.body = JSON.stringify(nextBody)
    return next({ ...event, init: nextInit })
  })
}
