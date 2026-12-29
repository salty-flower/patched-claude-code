import { afterEach, describe, expect, test } from "bun:test"
import { existsSync, readFileSync } from "node:fs"
import { resolve } from "node:path"
import { pathToFileURL } from "node:url"
import { buildPatchedBlob } from "../patch/aot/blob"
import { sha256 } from "../patch/aot/bytes"
import { elf64X64Backend } from "../patch/aot/elf"
import { selectTargetEdits } from "../patch/aot/target"
import { stock as linuxStock, target as linuxTarget } from "../patch/aot-linux"
import { composeTargetPreloadSource, packageSources } from "../patch/aot-package"

const ROOT = resolve(import.meta.dir, "../..")
const PRELOAD_BRIDGE_PATH = resolve(ROOT, "runtime/aot/per-model-prepare-options.js")
const MOD_HOOK_PATH = resolve(ROOT, "runtime/aot/mods/hooks/per-model-endpoint.js")
const SIGNATURE_HOOK_PATH = resolve(ROOT, "runtime/aot/mods/hooks/signature-block-custom-endpoint.js")
const RESUME_1M_HOOK_PATH = resolve(ROOT, "runtime/aot/mods/hooks/resume-1m-model-defaults.js")
const WEB_SEARCH_HOOK_PATH = resolve(ROOT, "runtime/aot/mods/hooks/web-search-model.js")
const BRIDGE_SYMBOL = Symbol.for("patched-claude-code.per-model-endpoint.v1")
const NULLABLE_HEADERS_BRAND = Symbol.for("brand.privateNullableHeaders")

type NullableHeadersLike = {
  [key: symbol]: boolean
  values: Headers
  nulls: Set<string>
}

type SdkRequestOptions = {
  method?: string
  path?: string
  query?: Record<string, string | undefined>
  body?: unknown
  headers?: unknown
  defaultBaseURL?: string
}

type PrepareBridgeFn = (client: unknown, options: SdkRequestOptions) => void

// Evaluate the shipped preload script once to install globalThis[BRIDGE_SYMBOL].
await import(pathToFileURL(PRELOAD_BRIDGE_PATH).href)

function getBridge(): PrepareBridgeFn {
  const fn = (globalThis as Record<symbol, unknown>)[BRIDGE_SYMBOL]
  expect(typeof fn).toBe("function")
  return fn as PrepareBridgeFn
}

// Mirror @anthropic-ai/sdk 2.1.358 header merge + validateHeaders + patched buildURL
// so unit tests score against the exact shipped SDK semantics.
function* iterateSdkHeaderEntries(source: unknown): Generator<[string, string | null]> {
  if (!source || typeof source !== "object") return
  if (NULLABLE_HEADERS_BRAND in source) {
    const nh = source as unknown as NullableHeadersLike
    yield* nh.values.entries()
    for (const nullKey of nh.nulls) yield [nullKey, null]
    return
  }
  let isRecord = false
  let entries: Iterable<[string, unknown]>
  if (source instanceof Headers) {
    entries = source.entries()
  } else if (Array.isArray(source)) {
    entries = source as Array<[string, unknown]>
  } else {
    isRecord = true
    entries = Object.entries(source)
  }
  for (const entry of entries) {
    const name = entry[0]
    const raw = entry[1]
    const list = Array.isArray(raw) ? raw : [raw]
    let cleared = false
    for (const item of list) {
      if (item === undefined) continue
      if (isRecord && !cleared) {
        cleared = true
        yield [name, null]
      }
      yield [name, item === null ? null : String(item)]
    }
  }
}

function sdkMergeHeaders(sources: unknown[]): NullableHeadersLike {
  const values = new Headers()
  const nulls = new Set<string>()
  for (const source of sources) {
    const seen = new Set<string>()
    for (const [name, value] of iterateSdkHeaderEntries(source)) {
      const lower = name.toLowerCase()
      if (!seen.has(lower)) {
        values.delete(name)
        seen.add(lower)
      }
      if (value === null) {
        values.delete(name)
        nulls.add(lower)
      } else {
        values.append(name, value)
        nulls.delete(lower)
      }
    }
  }
  return { [NULLABLE_HEADERS_BRAND]: true, values, nulls }
}

function simulatePatchedSdkBuildAndValidate(
  client: {
    baseURL: string
    apiKey: string | null
    authToken: string | null
    oauthBearerToken?: string | null
    defaultHeaders?: Record<string, string | null | undefined>
  },
  options: SdkRequestOptions,
): { url: string; headers: Headers; nulls: Set<string> } {
  const prepare = getBridge()
  prepare(client, options)

  // Patched BaseAnthropic.#baseURLOverridden() returns false, so options.defaultBaseURL wins over client.baseURL.
  const baseURLOverridden = false
  const effectiveBase = (!baseURLOverridden && options.defaultBaseURL) || client.baseURL
  const cleanBase = effectiveBase.endsWith("/") ? effectiveBase.slice(0, -1) : effectiveBase
  const url = `${cleanBase}${options.path ?? ""}`

  const effectiveBearer = client.authToken ?? client.oauthBearerToken ?? null
  const authHeaders = sdkMergeHeaders([
    client.apiKey ? { "X-Api-Key": client.apiKey } : undefined,
    effectiveBearer ? { Authorization: `Bearer ${effectiveBearer}` } : undefined,
  ])
  const bodyHeaders = options.body ? sdkMergeHeaders([{ "content-type": "application/json" }]) : undefined
  const merged = sdkMergeHeaders([
    { Accept: "application/json" },
    authHeaders,
    client.defaultHeaders,
    bodyHeaders,
    options.headers,
  ])

  // Exact BaseAnthropic.prototype.validateHeaders check order:
  if (
    !merged.values.get("x-api-key") &&
    !merged.values.get("authorization") &&
    !merged.nulls.has("x-api-key") &&
    !merged.nulls.has("authorization")
  ) {
    throw new Error(
      'Could not resolve authentication method. Expected either apiKey or authToken to be set. Or for one of the "X-Api-Key" or "Authorization" headers to be explicitly omitted',
    )
  }

  return { url, headers: merged.values, nulls: merged.nulls }
}

const touchedEnvKeys = new Set<string>()
function setTestEnv(key: string, value: string): void {
  touchedEnvKeys.add(key)
  process.env[key] = value
}

afterEach(() => {
  for (const key of touchedEnvKeys) {
    delete process.env[key]
  }
  touchedEnvKeys.clear()
})

describe("AOT per-model prepareOptions preload bridge", () => {
  test("installs non-enumerable global Symbol.for bridge and keeps mod-hook zero-fork pass-through", async () => {
    const desc = Object.getOwnPropertyDescriptor(globalThis, BRIDGE_SYMBOL)
    expect(desc).toBeDefined()
    expect(desc?.enumerable).toBe(false)
    expect(desc?.writable).toBe(false)
    expect(typeof desc?.value).toBe("function")

    type HookFn = (
      ctx: unknown,
      event: { url: string },
      next: (ev: { url: string }) => Promise<string>,
    ) => Promise<string>
    const modHook = (await import(pathToFileURL(MOD_HOOK_PATH).href)) as {
      register: (on: (event: string, filter: unknown, fn: HookFn) => void) => void
    }
    let registeredEvent = ""
    let handler: HookFn | null = null
    modHook.register((event: string, _filter: unknown, fn: HookFn) => {
      registeredEvent = event
      handler = fn
    })
    expect(registeredEvent).toBe("http.fetch")
    if (!handler) throw new Error("expected registered http.fetch handler")
    const invokeHandler: HookFn = handler

    let processRunCalls = 0
    const fakeCtx = {
      process: {
        async run() {
          processRunCalls++
          throw new Error("per-model-endpoint mod-hook must not spawn sh -c env -0")
        },
      },
    }
    const out = await invokeHandler(
      fakeCtx,
      { url: "https://example.invalid/v1/messages?beta=true" },
      async (ev) => ev.url,
    )
    expect(out).toBe("https://example.invalid/v1/messages?beta=true")
    expect(processRunCalls).toBe(0)
  })

  test("logged-out routed model succeeds across beta/non-beta create & count_tokens with AUTH_TOKEN or API_KEY and [1m] stripping", () => {
    const loggedOutClient = {
      baseURL: "https://api.anthropic.com",
      apiKey: null,
      authToken: null,
    }
    setTestEnv("ANTHROPIC_MODEL_BASE_URL_deepseek_v4_flash", "https://router.example.test/anthropic")
    setTestEnv("ANTHROPIC_MODEL_AUTH_TOKEN_deepseek_v4_flash", "routed-bearer-token")

    for (const path of [
      "/v1/messages",
      "/v1/messages?beta=true",
      "/v1/messages/count_tokens",
      "/v1/messages/count_tokens?beta=true",
    ]) {
      const body = { model: "deepseek-v4-flash[1m]", max_tokens: 32, messages: [{ role: "user", content: "hi" }] }
      const options: SdkRequestOptions = {
        method: "post",
        path,
        body,
        headers: sdkMergeHeaders([{ "anthropic-beta": "interleaved-thinking-2025-05-14" }]),
      }
      const res = simulatePatchedSdkBuildAndValidate(loggedOutClient, options)
      expect(res.url).toBe(`https://router.example.test/anthropic${path}`)
      expect(res.headers.get("authorization")).toBe("Bearer routed-bearer-token")
      expect(res.headers.get("x-api-key")).toBeNull()
      expect(res.headers.get("anthropic-beta")).toBe("interleaved-thinking-2025-05-14")
      // Model body itself is never mutated by prepareOptions
      expect(body.model).toBe("deepseek-v4-flash[1m]")
    }

    setTestEnv("ANTHROPIC_MODEL_BASE_URL_qwen3_coder", "https://qwen.example.test")
    setTestEnv("ANTHROPIC_MODEL_API_KEY_qwen3_coder", "routed-x-api-key")
    const keyRes = simulatePatchedSdkBuildAndValidate(loggedOutClient, {
      method: "POST",
      path: "/v1/messages?beta=true",
      body: JSON.stringify({ model: "qwen3-coder[2m]" }),
      headers: { "x-api-key": null, "x-custom": "keep" },
    })
    expect(keyRes.url).toBe("https://qwen.example.test/v1/messages?beta=true")
    expect(keyRes.headers.get("x-api-key")).toBe("routed-x-api-key")
    expect(keyRes.headers.get("authorization")).toBeNull()
    expect(keyRes.headers.get("x-custom")).toBe("keep")
  })

  test("overrides custom global ANTHROPIC_BASE_URL and global credentials while respecting caller defaultBaseURL", () => {
    const customGlobalClient = {
      baseURL: "https://global-gateway.example.test",
      apiKey: "global-key",
      authToken: "global-token",
    }
    setTestEnv("ANTHROPIC_MODEL_BASE_URL_claude_sonnet_4_6", "https://per-model.example.test")
    setTestEnv("ANTHROPIC_MODEL_API_KEY_claude_sonnet_4_6", "per-model-key")
    setTestEnv("ANTHROPIC_MODEL_AUTH_TOKEN_claude_sonnet_4_6", "per-model-token")

    const routed = simulatePatchedSdkBuildAndValidate(customGlobalClient, {
      method: "post",
      path: "/v1/messages?beta=true",
      body: { model: "claude-sonnet-4-6" },
    })
    expect(routed.url).toBe("https://per-model.example.test/v1/messages?beta=true")
    expect(routed.headers.get("x-api-key")).toBe("per-model-key")
    expect(routed.headers.get("authorization")).toBe("Bearer per-model-token")

    const explicitCallerBase = simulatePatchedSdkBuildAndValidate(customGlobalClient, {
      method: "post",
      path: "/v1/messages",
      defaultBaseURL: "https://caller-explicit.example.test",
      body: { model: "claude-sonnet-4-6" },
    })
    expect(explicitCallerBase.url).toBe("https://caller-explicit.example.test/v1/messages")
    // Conflicting caller defaultBaseURL must NEVER receive the per-model credentials!
    expect(explicitCallerBase.headers.get("x-api-key")).toBe("global-key")
    expect(explicitCallerBase.headers.get("authorization")).toBe("Bearer global-token")
  })

  test("tombstones opposite inherited credentials across OAuth, global API key, defaultHeaders, dual-auth, and conflicting defaultBaseURL", () => {
    // (a) Active Claude.ai OAuth Bearer token is tombstoned when routing to an API-key-only model
    setTestEnv("ANTHROPIC_MODEL_BASE_URL_third_party_apikey", "https://apikey-only.example.test/v1-gw")
    setTestEnv("ANTHROPIC_MODEL_API_KEY_third_party_apikey", "tp-secret-api-key")
    const oauthClient = {
      baseURL: "https://api.anthropic.com",
      apiKey: null,
      authToken: null,
      oauthBearerToken: "claude-ai-oauth-access-token",
    }
    const apiKeyOnlyRes = simulatePatchedSdkBuildAndValidate(oauthClient, {
      method: "post",
      path: "/v1/messages?beta=true",
      body: { model: "third-party-apikey" },
      headers: { "anthropic-beta": "oauth-2025-04-20" },
    })
    expect(apiKeyOnlyRes.url).toBe("https://apikey-only.example.test/v1-gw/v1/messages?beta=true")
    expect(apiKeyOnlyRes.headers.get("x-api-key")).toBe("tp-secret-api-key")
    expect(apiKeyOnlyRes.headers.get("authorization")).toBeNull()
    expect(apiKeyOnlyRes.nulls.has("authorization")).toBe(true)

    // (b) Global ANTHROPIC_API_KEY is tombstoned when routing to a bearer-only model
    setTestEnv("ANTHROPIC_MODEL_BASE_URL_third_party_bearer", "https://bearer-only.example.test")
    setTestEnv("ANTHROPIC_MODEL_AUTH_TOKEN_third_party_bearer", "tp-secret-bearer")
    const globalApiKeyClient = {
      baseURL: "https://api.anthropic.com",
      apiKey: "sk-ant-first-party-secret",
      authToken: null,
      defaultHeaders: { "X-Api-Key": "sk-ant-default-header-secret" },
    }
    const bearerOnlyRes = simulatePatchedSdkBuildAndValidate(globalApiKeyClient, {
      method: "post",
      path: "/v1/messages?beta=true",
      body: { model: "third-party-bearer" },
    })
    expect(bearerOnlyRes.url).toBe("https://bearer-only.example.test/v1/messages?beta=true")
    expect(bearerOnlyRes.headers.get("authorization")).toBe("Bearer tp-secret-bearer")
    expect(bearerOnlyRes.headers.get("x-api-key")).toBeNull()
    expect(bearerOnlyRes.nulls.has("x-api-key")).toBe(true)

    // (c) Client defaultHeaders Authorization is tombstoned when routing to API-key-only model,
    // while explicit per-request options.headers Authorization from caller is still respected
    const defaultAuthClient = {
      baseURL: "https://api.anthropic.com",
      apiKey: null,
      authToken: "global-auth-token",
      defaultHeaders: { Authorization: "Bearer default-header-oauth" },
    }
    const tombstonedDefaultAuth = simulatePatchedSdkBuildAndValidate(defaultAuthClient, {
      method: "post",
      path: "/v1/messages",
      body: { model: "third-party-apikey" },
    })
    expect(tombstonedDefaultAuth.headers.get("x-api-key")).toBe("tp-secret-api-key")
    expect(tombstonedDefaultAuth.headers.get("authorization")).toBeNull()
    expect(tombstonedDefaultAuth.nulls.has("authorization")).toBe(true)

    const callerExplicitAuth = simulatePatchedSdkBuildAndValidate(defaultAuthClient, {
      method: "post",
      path: "/v1/messages",
      body: { model: "third-party-apikey" },
      headers: { Authorization: "Bearer caller-request-override" },
    })
    expect(callerExplicitAuth.headers.get("x-api-key")).toBe("tp-secret-api-key")
    expect(callerExplicitAuth.headers.get("authorization")).toBe("Bearer caller-request-override")

    // (d) Both ANTHROPIC_MODEL_API_KEY_<m> and ANTHROPIC_MODEL_AUTH_TOKEN_<m> configured -> both kept
    setTestEnv("ANTHROPIC_MODEL_BASE_URL_dual_creds", "https://dual.example.test")
    setTestEnv("ANTHROPIC_MODEL_API_KEY_dual_creds", "dual-api-key")
    setTestEnv("ANTHROPIC_MODEL_AUTH_TOKEN_dual_creds", "dual-bearer-token")
    const dualRes = simulatePatchedSdkBuildAndValidate(oauthClient, {
      method: "post",
      path: "/v1/messages",
      body: { model: "dual-creds" },
    })
    expect(dualRes.url).toBe("https://dual.example.test/v1/messages")
    expect(dualRes.headers.get("x-api-key")).toBe("dual-api-key")
    expect(dualRes.headers.get("authorization")).toBe("Bearer dual-bearer-token")

    // (e) Conflicting caller defaultBaseURL never leaks per-model credentials (including trailing-slash matching control)
    const conflictOpts: SdkRequestOptions = {
      method: "post",
      path: "/v1/messages",
      defaultBaseURL: "https://other-destination.example.test",
      body: { model: "third-party-apikey" },
    }
    const conflictRes = simulatePatchedSdkBuildAndValidate(oauthClient, conflictOpts)
    expect(conflictRes.url).toBe("https://other-destination.example.test/v1/messages")
    expect(conflictRes.headers.get("x-api-key")).toBeNull()
    expect(conflictRes.headers.get("authorization")).toBe("Bearer claude-ai-oauth-access-token")
    expect(conflictOpts.headers).toBeUndefined()

    const matchingCallerBase = simulatePatchedSdkBuildAndValidate(oauthClient, {
      method: "post",
      path: "/v1/messages",
      defaultBaseURL: "https://apikey-only.example.test/v1-gw/",
      body: { model: "third-party-apikey" },
    })
    expect(matchingCallerBase.headers.get("x-api-key")).toBe("tp-secret-api-key")
    expect(matchingCallerBase.headers.get("authorization")).toBeNull()
  })

  test("malformed ANTHROPIC_MODEL_API_KEY fails closed before fetch across unset defaultBaseURL, pre-populated defaultBaseURL, and custom client.baseURL", () => {
    const oauthClient = {
      baseURL: "https://api.anthropic.com",
      apiKey: null,
      authToken: null,
      oauthBearerToken: "claude-ai-oauth-access-token",
    }

    for (const badKey of ["bad-api-key\ninjected: 1", "trailing-newline\n", "   "]) {
      setTestEnv("ANTHROPIC_MODEL_BASE_URL_malformed_key_model", "https://malformed-apikey.example.test")
      setTestEnv("ANTHROPIC_MODEL_API_KEY_malformed_key_model", badKey)

      // 1. options.defaultBaseURL === undefined + ANTHROPIC_MODEL_BASE_URL_<m> + malformed API_KEY + inherited OAuth bearer
      const unsetBaseOpts: SdkRequestOptions = {
        method: "post",
        path: "/v1/messages?beta=true",
        body: { model: "malformed-key-model" },
        headers: { "anthropic-beta": "oauth-2025-04-20" },
      }
      expect(() => simulatePatchedSdkBuildAndValidate(oauthClient, unsetBaseOpts)).toThrow(TypeError)
      expect(unsetBaseOpts.defaultBaseURL).toBeUndefined()
      expect(unsetBaseOpts.headers).toMatchObject({
        authorization: null,
        "x-api-key": null,
      })

      // 2. Pre-populated matching options.defaultBaseURL + malformed API_KEY + inherited OAuth bearer -> fails closed (never leaks OAuth bearer)
      const prePopulatedOpts: SdkRequestOptions = {
        method: "post",
        path: "/v1/messages",
        defaultBaseURL: "https://malformed-apikey.example.test/",
        body: { model: "malformed-key-model" },
      }
      expect(() => simulatePatchedSdkBuildAndValidate(oauthClient, prePopulatedOpts)).toThrow(TypeError)
      expect(prePopulatedOpts.defaultBaseURL).toBe("https://malformed-apikey.example.test/")
      expect(prePopulatedOpts.headers).toMatchObject({
        authorization: null,
        "x-api-key": null,
      })

      // Conflicting caller defaultBaseURL targeting an unrelated endpoint still skips per-model routing cleanly before credential validation
      const unrelatedCallerOpts: SdkRequestOptions = {
        method: "post",
        path: "/v1/messages",
        defaultBaseURL: "https://unrelated-caller.example.test",
        body: { model: "malformed-key-model" },
      }
      const unrelatedRes = simulatePatchedSdkBuildAndValidate(oauthClient, unrelatedCallerOpts)
      expect(unrelatedRes.url).toBe("https://unrelated-caller.example.test/v1/messages")
      expect(unrelatedRes.headers.get("authorization")).toBe("Bearer claude-ai-oauth-access-token")

      // 3. Custom client.baseURL (no ANTHROPIC_MODEL_BASE_URL_<m>) + malformed API_KEY + inherited OAuth bearer -> fails closed
      delete process.env.ANTHROPIC_MODEL_BASE_URL_malformed_key_model
      const customBaseClient = {
        ...oauthClient,
        baseURL: "https://malformed-apikey.example.test",
      }
      const customClientBaseOpts: SdkRequestOptions = {
        method: "post",
        path: "/v1/messages",
        body: { model: "malformed-key-model" },
      }
      expect(() => simulatePatchedSdkBuildAndValidate(customBaseClient, customClientBaseOpts)).toThrow(TypeError)
      expect(customClientBaseOpts.defaultBaseURL).toBeUndefined()
      expect(customClientBaseOpts.headers).toMatchObject({
        authorization: null,
        "x-api-key": null,
      })
    }
  })

  test("malformed ANTHROPIC_MODEL_AUTH_TOKEN fails closed before fetch across unset defaultBaseURL, pre-populated defaultBaseURL, and custom client.baseURL", () => {
    const globalApiKeyClient = {
      baseURL: "https://api.anthropic.com",
      apiKey: "sk-ant-first-party-secret",
      authToken: null,
    }

    for (const badToken of ["bad-auth-token\ninjected: 1", "trailing-newline\r\n", "   "]) {
      setTestEnv("ANTHROPIC_MODEL_BASE_URL_malformed_token_model", "https://malformed-bearer.example.test")
      setTestEnv("ANTHROPIC_MODEL_AUTH_TOKEN_malformed_token_model", badToken)

      // 1. options.defaultBaseURL === undefined + ANTHROPIC_MODEL_BASE_URL_<m> + malformed AUTH_TOKEN + inherited global x-api-key
      const unsetBaseOpts: SdkRequestOptions = {
        method: "post",
        path: "/v1/messages?beta=true",
        body: { model: "malformed-token-model" },
        headers: { "x-custom": "keep" },
      }
      expect(() => simulatePatchedSdkBuildAndValidate(globalApiKeyClient, unsetBaseOpts)).toThrow(TypeError)
      expect(unsetBaseOpts.defaultBaseURL).toBeUndefined()
      expect(unsetBaseOpts.headers).toMatchObject({
        authorization: null,
        "x-api-key": null,
      })

      // 2. Pre-populated matching options.defaultBaseURL + malformed AUTH_TOKEN + inherited global x-api-key -> fails closed
      const prePopulatedOpts: SdkRequestOptions = {
        method: "post",
        path: "/v1/messages",
        defaultBaseURL: "https://malformed-bearer.example.test/",
        body: { model: "malformed-token-model" },
      }
      expect(() => simulatePatchedSdkBuildAndValidate(globalApiKeyClient, prePopulatedOpts)).toThrow(TypeError)
      expect(prePopulatedOpts.defaultBaseURL).toBe("https://malformed-bearer.example.test/")
      expect(prePopulatedOpts.headers).toMatchObject({
        authorization: null,
        "x-api-key": null,
      })

      // 3. Custom client.baseURL (no ANTHROPIC_MODEL_BASE_URL_<m>) + malformed AUTH_TOKEN + inherited global x-api-key -> fails closed
      delete process.env.ANTHROPIC_MODEL_BASE_URL_malformed_token_model
      const customBaseClient = {
        ...globalApiKeyClient,
        baseURL: "https://malformed-bearer.example.test",
      }
      const customClientBaseOpts: SdkRequestOptions = {
        method: "post",
        path: "/v1/messages",
        body: { model: "malformed-token-model" },
      }
      expect(() => simulatePatchedSdkBuildAndValidate(customBaseClient, customClientBaseOpts)).toThrow(TypeError)
      expect(customClientBaseOpts.defaultBaseURL).toBeUndefined()
      expect(customClientBaseOpts.headers).toMatchObject({
        authorization: null,
        "x-api-key": null,
      })
    }
  })

  test("signature-block-custom-endpoint strips signed thinking on prefixed custom gateways while preserving official first-party endpoints", async () => {
    type FetchEvent = { url: string; init?: { body?: string } }
    type SignatureHookFn = (
      ctx: { process: { run: (cmd: string[]) => Promise<{ exitCode: number; stdout: string }> } },
      event: FetchEvent,
      next: ((ev: FetchEvent) => Promise<FetchEvent>) & { origin?: { plugin?: string } },
    ) => Promise<FetchEvent>

    const sigHook = (await import(pathToFileURL(SIGNATURE_HOOK_PATH).href)) as {
      register: (on: (event: string, filter: { url: RegExp }, fn: SignatureHookFn) => void) => void
    }
    let urlFilter: RegExp | null = null
    let handler: SignatureHookFn | null = null
    sigHook.register((event, filter, fn) => {
      expect(event).toBe("http.fetch")
      urlFilter = filter.url
      handler = fn
    })
    if (!handler || !urlFilter) throw new Error("expected registered signature-block-custom-endpoint handler")
    const invokeSigHook: SignatureHookFn = handler
    const registeredRegex: RegExp = urlFilter

    const samplePayload = {
      model: "deepseek-v4",
      messages: [
        { role: "user", content: "solve" },
        {
          role: "assistant",
          content: [
            { type: "thinking", thinking: "signed first-party thought", signature: "sig-ant-123" },
            { type: "redacted_thinking", data: "enc-456" },
            { type: "thinking", thinking: "unsigned thought kept" },
            { type: "text", text: "answer" },
          ],
        },
      ],
    }

    const runHook = async (url: string, envPairs: Record<string, string> = {}) => {
      expect(registeredRegex.test(url)).toBe(true)
      const envNul = Object.entries(envPairs)
        .map(([k, v]) => `${k}=${v}`)
        .join("\0")
      const ctx = {
        process: {
          async run() {
            return { exitCode: 0, stdout: envNul }
          },
        },
      }
      const next = Object.assign(async (ev: FetchEvent) => ev, { origin: { plugin: "engine" } })
      const out = await invokeSigHook(ctx, { url, init: { body: JSON.stringify(samplePayload) } }, next)
      return JSON.parse(out.init?.body ?? "{}") as typeof samplePayload
    }

    for (const customUrl of [
      "https://proxy.example/anthropic/v1/messages?beta=true",
      "https://proxy.example/api/v1/v1/messages",
      "https://proxy.example/anthropic/v1/messages/count_tokens?beta=true",
    ]) {
      const stripped = await runHook(customUrl)
      expect(stripped.messages[1]).toEqual({
        role: "assistant",
        content: [
          { type: "thinking", thinking: "unsigned thought kept" },
          { type: "text", text: "answer" },
        ],
      })
    }

    // Official first-party endpoint preserves signed thinking and redacted_thinking untouched
    const official = await runHook("https://api.anthropic.com/v1/messages?beta=true")
    expect(official).toEqual(samplePayload)

    // Sibling http.fetch hooks (resume-1m-model-defaults & web-search-model) also handle prefixed custom gateways
    // now that prepareOptions rewrites options.defaultBaseURL before buildRequest -> http.fetch.
    type FullFetchEvent = { url: string; init?: { body?: string; headers?: Record<string, string> } }
    type GenericFetchHook = (
      ctx: { process: { run: (cmd: string[]) => Promise<{ exitCode: number; stdout: string }> } },
      event: FullFetchEvent,
      next: ((ev: FullFetchEvent) => Promise<FullFetchEvent>) & { origin?: { plugin?: string } },
    ) => Promise<FullFetchEvent>

    const resumeMod = (await import(pathToFileURL(RESUME_1M_HOOK_PATH).href)) as {
      register: (on: (event: string, filter: { url: RegExp }, fn: GenericFetchHook) => void) => void
    }
    let resumeHandler: GenericFetchHook | null = null
    resumeMod.register((_ev, filter, fn) => {
      expect(filter.url.test("https://proxy.example/anthropic/v1/messages?beta=true")).toBe(true)
      resumeHandler = fn
    })
    if (!resumeHandler) throw new Error("expected resume-1m-model-defaults handler")
    const invokeResume: GenericFetchHook = resumeHandler
    const resumeOut = await invokeResume(
      {
        process: {
          async run() {
            return { exitCode: 0, stdout: "ANTHROPIC_DEFAULT_OPUS_MODEL=claude-opus-4-6[1m]" }
          },
        },
      },
      {
        url: "https://proxy.example/anthropic/v1/messages?beta=true",
        init: { body: JSON.stringify({ model: "claude-opus-4-6" }), headers: {} },
      },
      Object.assign(async (ev: FullFetchEvent) => ev, { origin: { plugin: "engine" } }),
    )
    expect(resumeOut.init?.headers?.["anthropic-beta"]).toBe("context-1m-2025-08-07")

    const webSearchMod = (await import(pathToFileURL(WEB_SEARCH_HOOK_PATH).href)) as {
      register: (on: (event: string, filter: { url: RegExp }, fn: GenericFetchHook) => void) => void
    }
    let webSearchHandler: GenericFetchHook | null = null
    webSearchMod.register((_ev, filter, fn) => {
      expect(filter.url.test("https://proxy.example/anthropic/v1/messages?beta=true")).toBe(true)
      webSearchHandler = fn
    })
    if (!webSearchHandler) throw new Error("expected web-search-model handler")
    const invokeWebSearch: GenericFetchHook = webSearchHandler
    const wsOut = await invokeWebSearch(
      {
        process: {
          async run() {
            return { exitCode: 0, stdout: "CLAUDE_CODE_WEB_SEARCH_MODEL=custom-search-model[1m]" }
          },
        },
      },
      {
        url: "https://proxy.example/anthropic/v1/messages?beta=true",
        init: {
          body: JSON.stringify({ model: "claude-opus-4-6", tools: [{ type: "web_search_20250305" }] }),
          headers: {},
        },
      },
      Object.assign(async (ev: FullFetchEvent) => ev, { origin: { plugin: "engine" } }),
    )
    expect(JSON.parse(wsOut.init?.body ?? "{}").model).toBe("custom-search-model")
    expect(wsOut.init?.headers?.["anthropic-beta"]).toBe("context-1m-2025-08-07")
  })

  test("logged-out unrouted first-party Claude model and non-inference paths still fail locally in validateHeaders()", () => {
    const loggedOutClient = {
      baseURL: "https://api.anthropic.com",
      apiKey: null,
      authToken: null,
    }
    // Configure routing ONLY for another model; unrouted claude-sonnet-4-6 must fail in validateHeaders!
    setTestEnv("ANTHROPIC_MODEL_BASE_URL_custom_routed", "https://router.example.test")
    setTestEnv("ANTHROPIC_MODEL_AUTH_TOKEN_custom_routed", "routed-token")

    const unroutedOpts: SdkRequestOptions = {
      method: "post",
      path: "/v1/messages?beta=true",
      body: { model: "claude-sonnet-4-6" },
    }
    expect(() => simulatePatchedSdkBuildAndValidate(loggedOutClient, unroutedOpts)).toThrow(
      /Could not resolve authentication method/,
    )
    expect(unroutedOpts.defaultBaseURL).toBeUndefined()
    expect(unroutedOpts.headers).toBeUndefined()

    // Non-inference endpoint carrying body.model must not be rewritten
    const filesOpts: SdkRequestOptions = {
      method: "post",
      path: "/v1/files",
      body: { model: "custom-routed" },
    }
    expect(() => simulatePatchedSdkBuildAndValidate(loggedOutClient, filesOpts)).toThrow(
      /Could not resolve authentication method/,
    )
    expect(filesOpts.defaultBaseURL).toBeUndefined()
  })

  test.skipIf(!existsSync(resolve(ROOT, linuxStock)))(
    "rewrites and verifies the 239-edit linux-x64 ELF64 container with composed per-model preload offline",
    () => {
      const original = readFileSync(resolve(ROOT, linuxStock))
      expect(sha256(original)).toBe(linuxTarget.stock.sha256)
      const parsed = elf64X64Backend.parse(original)
      const bunSection = elf64X64Backend.findBunSection(parsed)
      const blob = elf64X64Backend.extractBlob(original, bunSection)

      const pkg = packageSources(undefined, { repoRoot: ROOT })
      const source = composeTargetPreloadSource(pkg.files, linuxTarget.preload, { repoRoot: ROOT })
      if (!source) throw new Error("expected composed linux-x64 preload source")
      expect(source.toString("utf8")).toContain("patched-claude-code.per-model-endpoint.v1")

      const edits = selectTargetEdits(linuxTarget, false)
      expect(edits).toHaveLength(239)
      const linuxCave = edits.find((e) => e.name === "per_model_endpoint.cave")
      expect(linuxCave).toBeDefined()
      expect(linuxCave?.patched).toHaveLength(420 * 2)
      expect(linuxCave?.original).toBe("00".repeat(420))
      // Verify Linux cave loads JSGlobalObject* (globalThis) from 0x70(%r13) rather than getProcess() (0x8eacf57),
      // saves client (%rdi) & options (%rsi) in dedicated stack slots [rsp] / [rsp+0x8],
      // and reloads them right before call2_undef_this (0x8e1bc50), never holding client in clobbered %r12.
      expect(linuxCave?.patched).toContain("498b4570904885c0")
      expect(linuxCave?.patched).not.toContain("e84c78e2f6")
      expect(linuxCave?.patched).toContain("48893c244889742408")
      expect(linuxCave?.patched).toContain("488b3c24488b742408e88164d9f6")
      expect(linuxCave?.patched).not.toContain("4989fc")
      expect(linuxCave?.patched).not.toContain("4c89e7")

      const expected = buildPatchedBlob(
        blob,
        source,
        linuxTarget.preload.moduleName,
        edits,
        linuxTarget.aot.fileOffset,
        Buffer.from(linuxTarget.aot.magic, "ascii"),
      )
      const rewritten = elf64X64Backend.rewrite(original, parsed, bunSection, expected.newBlob)
      expect(() =>
        elf64X64Backend.verify({
          originalBinary: original,
          originalParsed: parsed,
          bunSection,
          pristineBlob: blob,
          expected,
          rewritten,
          aotFileOffset: linuxTarget.aot.fileOffset,
          preloadName: linuxTarget.preload.moduleName,
          source,
        }),
      ).not.toThrow()
    },
    30_000,
  )
})
