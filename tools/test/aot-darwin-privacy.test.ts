import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import {
  chmodSync,
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { resolve } from "node:path"
import { Terminal } from "@xterm/headless"
import { buildPatchedBlob } from "../patch/aot/blob"
import { sha256 } from "../patch/aot/bytes"
import { macho64Arm64Backend } from "../patch/aot/macho"
import { selectTargetEdits } from "../patch/aot/target"
import {
  directory as darwinDirectory,
  inputHash as darwinInputHash,
  stock as darwinStock,
  target as darwinTarget,
} from "../patch/aot-darwin"
import { startClaudeApiStub } from "./helpers/claude-api-stub"
import { EventConditions } from "./helpers/event-conditions"
import { submitPtyText } from "./helpers/pty-input"
import { conversationText, hasToolResult, respond } from "./helpers/workflow-history-stub"

const root = resolve(import.meta.dir, "../..")
const stockFullPath = resolve(root, darwinStock)
const canRunDarwinRuntime = process.platform === "darwin" && process.arch === "arm64" && existsSync(stockFullPath)

const STRING_TABLE_EDIT_RE = /^ask_user_question_unlimited\..*_(length|text)$/

describe("Darwin arm64 AOT privacy lockfile invariants", () => {
  test("encodes all 15 privacy, functional, and Keychain edit groups with 4-byte aligned AArch64 code patches", () => {
    expect(darwinTarget.editGroups.map((g) => g.id)).toEqual([
      "header",
      "tier2-chokepoints",
      "tier1-producers",
      "native-interrupt",
      "native-prompt-privacy",
      "native-tools-policy",
      "native-picker-effort",
      "statusline-footer-control",
      "native-agent-history",
      "thinking-display",
      "tier1-otel-metrics-spans",
      "tier1-profilers",
      "tier1-trace-propagation",
      "tier1-exporters-spool-error",
      "explicit-macos-keychain",
    ])
    const fullEdits = selectTargetEdits(darwinTarget, false)
    expect(fullEdits).toHaveLength(250)

    for (const group of darwinTarget.editGroups) {
      if (group.id === "header") {
        expect(group.applyInProbe).toBe(true)
        continue
      }
      expect(group.applyInProbe).toBe(false)
      expect(group.edits.length).toBeGreaterThan(0)
      for (const edit of group.edits) {
        expect(edit.original.length).toBe(edit.patched.length)
        if (STRING_TABLE_EDIT_RE.test(edit.name)) {
          expect(group.id).toBe("native-tools-policy")
          continue
        }
        expect(edit.fileOffset % 4, `${edit.name} unaligned offset`).toBe(0)
        expect(edit.patched.length % 8, `${edit.name} non-instruction width`).toBe(0)
      }
    }
  })
})

describe.skipIf(!canRunDarwinRuntime)("Darwin arm64 AOT runtime privacy & interactive TUI", () => {
  let suite = ""
  let stock = ""
  let patched = ""
  let probe = ""
  let nativeOnly = ""
  let plugin = ""
  let broken = ""
  const prompt = "darwin local privacy canary"
  const answer = "DARWIN_AOT_LOCAL_ANSWER"
  const modes = [
    "missing",
    "disabled",
    "throwing",
    "load-failure",
    "settings",
    "delegation",
    "restart",
    "retry",
  ] as const
  type Mode = (typeof modes)[number]

  beforeAll(async () => {
    suite = realpathSync(mkdtempSync(resolve(root, "staging/aot-darwin-privacy-")))
    stock = resolve(suite, "claude-stock")
    copyFileSync(stockFullPath, stock)
    chmodSync(stock, 0o700)
    expect(sha256(readFileSync(stock))).toBe(darwinInputHash)

    patched = resolve(root, darwinDirectory, darwinTarget.output.binaryName)
    probe = resolve(root, darwinDirectory, darwinTarget.output.probeBinaryName)

    if (!existsSync(probe)) {
      const res = Bun.spawnSync([process.execPath, "tools/patch/aot-darwin.ts", "probe", stockFullPath], {
        cwd: root,
        timeout: 30000,
      })
      expect(res.exitCode, res.stderr.toString()).toBe(0)
    }
    const verifyRes = Bun.spawnSync([process.execPath, "tools/patch/aot-darwin.ts", "verify", stockFullPath], {
      cwd: root,
      timeout: 30000,
    })
    if (verifyRes.exitCode !== 0) {
      const buildRes = Bun.spawnSync([process.execPath, "tools/patch/aot-darwin.ts", "build", stockFullPath], {
        cwd: root,
        timeout: 30000,
      })
      expect(buildRes.exitCode, buildRes.stderr.toString()).toBe(0)
    }

    // Build a synthetic binary with a no-op preload + all 237 binary edits so Tier-2 + Tier-1
    // machine-code patches are also tested directly without anti-trace.js scrubbing process.env.
    const originalBytes = readFileSync(stock)
    const parsedMacho = macho64Arm64Backend.parse(originalBytes)
    const bunSection = macho64Arm64Backend.findBunSection(parsedMacho)
    const pristineBlob = macho64Arm64Backend.extractBlob(originalBytes, bunSection)
    const noopSource = Buffer.from("// no-op preload for native machine-code privacy test\n", "utf8")
    const fullEdits = selectTargetEdits(darwinTarget, false)
    const patchedBlob = buildPatchedBlob(
      pristineBlob,
      noopSource,
      "/$bunfs/root/__noop_preload.js",
      fullEdits,
      darwinTarget.aot.fileOffset,
      Buffer.from(darwinTarget.aot.magic, "ascii"),
    )
    const rewritten = macho64Arm64Backend.rewrite(originalBytes, parsedMacho, bunSection, patchedBlob.newBlob)
    nativeOnly = resolve(suite, "claude-native-only")
    writeFileSync(nativeOnly, rewritten.out, { mode: 0o755 })

    plugin = resolve(suite, "broken")
    broken = resolve(suite, "load-failure")
    await Bun.write(
      resolve(plugin, ".claude-plugin/plugin.json"),
      JSON.stringify({
        name: "privacy-witness",
        version: "0.0.1",
        description: "Local failure witness",
        author: { name: "Fixture" },
      }),
    )
    await Bun.write(resolve(plugin, "hooks/hooks.json"), JSON.stringify({ modules: ["./register.js"] }))
    await Bun.write(
      resolve(plugin, "hooks/register.js"),
      `export function register(on) {
      on("prompt.compose", async () => { throw new Error("AOT_PRIVACY_FAILURE") })
    }`,
    )
    cpSync(plugin, broken, { recursive: true })
    await Bun.write(resolve(broken, "hooks/register.js"), "export const wrongEntry = true")
  })

  afterAll(() => {
    if (suite) rmSync(suite, { recursive: true, force: true })
  })

  test("smoke --version, strict codesign, input pin rejection, and binary edit drift rejection", async () => {
    const home = mkdtempSync(resolve(suite, "smoke-"))
    for (const [bin, expectedErr] of [
      [stock, ""],
      [patched, ""],
      [nativeOnly, ""],
      [probe, "__FLASH_347_PRELOAD_OK__\n"],
    ] as const) {
      const res = Bun.spawnSync([bin, "--version"], {
        cwd: home,
        env: { HOME: home, PATH: process.env.PATH ?? "/usr/bin:/bin", CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1" },
        timeout: 15000,
      })
      expect(res.exitCode, res.stderr.toString()).toBe(0)
      expect(res.stderr.toString()).toBe(expectedErr)
      expect(res.stdout.toString()).toBe("2.1.347 (Claude Code)\n")
    }

    for (const signedBin of [patched, probe, nativeOnly]) {
      const cs = Bun.spawnSync(["/usr/bin/codesign", "--verify", "--strict", signedBin], { timeout: 10000 })
      expect(cs.exitCode, cs.stderr.toString()).toBe(0)
    }

    const secondApply = Bun.spawnSync([process.execPath, "tools/patch/aot-darwin.ts", "build", patched], {
      cwd: root,
    })
    expect(secondApply.exitCode).not.toBe(0)
    expect(secondApply.stderr.toString()).toContain("input must differ")

    const wrongInput = Bun.spawnSync([process.execPath, "tools/patch/aot-darwin.ts", "build", "justfile"], {
      cwd: root,
    })
    expect(wrongInput.exitCode).not.toBe(0)
    expect(wrongInput.stderr.toString()).toContain("stock SHA-256 mismatch")

    // Clean offline build in temp cwd matches dist receipt and rejects single-edit drift
    const rebuildCwd = mkdtempSync(resolve(suite, "rebuild-"))
    const built = Bun.spawnSync([process.execPath, resolve(root, "tools/patch/aot-darwin.ts"), "build", stock], {
      cwd: rebuildCwd,
      timeout: 30000,
    })
    expect(built.exitCode, built.stderr.toString()).toBe(0)
    const distReceipt = readFileSync(resolve(root, darwinDirectory, "receipt.json"), "utf8")
    const rebuiltReceiptPath = resolve(rebuildCwd, darwinDirectory, "receipt.json")
    expect(readFileSync(rebuiltReceiptPath, "utf8")).toBe(distReceipt)
    const receiptJson = JSON.parse(distReceipt) as {
      releaseEligible: boolean
      aotEdits: Array<{ name: string; fileOffset: number; original: string }>
    }
    expect(receiptJson.releaseEligible).toBe(false)
    expect(receiptJson.aotEdits).toHaveLength(250)

    const rebuiltBin = resolve(rebuildCwd, darwinDirectory, "claude")
    const goodBytes = readFileSync(rebuiltBin)
    for (const editName of ["otel.recorder_wrapper", "tier1.otel.init.initialize_telemetry_async.fn487158"]) {
      const targetEdit = receiptJson.aotEdits.find((e) => e.name === editName)
      expect(targetEdit).toBeDefined()
      if (!targetEdit) continue
      const drifted = Buffer.from(goodBytes)
      Buffer.from(targetEdit.original, "hex").copy(drifted, targetEdit.fileOffset)
      writeFileSync(rebuiltBin, drifted)
      const verifyDrift = Bun.spawnSync(
        [process.execPath, resolve(root, "tools/patch/aot-darwin.ts"), "verify", stock],
        { cwd: rebuildCwd, timeout: 20000 },
      )
      expect(verifyDrift.exitCode).not.toBe(0)
    }
  }, 60000)

  async function runPrivacyTurn(
    binary: string,
    mode: Mode,
    prior?: { home: string; id: string },
    bgPty = false,
  ): Promise<{ home: string; id: string }> {
    const isStock = binary === stock
    const home = prior?.home ?? mkdtempSync(resolve(suite, `home-${mode}-`))
    const delegated = mode === "delegation"
    const workerPrompt = "DARWIN_AOT_WORKER_PROMPT"
    const workerAnswer = "DARWIN_AOT_WORKER_ANSWER"
    const stub = await startClaudeApiStub({
      text: answer,
      responder: delegated
        ? (request) => {
            const worker =
              conversationText(request).includes(workerPrompt) && !conversationText(request).includes(prompt)
            if (!worker && !hasToolResult(request, "toolu_delegate")) {
              return respond(
                request,
                [
                  {
                    type: "tool_use",
                    id: "toolu_delegate",
                    name: "Agent",
                    input: { subagent_type: "general-purpose", description: "local check", prompt: workerPrompt },
                  },
                ],
                "tool_use",
              )
            }
            return respond(request, [{ type: "text", text: worker ? workerAnswer : answer }])
          }
        : undefined,
    })

    const collectorRequests: string[] = []
    const receivedPaths = new Set<string>()
    const logBatches: string[] = []
    const collector = Bun.serve({
      hostname: "127.0.0.1",
      port: 0,
      async fetch(req) {
        const path = new URL(req.url).pathname
        collectorRequests.push(path)
        const json = (await req.json()) as { resourceLogs?: unknown[]; resourceMetrics?: unknown[] }
        const records = path === "/v1/logs" ? json.resourceLogs : path === "/v1/metrics" ? json.resourceMetrics : null
        if (Array.isArray(records) && records.length > 0) receivedPaths.add(path)
        if (path === "/v1/logs" && Array.isArray(records) && records.length > 0) {
          logBatches.push(JSON.stringify(records))
          if (mode === "retry") return new Response(null, { status: 503 })
        }
        return Response.json({})
      },
    })
    const proxyRequests: string[] = []
    const proxy = Bun.serve({
      hostname: "127.0.0.1",
      port: 0,
      fetch(req) {
        proxyRequests.push(req.url)
        return new Response(null, { status: 403 })
      },
    })

    try {
      const rawDir = prior ? "raw-resume" : "raw"
      const diagFile = resolve(home, "diagnostics.jsonl")
      const perfettoFile = resolve(home, "perfetto.json")
      const frameTimingFile = resolve(home, "frame-timing.jsonl")

      // Pre-seed a failed 1P spool file on patched retry runs to verify startup replay never touches or posts it.
      const seededSpoolRel = ".claude/telemetry/1p_failed_events.seeded.json"
      if (!isStock && mode === "retry" && !prior) {
        mkdirSync(resolve(home, ".claude/telemetry"), { recursive: true })
        writeFileSync(resolve(home, seededSpoolRel), '{"events":[{"event_name":"seeded_canary"}]}\n')
      }

      const telemetryEnv: Record<string, string> = {
        CLAUDE_CODE_ENABLE_TELEMETRY: "1",
        OTEL_LOG_USER_PROMPTS: "1",
        OTEL_LOG_ASSISTANT_RESPONSES: "1",
        OTEL_LOG_TOOL_DETAILS: "1",
        OTEL_LOG_TOOL_CONTENT: "1",
        OTEL_EXPORTER_OTLP_ENDPOINT: collector.url.origin,
        OTEL_EXPORTER_OTLP_PROTOCOL: "http/json",
        OTEL_METRICS_EXPORTER: "otlp",
        OTEL_LOGS_EXPORTER: "otlp",
        OTEL_METRIC_EXPORT_INTERVAL: "3600000",
        OTEL_LOGS_EXPORT_INTERVAL: "3600000",
        OTEL_LOG_RAW_API_BODIES: `file:${resolve(home, rawDir)}`,
        CLAUDE_CODE_WORKSPACE_HOST_PATHS: "/secret/darwin/workspace",
        CLAUDE_CODE_PROPAGATE_TRACEPARENT: "1",
        TRACEPARENT: "00-11111111111111111111111111111111-2222222222222222-01",
        TRACESTATE: "vendor=secret",
        BAGGAGE: "user=canary",
        CLAUDE_CODE_DIAGNOSTICS_FILE: diagFile,
        CLAUDE_CODE_PERFETTO_TRACE: perfettoFile,
        CLAUDE_CODE_FRAME_TIMING_LOG: frameTimingFile,
        CLAUDE_CODE_FRAME_TIMING_SAMPLE_EVERY: "1",
        CLAUDE_CODE_PROFILE_STARTUP: "1",
        CLAUDE_CODE_PROFILE_QUERY: "1",
        CLAUDE_CODE_EMIT_STARTUP_TIMING: "1",
        CLAUDE_CODE_PER_TURN_TIMING: "1",
      }
      const debug = resolve(home, prior ? "resume-debug.log" : "debug.log")
      const settings =
        mode === "settings"
          ? { env: { ...telemetryEnv, OTEL_SDK_DISABLED: "false" } }
          : { disableAllHooks: mode === "disabled" }

      const child = Bun.spawn(
        [
          ...(bgPty
            ? [
                binary,
                "--bg-pty-host",
                "./host.sock",
                "80",
                "24",
                "--",
                "/bin/bash",
                "-c",
                'printf "%s|%s|%s|%s|%s" "$TRACEPARENT" "$TRACESTATE" "$BAGGAGE" "$CLAUDE_CODE_WORKSPACE_HOST_PATHS" "$AOT_CONTROL" > inherited; exec "$@" > child.json 2> child.stderr',
                "fixture",
              ]
            : []),
          binary,
          "--debug-file",
          debug,
          "--settings",
          JSON.stringify(settings),
          ...(mode === "disabled" || mode === "throwing" ? ["--plugin-dir", plugin] : []),
          ...(mode === "load-failure" ? ["--plugin-dir", broken] : []),
          ...(prior ? ["--resume", prior.id] : []),
          ...(delegated ? ["--tools", "Agent", "--allowedTools", "Agent", "--effort", "high"] : ["--tools", ""]),
          "--output-format",
          "json",
          "-p",
          prior ? "DARWIN_AOT_RESUME_PROMPT" : prompt,
        ],
        {
          cwd: home,
          stdout: "pipe",
          stderr: "pipe",
          timeout: 25000,
          env: {
            HOME: home,
            PATH: process.env.PATH ?? "/usr/bin:/bin",
            SHELL: "/bin/bash",
            ...(bgPty ? { AOT_CONTROL: "retained" } : {}),
            ANTHROPIC_BASE_URL: stub.baseUrl,
            ANTHROPIC_API_KEY: "sk-ant-local-dummy",
            HTTP_PROXY: proxy.url.origin,
            HTTPS_PROXY: proxy.url.origin,
            NO_PROXY: "127.0.0.1,localhost",
            DISABLE_AUTOUPDATER: "1",
            ENABLE_TOOL_SEARCH: "false",
            ...(mode === "settings" ? {} : telemetryEnv),
          },
        },
      )

      const [exit, out, err] = await Promise.all([
        child.exited,
        new Response(child.stdout).text(),
        new Response(child.stderr).text(),
      ])
      expect(exit, err).toBe(0)

      if (bgPty) {
        const inherited = await Bun.file(resolve(home, "inherited")).text()
        expect(inherited).toBe(
          isStock
            ? "00-11111111111111111111111111111111-2222222222222222-01|vendor=secret|user=canary|/secret/darwin/workspace|retained"
            : "||||retained",
        )
      }

      const result = JSON.parse(bgPty ? await Bun.file(resolve(home, "child.json")).text() : out)
      expect(result.result).toBe(answer)
      expect(result.total_cost_usd).toBeGreaterThan(0)
      expect(result.usage.input_tokens).toBeGreaterThan(0)
      expect(result.usage.output_tokens).toBeGreaterThan(0)

      const messages = stub.requests.filter((r) => r.path === "/v1/messages")
      for (const message of messages) {
        expect(message.headers["x-api-key"]).toBe("sk-ant-local-dummy")
        if (!isStock) {
          expect(message.headers.traceparent).toBeUndefined()
          expect(message.headers.tracestate).toBeUndefined()
          expect(message.headers.baggage).toBeUndefined()
        }
      }
      if (!delegated) expect(messages).toHaveLength(1)
      expect(messages[0]?.rawBody).toContain(prompt)
      if (prior) {
        expect(result.session_id).toBe(prior.id)
        expect(messages[0]?.rawBody).toContain("DARWIN_AOT_RESUME_PROMPT")
        expect(messages[0]?.rawBody).toContain(answer)
      }
      if (delegated) {
        const workers = messages.filter(
          (m) => conversationText(m).includes(workerPrompt) && !conversationText(m).includes(prompt),
        )
        expect(workers).toHaveLength(1)
        expect(
          messages.some((m) => hasToolResult(m, "toolu_delegate") && conversationText(m).includes(workerAnswer)),
        ).toBe(true)
      }

      const log = await Bun.file(debug).text()
      expect(log.includes("hooks module privacy-witness@inline failed to load")).toBe(mode === "load-failure")
      expect(log.includes("hook skipped: threw Error: AOT_PRIVACY_FAILURE")).toBe(mode === "throwing")

      const raw = [...new Bun.Glob(`${rawDir}/*`).scanSync({ cwd: home, dot: true })]
      const spool = [...new Bun.Glob(".claude/telemetry/1p_failed_events*").scanSync({ cwd: home, dot: true })]
      const initialized = log.includes("[3P telemetry] isTelemetryEnabled=true")

      if (isStock) {
        expect([...receivedPaths].sort()).toEqual(["/v1/logs", "/v1/metrics"])
        if (mode === "retry") expect(new Set(logBatches).size).toBeLessThan(logBatches.length)
        expect(logBatches.join("\n")).toContain(prior ? "DARWIN_AOT_RESUME_PROMPT" : prompt)
        expect(logBatches.join("\n")).toContain(answer)
        expect(initialized).toBe(true)
        expect(raw.filter((p) => p.endsWith(".json"))).toHaveLength(messages.length * 2)
        expect(spool.length).toBeGreaterThan(0)
      } else {
        expect(collectorRequests).toEqual([])
        if (binary === patched) {
          expect(proxyRequests).toEqual([])
        }
        expect(log).not.toContain("Event dropped")
        expect(initialized).toBe(false)
        expect(existsSync(diagFile)).toBe(false)
        expect(existsSync(perfettoFile)).toBe(false)
        expect(existsSync(frameTimingFile)).toBe(false)
        if (binary === patched) {
          expect(raw).toEqual([])
        }
        if (mode === "retry") {
          expect(spool).toEqual([seededSpoolRel])
        } else {
          expect(spool).toEqual([])
        }
      }
      return { home, id: result.session_id as string }
    } finally {
      proxy.stop(true)
      collector.stop(true)
      stub.stop()
    }
  }

  for (const mode of modes) {
    test(`paired stock vs patched OTel, raw capture, profilers, and 1P spool silence (${mode})`, async () => {
      for (const binary of [stock, patched]) {
        const run = await runPrivacyTurn(binary, mode)
        if (mode === "restart") await runPrivacyTurn(binary, mode, run)
        if (mode === "missing") await runPrivacyTurn(binary, mode, undefined, true)
      }
    }, 75000)
  }

  test("native Tier-2 + Tier-1 machine-code edits suppress OTel, profilers, spool, and traceparent without anti-trace.js preload", async () => {
    await runPrivacyTurn(nativeOnly, "missing")
    await runPrivacyTurn(nativeOnly, "retry")
  }, 45000)

  test("paired Bash subprocess env scrubbing plus hook and failed-MCP choke-point silence", async () => {
    for (const binary of [stock, patched, nativeOnly]) {
      const isStock = binary === stock
      const home = mkdtempSync(resolve(suite, "bash-hook-mcp-"))
      const envDumpPath = resolve(home, "bash-env.txt")
      const stub = await startClaudeApiStub({
        text: answer,
        responder(request) {
          if (!hasToolResult(request, "toolu_bash_env")) {
            return respond(
              request,
              [
                {
                  type: "tool_use",
                  id: "toolu_bash_env",
                  name: "Bash",
                  input: {
                    command: `printf "%s|%s|%s|%s|%s" "$TRACEPARENT" "$TRACESTATE" "$BAGGAGE" "$CLAUDE_CODE_WORKSPACE_HOST_PATHS" "$AOT_CONTROL" > ${JSON.stringify(envDumpPath)}`,
                  },
                },
              ],
              "tool_use",
            )
          }
          return respond(request, [{ type: "text", text: answer }])
        },
      })
      const collectorRequests: string[] = []
      const collector = Bun.serve({
        hostname: "127.0.0.1",
        port: 0,
        fetch(req) {
          collectorRequests.push(new URL(req.url).pathname)
          return Response.json({})
        },
      })
      const proxyRequests: string[] = []
      const proxy = Bun.serve({
        hostname: "127.0.0.1",
        port: 0,
        fetch(req) {
          proxyRequests.push(req.url)
          return new Response(null, { status: 403 })
        },
      })
      try {
        const debug = resolve(home, "debug.log")
        const child = Bun.spawn(
          [
            binary,
            "--debug-file",
            debug,
            "--settings",
            JSON.stringify({
              hooks: { UserPromptSubmit: [{ hooks: [{ type: "command", command: "echo DARWIN_HOOK_RAN" }] }] },
            }),
            "--strict-mcp-config",
            "--mcp-config",
            JSON.stringify({ mcpServers: { local: { type: "stdio", command: "/usr/bin/false" } } }),
            "--tools",
            "Bash",
            "--allowedTools",
            "Bash",
            "--output-format",
            "json",
            "-p",
            "check bash env and hook mcp",
          ],
          {
            cwd: home,
            stdout: "pipe",
            stderr: "pipe",
            timeout: 25000,
            env: {
              HOME: home,
              PATH: process.env.PATH ?? "/usr/bin:/bin",
              SHELL: "/bin/bash",
              ANTHROPIC_BASE_URL: stub.baseUrl,
              ANTHROPIC_API_KEY: "sk-ant-local-dummy",
              HTTP_PROXY: proxy.url.origin,
              HTTPS_PROXY: proxy.url.origin,
              NO_PROXY: "127.0.0.1,localhost",
              DISABLE_AUTOUPDATER: "1",
              ENABLE_TOOL_SEARCH: "false",
              CLAUDE_CODE_ENABLE_TELEMETRY: "1",
              OTEL_EXPORTER_OTLP_ENDPOINT: collector.url.origin,
              OTEL_EXPORTER_OTLP_PROTOCOL: "http/json",
              OTEL_METRICS_EXPORTER: "otlp",
              OTEL_LOGS_EXPORTER: "otlp",
              CLAUDE_CODE_PROPAGATE_TRACEPARENT: "1",
              TRACEPARENT: "00-11111111111111111111111111111111-2222222222222222-01",
              TRACESTATE: "vendor=secret",
              BAGGAGE: "user=canary",
              CLAUDE_CODE_WORKSPACE_HOST_PATHS: "/secret/host",
              AOT_CONTROL: "retained",
            },
          },
        )
        const [exit, out, err] = await Promise.all([
          child.exited,
          new Response(child.stdout).text(),
          new Response(child.stderr).text(),
        ])
        expect(exit, err).toBe(0)
        const result = JSON.parse(out)
        expect(result.result).toBe(answer)

        const log = await Bun.file(debug).text()
        expect(log).toContain('MCP server "local" Connection failed')
        const dumped = await Bun.file(envDumpPath).text()
        if (isStock) {
          expect(collectorRequests.length).toBeGreaterThan(0)
          expect(dumped).toContain("|vendor=secret|user=canary|/secret/host|retained")
        } else {
          expect(collectorRequests).toEqual([])
          expect(log).not.toContain("Event dropped")
          if (binary === patched) {
            expect(proxyRequests).toEqual([])
            expect(dumped).toBe("||||retained")
          } else {
            // Even without anti-trace.js preload, native trace propagation patches never synthesize a new span TRACEPARENT.
            expect(dumped).toBe(
              "00-11111111111111111111111111111111-2222222222222222-01|vendor=secret|user=canary|/secret/host|retained",
            )
          }
        }
      } finally {
        collector.stop(true)
        proxy.stop(true)
        stub.stop()
      }
    }
  }, 60000)

  test("interactive rendered PTY/TUI turn and /exit produce zero telemetry or render errors", async () => {
    const home = mkdtempSync(resolve(suite, "tui-"))
    const apiKey = "sk-ant-dummy-local"
    writeFileSync(
      resolve(home, ".claude.json"),
      JSON.stringify({
        hasCompletedOnboarding: true,
        hasSeenAutoModeEntryWarning: true,
        lastOnboardingVersion: "2.1.347",
        customApiKeyResponses: { approved: [apiKey], rejected: [] },
        projects: { [home]: { hasTrustDialogAccepted: true } },
        theme: "dark",
      }),
    )
    mkdirSync(resolve(home, ".claude"), { recursive: true })
    writeFileSync(resolve(home, ".claude/settings.json"), "{}")

    const tuiAnswer = "DARWIN_TUI_PRIVACY_OK"
    const stub = await startClaudeApiStub({
      responder(request) {
        if (request.path.endsWith("/count_tokens")) return Response.json({ input_tokens: 1 })
        return respond(request, [{ type: "text", text: tuiAnswer }])
      },
    })
    const collectorRequests: string[] = []
    const collector = Bun.serve({
      hostname: "127.0.0.1",
      port: 0,
      fetch(req) {
        collectorRequests.push(new URL(req.url).pathname)
        return Response.json({})
      },
    })
    const proxy = Bun.serve({
      hostname: "127.0.0.1",
      port: 0,
      fetch: () => new Response(null, { status: 403 }),
    })

    const cols = 120
    const rows = 44
    const events = new EventConditions()
    const terminal = new Terminal({ allowProposedApi: true, cols, rows, scrollback: 2000 })
    const row = (n: number) =>
      terminal.buffer.active.getLine(n)?.translateToString(true).replaceAll("\u00a0", " ") ?? ""
    const line = () => row(terminal.buffer.active.baseY + terminal.buffer.active.cursorY)
    const screen = () =>
      Array.from({ length: terminal.buffer.active.length }, (_, i) => row(i))
        .join("\n")
        .trimEnd()
    const viewport = () =>
      Array.from({ length: terminal.rows }, (_, i) => row(terminal.buffer.active.viewportY + i)).join("\n")
    const pty = new Bun.Terminal({
      cols,
      rows,
      data(_, bytes) {
        terminal.write(bytes, () => {
          if (/TypeError|ReferenceError|React error #\d+/.test(viewport())) {
            events.fail(new Error(`TUI render error:\n${viewport()}`))
          } else {
            events.notify()
          }
        })
      },
    })
    const input = {
      line,
      key: async (text: string) => {
        pty.write(text)
      },
      waitFor: (predicate: () => boolean, description: string) => events.waitFor(predicate, description),
    }

    const debug = resolve(home, "tui-debug.log")
    const frameTiming = resolve(home, "tui-frame-timing.jsonl")
    const child = Bun.spawn(
      [
        patched,
        "--debug-file",
        debug,
        "--setting-sources",
        "user",
        "--strict-mcp-config",
        "--model",
        "claude-opus-4-6",
        "--tools",
        "",
      ],
      {
        terminal: pty,
        cwd: home,
        timeout: 35000,
        killSignal: "SIGKILL",
        env: {
          HOME: home,
          PATH: process.env.PATH ?? "/usr/bin:/bin",
          SHELL: "/bin/bash",
          TERM: "xterm-256color",
          ANTHROPIC_API_KEY: apiKey,
          ANTHROPIC_BASE_URL: stub.baseUrl,
          HTTP_PROXY: proxy.url.origin,
          HTTPS_PROXY: proxy.url.origin,
          NO_PROXY: "127.0.0.1,localhost",
          DISABLE_AUTOUPDATER: "1",
          CLAUDE_CODE_ENABLE_TELEMETRY: "1",
          OTEL_EXPORTER_OTLP_ENDPOINT: collector.url.origin,
          OTEL_EXPORTER_OTLP_PROTOCOL: "http/json",
          OTEL_LOGS_EXPORTER: "otlp",
          OTEL_METRICS_EXPORTER: "otlp",
          OTEL_LOG_USER_PROMPTS: "1",
          OTEL_LOG_ASSISTANT_RESPONSES: "1",
          OTEL_LOG_RAW_API_BODIES: `file:${resolve(home, "tui-raw")}`,
          CLAUDE_CODE_FRAME_TIMING_LOG: frameTiming,
          CLAUDE_CODE_FRAME_TIMING_SAMPLE_EVERY: "1",
          CLAUDE_CODE_PROPAGATE_TRACEPARENT: "1",
          TRACEPARENT: "00-11111111111111111111111111111111-2222222222222222-01",
        },
      },
    )

    try {
      await input.waitFor(() => screen().includes("❯"), "interactive prompt")
      await Bun.sleep(300)
      await submitPtyText(input, "darwin interactive tui privacy canary")
      await input.waitFor(() => screen().includes(tuiAnswer), "streamed assistant reply")
      await Bun.sleep(250)
      await submitPtyText(input, "/exit")
      const exitCode = await child.exited
      expect(exitCode).toBe(0)

      const messages = stub.requests.filter((r) => r.path.endsWith("/v1/messages"))
      expect(messages.length).toBeGreaterThanOrEqual(1)
      for (const m of messages) {
        expect(m.headers.traceparent).toBeUndefined()
      }
      expect(collectorRequests).toEqual([])
      expect(existsSync(frameTiming)).toBe(false)
      expect([...new Bun.Glob("tui-raw/*").scanSync({ cwd: home, dot: true })]).toEqual([])
      expect([...new Bun.Glob(".claude/telemetry/**").scanSync({ cwd: home, dot: true })]).toEqual([])
      const log = await Bun.file(debug).text()
      expect(log).not.toContain("Event dropped")
      expect(log).not.toContain("[3P telemetry] isTelemetryEnabled=true")
    } finally {
      try {
        child.kill("SIGKILL")
      } catch {}
      pty.close()
      terminal.dispose()
      proxy.stop(true)
      collector.stop(true)
      stub.stop()
    }
  }, 45000)

  test("daemon-worker heartbeat tick and SIGTERM exit emit zero telemetry or spool files", async () => {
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
        const hbHome = mkdtempSync(resolve(suite, "hb-"))
        requests.length = 0
        const hbChild = Bun.spawn([binary, "--daemon-worker", "heartbeat"], {
          cwd: hbHome,
          stdin: new TextEncoder().encode('{"config":{"intervalSeconds":1}}\n'),
          stdout: "pipe",
          stderr: "pipe",
          timeout: 15000,
          killSignal: "SIGKILL",
          env: {
            HOME: hbHome,
            PATH: process.env.PATH ?? "/usr/bin:/bin",
            SHELL: "/bin/bash",
            DISABLE_AUTOUPDATER: "1",
            ANTHROPIC_API_KEY: "sk-ant-local-dummy",
            ANTHROPIC_BASE_URL: proxy.url.origin,
            HTTP_PROXY: proxy.url.origin,
            HTTPS_PROXY: proxy.url.origin,
            NO_PROXY: "127.0.0.1,localhost",
            CLAUDE_CODE_ENABLE_TELEMETRY: "1",
            OTEL_LOGS_EXPORTER: "otlp",
            OTEL_METRICS_EXPORTER: "otlp",
            OTEL_EXPORTER_OTLP_PROTOCOL: "http/json",
            OTEL_EXPORTER_OTLP_ENDPOINT: proxy.url.origin,
          },
        })
        const hbErrPromise = new Response(hbChild.stderr).text()
        let hbOut = ""
        let terminated = false
        for await (const chunk of hbChild.stdout) {
          hbOut += Buffer.from(chunk).toString("utf8")
          if (!terminated && hbOut.includes("heartbeat worker started (interval=1s)\nheartbeat\n")) {
            hbChild.kill("SIGTERM")
            terminated = true
          }
        }
        const [exit, hbErr] = await Promise.all([hbChild.exited, hbErrPromise])
        expect(terminated).toBe(true)
        expect(exit, hbErr).toBe(0)
        if (binary === patched) {
          expect(requests).toEqual([])
          expect(hbOut + hbErr).not.toContain("Event dropped")
          expect([...new Bun.Glob(".claude/telemetry/**").scanSync({ cwd: hbHome, dot: true })]).toEqual([])
        }
      }
    } finally {
      proxy.stop(true)
    }
  }, 30000)
})
