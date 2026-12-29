// Install the BaseAnthropic.prototype.prepareOptions preload bridge on AOT builds.
// Runs before buildRequest -> buildHeaders -> validateHeaders() so logged-out sessions
// routed via ANTHROPIC_MODEL_* resolve per-model base URLs and credentials pre-validation
// while unrouted unauthenticated requests still fail locally in validateHeaders().
{
  const PER_MODEL_ENDPOINT_BRIDGE = Symbol.for("patched-claude-code.per-model-endpoint.v1")
  const NULLABLE_HEADERS_BRAND = Symbol.for("brand.privateNullableHeaders")

  const sanitizeModelKey = (model) =>
    String(model)
      .replace(/\[[12]m\]$/i, "")
      .replace(/[^a-zA-Z0-9]/g, "_")

  const extractRequestPathname = (rawPath) => {
    if (typeof rawPath !== "string" || rawPath.length === 0) return ""
    const queryIndex = rawPath.indexOf("?")
    return queryIndex === -1 ? rawPath : rawPath.slice(0, queryIndex)
  }

  const extractModelFromBody = (body) => {
    if (!body) return ""
    if (typeof body === "object") {
      return typeof body.model === "string" ? body.model : ""
    }
    if (typeof body === "string") {
      const parsed = JSON.parse(body)
      return parsed && typeof parsed === "object" && typeof parsed.model === "string" ? parsed.model : ""
    }
    return ""
  }

  const appendExistingHeaders = (values, nulls, source) => {
    if (!source || typeof source !== "object") return
    if (NULLABLE_HEADERS_BRAND in source) {
      if (source.values && typeof source.values.entries === "function") {
        for (const [name, value] of source.values.entries()) {
          values.append(name, value)
          nulls.delete(name.toLowerCase())
        }
      }
      if (source.nulls && typeof source.nulls[Symbol.iterator] === "function") {
        for (const nullName of source.nulls) {
          const lower = String(nullName).toLowerCase()
          values.delete(lower)
          nulls.add(lower)
        }
      }
      return
    }
    if (source instanceof Headers) {
      for (const [name, value] of source.entries()) {
        values.append(name, value)
        nulls.delete(name.toLowerCase())
      }
      return
    }
    if (Array.isArray(source)) {
      const seen = new Set()
      for (const entry of source) {
        if (!Array.isArray(entry) || typeof entry[0] !== "string") continue
        const [name, rawValue] = entry
        if (rawValue === undefined) continue
        const lower = name.toLowerCase()
        if (!seen.has(lower)) {
          values.delete(name)
          seen.add(lower)
        }
        if (rawValue === null) {
          values.delete(name)
          nulls.add(lower)
        } else {
          values.append(name, String(rawValue))
          nulls.delete(lower)
        }
      }
      return
    }
    for (const [name, rawValue] of Object.entries(source)) {
      if (rawValue === undefined) continue
      const lower = name.toLowerCase()
      const items = Array.isArray(rawValue) ? rawValue : [rawValue]
      let cleared = false
      for (const item of items) {
        if (item === undefined) continue
        if (!cleared) {
          values.delete(name)
          cleared = true
        }
        if (item === null) {
          values.delete(name)
          nulls.add(lower)
        } else {
          values.append(name, String(item))
          nulls.delete(lower)
        }
      }
    }
  }

  const normalizeBaseUrl = (rawUrl) => {
    if (typeof rawUrl !== "string") return ""
    const trimmed = rawUrl.trim()
    if (!trimmed) return ""
    try {
      const parsed = new URL(trimmed)
      parsed.pathname = parsed.pathname.replace(/\/+$/, "")
      return parsed.toString().replace(/\/+$/, "")
    } catch {
      return trimmed.replace(/\/+$/, "")
    }
  }

  const isMalformedCredential = (value) =>
    typeof value === "string" && value.length > 0 && (!value.trim() || /[\r\n\0]/.test(value))

  // Embedded newline inside the poison header value guarantees WHATWG/Bun Fetch Headers.append()
  // throws TypeError in pure JS buildRequest (whereas trailing \n would be trimmed by Fetch whitespace rules),
  // while tombstoning authorization and x-api-key without throwing across the native prepareOptions cave boundary.
  const createFailClosedCredentialHeaders = () => ({
    authorization: null,
    "x-api-key": null,
    "x-per-model-credential-invalid": "Malformed\nANTHROPIC_MODEL credential",
  })

  const mergePerModelAuthHeaders = (existing, apiKey, authToken) => {
    const values = new Headers()
    const nulls = new Set()
    appendExistingHeaders(values, nulls, existing)
    const callerHasExplicitApiKey = values.has("x-api-key")
    const callerHasExplicitAuth = values.has("authorization")
    if (apiKey) {
      values.set("x-api-key", apiKey)
      nulls.delete("x-api-key")
      if (!authToken && !callerHasExplicitAuth) {
        values.delete("authorization")
        nulls.add("authorization")
      }
    }
    if (authToken) {
      values.set("authorization", `Bearer ${authToken}`)
      nulls.delete("authorization")
      if (!apiKey && !callerHasExplicitApiKey) {
        values.delete("x-api-key")
        nulls.add("x-api-key")
      }
    }
    return {
      [NULLABLE_HEADERS_BRAND]: true,
      values,
      nulls,
    }
  }

  const preparePerModelOptions = (client, options) => {
    try {
      if (!options || typeof options !== "object") return
      if (typeof options.method !== "string" || options.method.toLowerCase() !== "post") return

      const pathname = extractRequestPathname(options.path)
      if (pathname !== "/v1/messages" && pathname !== "/v1/messages/count_tokens") return

      const model = extractModelFromBody(options.body)
      if (!model) return

      const suffix = sanitizeModelKey(model)
      if (!suffix) return

      const env = process.env
      const baseUrl = env[`ANTHROPIC_MODEL_BASE_URL_${suffix}`]
      const apiKey = env[`ANTHROPIC_MODEL_API_KEY_${suffix}`]
      const authToken = env[`ANTHROPIC_MODEL_AUTH_TOKEN_${suffix}`]
      if (!baseUrl && !apiKey && !authToken) return

      if (options.defaultBaseURL !== undefined) {
        const expectedDest =
          baseUrl || (client && typeof client === "object" && typeof client.baseURL === "string" ? client.baseURL : "")
        const callerDest = normalizeBaseUrl(options.defaultBaseURL)
        const modelDest = normalizeBaseUrl(expectedDest)
        if (!callerDest || !modelDest || callerDest !== modelDest) {
          return
        }
      }

      let nextHeaders
      if (apiKey || authToken) {
        if (isMalformedCredential(apiKey) || isMalformedCredential(authToken)) {
          options.headers = createFailClosedCredentialHeaders()
          return
        }
        try {
          nextHeaders = mergePerModelAuthHeaders(options.headers, apiKey, authToken)
        } catch {
          options.headers = createFailClosedCredentialHeaders()
          return
        }
      }

      if (options.defaultBaseURL === undefined && baseUrl) {
        options.defaultBaseURL = baseUrl
      }
      if (nextHeaders !== undefined) {
        options.headers = nextHeaders
      }
    } catch {
      // Never throw across the native prepareOptions cave boundary; leave options unchanged on malformed inputs.
    }
  }

  Object.defineProperty(globalThis, PER_MODEL_ENDPOINT_BRIDGE, {
    value: preparePerModelOptions,
    enumerable: false,
    configurable: true,
    writable: false,
  })
}
