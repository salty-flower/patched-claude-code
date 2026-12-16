import { afterAll, beforeAll, expect, test } from "bun:test"
import { chmodSync, copyFileSync, cpSync, mkdtempSync, rmSync } from "node:fs"
import { resolve } from "node:path"
import { Terminal } from "@xterm/headless"
import { directory, stock } from "../../patch/aot-linux"
import { startClaudeApiStub } from "../helpers/claude-api-stub"
import { EventConditions } from "../helpers/event-conditions"
import { emptyPrompt, submitPtyText } from "../helpers/pty-input"
import { conversationText, hasToolResult, messageText, requestBody, respond } from "../helpers/workflow-history-stub"

const root = resolve(import.meta.dir, "../../..")
const suite = mkdtempSync(resolve(root, "staging/aot-mods-"))
const control = resolve(suite, "claude")
const patched = resolve(root, directory, "claude")
const plugin = resolve(suite, "plugin")
const replacement = "AOT_REVIEWED_SECTION"
const digest = "sha256-RplQ8k9Fh8umBDqFnOWcGLSTOYM3VpWZt+1WYfqZX6E="
const answer = "LOCAL_READ_DONE"
const witness = "LOCAL_READ_BODY"
const filename = "example.txt"

// Pin the native section in the received prompt without copying its prose.
// The 2.1.347 lean_body in this fixture spans 2,025 UTF-16 code units.
function countNativeSections(system: string) {
  let count = 0
  for (const start of system.matchAll(/^/gm)) {
    const text = system.slice(start.index, start.index + 2025)
    const hash = new Bun.CryptoHasher("sha256").update(text).digest("base64")
    if (`sha256-${hash}` === digest) count++
  }
  return count
}

beforeAll(async () => {
  copyFileSync(resolve(root, stock), control)
  const hash = new Bun.CryptoHasher("sha256")
  for await (const chunk of Bun.file(control).stream()) hash.update(chunk)
  expect(hash.digest("hex")).toBe("4e4eea994ca6eb684ac161b897e1871aa286d900b57cd7a0a813c96cdc394fb9")
  chmodSync(control, 0o700)
  // Inline plugin loading may generate type declarations. Keep the build output immutable.
  cpSync(resolve(root, directory, "mods"), plugin, { recursive: true })
})
afterAll(() => rmSync(suite, { recursive: true, force: true }))

async function session(binary: string, withPlugin: boolean, expectedSha256: string) {
  const home = mkdtempSync(resolve(suite, "home-"))
  const file = resolve(home, filename)
  await Bun.write(file, witness)
  const apiKey = "sk-ant-local-dummy"
  await Bun.write(
    resolve(home, ".claude.json"),
    JSON.stringify({
      hasCompletedOnboarding: true,
      lastOnboardingVersion: "2.1.347",
      theme: "dark",
      customApiKeyResponses: { approved: [apiKey], rejected: [] },
      projects: { [home]: { hasTrustDialogAccepted: true } },
    }),
  )
  const options = { sectionId: "lean_body", expectedSha256, replacement }
  await Bun.write(
    resolve(home, ".claude/settings.json"),
    JSON.stringify({ pluginConfigs: { "patched-claude-code": { options } } }),
  )
  const stub = await startClaudeApiStub({
    responder(request) {
      if (requestBody(request).tools?.some((t) => t.name === "Read") && !hasToolResult(request, "toolu_read")) {
        return respond(
          request,
          [{ type: "tool_use", name: "Read", id: "toolu_read", input: { file_path: file } }],
          "tool_use",
        )
      }
      return respond(request, [{ type: "text", text: answer }])
    },
  })
  const events = new EventConditions()
  const terminal = new Terminal({ allowProposedApi: true, cols: 118, rows: 44 })
  const row = (n: number) => terminal.buffer.active.getLine(n)?.translateToString(true).replaceAll("\u00a0", " ") ?? ""
  const line = () => row(terminal.buffer.active.baseY + terminal.buffer.active.cursorY)
  const screen = () =>
    Array.from({ length: terminal.rows }, (_, i) => row(terminal.buffer.active.viewportY + i)).join("\n")
  const pty = new Bun.Terminal({
    cols: terminal.cols,
    rows: terminal.rows,
    data(_, bytes) {
      terminal.write(bytes, () => {
        if (/TypeError|ReferenceError|React error #\d+/.test(screen())) events.fail(new Error("render error"))
        else events.notify()
      })
    },
  })
  const child = Bun.spawn(
    [
      binary,
      ...(withPlugin ? ["--plugin-dir", plugin] : []),
      "--setting-sources",
      "user",
      "--strict-mcp-config",
      "--tools",
      "Read",
      "--allowedTools",
      "Read",
    ],
    {
      terminal: pty,
      cwd: home,
      timeout: 30000,
      killSignal: "SIGKILL",
      env: {
        HOME: home,
        PATH: process.env.PATH,
        SHELL: "/bin/bash",
        TERM: "xterm-256color",
        ANTHROPIC_BASE_URL: stub.baseUrl,
        ANTHROPIC_API_KEY: apiKey,
        HTTP_PROXY: stub.baseUrl,
        HTTPS_PROXY: stub.baseUrl,
        NO_PROXY: "127.0.0.1",
        DISABLE_AUTOUPDATER: "1",
        DISABLE_ERROR_REPORTING: "1",
        CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
      },
    },
  )
  const key = async (text: string) => {
    pty.write(text)
  }
  const waitFor = (predicate: () => boolean, description: string) => events.waitFor(predicate, description)
  void child.exited.then((code) => events.fail(new Error(`PTY exited ${code}`)))
  const input = { line, key, waitFor }
  try {
    await submitPtyText(input, "Read the local fixture")
    await waitFor(
      () => screen().includes(answer) && emptyPrompt(line()) && !screen().includes("esc to interrupt"),
      "Read answer",
    )
    await key("\x0f")
    await waitFor(
      () => screen().includes("Showing detailed transcript") && screen().includes("Read 1 line"),
      "expanded Read result",
    )
    const rows = screen()
      .split("\n")
      .filter((s) => s.includes("Read 1 line"))
    expect(rows).toHaveLength(1)
    const result = rows[0].trim()
    await key("\x0f")
    await waitFor(() => !screen().includes("Showing detailed transcript") && emptyPrompt(line()), "return to prompt")
    await submitPtyText(input, "/exit")
    expect(await child.exited).toBe(0)
    const turns = stub.requests.filter((r) => requestBody(r).tools?.some((t) => t.name === "Read"))
    expect(turns).toHaveLength(2)
    expect(hasToolResult(turns[1], "toolu_read")).toBe(true)
    expect(conversationText(turns[1])).toContain(witness)
    const counts = turns.map((r) => {
      const system = messageText(requestBody(r).system)
      const count = system.split(replacement).length - 1
      expect(countNativeSections(system) + count).toBe(1)
      return count
    })
    return { result, counts }
  } catch (error) {
    throw new Error(`${binary} plugin=${withPlugin}\n${screen()}`, { cause: error })
  } finally {
    if (child.exitCode === null) child.kill("SIGKILL")
    await child.exited
    pty.close()
    terminal.dispose()
    stub.stop()
  }
}

const native = { result: "⎿  Read 1 line", counts: [0, 0] }
const suffix = `⎿  Read 1 line (${filename})`
test("stock renders a plain Read result and keeps the native prompt", async () => {
  expect(await session(control, false, digest)).toEqual(native)
}, 35000)
test("patched without Mods preserves both native results", async () => {
  expect(await session(patched, false, digest)).toEqual(native)
}, 35000)
test("packaged Mods replace a reviewed section once and add the basename to text Read", async () => {
  expect(await session(patched, true, digest)).toEqual({ result: suffix, counts: [1, 1] })
}, 35000)
test("a stale digest keeps native prompt text while Read still renders the basename", async () => {
  expect(await session(patched, true, digest.replace("Rpl", "Vpl"))).toEqual({ result: suffix, counts: [0, 0] })
}, 35000)
