import { afterAll, beforeAll, expect, test } from "bun:test"
import {
  chmodSync,
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { createConnection } from "node:net"
import { userInfo } from "node:os"
import { join, resolve } from "node:path"
import { directory, stock as stockPath } from "../../patch/aot-linux"
import { startClaudeApiStub } from "../helpers/claude-api-stub"
import { checkNative, debuggerArgs } from "./native-observer"
import { whex } from "./target-symbols"

const root = resolve(import.meta.dir, "../../..")
const suite = mkdtempSync(resolve(root, "staging/aot-workers-"))
// Keep Unix domain socket paths well below Linux's 108-byte sun_path limit.
const sockSuite = mkdtempSync("/tmp/aot-ws-")
const stock = resolve(suite, "claude")
const patched = resolve(root, directory, "claude")
const username = userInfo().username

type JsonRecord = Record<string, unknown>

beforeAll(async () => {
  copyFileSync(resolve(root, stockPath), stock)
  const hash = new Bun.CryptoHasher("sha256")
  for await (const chunk of Bun.file(stock).stream()) hash.update(chunk)
  expect(hash.digest("hex")).toBe("b4867406bbf4053e627d466a46dde08b509962e4f0cd240deefc08ed440617d5")
  chmodSync(stock, 0o700)
})

afterAll(() => {
  rmSync(suite, { recursive: true, force: true })
  rmSync(sockSuite, { recursive: true, force: true })
  try {
    for (const file of readdirSync("/tmp")) {
      if (file.startsWith("aot-refine-") || file.startsWith("aot-worker-probe-")) {
        rmSync(join("/tmp", file), { recursive: true, force: true })
      }
    }
  } catch {}
})

function baseEnv(home: string, collectorOrigin: string, proxyOrigin: string, extra: Record<string, string> = {}) {
  const tmp = resolve(home, "tmp")
  mkdirSync(tmp, { recursive: true })
  return {
    HOME: home,
    TMPDIR: tmp,
    PATH: process.env.PATH ?? "/usr/bin:/bin",
    SHELL: "/bin/bash",
    USER: username,
    DISABLE_AUTOUPDATER: "1",
    ANTHROPIC_API_KEY: "sk-ant-local-dummy",
    ANTHROPIC_BASE_URL: collectorOrigin,
    HTTP_PROXY: proxyOrigin,
    HTTPS_PROXY: proxyOrigin,
    NO_PROXY: "127.0.0.1,localhost",
    CLAUDE_CODE_ENABLE_TELEMETRY: "1",
    OTEL_LOGS_EXPORTER: "otlp",
    OTEL_METRICS_EXPORTER: "otlp",
    OTEL_EXPORTER_OTLP_PROTOCOL: "http/json",
    OTEL_EXPORTER_OTLP_ENDPOINT: collectorOrigin,
    OTEL_LOG_USER_PROMPTS: "1",
    OTEL_LOG_TOOL_DETAILS: "1",
    OTEL_LOG_TOOL_CONTENT: "1",
    OTEL_LOG_RAW_API_BODIES: "1",
    ...extra,
  }
}

async function waitForInferiorPid(gdbPid: number): Promise<number> {
  const deadline = Date.now() + 8000
  while (Date.now() < deadline) {
    try {
      const txt = readFileSync(`/proc/${gdbPid}/task/${gdbPid}/children`, "utf8").trim()
      if (/^[1-9]\d+$/.test(txt)) return Number(txt)
    } catch {}
    await Bun.sleep(30)
  }
  throw new Error(`Timed out waiting for GDB inferior child of ${gdbPid}`)
}

async function waitForSocketEntry(dir: string, name: string): Promise<void> {
  const deadline = Date.now() + 8000
  while (Date.now() < deadline) {
    try {
      if (readdirSync(dir).includes(name)) return
    } catch {}
    await Bun.sleep(30)
  }
  throw new Error(`Timed out waiting for Unix socket ${join(dir, name)}`)
}

function frame4LE(payload: unknown): Buffer {
  const body = Buffer.from(JSON.stringify(payload), "utf8")
  const header = Buffer.alloc(4)
  header.writeUInt32LE(body.length, 0)
  return Buffer.concat([header, body])
}

function parse4LEFrames(buffer: Buffer): { frames: JsonRecord[]; rest: Buffer } {
  const frames: JsonRecord[] = []
  let offset = 0
  while (offset + 4 <= buffer.length) {
    const length = buffer.readUInt32LE(offset)
    if (offset + 4 + length > buffer.length) break
    frames.push(JSON.parse(buffer.toString("utf8", offset + 4, offset + 4 + length)) as JsonRecord)
    offset += 4 + length
  }
  return { frames, rest: Buffer.from(buffer.subarray(offset)) }
}

function framePty(kind: 0 | 1, data: Buffer | string): Buffer {
  const body = typeof data === "string" ? Buffer.from(data, "utf8") : data
  const header = Buffer.alloc(5)
  header.writeUInt32BE(body.length, 0)
  header.writeUInt8(kind, 4)
  return Buffer.concat([header, body])
}

function checkPreAnalyticsFastPath(home: string, isStock: boolean, run: string, exit: number, hitsProfiler: boolean) {
  const path = resolve(home, "native.log")
  const log = readFileSync(path, "utf8")
  renameSync(path, resolve(home, `native-${run}.log`))
  const events = log.split("\n").filter((line) => line.startsWith("AOT "))
  const expected = ["AOT live"]
  if (isStock && hitsProfiler) expected.push(`AOT argument ${whex("profiler_startup_builder")}`)
  // Only the unknown standalone option enters the feature helper before exiting.
  if (isStock && run === "standalone-session-tunnel") {
    expected.push(
      "AOT feature-builder",
      "AOT wrapper-body",
      "AOT pending-allocation",
      "AOT early-queue",
      "AOT pending-push",
      `AOT append ${whex("analytics_sync_queue_caller")} 0 1`,
      "AOT pending-length 0 1",
    )
  }
  expected.push(`AOT exit ${exit}`)
  expect(events, run).toEqual(expected)
}

function assertZeroSpool(home: string, out: string, err: string) {
  expect(out + err).not.toContain("Event dropped")
  expect([...new Bun.Glob(".claude/telemetry/**").scanSync({ cwd: home, dot: true })]).toEqual([])
}

test("daemon-worker active heartbeat tick, SIGTERM exit, and remoteControl feature gate", async () => {
  const requests: string[] = []
  const proxy = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch(req) {
      requests.push(req.url)
      return new Response(null, { status: 403 })
    },
  })
  try {
    for (const binary of [stock, patched]) {
      const isStock = binary === stock
      const hbHome = mkdtempSync(resolve(suite, "hb-"))
      requests.length = 0

      const hbChild = Bun.spawn([...debuggerArgs(), binary, "--daemon-worker", "heartbeat"], {
        cwd: hbHome,
        stdin: new TextEncoder().encode('{"config":{"intervalSeconds":1}}\n'),
        stdout: "pipe",
        stderr: "pipe",
        timeout: 15000,
        killSignal: "SIGKILL",
        env: baseEnv(hbHome, proxy.url.origin, proxy.url.origin),
      })
      const hbErrPromise = new Response(hbChild.stderr).text()
      let hbOut = ""
      let terminated = false
      for await (const chunk of hbChild.stdout) {
        hbOut += Buffer.from(chunk).toString("utf8")
        if (!terminated && hbOut.includes("heartbeat worker started (interval=1s)\nheartbeat\n")) {
          const inferiorPid = await waitForInferiorPid(hbChild.pid)
          process.kill(inferiorPid, "SIGTERM")
          terminated = true
        }
      }
      const [hbErr, hbExit] = await Promise.all([hbErrPromise, hbChild.exited])
      expect(hbExit, hbErr).toBe(0)
      expect(terminated).toBe(true)
      expect(hbOut).toContain("heartbeat worker started (interval=1s)\nheartbeat\n")
      checkNative(hbHome, isStock, "worker", 0, ["settings-builder", "feature-builder", "pending-push"])
      if (!isStock) {
        expect(requests).toEqual([])
        assertZeroSpool(hbHome, hbOut, hbErr)
      }

      // With cached tengu_radiant_heron=true, stock passes the gate and reaches OAuth login check (exit 1),
      // while patched suppresses cached GrowthBook features and fails closed at the worker gate (exit 78).
      const rcHome = mkdtempSync(resolve(suite, "rc-worker-"))
      writeFileSync(
        resolve(rcHome, ".claude.json"),
        JSON.stringify({ cachedGrowthBookFeatures: { tengu_radiant_heron: true } }),
      )
      requests.length = 0

      const rcChild = Bun.spawn([...debuggerArgs(), binary, "--daemon-worker", "remoteControl"], {
        cwd: rcHome,
        stdin: new TextEncoder().encode(`${JSON.stringify({ config: { dir: rcHome } })}\n`),
        stdout: "pipe",
        stderr: "pipe",
        timeout: 15000,
        killSignal: "SIGKILL",
        env: baseEnv(rcHome, proxy.url.origin, proxy.url.origin),
      })
      const [rcOut, rcErr, rcExit] = await Promise.all([
        new Response(rcChild.stdout).text(),
        new Response(rcChild.stderr).text(),
        rcChild.exited,
      ])
      if (isStock) {
        expect(rcExit, rcErr).toBe(1)
        expect(rcOut + rcErr).toContain("You must be logged in to use Remote Control.")
        checkNative(rcHome, true, "worker", 1, ["settings-builder", "feature-builder", "pending-push"])
      } else {
        expect(rcExit, rcErr).toBe(78)
        expect(rcOut + rcErr).toContain("worker kind 'remoteControl' is not available")
        checkNative(rcHome, false, "worker", 78, [])
        expect(requests).toEqual([])
        assertZeroSpool(rcHome, rcOut, rcErr)
      }
    }
  } finally {
    proxy.stop(true)
  }
}, 45000)

test("bg-spare and preload spare claim handshakes and post-claim model turns", async () => {
  const stub = await startClaudeApiStub({ text: "AOT_SPARE_TURN_OK" })
  const collectorReqs: string[] = []
  const collector = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    async fetch(req) {
      collectorReqs.push(`${req.method} ${new URL(req.url).pathname}`)
      await req.arrayBuffer()
      return Response.json({})
    },
  })
  const proxyReqs: string[] = []
  const proxy = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch(req) {
      proxyReqs.push(req.url)
      return new Response(null, { status: 403 })
    },
  })

  try {
    for (const mode of ["bg-spare", "preload"] as const) {
      for (const binary of [stock, patched]) {
        const isStock = binary === stock
        const home = mkdtempSync(resolve(suite, `${mode}-`))
        const sockDir = mkdtempSync(join(sockSuite, "sp-"))
        const sockName = mode === "bg-spare" ? "claim.sock" : "preload.sock"
        const sockPath = join(sockDir, sockName)
        collectorReqs.length = 0
        proxyReqs.length = 0

        const env = baseEnv(home, collector.url.origin, proxy.url.origin, {
          ANTHROPIC_BASE_URL: stub.baseUrl,
          ...(mode === "bg-spare"
            ? { CLAUDE_BG_CLAIM_AUTH: "spare-secret-token" }
            : { CCR_SPAWN_TIMESTAMP_MS: String(Date.now() - 20) }),
        })
        const child = Bun.spawn([...debuggerArgs(), binary, `--${mode}`, sockPath], {
          cwd: home,
          stdin: "ignore",
          stdout: "pipe",
          stderr: "pipe",
          timeout: 25000,
          killSignal: "SIGKILL",
          env,
        })
        const outPromise = new Response(child.stdout).text()
        const errPromise = new Response(child.stderr).text()

        await waitForSocketEntry(sockDir, sockName)
        if (mode === "preload") {
          await waitForSocketEntry(sockDir, `${sockName}.pid`)
          const inferiorPid = await waitForInferiorPid(child.pid)
          expect(readFileSync(`${sockPath}.pid`, "utf8").trim()).toBe(String(inferiorPid))
        } else {
          // Unauthenticated claim must be rejected while keeping the spare listener alive.
          await new Promise<void>((res, rej) => {
            const bad = createConnection(sockPath)
            bad.on("error", () => res())
            bad.on("close", () => res())
            bad.on("connect", () => {
              bad.write(
                `${JSON.stringify({
                  cwd: home,
                  env: {},
                  argv: ["claude", "--version"],
                  auth: "wrong-token",
                })}\n`,
              )
            })
            setTimeout(() => rej(new Error("unauthenticated bg-spare claim did not close")), 4000)
          })
        }

        const sessionId =
          mode === "bg-spare" ? "11111111-2222-4333-8444-555555555555" : "22222222-3333-4444-8555-666666666666"
        await new Promise<void>((res, rej) => {
          const client = createConnection(sockPath)
          client.on("error", rej)
          client.on("connect", () => {
            client.end(
              `${JSON.stringify({
                cwd: home,
                sessionId,
                ...(mode === "bg-spare" ? { auth: "spare-secret-token" } : {}),
                // Include an invalid env key so stock exercises tengu_bg_claim_env_dropped (fn#212583).
                env: { ...env, "BAD=NAME": "dropped-by-claim-filter" },
                argv: ["claude", "-p", "--output-format", "json", `${mode} claimed prompt`],
              })}\n`,
            )
            res()
          })
        })

        const [out, err, exit] = await Promise.all([outPromise, errPromise, child.exited])
        expect(exit, err).toBe(0)
        const parsed = JSON.parse(out) as JsonRecord
        expect(parsed.result).toBe("AOT_SPARE_TURN_OK")
        expect(parsed.session_id).toBe(sessionId)

        checkNative(home, isStock, mode, 0, ["settings-builder", "pending-allocation", "early-queue", "pending-push"])
        const spool = [...new Bun.Glob(".claude/telemetry/**").scanSync({ cwd: home, dot: true })]
        if (isStock) {
          expect(collectorReqs.length).toBeGreaterThan(0)
          expect(spool.length).toBeGreaterThan(0)
        } else {
          expect(collectorReqs).toEqual([])
          expect(proxyReqs).toEqual([])
          assertZeroSpool(home, out, err)
        }
      }
    }
  } finally {
    stub.stop()
    collector.stop(true)
    proxy.stop(true)
  }
}, 75000)

test("bg-pty-host live Unix-socket attach, control framing, resize, and bidirectional PTY I/O", async () => {
  const requests: string[] = []
  const proxy = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch(req) {
      requests.push(req.url)
      return new Response(null, { status: 403 })
    },
  })

  try {
    for (const binary of [stock, patched]) {
      const isStock = binary === stock
      const home = mkdtempSync(resolve(suite, "pty-host-"))
      const sockDir = mkdtempSync(join(sockSuite, "pty-"))
      const sockPath = join(sockDir, "pty.sock")
      requests.length = 0

      const child = Bun.spawn(
        [
          ...debuggerArgs(),
          binary,
          "--bg-pty-host",
          sockPath,
          "80",
          "24",
          "--",
          "/bin/sh",
          "-c",
          'IFS= read -r line && printf "ECHO:%s\\n" "$line"',
        ],
        {
          cwd: home,
          stdin: "ignore",
          stdout: "pipe",
          stderr: "pipe",
          timeout: 15000,
          killSignal: "SIGKILL",
          env: baseEnv(home, proxy.url.origin, proxy.url.origin),
        },
      )
      const outPromise = new Response(child.stdout).text()
      const errPromise = new Response(child.stderr).text()

      await waitForSocketEntry(sockDir, "pty.sock")
      const controlMsgs: JsonRecord[] = []
      let ptyOutput = ""

      await new Promise<void>((res, rej) => {
        const client = createConnection(sockPath)
        let rx: Buffer = Buffer.alloc(0)
        let sentInput = false
        client.on("error", rej)
        client.on("close", () => res())
        client.on("data", (chunk) => {
          rx = Buffer.concat([rx, Buffer.from(chunk)])
          while (rx.length >= 5) {
            const len = rx.readUInt32BE(0)
            const kind = rx.readUInt8(4)
            if (rx.length < 5 + len) break
            const body = rx.subarray(5, 5 + len)
            rx = Buffer.from(rx.subarray(5 + len))
            if (kind === 1) {
              const ctrl = JSON.parse(body.toString("utf8")) as JsonRecord
              controlMsgs.push(ctrl)
              if (ctrl.t === "ping") {
                client.write(framePty(1, JSON.stringify({ t: "pong" })))
              }
              if (ctrl.t === "live" && !sentInput) {
                sentInput = true
                client.write(framePty(1, JSON.stringify({ t: "resize", cols: 100, rows: 30 })))
                client.write(framePty(0, "hello_pty_attach\n"))
              }
              if (ctrl.t === "exit") {
                client.end()
              }
            } else {
              ptyOutput += body.toString("utf8")
            }
          }
        })
      })

      const [out, err, exit] = await Promise.all([outPromise, errPromise, child.exited])
      expect(exit, err).toBe(0)
      expect(controlMsgs.some((m) => m.t === "hello" && m.version === "2.1.358")).toBe(true)
      expect(controlMsgs.some((m) => m.t === "live")).toBe(true)
      expect(controlMsgs.some((m) => m.t === "exit" && m.code === 0)).toBe(true)
      expect(ptyOutput).toContain("ECHO:hello_pty_attach")

      checkNative(home, isStock, "worker", 0, ["settings-builder", "pending-push"])
      if (!isStock) {
        expect(requests).toEqual([])
        assertZeroSpool(home, out, err)
      }
    }
  } finally {
    proxy.stop(true)
  }
}, 40000)

test("chrome-native-host extension traffic, MCP Unix-socket bridge, and client reconnect", async () => {
  const requests: string[] = []
  const proxy = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch(req) {
      requests.push(req.url)
      return new Response(null, { status: 403 })
    },
  })
  const socketDir = `/tmp/claude-mcp-browser-bridge-${username}`

  try {
    for (const binary of [stock, patched]) {
      const isStock = binary === stock
      const home = mkdtempSync(resolve(suite, "cnh-"))
      requests.length = 0

      const child = Bun.spawn([...debuggerArgs(), binary, "--chrome-native-host"], {
        cwd: home,
        stdin: "pipe",
        stdout: "pipe",
        stderr: "pipe",
        timeout: 15000,
        killSignal: "SIGKILL",
        env: baseEnv(home, proxy.url.origin, proxy.url.origin),
      })
      const inferiorPid = await waitForInferiorPid(child.pid)
      const sockName = `${inferiorPid}.sock`
      const sockPath = join(socketDir, sockName)

      const chromeFrames: JsonRecord[] = []
      let stdoutCarry: Buffer = Buffer.alloc(0)
      const stdoutTask = (async () => {
        for await (const chunk of child.stdout) {
          stdoutCarry = Buffer.concat([stdoutCarry, Buffer.from(chunk)])
          const parsed = parse4LEFrames(stdoutCarry)
          stdoutCarry = parsed.rest
          chromeFrames.push(...parsed.frames)
        }
      })()
      const stderrTask = new Response(child.stderr).text()

      try {
        await waitForSocketEntry(socketDir, sockName)
        child.stdin.write(frame4LE({ type: "ping" }))
        child.stdin.write(frame4LE({ type: "get_status" }))

        const mcpFrames: JsonRecord[] = []
        await new Promise<void>((res, rej) => {
          const c1 = createConnection(sockPath)
          let carry: Buffer = Buffer.alloc(0)
          c1.on("error", rej)
          c1.on("connect", () => {
            c1.write(
              frame4LE({
                method: "execute_tool",
                params: { tool: "tabs_context_mcp", args: {}, client_id: "client-1" },
              }),
            )
          })
          c1.on("data", (chunk) => {
            carry = Buffer.concat([carry, Buffer.from(chunk)])
            const parsed = parse4LEFrames(carry)
            carry = parsed.rest
            mcpFrames.push(...parsed.frames)
            if (mcpFrames.length >= 2) {
              c1.end()
              res()
            }
          })
          ;(async () => {
            const deadline = Date.now() + 5000
            while (Date.now() < deadline) {
              if (chromeFrames.some((m) => m.type === "tool_request")) {
                child.stdin.write(
                  frame4LE({
                    type: "tool_response",
                    result: { content: [{ type: "text", text: "mock_extension_tab" }] },
                  }),
                )
                child.stdin.write(
                  frame4LE({
                    type: "notification",
                    method: "notifications/tab_updated",
                    params: { tabId: 42 },
                  }),
                )
                return
              }
              await Bun.sleep(25)
            }
            c1.destroy(new Error("Timed out waiting for chrome-native-host tool_request"))
          })()
        })

        const disconnectDeadline = Date.now() + 3000
        while (Date.now() < disconnectDeadline && !chromeFrames.some((m) => m.type === "mcp_disconnected")) {
          await Bun.sleep(25)
        }

        await new Promise<void>((res, rej) => {
          const c2 = createConnection(sockPath)
          c2.on("error", rej)
          c2.on("connect", async () => {
            const reconnectDeadline = Date.now() + 3000
            while (
              Date.now() < reconnectDeadline &&
              chromeFrames.filter((m) => m.type === "mcp_connected").length < 2
            ) {
              await Bun.sleep(25)
            }
            c2.end()
            res()
          })
        })

        child.stdin.end()
        await stdoutTask
        const [err, exit] = await Promise.all([stderrTask, child.exited])
        expect(exit, err).toBe(0)
        expect(chromeFrames.some((m) => m.type === "pong")).toBe(true)
        expect(chromeFrames.some((m) => m.type === "status_response" && m.native_host_version === "1.0.0")).toBe(true)
        expect(chromeFrames.some((m) => m.type === "tool_request")).toBe(true)
        expect(chromeFrames.filter((m) => m.type === "mcp_connected").length).toBe(2)
        expect(chromeFrames.some((m) => m.type === "mcp_disconnected")).toBe(true)
        expect(JSON.stringify(mcpFrames)).toContain("mock_extension_tab")
        expect(JSON.stringify(mcpFrames)).toContain("notifications/tab_updated")

        checkNative(home, isStock, "worker", 0, ["feature-builder", "pending-push"])
        if (!isStock) {
          expect(requests).toEqual([])
          assertZeroSpool(home, "", err)
        }
      } finally {
        rmSync(sockPath, { force: true })
      }
    }
  } finally {
    proxy.stop(true)
  }
}, 45000)

test("claude-in-chrome-mcp post-initialize tools/list, tools/call dispatch, and EOF shutdown", async () => {
  const requests: string[] = []
  const proxy = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch(req) {
      requests.push(req.url)
      return new Response(null, { status: 403 })
    },
  })

  try {
    for (const binary of [stock, patched]) {
      const isStock = binary === stock
      const home = mkdtempSync(resolve(suite, "cic-mcp-"))
      requests.length = 0

      const child = Bun.spawn([...debuggerArgs(), binary, "--claude-in-chrome-mcp"], {
        cwd: home,
        stdin: "pipe",
        stdout: "pipe",
        stderr: "pipe",
        timeout: 25000,
        killSignal: "SIGKILL",
        env: baseEnv(home, proxy.url.origin, proxy.url.origin),
      })

      const responses: JsonRecord[] = []
      let carry = ""
      const stdoutTask = (async () => {
        for await (const chunk of child.stdout) {
          carry += Buffer.from(chunk).toString("utf8")
          const parts = carry.split("\n")
          carry = parts.pop() ?? ""
          for (const line of parts) {
            if (line.trim()) responses.push(JSON.parse(line) as JsonRecord)
          }
        }
      })()
      const stderrTask = new Response(child.stderr).text()

      const waitForResponseCount = async (count: number) => {
        const deadline = Date.now() + 15000
        while (Date.now() < deadline) {
          if (responses.length >= count) return
          await Bun.sleep(25)
        }
        throw new Error(`Timed out waiting for ${count} JSON-RPC responses (got ${responses.length})`)
      }

      child.stdin.write(
        `${JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "initialize",
          params: { protocolVersion: "2025-03-26", capabilities: {}, clientInfo: { name: "local", version: "1" } },
        })}\n`,
      )
      await waitForResponseCount(1)

      child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" })}\n`)
      child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} })}\n`)
      await waitForResponseCount(2)

      child.stdin.write(
        `${JSON.stringify({
          jsonrpc: "2.0",
          id: 3,
          method: "tools/call",
          params: { name: "tabs_context_mcp", arguments: {} },
        })}\n`,
      )
      await waitForResponseCount(3)

      child.stdin.end()
      await stdoutTask
      const [err, exit] = await Promise.all([stderrTask, child.exited])
      expect(exit, err).toBe(0)
      expect(JSON.stringify(responses[1])).toContain("tabs_context_mcp")
      expect(JSON.stringify(responses[2])).toContain("Browser extension is not connected")

      checkNative(home, isStock, "worker", 0, ["settings-builder", "feature-builder", "dispatch"])
      if (!isStock) {
        expect(requests).toEqual([])
        assertZeroSpool(home, "", err)
      }
    }
  } finally {
    proxy.stop(true)
  }
}, 55000)

test("mcp serve --session-tunnel, --attach-serve headless gate, storageV5 hover-rest, and cli fast-paths", async () => {
  const stub = await startClaudeApiStub({ text: "AOT_HOVER_REST_OK" })
  const collectorReqs: string[] = []
  const collector = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    async fetch(req) {
      collectorReqs.push(`${req.method} ${new URL(req.url).pathname}`)
      await req.arrayBuffer()
      return Response.json({})
    },
  })
  const proxyReqs: string[] = []
  const proxy = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch(req) {
      proxyReqs.push(req.url)
      return new Response(null, { status: 403 })
    },
  })

  try {
    for (const binary of [stock, patched]) {
      const isStock = binary === stock

      // 1. CLAUDE_CODE_REMOTE=1 claude mcp serve ... --session-tunnel (exercises prctl non-dumpable + OTel batch setup)
      const stHome = mkdtempSync(resolve(suite, "session-tunnel-"))
      collectorReqs.length = 0
      proxyReqs.length = 0
      const stChild = Bun.spawn(
        [
          ...debuggerArgs(),
          binary,
          "mcp",
          "serve",
          "--transport",
          "http",
          "--port",
          "0",
          "--result-format",
          "rendered",
          "--session-tunnel",
        ],
        {
          cwd: stHome,
          stdin: "ignore",
          stdout: "pipe",
          stderr: "pipe",
          timeout: 15000,
          killSignal: "SIGKILL",
          env: baseEnv(stHome, collector.url.origin, proxy.url.origin, { CLAUDE_CODE_REMOTE: "1" }),
        },
      )
      const [stOut, stErr, stExit] = await Promise.all([
        new Response(stChild.stdout).text(),
        new Response(stChild.stderr).text(),
        stChild.exited,
      ])
      expect(stExit, stErr).toBe(78)
      expect(stOut + stErr).toContain("--session-tunnel needs --transport http and --port 28471")
      checkNative(stHome, isStock, "session-tunnel", 78, [
        "settings-builder",
        "feature-builder",
        "pending-push",
        "dispatch",
      ])
      if (!isStock) {
        expect(collectorReqs).toEqual([])
        expect(proxyReqs).toEqual([])
        assertZeroSpool(stHome, stOut, stErr)
      }

      // 2. --attach-serve serve-only headless launch gate
      const asHome = mkdtempSync(resolve(suite, "attach-serve-"))
      collectorReqs.length = 0
      proxyReqs.length = 0
      const asChild = Bun.spawn(
        [
          ...debuggerArgs(),
          binary,
          "--print",
          "--input-format",
          "stream-json",
          "--output-format",
          "stream-json",
          "--attach-serve",
          "cse_011111111111111111111111",
        ],
        {
          cwd: asHome,
          stdin: new TextEncoder().encode(""),
          stdout: "pipe",
          stderr: "pipe",
          timeout: 15000,
          killSignal: "SIGKILL",
          env: baseEnv(asHome, collector.url.origin, proxy.url.origin),
        },
      )
      const [asOut, asErr, asExit] = await Promise.all([
        new Response(asChild.stdout).text(),
        new Response(asChild.stderr).text(),
        asChild.exited,
      ])
      expect(asExit, asErr).toBe(1)
      expect(asOut + asErr).toContain("--attach-serve requires the serve-only headless launch")
      checkNative(asHome, isStock, "attach-serve", 1, [
        "feature-builder",
        "settings-builder",
        "pending-push",
        "dispatch",
      ])
      if (!isStock) {
        expect(collectorReqs).toEqual([])
        expect(proxyReqs).toEqual([])
        assertZeroSpool(asHome, asOut, asErr)
      }

      // 3. Alternate storageV5 / CLAUDE_CODE_HOVER_REST=1 print turn
      const hrHome = mkdtempSync(resolve(suite, "hover-rest-"))
      writeFileSync(
        resolve(hrHome, ".claude.json"),
        JSON.stringify({ cachedGrowthBookFeatures: { tengu_hover_rest: true } }),
      )
      collectorReqs.length = 0
      proxyReqs.length = 0
      const hrChild = Bun.spawn([...debuggerArgs(), binary, "-p", "--output-format", "json", "hover rest turn"], {
        cwd: hrHome,
        stdin: "ignore",
        stdout: "pipe",
        stderr: "pipe",
        timeout: 20000,
        killSignal: "SIGKILL",
        env: baseEnv(hrHome, collector.url.origin, proxy.url.origin, {
          ANTHROPIC_BASE_URL: stub.baseUrl,
          CLAUDE_CODE_HOVER_REST: "1",
        }),
      })
      const [hrOut, hrErr, hrExit] = await Promise.all([
        new Response(hrChild.stdout).text(),
        new Response(hrChild.stderr).text(),
        hrChild.exited,
      ])
      expect(hrExit, hrErr).toBe(0)
      expect((JSON.parse(hrOut) as JsonRecord).result).toBe("AOT_HOVER_REST_OK")
      checkNative(hrHome, isStock, "hover-rest", 0, ["settings-builder", "pending-push"])
      if (isStock) {
        expect(collectorReqs.length).toBeGreaterThan(0)
      } else {
        expect(collectorReqs).toEqual([])
        expect(proxyReqs).toEqual([])
        assertZeroSpool(hrHome, hrOut, hrErr)
      }

      // 4. Queue-hitting local subcommands (--rc-folder-check, daemon status, remote-control)
      for (const sub of [
        { name: "rc-folder-check", args: ["--rc-folder-check", hrHome], exit: 0, text: "refusal" },
        { name: "daemon-status", args: ["daemon", "status"], exit: 1, text: "not running" },
        { name: "remote-control", args: ["remote-control"], exit: 1, text: "Remote Control" },
      ] as const) {
        const subHome = mkdtempSync(resolve(suite, `${sub.name}-`))
        collectorReqs.length = 0
        proxyReqs.length = 0
        const subChild = Bun.spawn([...debuggerArgs(), binary, ...sub.args], {
          cwd: subHome,
          stdin: "ignore",
          stdout: "pipe",
          stderr: "pipe",
          timeout: 15000,
          killSignal: "SIGKILL",
          env: baseEnv(subHome, collector.url.origin, proxy.url.origin),
        })
        const [subOut, subErr, subExit] = await Promise.all([
          new Response(subChild.stdout).text(),
          new Response(subChild.stderr).text(),
          subChild.exited,
        ])
        expect(subExit, subErr).toBe(sub.exit)
        expect(subOut + subErr).toContain(sub.text)
        checkNative(subHome, isStock, "worker", sub.exit, ["settings-builder", "pending-push"])
        if (!isStock) {
          expect(collectorReqs).toEqual([])
          expect(proxyReqs).toEqual([])
          assertZeroSpool(subHome, subOut, subErr)
        }
      }

      // 5. Pre-analytics cli.tsx fast-paths (and standalone --session-tunnel negative control)
      for (const fast of [
        { name: "settings-schema", args: ["--settings-schema"], stdin: "", exit: 0, text: '"$schema"', prof: true },
        {
          name: "check-settings-text",
          args: ["--check-settings-text"],
          stdin: "{}",
          exit: 0,
          text: '"loads":true',
          prof: true,
        },
        {
          name: "check-against-schema",
          args: ["--check-against-schema"],
          stdin: JSON.stringify({
            schema: { type: "object", properties: { ok: { type: "boolean" } }, required: ["ok"] },
            value: { ok: true },
          }),
          exit: 0,
          text: "{}",
          prof: true,
        },
        {
          name: "eval-mock-server",
          args: ["--eval-mock-server"],
          stdin: "",
          exit: 1,
          text: "--eval-mock-server",
          prof: true,
        },
        { name: "gh-standin", args: ["--gh-standin"], stdin: "", exit: 1, text: "gh:", prof: false },
        {
          name: "standalone-session-tunnel",
          args: ["--session-tunnel"],
          stdin: "",
          exit: 1,
          text: "unknown option '--session-tunnel'",
          prof: true,
        },
      ] as const) {
        const fastHome = mkdtempSync(resolve(suite, `${fast.name}-`))
        collectorReqs.length = 0
        proxyReqs.length = 0
        const fastChild = Bun.spawn([...debuggerArgs(), binary, ...fast.args], {
          cwd: fastHome,
          stdin: fast.stdin ? new TextEncoder().encode(fast.stdin) : "ignore",
          stdout: "pipe",
          stderr: "pipe",
          timeout: 30000,
          killSignal: "SIGKILL",
          env: baseEnv(fastHome, collector.url.origin, proxy.url.origin),
        })
        const [fastOut, fastErr, fastExit] = await Promise.all([
          new Response(fastChild.stdout).text(),
          new Response(fastChild.stderr).text(),
          fastChild.exited,
        ])
        expect(fastExit, fastErr).toBe(fast.exit)
        expect(fastOut + fastErr).toContain(fast.text)
        checkPreAnalyticsFastPath(fastHome, isStock, fast.name, fast.exit, fast.prof)
        if (!isStock) {
          expect(collectorReqs).toEqual([])
          expect(proxyReqs).toEqual([])
          assertZeroSpool(fastHome, fastOut, fastErr)
        }
      }
    }
  } finally {
    stub.stop()
    collector.stop(true)
    proxy.stop(true)
  }
}, 90000)
