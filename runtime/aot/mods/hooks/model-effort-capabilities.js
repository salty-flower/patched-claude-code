const VALID_EFFORTS = new Set(["low", "medium", "high", "xhigh", "max"])
const EFFORT_CAPS = ["effort", "max_effort", "xhigh_effort"]
const SLOT_KEYS = [
  "ANTHROPIC_CUSTOM_MODEL_OPTION",
  ...Array.from({ length: 9 }, (_, i) => `ANTHROPIC_CUSTOM_MODEL_OPTION_${i + 2}`),
]
const TIER_PAIRS = [
  ["ANTHROPIC_DEFAULT_FABLE_MODEL", "ANTHROPIC_DEFAULT_FABLE_MODEL_SUPPORTED_CAPABILITIES"],
  ["ANTHROPIC_DEFAULT_OPUS_MODEL", "ANTHROPIC_DEFAULT_OPUS_MODEL_SUPPORTED_CAPABILITIES"],
  ["ANTHROPIC_DEFAULT_SONNET_MODEL", "ANTHROPIC_DEFAULT_SONNET_MODEL_SUPPORTED_CAPABILITIES"],
  ["ANTHROPIC_DEFAULT_HAIKU_MODEL", "ANTHROPIC_DEFAULT_HAIKU_MODEL_SUPPORTED_CAPABILITIES"],
]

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

function modelForms(raw) {
  if (typeof raw !== "string") return []
  const cleaned = raw
    .trim()
    .replace(/\[1m\]/gi, "")
    .trim()
  if (!cleaned) return []
  const lower = cleaned.toLowerCase()
  return lower === cleaned ? [cleaned] : [cleaned, lower]
}

function formatTokens(explicit, implied) {
  const tokens = []
  const seen = new Set()
  const add = (token) => {
    if (!token || seen.has(token)) return
    seen.add(token)
    tokens.push(token)
  }
  if (explicit) {
    for (const cap of explicit) add(cap)
  }
  for (const cap of implied) add(cap)
  if (explicit) {
    for (const cap of EFFORT_CAPS) {
      if (!explicit.has(cap) && !implied.has(cap)) add(`-${cap}`)
    }
  }
  return tokens
}

export function buildCapabilitiesEnv(env, baseUserCaps = "") {
  const entries = []
  const pushModel = (rawModel, tokens) => {
    if (!tokens.length) return
    const spec = tokens.join(",")
    for (const form of modelForms(rawModel)) entries.push(`${form}=${spec}`)
  }

  // CLAUDE_CODE_MODEL_CAPABILITIES is last-entry-wins per model, so emit from
  // lowest precedence to highest: tiers -> higher custom slots -> slot 1 -> user explicit.
  for (const [modelVar, capsVar] of [...TIER_PAIRS].reverse()) {
    const rawModel = env[modelVar]
    const rawCaps = env[capsVar]
    if (!rawModel?.trim() || rawCaps === undefined) continue
    const explicit = new Set(
      rawCaps
        .toLowerCase()
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean),
    )
    pushModel(rawModel, formatTokens(explicit, new Set()))
  }

  for (const key of [...SLOT_KEYS].reverse()) {
    const rawModel = env[key]
    if (!rawModel?.trim()) continue
    const rawEffort = env[`${key}_EFFORT_LEVEL`]?.trim().toLowerCase() ?? ""
    const implied = new Set()
    if (VALID_EFFORTS.has(rawEffort)) {
      implied.add("effort")
      if (rawEffort === "max") implied.add("max_effort")
      if (rawEffort === "xhigh") implied.add("xhigh_effort")
    }
    const rawCaps = env[`${key}_SUPPORTED_CAPABILITIES`]
    const explicit =
      rawCaps === undefined
        ? null
        : new Set(
            rawCaps
              .toLowerCase()
              .split(",")
              .map((item) => item.trim())
              .filter(Boolean),
          )
    if (!explicit && implied.size === 0) continue
    pushModel(rawModel, formatTokens(explicit, implied))
  }

  if (!entries.length) return null
  const userTrimmed = typeof baseUserCaps === "string" ? baseUserCaps.trim() : ""
  if (userTrimmed) entries.push(userTrimmed)
  return entries.join(";")
}

let capturedBase = false
let baseUserCaps = ""
let lastApplied = ""

async function syncModelCapabilities($) {
  let result
  try {
    result = await $.process.run(["sh", "-c", "env -0"])
  } catch {
    return
  }
  if (result.exitCode !== 0) return
  const env = parseEnv(result.stdout)
  if (!capturedBase) {
    capturedBase = true
    baseUserCaps = env.CLAUDE_CODE_MODEL_CAPABILITIES ?? ""
  }
  const merged = buildCapabilitiesEnv(env, baseUserCaps)
  if (!merged || merged === lastApplied) return
  try {
    await $.env.set("CLAUDE_CODE_MODEL_CAPABILITIES", merged)
    lastApplied = merged
  } catch {
    return
  }
}

export function register(on) {
  on("session.start", { cwd: /./ }, async ($, event, next) => {
    await syncModelCapabilities($)
    return next(event)
  })
  on("prompt.compose", { model: /^./ }, async ($, event, next) => {
    await syncModelCapabilities($)
    return next(event)
  })
}
