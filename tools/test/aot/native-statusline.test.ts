import { afterAll, beforeAll, expect, test } from "bun:test"
import {
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { resolve } from "node:path"
import { Terminal } from "@xterm/headless"
import { directory, stock as stockPath } from "../../patch/aot-linux"
import { startClaudeApiStub } from "../helpers/claude-api-stub"
import { EventConditions } from "../helpers/event-conditions"
import { shellQuote } from "../helpers/pty"
import { emptyPrompt, submitPtyText } from "../helpers/pty-input"
import { respond } from "../helpers/workflow-history-stub"
import { hx, whex } from "./target-symbols"

type StatusLinePayload = {
  permission_mode?: unknown
  effort_level?: unknown
  effort?: { level?: unknown }
}

const root = resolve(import.meta.dir, "../../..")
const suite = mkdtempSync(resolve(root, "staging/aot-native-statusline-"))
const control = resolve(suite, "claude-stock")
const patched = resolve(root, directory, "claude")
const observerScript = resolve(suite, "statusline-observer.js")
const gdbScript = resolve(suite, "command-length.gdb")
const apiKey = "sk-ant-dummy-local"

beforeAll(() => {
  copyFileSync(resolve(root, stockPath), control)
  const hash = new Bun.CryptoHasher("sha256")
  hash.update(new Uint8Array(readFileSync(control)))
  expect(hash.digest("hex")).toBe("b4867406bbf4053e627d466a46dde08b509962e4f0cd240deefc08ed440617d5")
  chmodSync(control, 0o700)

  writeFileSync(
    observerScript,
    [
      'import { appendFileSync } from "node:fs"',
      "const raw = await Bun.stdin.text()",
      "const payload = JSON.parse(raw)",
      "const capture = process.argv[2]",
      'if (!capture) throw new Error("missing capture path")',
      'appendFileSync(capture, JSON.stringify(payload) + "\\n")',
      'const mode = "permission_mode" in payload ? String(payload.permission_mode) : "OMITTED"',
      'const flat = "effort_level" in payload ? String(payload.effort_level) : "OMITTED"',
      'const nested = payload.effort && typeof payload.effort === "object" && "level" in payload.effort ? String(payload.effort.level) : "OMITTED"',
      'console.log("SL mode=" + mode + " flat=" + flat + " nested=" + nested)',
      "",
    ].join("\n"),
  )

  writeFileSync(
    gdbScript,
    [
      "set pagination off",
      "set logging redirect on",
      "set logging enabled on",
      "set disable-randomization off",
      "set print thread-events off",
      "handle SIGTERM SIGPWR SIGUSR1 SIGUSR2 SIGPIPE nostop noprint pass",
      "catch syscall mmap",
      `condition 1 $r9 == ${hx("mapping_aot_offset")} && $rdx == 5 && $rax == $rdi`,
      "run",
      "disable 1",
      `set $base=$rax-${hx("mapping_aot_offset")}`,
      `tbreak *($base+${hx("statusline_mount_guard_entry")})`,
      "commands",
      "silent",
      "if $inject_mount",
      "  set $rax=0xa",
      '  printf "SL_GDB mount_injected\\n"',
      "end",
      "continue",
      "end",
      `tbreak *($base+${hx("statusline_mount_guard_patched")})`,
      "commands",
      "silent",
      'printf "SL_GDB mount_after %lx\\n", $rax',
      "continue",
      "end",
      `tbreak *($base+${hx("statusline_update_guard_entry")})`,
      "commands",
      "silent",
      "if $inject_update",
      "  set $rax=0xa",
      '  printf "SL_GDB update_injected\\n"',
      "end",
      "continue",
      "end",
      `tbreak *($base+${hx("statusline_update_guard_patched")})`,
      "commands",
      "silent",
      'printf "SL_GDB update_after %lx\\n", $rax',
      "continue",
      "end",
      `break *($base+${hx("statusline_nullish_fault_site")}) if *(unsigned long*)$rsp == $base+${hx("statusline_mount_guard_patched")} || *(unsigned long*)$rsp == $base+${hx("statusline_update_guard_return")}`,
      "commands",
      "silent",
      'printf "SL_GDB length_slowpath %lx\\n", *(unsigned long*)$rsp-$base',
      "continue",
      "end",
      "continue",
      'printf "SL_GDB exit=%d\\n", $_exitcode',
      "",
    ].join("\n"),
  )
})

afterAll(() => rmSync(suite, { recursive: true, force: true }))

function makeHome(settings: Record<string, unknown>) {
  const home = mkdtempSync(resolve(suite, "home-"))
  writeFileSync(
    resolve(home, ".claude.json"),
    JSON.stringify({
      hasCompletedOnboarding: true,
      hasSeenAutoModeEntryWarning: true,
      lastOnboardingVersion: "2.1.358",
      customApiKeyResponses: { approved: [apiKey], rejected: [] },
      projects: { [home]: { hasTrustDialogAccepted: true } },
      theme: "dark",
    }),
  )
  mkdirSync(resolve(home, ".claude"), { recursive: true })
  writeFileSync(resolve(home, ".claude/settings.json"), JSON.stringify(settings))
  return home
}

function baseEnv(home: string, baseUrl: string) {
  const proxy = "http://127.0.0.1:9"
  return {
    HOME: home,
    PATH: process.env.PATH ?? "",
    SHELL: "/bin/bash",
    TERM: "xterm-256color",
    ANTHROPIC_API_KEY: apiKey,
    ANTHROPIC_BASE_URL: baseUrl,
    HTTP_PROXY: proxy,
    HTTPS_PROXY: proxy,
    NO_PROXY: "127.0.0.1",
    DISABLE_AUTOUPDATER: "1",
    DISABLE_ERROR_REPORTING: "1",
    CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
  }
}

function ptyHarness(allowRenderError = false) {
  const events = new EventConditions()
  const terminal = new Terminal({ allowProposedApi: true, cols: 140, rows: 44 })
  const row = (n: number) => terminal.buffer.active.getLine(n)?.translateToString(true).replaceAll("\u00a0", " ") ?? ""
  const line = () => row(terminal.buffer.active.baseY + terminal.buffer.active.cursorY)
  const screen = () =>
    Array.from({ length: terminal.rows }, (_, i) => row(terminal.buffer.active.viewportY + i)).join("\n")
  const pty = new Bun.Terminal({
    cols: terminal.cols,
    rows: terminal.rows,
    data(_, bytes) {
      terminal.write(bytes, () => {
        if (!allowRenderError && /TypeError|ReferenceError|React error #\d+/.test(screen())) {
          events.fail(new Error(`render error:\n${screen()}`))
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
  return { events, terminal, pty, screen, line, input }
}

function readCapturedPayloads(capturePath: string): StatusLinePayload[] {
  if (!existsSync(capturePath)) return []
  const content = readFileSync(capturePath, "utf8").trim()
  if (!content) return []
  return content.split("\n").map((entry) => JSON.parse(entry) as StatusLinePayload)
}

function observerCommand(capturePath: string): string {
  return `${shellQuote(process.execPath)} ${shellQuote(observerScript)} ${shellQuote(capturePath)}`
}

test("statusline JSON emits permission_mode and flat effort_level across Shift+Tab mode cycling only in patched", async () => {
  for (const isPatched of [false, true]) {
    const binary = isPatched ? patched : control
    const stub = await startClaudeApiStub({
      responder(request) {
        if (request.path.endsWith("/count_tokens")) return Response.json({ input_tokens: 1 })
        return respond(request, [{ type: "text", text: "UNEXPECTED_TURN" }])
      },
    })
    const probeDir = mkdtempSync(resolve(suite, "capture-"))
    const capturePath = resolve(probeDir, "statusline.jsonl")
    const command = observerCommand(capturePath)
    const home = makeHome({
      effortLevel: "medium",
      statusLine: { type: "command", command },
    })
    const { pty, input, screen, line, terminal } = ptyHarness()
    const child = Bun.spawn(
      [binary, "--setting-sources", "user", "--permission-mode", "default", "--model", "claude-opus-4-6"],
      {
        cwd: home,
        env: baseEnv(home, stub.baseUrl),
        terminal: pty,
      },
    )
    try {
      const expectedMount = isPatched
        ? "SL mode=default flat=medium nested=medium"
        : "SL mode=OMITTED flat=OMITTED nested=medium"
      await input.waitFor(
        () => screen().includes(expectedMount) && emptyPrompt(line()),
        `${isPatched ? "patched" : "stock"} initial statusline render`,
      )

      // Cycle Shift+Tab to acceptEdits
      await input.key("\x1b[Z")
      if (isPatched) {
        await input.waitFor(
          () =>
            screen().includes("SL mode=acceptEdits flat=medium nested=medium") &&
            screen().includes("accept edits on") &&
            emptyPrompt(line()),
          "patched acceptEdits statusline update",
        )
      } else {
        await input.waitFor(
          () => screen().includes("accept edits on") && emptyPrompt(line()),
          "stock acceptEdits mode switch",
        )
      }

      // Cycle Shift+Tab to plan
      await input.key("\x1b[Z")
      if (isPatched) {
        await input.waitFor(
          () =>
            screen().includes("SL mode=plan flat=medium nested=medium") &&
            screen().includes("plan mode on") &&
            emptyPrompt(line()),
          "patched plan statusline update",
        )
      } else {
        await input.waitFor(() => screen().includes("plan mode on") && emptyPrompt(line()), "stock plan mode switch")
      }

      // Cycle Shift+Tab back toward default (handling optional auto mode step if offered)
      await input.key("\x1b[Z")
      if (isPatched) {
        await input.waitFor(
          () =>
            (screen().includes("SL mode=default flat=medium nested=medium") ||
              screen().includes("SL mode=auto flat=medium nested=medium")) &&
            emptyPrompt(line()),
          "patched post-plan statusline update",
        )
        if (screen().includes("SL mode=auto flat=medium nested=medium")) {
          await input.key("\x1b[Z")
          await input.waitFor(
            () => screen().includes("SL mode=default flat=medium nested=medium") && emptyPrompt(line()),
            "patched return to default statusline update",
          )
        }
      }

      await submitPtyText(input, "/exit")
      expect(await child.exited).toBe(0)

      const records = readCapturedPayloads(capturePath)
      expect(records.length).toBeGreaterThanOrEqual(isPatched ? 4 : 1)
      if (isPatched) {
        const seenModes = records.map((record) => record.permission_mode)
        expect(seenModes[0]).toBe("default")
        expect(seenModes).toContain("acceptEdits")
        expect(seenModes).toContain("plan")
        expect(seenModes.at(-1)).toBe("default")
        for (const record of records) {
          expect(record.effort_level).toBe("medium")
          expect(record.effort?.level).toBe("medium")
        }
      } else {
        for (const record of records) {
          expect("permission_mode" in record).toBe(false)
          expect("effort_level" in record).toBe(false)
          expect(record.effort?.level).toBe("medium")
        }
      }
      expect(stub.requests.some((request) => request.path.endsWith("/messages"))).toBe(false)
    } finally {
      try {
        child.kill()
      } catch {}
      pty.close()
      terminal.dispose()
      await stub.stop()
    }
  }
}, 140000)

test("statusline JSON emits effort_level null and omits nested effort on non-effort models only in patched", async () => {
  for (const isPatched of [false, true]) {
    const binary = isPatched ? patched : control
    const stub = await startClaudeApiStub({
      responder(request) {
        if (request.path.endsWith("/count_tokens")) return Response.json({ input_tokens: 1 })
        return respond(request, [{ type: "text", text: "UNEXPECTED_TURN" }])
      },
    })
    const probeDir = mkdtempSync(resolve(suite, "capture-noeffort-"))
    const capturePath = resolve(probeDir, "statusline.jsonl")
    const command = observerCommand(capturePath)
    const home = makeHome({
      statusLine: { type: "command", command },
    })
    const { pty, input, screen, line, terminal } = ptyHarness()
    const child = Bun.spawn(
      [binary, "--setting-sources", "user", "--permission-mode", "default", "--model", "claude-3-5-haiku-20241022"],
      {
        cwd: home,
        env: baseEnv(home, stub.baseUrl),
        terminal: pty,
      },
    )
    try {
      const expectedMount = isPatched
        ? "SL mode=default flat=null nested=OMITTED"
        : "SL mode=OMITTED flat=OMITTED nested=OMITTED"
      await input.waitFor(
        () => screen().includes(expectedMount) && emptyPrompt(line()),
        `${isPatched ? "patched" : "stock"} non-effort statusline render`,
      )
      await submitPtyText(input, "/exit")
      expect(await child.exited).toBe(0)

      const records = readCapturedPayloads(capturePath)
      expect(records.length).toBeGreaterThanOrEqual(1)
      for (const record of records) {
        expect("effort" in record).toBe(false)
        if (isPatched) {
          expect(record.permission_mode).toBe("default")
          expect("effort_level" in record).toBe(true)
          expect(record.effort_level).toBeNull()
        } else {
          expect("permission_mode" in record).toBe(false)
          expect("effort_level" in record).toBe(false)
        }
      }
    } finally {
      try {
        child.kill()
      } catch {}
      pty.close()
      terminal.dispose()
      await stub.stop()
    }
  }
}, 140000)

async function runGdbCommandLengthProbe(binary: string, injectTarget: "mount" | "update", allowRenderError: boolean) {
  const stub = await startClaudeApiStub({
    responder(request) {
      if (request.path.endsWith("/count_tokens")) return Response.json({ input_tokens: 1 })
      return respond(request, [{ type: "text", text: "UNEXPECTED_TURN" }])
    },
  })
  const probeDir = mkdtempSync(resolve(suite, `gdb-${injectTarget}-`))
  const capturePath = resolve(probeDir, "statusline.jsonl")
  const gdbLogPath = resolve(probeDir, "gdb.log")
  const command = observerCommand(capturePath)
  const home = makeHome({
    effortLevel: "high",
    statusLine: { type: "command", command },
  })
  const { events, pty, input, screen, line, terminal } = ptyHarness(allowRenderError)
  const child = Bun.spawn(
    [
      "bash",
      "-c",
      'tty_path=$(tty); exec gdb -nx -batch --return-child-result -iex "set inferior-tty $tty_path" "$@"</dev/null >/dev/null 2>&1',
      "--",
      "-iex",
      `set logging file ${gdbLogPath}`,
      "-iex",
      `set $inject_mount = ${injectTarget === "mount" ? 1 : 0}`,
      "-iex",
      `set $inject_update = ${injectTarget === "update" ? 1 : 0}`,
      "-x",
      gdbScript,
      "--args",
      binary,
      "--setting-sources",
      "user",
      "--permission-mode",
      "default",
      "--model",
      "claude-opus-4-6",
    ],
    {
      cwd: home,
      env: baseEnv(home, stub.baseUrl),
      terminal: pty,
    },
  )
  let exitedEarly = false
  void child.exited.then(() => {
    exitedEarly = true
    events.notify()
  })
  try {
    await input.waitFor(
      () =>
        exitedEarly ||
        (allowRenderError
          ? emptyPrompt(line()) || /TypeError|ERROR/.test(screen())
          : screen().includes("SL mode=default flat=high nested=high") && emptyPrompt(line())),
      `gdb ${injectTarget} probe ready`,
    )
    let preExitScreen = screen()
    if (!exitedEarly && emptyPrompt(line())) {
      if (allowRenderError && injectTarget === "update") {
        const deadline = Date.now() + 15000
        while (Date.now() < deadline) {
          if (
            existsSync(gdbLogPath) &&
            readFileSync(gdbLogPath, "utf8").includes(
              `SL_GDB length_slowpath ${whex("statusline_update_guard_return")}`,
            )
          ) {
            break
          }
          await Bun.sleep(50)
        }
      }
      preExitScreen = screen()
      await submitPtyText(input, "/exit")
    } else if (!exitedEarly) {
      preExitScreen = screen()
      child.kill()
    }
    const exitCode = await child.exited
    const gdbLog = existsSync(gdbLogPath) ? readFileSync(gdbLogPath, "utf8") : ""
    const gdbEvents = gdbLog
      .split("\n")
      .map((entry) => entry.trim())
      .filter((entry) => entry.startsWith("SL_GDB "))
    return {
      exitCode,
      commandLengthHex: (0xfffe000000000000n + BigInt(command.length)).toString(16),
      renderedScreen: preExitScreen,
      gdbEvents,
    }
  } finally {
    try {
      child.kill()
    } catch {}
    pty.close()
    terminal.dispose()
    await stub.stop()
  }
}

test("mount and update command.length guards return 0 on nullish command in patched while stock faults into the command-length guard site", async () => {
  const stockMount = await runGdbCommandLengthProbe(control, "mount", true)
  expect(stockMount.gdbEvents).toContain("SL_GDB mount_injected")
  expect(stockMount.gdbEvents).toContain(`SL_GDB length_slowpath ${whex("statusline_mount_guard_patched")}`)
  expect(stockMount.gdbEvents.some((entry) => entry.startsWith("SL_GDB mount_after "))).toBe(false)

  const patchedMount = await runGdbCommandLengthProbe(patched, "mount", false)
  expect(patchedMount.exitCode).toBe(0)
  expect(patchedMount.gdbEvents).toContain("SL_GDB mount_injected")
  expect(patchedMount.gdbEvents).toContain("SL_GDB mount_after fffe000000000000")
  expect(patchedMount.gdbEvents).toContain(`SL_GDB update_after ${patchedMount.commandLengthHex}`)
  expect(patchedMount.gdbEvents.some((entry) => entry.startsWith("SL_GDB length_slowpath "))).toBe(false)

  const stockUpdate = await runGdbCommandLengthProbe(control, "update", true)
  expect(stockUpdate.gdbEvents).toContain(`SL_GDB mount_after ${stockUpdate.commandLengthHex}`)
  expect(stockUpdate.gdbEvents).toContain("SL_GDB update_injected")
  expect(stockUpdate.gdbEvents).toContain(`SL_GDB length_slowpath ${whex("statusline_update_guard_return")}`)
  expect(stockUpdate.gdbEvents.some((entry) => entry.startsWith("SL_GDB update_after "))).toBe(false)
  expect(stockUpdate.renderedScreen.includes("SL mode=")).toBe(false)

  const patchedUpdate = await runGdbCommandLengthProbe(patched, "update", false)
  expect(patchedUpdate.exitCode).toBe(0)
  expect(patchedUpdate.gdbEvents).toContain(`SL_GDB mount_after ${patchedUpdate.commandLengthHex}`)
  expect(patchedUpdate.gdbEvents).toContain("SL_GDB update_injected")
  expect(patchedUpdate.gdbEvents).toContain("SL_GDB update_after fffe000000000000")
  expect(patchedUpdate.gdbEvents.some((entry) => entry.startsWith("SL_GDB length_slowpath "))).toBe(false)
  expect(patchedUpdate.renderedScreen).toContain("SL mode=default flat=high nested=high")
}, 180000)

test("blocked --hide-builtin-footer CLI option and command-less statusLine schema remain rejected in stock and patched", async () => {
  for (const binary of [control, patched]) {
    const home = makeHome({
      statusLine: {
        type: "command",
        hideBuiltinFooter: true,
        disabledFooter: ["shortcuts", "mode-cycle"],
      },
    })
    const cliResult = Bun.spawnSync([binary, "--hide-builtin-footer"], {
      cwd: home,
      env: baseEnv(home, "http://127.0.0.1:9"),
      stdout: "pipe",
      stderr: "pipe",
      timeout: 15000,
    })
    expect(cliResult.exitCode).not.toBe(0)
    expect(cliResult.stderr.toString("utf8")).toContain("unknown option '--hide-builtin-footer'")

    const stub = await startClaudeApiStub()
    const { pty, input, screen, terminal } = ptyHarness()
    const child = Bun.spawn([binary, "--setting-sources", "user", "--permission-mode", "default"], {
      cwd: home,
      env: baseEnv(home, stub.baseUrl),
      terminal: pty,
    })
    try {
      await input.waitFor(
        () =>
          screen().includes("Settings Error") &&
          screen().includes("statusLine.command: Expected string, but received undefined"),
        "command-less statusLine triggers native fn#10089 schema rejection dialog",
      )
      await input.key("\x1b[B")
      await input.waitFor(() => /❯\s*2\.\s*Exit and fix manually/.test(screen()), "focus Exit and fix manually")
      await input.key("\r")
      await child.exited
    } finally {
      try {
        child.kill()
      } catch {}
      pty.close()
      terminal.dispose()
      await stub.stop()
    }
  }
}, 120000)
