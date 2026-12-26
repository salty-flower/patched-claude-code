import { afterAll, beforeAll, expect, test } from "bun:test"
import { chmodSync, copyFileSync, cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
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
// The 2.1.358 lean_body in this fixture spans 2,025 UTF-16 code units.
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
  expect(hash.digest("hex")).toBe("b4867406bbf4053e627d466a46dde08b509962e4f0cd240deefc08ed440617d5")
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
      lastOnboardingVersion: "2.1.358",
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

const readDone = "LOCAL_READ_FIXTURE_DONE"
const longReadName = "this-is-a-very-long-file-name-for-clipping-check.txt"

function makePdf(text: string): Buffer {
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 200] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    (() => {
      const stream = `BT /F1 18 Tf 20 100 Td (${text}) Tj ET`
      return `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`
    })(),
  ]
  let out = "%PDF-1.4\n"
  const offsets: number[] = []
  for (let index = 0; index < objects.length; index++) {
    offsets.push(out.length)
    out += `${index + 1} 0 obj\n${objects[index]}\nendobj\n`
  }
  const xref = out.length
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  for (const offset of offsets) out += `${String(offset).padStart(10, "0")} 00000 n \n`
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  return Buffer.from(out)
}

function resultRows(screen: string) {
  return screen
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.startsWith("⎿"))
}

function resultBlock(screen: string) {
  const lines = screen.split("\n")
  const start = lines.findIndex((line) => line.trim().startsWith("⎿"))
  expect(start).toBeGreaterThanOrEqual(0)
  const parts: string[] = []
  for (let index = start; index < lines.length; index++) {
    const line = lines[index].trim()
    if (!line) break
    parts.push(line)
  }
  return parts.join("")
}

async function readFixtureSession(
  binary: string,
  withPlugin: boolean,
  options: { cols?: number; longName?: boolean } = {},
) {
  const home = mkdtempSync(resolve(suite, "read-home-"))
  const files = resolve(home, "files")
  mkdirSync(files, { recursive: true })
  const textFile = resolve(files, options.longName ? longReadName : "note.txt")
  writeFileSync(textFile, "alpha\nbeta\n")
  const calls: { file_path: string; pages?: string }[] = [{ file_path: textFile }]
  const basenames = [options.longName ? longReadName : "note.txt"]
  if (!options.longName) {
    const imageFile = resolve(files, "pixel.png")
    writeFileSync(
      imageFile,
      Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR4nGP4/x8AAwAB//wl3FEAAAAASUVORK5CYII=",
        "base64",
      ),
    )
    const notebookFile = resolve(files, "cells.ipynb")
    writeFileSync(
      notebookFile,
      JSON.stringify({
        cells: [
          { cell_type: "markdown", source: ["# Title"], metadata: {} },
          { cell_type: "code", source: ["print('hi')"], metadata: {}, outputs: [], execution_count: null },
        ],
        metadata: { kernelspec: { name: "python3", display_name: "Python 3" } },
        nbformat: 4,
        nbformat_minor: 5,
      }),
    )
    const pdfFile = resolve(files, "doc.pdf")
    const pagesFile = resolve(files, "pages.pdf")
    const pdf = makePdf("Hello PDF")
    writeFileSync(pdfFile, pdf)
    writeFileSync(pagesFile, pdf)
    calls.push(
      { file_path: imageFile },
      { file_path: notebookFile },
      { file_path: pdfFile },
      { file_path: pagesFile, pages: "1-1" },
    )
    basenames.push("pixel.png", "cells.ipynb", "doc.pdf", "pages.pdf")
  }
  const apiKey = "sk-ant-local-dummy"
  writeFileSync(
    resolve(home, ".claude.json"),
    JSON.stringify({
      hasCompletedOnboarding: true,
      lastOnboardingVersion: "2.1.358",
      theme: "dark",
      customApiKeyResponses: { approved: [apiKey], rejected: [] },
      projects: { [home]: { hasTrustDialogAccepted: true } },
    }),
  )
  await Bun.write(
    resolve(home, ".claude/settings.json"),
    JSON.stringify({
      pluginConfigs: {
        "patched-claude-code": { options: { sectionId: "lean_body", expectedSha256: digest, replacement } },
      },
    }),
  )
  let nextCall = 0
  const answered = new Set<string>()
  const stub = await startClaudeApiStub({
    responder(request) {
      const body = requestBody(request)
      for (const message of body.messages ?? []) {
        if (!Array.isArray(message.content)) continue
        for (const block of message.content) {
          if (block.type === "tool_result" && typeof block.tool_use_id === "string") {
            answered.add(block.tool_use_id)
          }
        }
      }
      if (nextCall < calls.length && body.tools?.some((tool) => tool.name === "Read")) {
        const id = `toolu_fixture_${nextCall}`
        if (!answered.has(id)) {
          const input = calls[nextCall]
          nextCall += 1
          return respond(request, [{ type: "tool_use", id, name: "Read", input }], "tool_use")
        }
      }
      return respond(request, [{ type: "text", text: readDone }])
    },
  })
  const events = new EventConditions()
  const terminal = new Terminal({ allowProposedApi: true, cols: options.cols ?? 160, rows: 64 })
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
      timeout: 35000,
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
  const waitFor = (predicate: () => boolean, description: string) => events.waitFor(predicate, description)
  void child.exited.then((code) => events.fail(new Error(`PTY exited ${code}`)))
  try {
    await waitFor(() => screen().includes("❯"), "Read fixture prompt")
    pty.write("Read the local fixtures\r")
    await waitFor(
      () => screen().includes(readDone) && emptyPrompt(line()) && !screen().includes("esc to interrupt"),
      "Read fixture answer",
    )
    const initial = screen()
    pty.write("\x0f")
    await waitFor(
      () => screen().includes("Showing detailed transcript") && resultRows(screen()).length >= calls.length,
      "expanded Read fixture rows",
    )
    const expanded = screen()
    pty.write("\x0f")
    await waitFor(
      () => !screen().includes("Showing detailed transcript") && emptyPrompt(line()),
      "collapsed Read fixture rows",
    )
    const collapsed = screen()
    pty.write("/exit\r")
    expect(await child.exited).toBe(0)
    return { initial, expanded, collapsed, basenames }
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

async function suggestionSurface(binary: string, withPlugin: boolean) {
  const home = mkdtempSync(resolve(suite, "suggest-home-"))
  const apiKey = "sk-ant-local-dummy"
  writeFileSync(
    resolve(home, ".claude.json"),
    JSON.stringify({
      hasCompletedOnboarding: true,
      lastOnboardingVersion: "2.1.358",
      theme: "dark",
      customApiKeyResponses: { approved: [apiKey], rejected: [] },
      projects: { [home]: { hasTrustDialogAccepted: true } },
    }),
  )
  const stub = await startClaudeApiStub({ text: answer })
  const terminal = new Terminal({ allowProposedApi: true, cols: 160, rows: 48 })
  const row = (n: number) => terminal.buffer.active.getLine(n)?.translateToString(true).replaceAll("\u00a0", " ") ?? ""
  const screen = () =>
    Array.from({ length: terminal.rows }, (_, i) => row(terminal.buffer.active.viewportY + i)).join("\n")
  const pty = new Bun.Terminal({
    cols: terminal.cols,
    rows: terminal.rows,
    data(_, bytes) {
      terminal.write(bytes)
    },
  })
  const child = Bun.spawn(
    [binary, ...(withPlugin ? ["--plugin-dir", plugin] : []), "--setting-sources", "user", "--tools", "Read"],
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
  const sleep = (ms: number) => new Promise((resolveSleep) => setTimeout(resolveSleep, ms))
  async function waitFor(predicate: () => boolean, description: string) {
    const start = Date.now()
    while (Date.now() - start < 15000) {
      if (predicate()) return
      await sleep(100)
    }
    throw new Error(`timed out waiting for ${description}\n${screen()}`)
  }
  try {
    await waitFor(() => screen().includes("❯"), "suggestion prompt")
    await sleep(1000)
    pty.write("/lat")
    await waitFor(
      () =>
        screen().includes("❯ /lat") &&
        (withPlugin ? screen().includes(laterDescription) : /^\s*\/[a-z-]+\s+/m.test(screen())),
      "suggestion surface",
    )
    const suggestion = screen()
    await sleep(500)
    pty.write("\x15")
    await sleep(500)
    pty.write("/exit\r")
    expect(await child.exited).toBe(0)
    return suggestion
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

function groupLine(screen: string) {
  return (
    screen
      .split("\n")
      .map((line) => line.trim())
      .find((line) => /^Read \d+ files?$/.test(line)) ?? ""
  )
}

test("Read result rows keep native grouping and summaries while showing each basename", async () => {
  const stockRun = await readFixtureSession(control, false)
  const patchedRun = await readFixtureSession(patched, true)
  const stockRows = resultRows(stockRun.expanded)
  expect(stockRows).toHaveLength(5)
  expect(stockRows[0]).toBe("⎿  Read 2 lines")
  expect(stockRows[1]).toBe("⎿  Read image (68 bytes)")
  expect(stockRows[2]).toBe("⎿  Read 2 cells")
  expect(stockRows[3]).toMatch(/^⎿ {2}Read PDF \([\d.]+(?: bytes|KB|MB|GB)\)$/)
  expect(stockRows[4]).toMatch(/^⎿ {2}Read 1 page \([\d.]+(?: bytes|KB|MB|GB)\)$/)
  expect(groupLine(stockRun.initial)).toBe("Read 5 files")
  expect(groupLine(patchedRun.initial)).toBe(groupLine(stockRun.initial))
  expect(groupLine(patchedRun.collapsed)).toBe(groupLine(stockRun.initial))
  expect(resultRows(patchedRun.initial)).toEqual([])
  expect(stockRun.expanded).toContain("Showing detailed transcript")
  expect(patchedRun.expanded).toContain("Showing detailed transcript")
  expect(resultRows(patchedRun.expanded)).toEqual(
    stockRows.map((row, index) => `${row} (${patchedRun.basenames[index]})`),
  )
}, 45000)

test("narrow Read rows keep the native summary and wrap the full basename without clipping", async () => {
  const stockRun = await readFixtureSession(control, false, { cols: 48, longName: true })
  const patchedRun = await readFixtureSession(patched, true, { cols: 48, longName: true })
  const stockResult = resultBlock(stockRun.expanded)
  expect(stockResult).toBe("⎿  Read 2 lines")
  expect(resultBlock(patchedRun.expanded)).toBe(`${stockResult} (${longReadName})`)
  expect(resultRows(patchedRun.expanded)).toHaveLength(1)
}, 45000)

const laterDescription = "Schedule a prompt; use 10m or [YYYY-MM-dd] HH:mm[:ss]"
test("the packaged Mods register /later suggestion metadata once on the native surface", async () => {
  const stockScreen = await suggestionSurface(control, false)
  // 2.1.358 displays fuzzy matches even when /later is absent.
  expect(stockScreen).not.toMatch(/^\s*\/later\b/m)
  expect(stockScreen).not.toContain(laterDescription)
  const patchedScreen = await suggestionSurface(patched, true)
  expect(patchedScreen).not.toContain('No commands match "/lat"')
  const suggestionRows = patchedScreen.split("\n").filter((line) => line.includes("/later"))
  expect(suggestionRows).toHaveLength(1)
  expect(suggestionRows[0]?.trim()).toContain(`/later`)
  expect(suggestionRows[0]).toContain(laterDescription)
  expect(patchedScreen.split(laterDescription).length - 1).toBe(1)
}, 45000)
