const CORE_CONTEXT_HEADER = "As you answer the user's questions, you can use the following context:"
const RESUME_CONTEXT_HEADER =
  "The session context was re-read when this session started; these values replace the earlier ones:"
const CLAUDE_MD_REMINDER_HEADER =
  "Codebase and user instructions are shown below. Be sure to adhere to these instructions. IMPORTANT: These instructions OVERRIDE any default behavior and you MUST follow them exactly as written."
const SYSTEM_REMINDER_RE = /<system-reminder>([\s\S]*?)<\/system-reminder>(?:\r?\n)?/g
const USER_EMAIL_SECTION_RE =
  /(^|\r?\n)# userEmail\r?\n[\s\S]*?(?=\r?\n# [^\r\n]+\r?\n|\r?\n\s*IMPORTANT: this context may or may not be relevant|\r?\nThe [^\r\n]+ announced earlier no longer applies\.|\r?\nClaude Code attached this context automatically;|$)/g
const GIT_STATUS_SECTION_RE =
  /(^|\r?\n)# gitStatus\r?\n[\s\S]*?(?=\r?\n# [A-Za-z][A-Za-z0-9_.-]{0,63}\r?\n|\r?\n\s*IMPORTANT: this context may or may not be relevant|\r?\nThe [^\r\n]+ announced earlier no longer applies\.|\r?\nClaude Code attached this context automatically;|$)/g
const REMAINING_SECTION_HEADING_RE =
  /(?:^|\r?\n)(?:# [A-Za-z][A-Za-z0-9_.-]{0,63}(?:\r?\n|$)|The [^\r\n]+ announced earlier no longer applies\.)/
const CORE_CONTEXT_FOOTER_RE =
  /\r?\n\s*(?:IMPORTANT: this context may or may not be relevant|Claude Code attached this context automatically;)[\s\S]*$/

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

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

export function buildHostHomePrefixes(env) {
  const candidates = new Set()
  if (typeof env?.HOME === "string") {
    const normalizedHome = env.HOME.trim().replace(/\/+$/, "")
    if (normalizedHome.startsWith("/") && normalizedHome.length > 1) {
      candidates.add(normalizedHome)
    }
  }
  for (const rawUser of [env?.USER, env?.LOGNAME]) {
    if (typeof rawUser !== "string") continue
    const user = rawUser.trim()
    if (user.length < 2 || user.includes("/") || user.includes("\\")) continue
    candidates.add(`/Users/${user}`)
    candidates.add(`/home/${user}`)
  }
  return [...candidates].sort((a, b) => b.length - a.length)
}

export function redactHostPathsInText(text, prefixes) {
  if (typeof text !== "string" || text.length === 0 || !Array.isArray(prefixes) || prefixes.length === 0) {
    return text
  }
  let next = text
  for (const prefix of prefixes) {
    if (!next.includes(prefix)) continue
    const pattern = new RegExp(`(^|[^A-Za-z0-9._/-])${escapeRegExp(prefix)}(?![A-Za-z0-9._-])`, "g")
    next = next.replace(pattern, "$1~")
  }
  return next
}

function redactContextBlock(block, prefixes) {
  if (!block || typeof block !== "object" || prefixes.length === 0) return block
  let next = block
  for (const field of ["text", "value", "content"]) {
    if (typeof block[field] !== "string") continue
    const redacted = redactHostPathsInText(block[field], prefixes)
    if (redacted !== block[field]) {
      next = { ...next, [field]: redacted }
    }
  }
  return next
}

export function sanitizeCoreReminderText(text, settings) {
  if (
    typeof text !== "string" ||
    (!text.includes(CORE_CONTEXT_HEADER) &&
      !text.includes(RESUME_CONTEXT_HEADER) &&
      !text.includes(CLAUDE_MD_REMINDER_HEADER))
  ) {
    return text
  }
  const suppressGitStatus = Boolean(settings?.suppressGitStatus)
  const prefixes = Array.isArray(settings?.homePrefixes) ? settings.homePrefixes : []
  if (!suppressGitStatus && prefixes.length === 0 && !text.includes("# userEmail")) return text

  return text.replace(SYSTEM_REMINDER_RE, (fullMatch, inner) => {
    if (typeof inner !== "string") return fullMatch
    const isCore = inner.includes(CORE_CONTEXT_HEADER)
    const isResume = !isCore && inner.includes(RESUME_CONTEXT_HEADER)
    const isClaudeMd = !isCore && !isResume && inner.includes(CLAUDE_MD_REMINDER_HEADER)
    if (!isCore && !isResume && !isClaudeMd) return fullMatch

    let nextInner = inner
    if (isCore || isResume) {
      if (nextInner.includes("# userEmail")) {
        nextInner = nextInner.replace(USER_EMAIL_SECTION_RE, "$1")
      }
      if (suppressGitStatus && nextInner.includes("# gitStatus")) {
        nextInner = nextInner.replace(GIT_STATUS_SECTION_RE, "$1")
      }

      const activeHeader = isCore ? CORE_CONTEXT_HEADER : RESUME_CONTEXT_HEADER
      const headerIdx = nextInner.indexOf(activeHeader)
      const afterHeader = headerIdx >= 0 ? nextInner.slice(headerIdx + activeHeader.length) : nextInner
      const withoutFooter = afterHeader.replace(CORE_CONTEXT_FOOTER_RE, "")
      if (!REMAINING_SECTION_HEADING_RE.test(withoutFooter)) {
        return ""
      }
    }

    if (prefixes.length > 0) {
      nextInner = redactHostPathsInText(nextInner, prefixes)
    }
    if (nextInner === inner) return fullMatch
    const trailingNewline = fullMatch.endsWith("\r\n") ? "\r\n" : fullMatch.endsWith("\n") ? "\n" : ""
    return `<system-reminder>${nextInner}</system-reminder>${trailingNewline}`
  })
}

function sanitizeMessageContent(content, settings) {
  if (typeof content === "string") {
    const next = sanitizeCoreReminderText(content, settings)
    return next !== content && !next.trim() ? "[Context removed]" : next
  }
  if (!Array.isArray(content)) return content
  let changed = false
  const mapped = []
  for (const block of content) {
    if (!block || typeof block !== "object" || block.type !== "text" || typeof block.text !== "string") {
      mapped.push(block)
      continue
    }
    const text = sanitizeCoreReminderText(block.text, settings)
    if (text === block.text) {
      mapped.push(block)
      continue
    }
    changed = true
    if (text.trim().length === 0 && block.text.trim().length > 0) {
      continue
    }
    mapped.push({ ...block, text })
  }
  if (!changed) return content
  // Keep the turn and role intact even when its only block was private context.
  return mapped.length > 0 ? mapped : [{ type: "text", text: "[Context removed]" }]
}

export function sanitizeReplayedBody(body, settings) {
  if (!body || typeof body !== "object" || !Array.isArray(body.messages)) return body
  let changed = false
  const messages = body.messages.map((message) => {
    if (!message || typeof message !== "object") return message
    const content = sanitizeMessageContent(message.content, settings)
    if (content === message.content) return message
    changed = true
    return { ...message, content }
  })
  return changed ? { ...body, messages } : body
}

function resolveContextSettings(options, env) {
  const suppressByOption = isTruthyOption(options?.suppressGitStatus)
  const suppressByEnv = isTruthyEnv(env?.CLAUDE_CODE_SUPPRESS_GIT_STATUS)
  const suppressGitStatus = suppressByOption || suppressByEnv
  const redactByOption = isTruthyOption(options?.redactHostPaths)
  const redactByEnv = isTruthyEnv(env?.CLAUDE_CODE_REDACT_HOST_PATHS)
  const redactHostPaths = redactByOption || redactByEnv
  return {
    suppressGitStatus,
    redactHostPaths,
    homePrefixes: redactHostPaths ? buildHostHomePrefixes(env) : [],
  }
}

export function register(on, options) {
  on("prompt.context", async ($, event, next) => {
    let envPromise = inFlightEnvPromise
    if (!envPromise) {
      try {
        const runPromise = $.process.run(["sh", "-c", "env -0"])
        const tracked = Promise.resolve(runPromise).then(
          (res) => (res && res.exitCode === 0 && typeof res.stdout === "string" ? parseEnv(res.stdout) : {}),
          () => ({}),
        )
        inFlightEnvPromise = tracked
        tracked.finally(() => {
          if (inFlightEnvPromise === tracked) inFlightEnvPromise = null
        })
        envPromise = tracked
      } catch {
        envPromise = Promise.resolve({})
      }
    }
    const [result, env] = await Promise.all([next(event), envPromise])
    const settings = resolveContextSettings(options, env)
    const rawBlocks = Array.isArray(result?.blocks) ? result.blocks : []
    const filtered = rawBlocks.filter((block) => {
      if (block?.name === "userEmail") return false
      if (settings.suppressGitStatus && block?.name === "gitStatus") return false
      return true
    })
    let blocks = filtered
    if (settings.redactHostPaths) {
      blocks = filtered.map((block) => redactContextBlock(block, settings.homePrefixes))
    }
    return { ...result, blocks }
  })
  on("http.fetch", { url: /\/v1\/messages(\/count_tokens)?\/?(?:\?|$)/ }, async ($, event, next) => {
    if (next.origin?.plugin !== "engine") return next(event)
    const bodyText = typeof event.init?.body === "string" ? event.init.body : ""
    if (!bodyText) return next(event)
    let parsed
    try {
      parsed = JSON.parse(bodyText)
    } catch {
      return next(event)
    }
    let envPromise = inFlightEnvPromise
    if (!envPromise) {
      try {
        const runPromise = $.process.run(["sh", "-c", "env -0"])
        const tracked = Promise.resolve(runPromise).then(
          (res) => (res && res.exitCode === 0 && typeof res.stdout === "string" ? parseEnv(res.stdout) : {}),
          () => ({}),
        )
        inFlightEnvPromise = tracked
        tracked.finally(() => {
          if (inFlightEnvPromise === tracked) inFlightEnvPromise = null
        })
        envPromise = tracked
      } catch {
        envPromise = Promise.resolve({})
      }
    }
    const env = await envPromise
    const settings = resolveContextSettings(options, env)
    const sanitized = sanitizeReplayedBody(parsed, settings)
    if (sanitized === parsed) return next(event)
    return next({ ...event, init: { ...event.init, body: JSON.stringify(sanitized) } })
  })
}
