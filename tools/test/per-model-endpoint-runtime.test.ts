import { afterEach, expect, test } from "bun:test"
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { targetVersion } from "../lib/target"
import { injectPerModelEndpointHarness } from "./adapters/per-model-endpoint"
import { type ClaudeApiRequest, type ClaudeApiStub, startClaudeApiStub } from "./helpers/claude-api-stub"
import { hostGraphPlatform, renderRunnableBundle } from "./helpers/render-runnable-bundle"

const ROOT = join(import.meta.dir, "..", "..")
const TARGET_VERSION = targetVersion()
const MODEL = "claude-sonnet-4-6"
const SANITIZED_MODEL = MODEL.replace(/[^a-zA-Z0-9]/g, "_")

const tempDirs: string[] = []
const stubs: ClaudeApiStub[] = []

afterEach(() => {
  for (const stub of stubs.splice(0)) {
    stub.stop()
  }
  for (const dir of tempDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true })
  }
})

function makeTempDir(prefix: string): string {
  const dir = mkdtempSync(join(tmpdir(), prefix))
  tempDirs.push(dir)
  return dir
}

async function startTrackedStub(): Promise<ClaudeApiStub> {
  const stub = await startClaudeApiStub()
  stubs.push(stub)
  return stub
}

async function runHarness(bundle: string, globalStub: ClaudeApiStub, perModelStub: ClaudeApiStub): Promise<void> {
  const proc = Bun.spawn({
    cmd: [process.execPath, bundle],
    env: {
      ...process.env,
      ANTHROPIC_API_KEY: "global-api-key",
      ANTHROPIC_AUTH_TOKEN: "global-auth-token",
      ANTHROPIC_BASE_URL: globalStub.baseUrl,
      [`ANTHROPIC_MODEL_BASE_URL_${SANITIZED_MODEL}`]: perModelStub.baseUrl,
      [`ANTHROPIC_MODEL_API_KEY_${SANITIZED_MODEL}`]: "per-model-api-key",
      [`ANTHROPIC_MODEL_AUTH_TOKEN_${SANITIZED_MODEL}`]: "per-model-auth-token",
      CLAUDE_STUB_HARNESS_MODEL: MODEL,
      CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
    },
    stdout: "pipe",
    stderr: "pipe",
  })

  const [stdout, stderr, exitCode] = await Promise.all([
    proc.stdout ? new Response(proc.stdout).text() : Promise.resolve(""),
    proc.stderr ? new Response(proc.stderr).text() : Promise.resolve(""),
    proc.exited,
  ])

  expect(stderr).toBe("")
  expect(stdout).toContain("ok")
  expect(exitCode).toBe(0)
}

function requestKey(request: ClaudeApiRequest): string {
  return `${request.path}${request.query}`
}

test("patched per-model endpoint routes create and count_tokens requests to model-local auth", async () => {
  const dir = makeTempDir("patched-cc-per-model-runtime-")
  const bundle = await renderRunnableBundle({
    root: ROOT,
    version: TARGET_VERSION,
    outDir: join(dir, "rendered"),
    patchFiles: ["per-model-endpoint.toml"],
    platforms: "host",
  })
  const harness = injectPerModelEndpointHarness(bundle, hostGraphPlatform())

  const globalStub = await startTrackedStub()
  const perModelStub = await startTrackedStub()

  await runHarness(harness, globalStub, perModelStub)

  expect(globalStub.requests).toHaveLength(0)
  expect(perModelStub.requests.map(requestKey).sort()).toEqual(
    [
      "/v1/messages",
      "/v1/messages?beta=true",
      "/v1/messages/count_tokens",
      "/v1/messages/count_tokens?beta=true",
    ].sort(),
  )

  for (const request of perModelStub.requests) {
    expect(request.jsonBody).toMatchObject({ model: MODEL })
    expect({ request: requestKey(request), value: request.headers["x-api-key"] }).toEqual({
      request: requestKey(request),
      value: "per-model-api-key",
    })
    expect({ request: requestKey(request), value: request.headers.authorization }).toEqual({
      request: requestKey(request),
      value: "Bearer per-model-auth-token",
    })
  }

  const betaRequests = perModelStub.requests.filter((request) => request.query === "?beta=true")
  expect(betaRequests).toHaveLength(2)
  for (const request of betaRequests) {
    expect(request.headers["anthropic-beta"]).toContain("token-counting-2024-11-01")
  }
}, 60_000)
