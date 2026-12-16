import { expect, test } from "bun:test"
import {
  chmodSync,
  closeSync,
  constants,
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  watch,
  writeFileSync,
} from "node:fs"
import { basename, resolve } from "node:path"
import { directory, stock } from "../../patch/aot-linux"
import { startClaudeApiStub } from "../helpers/claude-api-stub"
import { checkNative, debuggerArgs } from "./native-observer"

const root = resolve(import.meta.dir, "../../..")
const answer = "AOT_REPLAY_ANSWER"

// AOT 2.1.347 enumerates failed batches under the bootstrap UUID, before
// --session-id takes effect. Hold the initial config read until --debug
// exposes that UUID. Only rename the seed, preserving its run ID and bytes.
function stageBatch(home: string, seed: string, match: boolean) {
  const config = resolve(home, ".claude.json")
  const debug = resolve(home, ".claude/debug")
  const queue = resolve(home, ".claude/telemetry")
  mkdirSync(debug, { recursive: true })
  mkdirSync(queue, { recursive: true })
  const name = basename(seed)
  const initial = resolve(queue, name)
  copyFileSync(seed, initial)
  expect(Bun.spawnSync(["mkfifo", config]).exitCode).toBe(0)
  const fifo = openSync(config, constants.O_RDWR | constants.O_NONBLOCK)
  writeFileSync(fifo, "{}")
  const regular = resolve(home, "config-ready")
  writeFileSync(regular, "{}")
  let path = ""
  const observer = watch(debug, (_, file) => {
    if (path || !file?.endsWith(".txt")) return
    const id = file.slice(0, -4)
    path = match ? resolve(queue, name.replace(name.split(".")[1], id)) : initial
    if (match) renameSync(initial, path)
    renameSync(regular, config)
    closeSync(fifo)
  })
  return {
    close() {
      observer.close()
      if (!path) closeSync(fifo)
    },
    get path() {
      return path
    },
  }
}

async function launch(suite: string, binary: string, seed?: string, match = false, observe = false) {
  const home = mkdtempSync(resolve(suite, "run-"))
  const batch = seed ? stageBatch(home, seed, match) : undefined
  const stub = await startClaudeApiStub({ text: answer })
  let tunnels = 0
  const proxy = Bun.listen({
    hostname: "127.0.0.1",
    port: 0,
    socket: {
      data(socket, bytes) {
        if (bytes.toString().startsWith("CONNECT api.anthropic.com:443 ")) tunnels++
        socket.end("HTTP/1.1 403 Forbidden\r\nContent-Length: 0\r\nConnection: close\r\n\r\n")
      },
    },
  })
  try {
    const local = `http://127.0.0.1:${proxy.port}`
    const command = Bun.spawn(
      [
        ...(observe
          ? debuggerArgs()
          : ["strace", "-ff", "-qq", "-yy", "-s", "0", "-e", "trace=read,write,openat", "-o", "io"]),
        binary,
        "--debug",
        ...(seed ? ["--session-id", basename(seed).split(".")[1]] : []),
        "--tools",
        "",
        "--output-format",
        "json",
        "-p",
        "local replay control",
      ],
      {
        cwd: home,
        timeout: 20000,
        stdout: "pipe",
        stderr: "pipe",
        env: {
          HOME: home,
          PATH: process.env.PATH,
          SHELL: "/bin/bash",
          ANTHROPIC_BASE_URL: stub.baseUrl,
          ANTHROPIC_API_KEY: "sk-ant-local-dummy",
          HTTP_PROXY: local,
          HTTPS_PROXY: local,
          NO_PROXY: "127.0.0.1",
          DISABLE_AUTOUPDATER: "1",
        },
      },
    )
    const [exit, out, err] = await Promise.all([
      command.exited,
      new Response(command.stdout).text(),
      new Response(command.stderr).text(),
    ])
    expect(exit, err).toBe(0)
    const result = JSON.parse(out)
    expect(result.result).toBe(answer)
    expect(stub.requests.filter((r) => r.path === "/v1/messages")).toHaveLength(1)
    const files = [
      ...new Bun.Glob(".claude/telemetry/1p_failed_events.*.json").scanSync({ cwd: home, dot: true, absolute: true }),
    ]
    let read = 0
    let written = 0
    let opens = 0
    if (batch && seed) {
      expect(result.session_id).toBe(basename(seed).split(".")[1])
      expect(basename(batch.path) !== basename(seed)).toBe(match)
      expect(files).toContain(batch.path)
      expect(readFileSync(batch.path).equals(readFileSync(seed))).toBe(true)
      if (observe) {
        checkNative(home, binary === resolve(suite, "claude"), "replay", exit, [])
        return { files, tunnels, opens, read, written }
      }
      const traces = readdirSync(home).filter((f) => /^io\.\d+$/.test(f))
      // A missing read trace cannot count as a negative replay result.
      let configRead = false
      for (const file of traces) {
        for (const line of readFileSync(resolve(home, file), "utf8").split("\n")) {
          if (line.startsWith("read(") && line.includes(`<${home}/.claude.json>`)) configRead = true
          if (!line.includes(`<${batch.path}>`)) continue
          if (line.startsWith("openat(")) opens++
          const bytes = Number(/= (\d+)$/.exec(line)?.[1] ?? 0)
          if (line.startsWith("read(")) read += bytes
          if (line.startsWith("write(")) written += bytes
        }
      }
      expect(configRead).toBe(true)
    }
    return { files, tunnels, opens, read, written }
  } finally {
    batch?.close()
    stub.stop()
    proxy.stop(true)
  }
}

test("the stock startup exporter replays a prior failed batch while the host policy leaves it untouched", async () => {
  const suite = mkdtempSync(resolve(root, "staging/aot-spool-"))
  try {
    const original = resolve(suite, "claude")
    copyFileSync(resolve(root, stock), original)
    const hash = new Bun.CryptoHasher("sha256")
    for await (const chunk of Bun.file(original).stream()) hash.update(chunk)
    expect(hash.digest("hex")).toBe("4e4eea994ca6eb684ac161b897e1871aa286d900b57cd7a0a813c96cdc394fb9")
    chmodSync(original, 0o700)
    const prior = await launch(suite, original)
    expect(prior.files).toHaveLength(1)
    const seed = prior.files[0]
    const bytes = readFileSync(seed)
    expect(JSON.parse(bytes.toString().split("\n")[0]).event_data.event_id).toBeTruthy()
    const control = await launch(suite, original, seed)
    const replay = await launch(suite, original, seed, true)
    const patched = await launch(suite, resolve(root, directory, "claude"), seed, true)
    expect(control.opens).toBe(0)
    expect(control.read).toBe(0)
    expect(control.written).toBe(0)
    expect(replay.opens).toBeGreaterThan(0)
    expect(replay.read).toBe(bytes.length)
    expect(replay.written).toBe(bytes.length)
    // A denied CONNECT proves an attempt only. Require the old batch to be
    // read in full and persisted again, independently of new shutdown events.
    expect(replay.tunnels).toBe(control.tunnels + 1)
    expect(patched.opens).toBe(0)
    expect(patched.read).toBe(0)
    expect(patched.written).toBe(0)
    expect(patched.tunnels).toBe(0)
    expect(patched.files).toHaveLength(1)
    // Each tracer needs exclusive ptrace ownership. Repeat the matched case
    // under the debugger with the same seed and require the same proxy counts.
    const nativeStock = await launch(suite, original, seed, true, true)
    const nativePatched = await launch(suite, resolve(root, directory, "claude"), seed, true, true)
    expect(nativeStock.tunnels).toBe(replay.tunnels)
    expect(nativePatched.tunnels).toBe(0)
    expect(nativePatched.files).toHaveLength(1)
  } finally {
    rmSync(suite, { recursive: true, force: true })
  }
}, 90000)
