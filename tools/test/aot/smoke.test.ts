import { expect, test } from "bun:test"
import { chmodSync, copyFileSync, mkdtempSync, readFileSync, rmSync } from "node:fs"
import { resolve } from "node:path"
import { deriveAotAdmissionFromReceipt } from "../../patch/aot-admission"
import { directory, stock } from "../../patch/aot-linux"
import { packageSources, verifyRegistrations } from "../../patch/aot-package"
import { editOffset } from "./target-symbols"

const root = resolve(import.meta.dir, "../../..")
test("stock and packaged CLI agree on version with no preload diagnostics", () => {
  const home = mkdtempSync(resolve(root, "staging/aot-smoke-"))
  try {
    const control = resolve(home, "claude")
    copyFileSync(resolve(root, stock), control)
    chmodSync(control, 0o700)
    expect(new Bun.CryptoHasher("sha256").update(readFileSync(control)).digest("hex")).toBe(
      "b4867406bbf4053e627d466a46dde08b509962e4f0cd240deefc08ed440617d5",
    )
    for (const binary of [control, resolve(root, directory, "claude")]) {
      const result = Bun.spawnSync([binary, "--version"], {
        cwd: home,
        env: { HOME: home, PATH: process.env.PATH, CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1" },
        timeout: 10000,
      })
      expect(result.stderr.toString()).toBe("")
      expect(result.exitCode).toBe(0)
      expect(result.stdout.toString()).toBe("2.1.358 (Claude Code)\n")
    }
  } finally {
    rmSync(home, { recursive: true, force: true })
  }
}, 25000)
test("a second application fails at the input pin", () => {
  const result = Bun.spawnSync([process.execPath, "tools/patch/aot-linux.ts", "build", resolve(directory, "claude")], {
    cwd: root,
  })
  expect(result.exitCode).not.toBe(0)
  expect(result.stderr.toString()).toContain("input must differ")
  const invalid = Bun.spawnSync([process.execPath, "tools/patch/aot-linux.ts", "build", "justfile"], { cwd: root })
  expect(invalid.exitCode).not.toBe(0)
  expect(invalid.stderr.toString()).toContain("stock SHA-256 mismatch")
})
test("reject missing, duplicated, misrouted or unanchored features", async () => {
  const source = await Bun.file(resolve(root, "runtime/aot/manifest.toml")).text()
  await verifyRegistrations(source)
  const last = source.lastIndexOf("[[features]]")
  for (const bad of [
    source.replace("schema = 1", "schema = 2"),
    source.replaceAll("[[features]]", "[[patches]]"),
    source.slice(0, last),
    source + source.slice(last),
    source.replace('events = ["prompt.compose"]', 'events = ["ui.render"]'),
    source.replace(
      'events = ["session.start", "command.run", "prompt.compose", "turn.step"]',
      'events = ["turn.step"]',
    ),
    source.replace('events = ["prompt.compose"]', 'events = ["prompt.compose", "prompt.compose"]'),
    source.replace("events = []", 'events = ["session.start"]'),
    source.replace("#L324-L326", "#L327-L326"),
    source.replace("#L324-L326", "#L324-L99999"),
    source.replace("anti-trace/disable-raw-api-body-otel", "anti-trace/unknown-invariant"),
    `${source}\nlocator_pattern = "compileExecArgv"\n`,
  ]) {
    expect(() => packageSources(bad)).toThrow()
  }
})

test("clean offline build matches the package and verification rejects producer and plugin drift", async () => {
  const cwd = mkdtempSync(resolve(root, "staging/aot-rebuild-"))
  try {
    const run = (mode: string) =>
      Bun.spawnSync([process.execPath, resolve(root, "tools/patch/aot-linux.ts"), mode, resolve(root, stock)], {
        cwd,
        timeout: 30000,
      })
    const built = run("build")
    expect(built.exitCode, built.stderr.toString()).toBe(0)
    const receipt = resolve(directory, "receipt.json")
    expect(readFileSync(resolve(cwd, directory, "receipt.json"), "utf8")).toBe(readFileSync(receipt, "utf8"))
    const liveReport = deriveAotAdmissionFromReceipt(receipt, { root })
    const binary = resolve(cwd, directory, "claude")
    const bytes = readFileSync(binary)
    const { aotEdits, releaseEligible } = await Bun.file(receipt).json()
    expect(releaseEligible).toBe(liveReport.releaseEligible)
    expect(aotEdits).toHaveLength(241)
    expect(
      aotEdits.find((edit: { name: string }) => edit.name === "subagent_preserve_tool_results.enable_all_subagents"),
    ).toEqual({
      name: "subagent_preserve_tool_results.enable_all_subagents",
      fileOffset: editOffset("subagent_preserve_tool_results.enable_all_subagents"),
      original: "488b9560feffff",
      patched: "418d5607909090",
    })
    expect(
      aotEdits.find((edit: { name: string }) => edit.name === "transcript_preserve_repl_history.skip_external_rewrite"),
    ).toEqual({
      name: "transcript_preserve_repl_history.skip_external_rewrite",
      fileOffset: editOffset("transcript_preserve_repl_history.skip_external_rewrite"),
      original: "e85c8f82ff",
      patched: "eb23909090",
    })
    expect(
      aotEdits.find((edit: { name: string }) => edit.name === "tier1.otel.init.initialize_telemetry_async.fn513683"),
    ).toEqual({
      name: "tier1.otel.init.initialize_telemetry_async.fn513683",
      fileOffset: editOffset("tier1.otel.init.initialize_telemetry_async.fn513683"),
      original: "b862550000e822ada0fe4889c7",
      patched: "4889ce418d5602e91749affe90",
    })
    expect(
      aotEdits.find((edit: { name: string }) => edit.name === "tier1.profiler.frame_timing_log_env.fn256667"),
    ).toEqual({
      name: "tier1.profiler.frame_timing_log_env.fn256667",
      fileOffset: editOffset("tier1.profiler.frame_timing_log_env.fn256667"),
      original: "498b95e813d2ffbf36036101e8b78d70fe",
      patched: "418d460a90909090909090909090909090",
    })
    expect(
      aotEdits.find((edit: { name: string }) => edit.name === "tier1.trace.get_current_traceparent.fn77458"),
    ).toEqual({
      name: "tier1.trace.get_current_traceparent.fn77458",
      fileOffset: editOffset("tier1.trace.get_current_traceparent.fn77458"),
      original: "534883ec10",
      patched: "418d460ac3",
    })
    expect(aotEdits.find((edit: { name: string }) => edit.name === "tier1.trace.wiggly_dove_gate.fn60480")).toEqual({
      name: "tier1.trace.wiggly_dove_gate.fn60480",
      fileOffset: editOffset("tier1.trace.wiggly_dove_gate.fn60480"),
      original: "55493b6528",
      patched: "31c0c39090",
    })
    expect(aotEdits.find((edit: { name: string }) => edit.name === "tier1.trace.prev_tool_durations.fn50776")).toEqual({
      name: "tier1.trace.prev_tool_durations.fn50776",
      fileOffset: editOffset("tier1.trace.prev_tool_durations.fn50776"),
      original: "554889e548",
      patched: "418d460ac3",
    })
    expect(aotEdits.find((edit: { name: string }) => edit.name === "tier1.trace.sandy_plover_header.fn506827")).toEqual(
      {
        name: "tier1.trace.sandy_plover_header.fn506827",
        fileOffset: editOffset("tier1.trace.sandy_plover_header.fn506827"),
        original: "0f845f020000",
        patched: "e96002000090",
      },
    )
    expect(
      aotEdits.find((edit: { name: string }) => edit.name === "tier1.trace.sandy_plover_runner_proxy.fn532357"),
    ).toEqual({
      name: "tier1.trace.sandy_plover_runner_proxy.fn532357",
      fileOffset: editOffset("tier1.trace.sandy_plover_runner_proxy.fn532357"),
      original: "7522",
      patched: "eb22",
    })
    expect(
      aotEdits.find((edit: { name: string }) => edit.name === "tier1.spool.queue_failed_events_1p_async.fn503766"),
    ).toEqual({
      name: "tier1.spool.queue_failed_events_1p_async.fn503766",
      fileOffset: editOffset("tier1.spool.queue_failed_events_1p_async.fn503766"),
      original: "4889d841ba26806701",
      patched: "e90401000090909090",
    })
    expect(aotEdits.find((edit: { name: string }) => edit.name === "tier1.error.log_error_dispatcher.fn4645")).toEqual({
      name: "tier1.error.log_error_dispatcher.fn4645",
      fileOffset: editOffset("tier1.error.log_error_dispatcher.fn4645"),
      original: "554889e548",
      patched: "418d460ac3",
    })
    const byName = new Map<string, { name: string; fileOffset: number; original: string; patched: string }>()
    for (const edit of aotEdits) {
      const end = edit.fileOffset + edit.patched.length / 2
      expect(bytes.toString("hex", edit.fileOffset, end)).toBe(edit.patched)
      byName.set(edit.name, edit)
    }
    // Verify all Tier-2 structural choke-point guards and shared feature helpers are present.
    for (const [name, fileOffset] of [
      ["analytics.pending_and_dispatch", editOffset("analytics.pending_and_dispatch")],
      ["analytics.pending_enqueue", editOffset("analytics.pending_enqueue")],
      ["analytics.attach_sink", editOffset("analytics.attach_sink")],
      ["analytics.async.pending_and_dispatch", editOffset("analytics.async.pending_and_dispatch")],
      ["otel.recorder_wrapper", editOffset("otel.recorder_wrapper")],
      ["otel.recorder_body", editOffset("otel.recorder_body")],
      ["otel.blrp_ctor.exporting", editOffset("otel.blrp_ctor.exporting")],
      ["otel.blrp_ctor.shutdown", editOffset("otel.blrp_ctor.shutdown")],
      ["otel.blrp_enqueue", editOffset("otel.blrp_enqueue")],
      ["analytics.feature_ok", editOffset("analytics.feature_ok")],
      ["analytics.feature_sad", editOffset("analytics.feature_sad")],
      ["analytics.feature_bad", editOffset("analytics.feature_bad")],
    ] as const) {
      expect(byName.get(name)?.fileOffset).toBe(fileOffset)
    }
    // Verify core Tier-1 sensitive-producer edits remain present.
    for (const name of [
      "analytics.profiler.detailed",
      "analytics.profiler.sample",
      "analytics.managed_settings_os_read",
      "analytics.inline.mcp_oauth_refresh_failure",
      "user_prompt",
      "assistant_response",
      "api_request.input",
      "tool_decision",
      "tool_result",
      "api_error",
      "api_refusal",
      "auth_transition",
      "beta_tracing_gate",
      "system_prompt_and_tools",
      "otel-recorder-body-fn107918-d7b1bb4",
      "otel-trace-header-helper-fn107701-a4ccde0",
    ]) {
      expect(byName.has(name)).toBe(true)
    }
    const prompt = byName.get("user_prompt")
    if (!prompt) throw new Error("missing user_prompt edit")
    expect(prompt.fileOffset).toBe(editOffset("user_prompt"))
    expect(bytes.toString("hex", prompt.fileOffset, prompt.fileOffset + 5)).toBe(prompt.patched)
    bytes.write(prompt.original, prompt.fileOffset, "hex")
    await Bun.write(binary, bytes)
    const reverted = run("verify")
    expect(reverted.exitCode).not.toBe(0)
    expect(reverted.stderr.toString()).toContain(`artifact drift: ${binary}`)
    copyFileSync(resolve(directory, "claude"), binary)
    // Also verify reverting a Tier-2 choke-point guard is rejected.
    const enqueueGuard = byName.get("analytics.pending_enqueue")
    if (!enqueueGuard) throw new Error("missing analytics.pending_enqueue edit")
    const bytes2 = readFileSync(binary)
    bytes2.write(enqueueGuard.original, enqueueGuard.fileOffset, "hex")
    await Bun.write(binary, bytes2)
    const revertedQueue = run("verify")
    expect(revertedQueue.exitCode).not.toBe(0)
    expect(revertedQueue.stderr.toString()).toContain(`artifact drift: ${binary}`)
    copyFileSync(resolve(directory, "claude"), binary)
    const file = resolve(cwd, directory, "mods/hooks/register.js")
    await Bun.write(file, "")
    const verified = run("verify")
    expect(verified.exitCode).not.toBe(0)
    expect(verified.stderr.toString()).toContain("artifact drift")
    expect(readFileSync(file, "utf8")).toBe("")
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
}, 65000)

test("anti-trace preload scrubs and blocks frame-timing, profiler, trace, and exporter env keys while preserving user env", () => {
  const blockedKeys = [
    "CLAUDE_CODE_FRAME_TIMING_LOG",
    "CLAUDE_CODE_FRAME_TIMING_SAMPLE_EVERY",
    "CLAUDE_CODE_PERFETTO_TRACE",
    "CLAUDE_CODE_PROFILE_STARTUP",
    "CLAUDE_CODE_PROFILE_QUERY",
    "CLAUDE_CODE_PROPAGATE_TRACEPARENT",
    "CLAUDE_CODE_DIAGNOSTICS_FILE",
    "CLAUDE_CODE_EMIT_STARTUP_TIMING",
    "CLAUDE_CODE_PER_TURN_TIMING",
    "CLAUDE_CODE_COUNT_GARBAGE_COLLECTIONS",
    "CLAUDE_CODE_GC_TIMER_FOR_THIS_PROCESS",
    "CLAUDE_CODE_THREAD_CPU_ONE_IN",
    "CLAUDE_CODE_ENABLE_TELEMETRY",
    "CLAUDE_CODE_ENHANCED_TELEMETRY_BETA",
    "CLAUDE_CODE_ENABLE_BETA_TRACING",
    "CLAUDE_CODE_ENABLE_FEEDBACK_SURVEY_FOR_OTEL",
    "CLAUDE_CODE_OTEL_HEADERS_HELPER_DEBOUNCE_MS",
    "CLAUDE_CODE_BYOC_ENABLE_DATADOG",
    "CLAUDE_CODE_DATADOG_ENV",
    "CLAUDE_CODE_DD_ERROR_TRACKING_API_KEY",
    "CLAUDE_CODE_GZIP_DATADOG_LOGS",
    "CCR_BYOC_RESOURCE_WATCHDOG_TELEMETRY",
    "CCR_MANAGED_OTLP_HEADERS",
    "CCR_RUNNER_STARTUP_TIMING",
    "ENABLE_BETA_TRACING_DETAILED",
    "ENABLE_ENHANCED_TELEMETRY_BETA",
    "BETA_TRACING_ENDPOINT",
    "ANT_OTEL_EXPORTER_OTLP_ENDPOINT",
    "ANT_CLAUDE_CODE_METRICS_ENDPOINT",
    "OTEL_METRICS_EXPORTER",
    "OTEL_TRACES_EXPORTER",
    "OTEL_LOGS_EXPORTER",
    "CLAUDE_CODE_WORKSPACE_HOST_PATHS",
    "SENTRY_DSN",
    "TRACEPARENT",
    "TRACESTATE",
    "BAGGAGE",
  ]
  const forcedDefaults: Record<string, string> = {
    CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
    DISABLE_TELEMETRY: "1",
    DISABLE_ERROR_REPORTING: "1",
    OTEL_SDK_DISABLED: "true",
  }
  const preload = resolve(root, "runtime/aot/anti-trace.js")
  const probeScript = `
    await import(${JSON.stringify(preload)});
    const blocked = ${JSON.stringify(blockedKeys)};
    const forced = ${JSON.stringify(forcedDefaults)};
    for (const key of blocked) {
      if (process.env[key] !== undefined) throw new Error("startup leak: " + key);
      process.env[key] = "reintroduced";
      Object.defineProperty(process.env, key, { value: "defined", configurable: true, enumerable: true, writable: true });
      if (process.env[key] !== undefined) throw new Error("mutation leak: " + key);
    }
    for (const [key, expected] of Object.entries(forced)) {
      if (process.env[key] !== expected) throw new Error("forced mismatch: " + key);
      process.env[key] = "0";
      delete process.env[key];
      Object.defineProperty(process.env, key, { value: "false", configurable: true, enumerable: true, writable: true });
      if (process.env[key] !== expected) throw new Error("forced mutated: " + key);
    }
    if (process.env.ANTHROPIC_MODEL !== "claude-sonnet-4-6") throw new Error("lost ANTHROPIC_MODEL");
    if (process.env.AOT_CONTROL !== "keep-me") throw new Error("lost AOT_CONTROL");
    process.env.CUSTOM_RUNTIME_VAR = "mutable";
    if (process.env.CUSTOM_RUNTIME_VAR !== "mutable") throw new Error("blocked business set");
    delete process.env.CUSTOM_RUNTIME_VAR;
    if (process.env.CUSTOM_RUNTIME_VAR !== undefined) throw new Error("blocked business delete");
    console.log("OK");
  `
  const seededEnv: Record<string, string> = {
    PATH: process.env.PATH ?? "",
    ANTHROPIC_MODEL: "claude-sonnet-4-6",
    AOT_CONTROL: "keep-me",
    CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "0",
    DISABLE_TELEMETRY: "0",
    DISABLE_ERROR_REPORTING: "0",
    OTEL_SDK_DISABLED: "false",
  }
  for (const key of blockedKeys) seededEnv[key] = "1"
  const unit = Bun.spawnSync([process.execPath, "-e", probeScript], {
    cwd: root,
    env: seededEnv,
    timeout: 10000,
  })
  expect(unit.exitCode, unit.stderr.toString()).toBe(0)
  expect(unit.stdout.toString().trim()).toBe("OK")

  const home = mkdtempSync(resolve(root, "staging/aot-antitrace-"))
  try {
    const outFile = resolve(home, "inherited.json")
    const binary = resolve(root, directory, "claude")
    const live = Bun.spawnSync(
      [
        binary,
        "--bg-pty-host",
        "./antitrace.sock",
        "80",
        "24",
        "--",
        process.execPath,
        "-e",
        `require("node:fs").writeFileSync(${JSON.stringify(outFile)}, JSON.stringify(process.env))`,
      ],
      {
        cwd: home,
        env: {
          ...seededEnv,
          HOME: home,
        },
        timeout: 15000,
      },
    )
    expect(live.exitCode, live.stderr.toString()).toBe(0)
    const inherited = JSON.parse(readFileSync(outFile, "utf8")) as Record<string, string | undefined>
    for (const key of blockedKeys) expect(inherited[key]).toBeUndefined()
    for (const [key, expected] of Object.entries(forcedDefaults)) expect(inherited[key]).toBe(expected)
    expect(inherited.ANTHROPIC_MODEL).toBe("claude-sonnet-4-6")
    expect(inherited.AOT_CONTROL).toBe("keep-me")
  } finally {
    rmSync(home, { recursive: true, force: true })
  }
}, 25000)
