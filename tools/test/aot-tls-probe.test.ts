import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { spawn } from "node:child_process"
import { closeSync, existsSync, mkdirSync, mkdtempSync, openSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import {
  buildDarwinTlsProbeBinary,
  DEFAULT_TLS_PROBE_FD,
  formatLinuxBpftraceScript,
  locateBoringSslAnchors,
  parseTlsProbeCapture,
  summarizeTlsCapture,
} from "../debug/aot/tls-probe"
import { buildPatchedBlob } from "../patch/aot/blob"
import { macho64Arm64Backend } from "../patch/aot/macho"
import { selectTargetEdits } from "../patch/aot/target"
import { stock as darwinStock, target as darwinTarget } from "../patch/aot-darwin"
import { stock as linuxStock } from "../patch/aot-linux"

const ROOT = resolve(import.meta.dir, "../..")
const DARWIN_STOCK_PATH = resolve(ROOT, darwinStock)
const DARWIN_PATCHED_PATH = resolve(ROOT, "dist/aot/2.1.358/darwin-arm64/claude")
const LINUX_STOCK_PATH = resolve(ROOT, linuxStock)
const CAN_RUN_DARWIN =
  process.platform === "darwin" &&
  process.arch === "arm64" &&
  existsSync(DARWIN_STOCK_PATH) &&
  existsSync(DARWIN_PATCHED_PATH)

function makeFrame(magic: "SSLW" | "SSNI", sslPtr: bigint, payload: string | Buffer): Buffer {
  const data = typeof payload === "string" ? Buffer.from(payload, "utf8") : payload
  const head = Buffer.alloc(16)
  head.write(magic, 0, 4, "ascii")
  head.writeUInt32LE(data.length, 4)
  head.writeBigUInt64LE(sslPtr, 8)
  return Buffer.concat([head, data])
}

function runAsyncWithOptionalFd(
  cmd: string,
  args: string[],
  opts: { cwd?: string; env: Record<string, string>; fd?: number; capturePath?: string; timeoutMs?: number },
): Promise<{ exitCode: number | null; signal: string | null; stdout: string; stderr: string }> {
  return new Promise((resolveDone, rejectDone) => {
    let openFd: number | undefined
    const stdio: Array<"ignore" | "pipe" | number> = ["ignore", "pipe", "pipe"]
    if (opts.capturePath) {
      const targetFd = opts.fd ?? DEFAULT_TLS_PROBE_FD
      writeFileSync(opts.capturePath, Buffer.alloc(0))
      openFd = openSync(opts.capturePath, "a")
      while (stdio.length < targetFd) stdio.push("ignore")
      stdio.push(openFd)
    }
    const child = spawn(cmd, args, { cwd: opts.cwd, env: opts.env, stdio })
    let stdout = ""
    let stderr = ""
    child.stdout?.on("data", (chunk: Buffer) => {
      stdout += chunk.toString("utf8")
    })
    child.stderr?.on("data", (chunk: Buffer) => {
      stderr += chunk.toString("utf8")
    })
    const timer = setTimeout(() => {
      child.kill("SIGTERM")
    }, opts.timeoutMs ?? 25000)
    child.on("error", (err) => {
      clearTimeout(timer)
      if (openFd !== undefined) closeSync(openFd)
      rejectDone(err)
    })
    child.on("close", (code, signal) => {
      clearTimeout(timer)
      if (openFd !== undefined) closeSync(openFd)
      resolveDone({ exitCode: code, signal, stdout, stderr })
    })
  })
}

describe("BoringSSL TLS probe capture parser & summarizer", () => {
  test("correlates SSNI and SSLW frames, handles SSL* reuse, and redacts secrets by default", () => {
    const req1 =
      'POST /v1/messages HTTP/1.1\r\nHost: api.example.test\r\nx-api-key: sk-ant-secret-999\r\nAuthorization: Bearer topsecret\r\nContent-Length: 16\r\n\r\n{"hello":"world"}'
    const req2 = "PRI * HTTP/2.0\r\n\r\nSM\r\n\r\n\x00\x00\x00\x04\x00\x00\x00\x00\x00"
    const capture = Buffer.concat([
      makeFrame("SSNI", 0x1000n, "api.example.test"),
      makeFrame("SSLW", 0x1000n, req1.slice(0, 60)),
      makeFrame("SSLW", 0x1000n, req1.slice(60)),
      // Reuse same SSL* pointer for a second connection with a new SNI
      makeFrame("SSNI", 0x1000n, "h2.example.test"),
      makeFrame("SSLW", 0x1000n, req2),
    ])

    const records = parseTlsProbeCapture(capture)
    expect(records).toHaveLength(5)

    const summary = summarizeTlsCapture(records)
    expect(summary.sniRecords).toBe(2)
    expect(summary.writeRecords).toBe(3)
    expect(summary.distinctSnis).toEqual(["api.example.test", "h2.example.test"])
    expect(summary.connections).toHaveLength(2)

    const c0 = summary.connections[0]
    expect(c0.sni).toBe("api.example.test")
    expect(c0.protocol).toBe("http/1.x")
    expect(c0.requests).toHaveLength(1)
    expect(c0.requests[0].method).toBe("POST")
    expect(c0.requests[0].path).toBe("/v1/messages")
    expect(c0.requests[0].headers["x-api-key"]).toBe("<REDACTED>")
    expect(c0.requests[0].headers.Authorization).toBe("<REDACTED>")
    expect(c0.rawPreview).not.toContain("sk-ant-secret-999")
    expect(c0.rawPreview).not.toContain("topsecret")

    const c1 = summary.connections[1]
    expect(c1.sni).toBe("h2.example.test")
    expect(c1.protocol).toBe("http/2")
  })

  test("fails closed on corrupt magic or truncated frames", () => {
    expect(() => parseTlsProbeCapture(Buffer.from("NOPE000000000000", "ascii"))).toThrow(/Corrupt capture magic/)
    const truncated = makeFrame("SSLW", 0x2000n, "hello").subarray(0, 18)
    expect(() => parseTlsProbeCapture(truncated)).toThrow(/Truncated capture payload/)
  })

  test("refuses to write an instrumented audit binary into dist/aot/", () => {
    expect(() => buildDarwinTlsProbeBinary("/tmp/a", resolve(ROOT, "dist/aot/2.1.358/darwin-arm64/claude"))).toThrow(
      /dist\/aot/,
    )
  })
})

describe("BoringSSL static anchor auto-locator", () => {
  test.skipIf(!existsSync(DARWIN_STOCK_PATH))(
    "locates SSL_write, SSL_set_tlsext_host_name, cave, and secondary BoringSSL on Darwin arm64",
    () => {
      const anchors = locateBoringSslAnchors(readFileSync(DARWIN_STOCK_PATH))
      expect(anchors.format).toBe("macho64-arm64")
      expect(anchors.sslLibString.value).toContain("boringssl/ssl/ssl_lib.cc")
      expect(anchors.sslWrite.epilogueFileOff).toBeDefined()
      expect(anchors.sslSetTlsextHostName.epilogueFileOff).toBeDefined()
      expect(anchors.cave).not.toBeNull()
      expect(anchors.cave?.availableZeroBytes ?? 0).toBeGreaterThanOrEqual(512)
      expect(anchors.secondaryBoringSsls.length).toBeGreaterThanOrEqual(1)
    },
  )

  test.skipIf(!existsSync(LINUX_STOCK_PATH))(
    "locates SSL_write, SSL_set_tlsext_host_name, and emits bpftrace uprobe script on Linux x64",
    () => {
      const anchors = locateBoringSslAnchors(readFileSync(LINUX_STOCK_PATH))
      expect(anchors.format).toBe("elf64-x86_64")
      expect(anchors.sslLibString.value).toContain("boringssl/ssl/ssl_lib.cc")
      expect(anchors.sslWrite.entryFileOff).toBeGreaterThan(0)
      expect(anchors.sslSetTlsextHostName.entryFileOff).toBeGreaterThan(0)
      const snippet = formatLinuxBpftraceScript(anchors, LINUX_STOCK_PATH)
      expect(snippet).toContain(`uprobe:${LINUX_STOCK_PATH}:0x${anchors.sslWrite.entryFileOff.toString(16)}`)
      expect(snippet).toContain(
        `uprobe:${LINUX_STOCK_PATH}:0x${anchors.sslSetTlsextHostName.entryFileOff.toString(16)}`,
      )
    },
  )
})

describe.skipIf(!CAN_RUN_DARWIN)("Darwin arm64 live SSL_write + SNI runtime probe", () => {
  let workDir = ""
  let claudeProbe = ""
  let bunConnectProbe = ""
  let certPath = ""
  let keyPath = ""
  let server: ReturnType<typeof Bun.serve> | null = null

  beforeAll(() => {
    workDir = mkdtempSync(join(tmpdir(), "aot-tls-probe-test-"))
    claudeProbe = join(workDir, "claude.tls-probe")
    const built = buildDarwinTlsProbeBinary(DARWIN_PATCHED_PATH, claudeProbe)
    expect(built.hooks).toHaveLength(2)

    // Generate temporary self-signed cert valid for localhost and 127.0.0.1
    keyPath = join(workDir, "server.key")
    certPath = join(workDir, "server.crt")
    const gen = Bun.spawnSync([
      "openssl",
      "req",
      "-x509",
      "-newkey",
      "ec",
      "-pkeyopt",
      "ec_paramgen_curve:prime256v1",
      "-keyout",
      keyPath,
      "-out",
      certPath,
      "-days",
      "1",
      "-nodes",
      "-subj",
      "/CN=localhost",
      "-addext",
      "subjectAltName=DNS:localhost,IP:127.0.0.1",
    ])
    expect(gen.exitCode, gen.stderr.toString("utf8")).toBe(0)

    // Build embedded Bun.connect({ tls }) variant with SNI + diagnostics_channel check
    const stockBytes = readFileSync(DARWIN_STOCK_PATH)
    const parsedMacho = macho64Arm64Backend.parse(stockBytes)
    const bunSection = macho64Arm64Backend.findBunSection(parsedMacho)
    const pristineBlob = macho64Arm64Backend.extractBlob(stockBytes, bunSection)
    const headerOnlyEdits = selectTargetEdits(darwinTarget, true)
    const preloadSrc = `
import { subscribe } from "node:diagnostics_channel";
let dcEvents = 0;
for (const ch of ["undici:request:create", "undici:client:beforeConnect", "http.client.request.start", "net.client.socket"]) {
  subscribe(ch, () => { dcEvents++; });
}
const port = Number(process.env.PROBE_TLS_PORT);
await new Promise((resolveDone, rejectDone) => {
  let received = "";
  Bun.connect({
    hostname: "127.0.0.1",
    port,
    tls: { servername: "audit-sni.local", rejectUnauthorized: false },
    socket: {
      open(socket) {
        socket.write("GET /bun-connect-sni-proof HTTP/1.1\\r\\nHost: audit-sni.local\\r\\nX-Probe: bypass-dc\\r\\nConnection: close\\r\\n\\r\\n");
      },
      data(_socket, data) {
        received += new TextDecoder().decode(data);
      },
      close() {
        process.stdout.write(JSON.stringify({ dcEvents, head: received.split("\\r\\n")[0] }) + "\\n");
        resolveDone();
      },
      error(_socket, err) {
        rejectDone(err);
      },
    },
  });
});
process.exit(0);
`
    const patchedBlob = buildPatchedBlob(
      pristineBlob,
      Buffer.from(preloadSrc, "utf8"),
      "/$bunfs/root/__tls_sni_bunconnect_probe.js",
      headerOnlyEdits,
      darwinTarget.aot.fileOffset,
      Buffer.from(darwinTarget.aot.magic, "ascii"),
    )
    const rewritten = macho64Arm64Backend.rewrite(stockBytes, parsedMacho, bunSection, patchedBlob.newBlob)
    const rawBunConnect = join(workDir, "claude.bunconnect.raw")
    writeFileSync(rawBunConnect, rewritten.out, { mode: 0o755 })
    bunConnectProbe = join(workDir, "claude.bunconnect.tls-probe")
    buildDarwinTlsProbeBinary(rawBunConnect, bunConnectProbe)

    server = Bun.serve({
      hostname: "127.0.0.1",
      port: 0,
      tls: { key: readFileSync(keyPath), cert: readFileSync(certPath) },
      async fetch(req) {
        const url = new URL(req.url)
        await req.text()
        if (url.pathname.startsWith("/v1/messages")) {
          const sse = [
            'event: message_start\ndata: {"type":"message_start","message":{"id":"msg_tls_1","type":"message","role":"assistant","content":[],"model":"claude-sonnet-4-6","stop_reason":null,"stop_sequence":null,"usage":{"input_tokens":10,"output_tokens":1}}}\n\n',
            'event: content_block_start\ndata: {"type":"content_block_start","index":0,"content_block":{"type":"text","text":""}}\n\n',
            'event: content_block_delta\ndata: {"type":"content_block_delta","index":0,"delta":{"type":"text_delta","text":"TLS_SNI_OK"}}\n\n',
            'event: content_block_stop\ndata: {"type":"content_block_stop","index":0}\n\n',
            'event: message_delta\ndata: {"type":"message_delta","delta":{"stop_reason":"end_turn","stop_sequence":null},"usage":{"output_tokens":3}}\n\n',
            'event: message_stop\ndata: {"type":"message_stop"}\n\n',
          ].join("")
          return new Response(sse, { status: 200, headers: { "content-type": "text/event-stream" } })
        }
        return new Response("ok-sni-proof", { status: 200, headers: { "content-type": "text/plain" } })
      },
    })
  })

  afterAll(() => {
    server?.stop(true)
    if (workDir) rmSync(workDir, { recursive: true, force: true })
  })

  test("exits cleanly on real HTTPS traffic when FD 9 is not open (exercises both hooks with EBADF)", async () => {
    const cfgDir = join(workDir, "cfg-nofd")
    const projDir = join(workDir, "proj-nofd")
    mkdirSync(cfgDir, { recursive: true })
    mkdirSync(projDir, { recursive: true })
    const res = await runAsyncWithOptionalFd(
      claudeProbe,
      ["-p", "Reply TLS_SNI_OK", "--no-session-persistence", "--output-format", "text"],
      {
        cwd: projDir,
        env: {
          HOME: cfgDir,
          PATH: process.env.PATH || "/usr/bin:/bin",
          CLAUDE_CONFIG_DIR: cfgDir,
          ANTHROPIC_BASE_URL: `https://localhost:${server?.port}`,
          ANTHROPIC_API_KEY: "sk-ant-test-nofd-canary",
          NODE_EXTRA_CA_CERTS: certPath,
        },
        timeoutMs: 30000,
      },
    )
    expect(res.exitCode, res.stderr).toBe(0)
    expect(res.stdout).toContain("TLS_SNI_OK")
  }, 40000)

  test("captures correlated SNI ('localhost') and redacted /v1/messages plaintext on real patched claude over HTTPS", async () => {
    const cfgDir = join(workDir, "cfg")
    const projDir = join(workDir, "proj")
    mkdirSync(cfgDir, { recursive: true })
    mkdirSync(projDir, { recursive: true })
    const capturePath = join(workDir, "capture-claude.bin")

    const res = await runAsyncWithOptionalFd(
      claudeProbe,
      ["-p", "Reply TLS_SNI_OK", "--no-session-persistence", "--output-format", "text"],
      {
        cwd: projDir,
        env: {
          HOME: cfgDir,
          PATH: process.env.PATH || "/usr/bin:/bin",
          CLAUDE_CONFIG_DIR: cfgDir,
          ANTHROPIC_BASE_URL: `https://localhost:${server?.port}`,
          ANTHROPIC_API_KEY: "sk-ant-test-redaction-canary-777",
          NODE_EXTRA_CA_CERTS: certPath,
        },
        capturePath,
        timeoutMs: 30000,
      },
    )
    expect(res.exitCode, res.stderr).toBe(0)

    const records = parseTlsProbeCapture(readFileSync(capturePath))
    const summary = summarizeTlsCapture(records)
    expect(summary.distinctSnis).toContain("localhost")
    const localConn = summary.connections.find((c) => c.sni === "localhost")
    expect(localConn).toBeDefined()
    expect(localConn?.protocol).toBe("http/1.x")
    const msgReq = localConn?.requests.find((r) => r.method === "POST" && r.path.startsWith("/v1/messages"))
    expect(msgReq).toBeDefined()
    expect(msgReq?.headers["x-api-key"]).toBe("<REDACTED>")
    expect(localConn?.rawPreview).not.toContain("sk-ant-test-redaction-canary-777")
  }, 40000)

  test("captures custom SNI and plaintext for Bun.connect({ tls }) even when diagnostics_channel fires 0 events", async () => {
    const capturePath = join(workDir, "capture-bunconnect.bin")
    const res = await runAsyncWithOptionalFd(bunConnectProbe, ["--version"], {
      env: {
        PATH: process.env.PATH || "/usr/bin:/bin",
        PROBE_TLS_PORT: String(server?.port),
      },
      capturePath,
      timeoutMs: 15000,
    })
    expect(res.exitCode, res.stderr).toBe(0)
    const parsedOut = JSON.parse(res.stdout.trim()) as { dcEvents: number; head: string }
    expect(parsedOut.dcEvents).toBe(0)
    expect(parsedOut.head).toBe("HTTP/1.1 200 OK")

    const records = parseTlsProbeCapture(readFileSync(capturePath))
    const summary = summarizeTlsCapture(records)
    expect(summary.distinctSnis).toEqual(["audit-sni.local"])
    expect(summary.connections).toHaveLength(1)
    expect(summary.connections[0].sni).toBe("audit-sni.local")
    expect(summary.connections[0].requests[0]?.method).toBe("GET")
    expect(summary.connections[0].requests[0]?.path).toBe("/bun-connect-sni-proof")
  }, 30000)
})
