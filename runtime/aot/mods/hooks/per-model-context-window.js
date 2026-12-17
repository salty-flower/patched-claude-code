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

function contextKey(model) {
  return String(model)
    .replace(/\[1m\]$/i, "")
    .replace(/[^a-zA-Z0-9]/g, "_")
}

async function refreshContextWindow($) {
  let model = ""
  try {
    model = String(await $.session.model())
  } catch {
    return
  }
  if (!model) return
  const envName = `CLAUDE_CODE_MAX_CONTEXT_TOKENS_${contextKey(model)}`
  let result
  try {
    result = await $.process.run(["sh", "-c", "env -0"])
  } catch {
    return
  }
  if (result.exitCode !== 0) return
  const raw = parseEnv(result.stdout)[envName]
  if (raw === undefined) return
  const value = Number.parseInt(raw, 10)
  if (!Number.isFinite(value) || value <= 0) return
  try {
    await $.env.set("CLAUDE_CODE_MAX_CONTEXT_TOKENS", String(value))
  } catch {
    return
  }
}

export function register(on) {
  on("session.start", { cwd: /^\// }, async ($, event, next) => {
    await refreshContextWindow($)
    return next(event)
  })
  on("command.run", { command: /./s }, async ($, event, next) => {
    await refreshContextWindow($)
    return next(event)
  })
  on("prompt.compose", { model: /./ }, async ($, event, next) => {
    await refreshContextWindow($)
    return next(event)
  })
  on("turn.step", async function* ($, event, next) {
    await refreshContextWindow($)
    yield* next(event)
  })
}
