import { expect, test } from "bun:test"
import { validateEgressBaseline } from "../../debug/aot/egress-gate"
import {
  redactXrayEvent,
  replayBaseline,
  type TlsLiveXrayOptions,
  TlsLiveXrayStream,
  type XrayEvent,
} from "../../debug/aot/xray"

function frame(tag: "SSNI" | "SSLW", text: string | Buffer, ptr = 1n) {
  const head = Buffer.alloc(16)
  head.write(tag)
  head.writeUInt32LE(Buffer.byteLength(text), 4)
  head.writeBigUInt64LE(ptr, 8)
  return Buffer.concat([head, Buffer.from(text)])
}

function capture(frames: Buffer[], options: TlsLiveXrayOptions = {}) {
  const events: XrayEvent[] = []
  const stream = new TlsLiveXrayStream({
    detectHostIdentity: false,
    ...options,
    onEvent: (event) => events.push(event),
  })
  for (const f of frames) stream.push(f)
  stream.finish()
  const summary = events.find((e) => e.type === "session_summary")
  if (!summary) throw new Error("Missing summary")
  return { events, summary }
}

function request(path: string, body: string, headers: string[] = []) {
  return [
    frame("SSNI", "localhost"),
    frame(
      "SSLW",
      [`POST ${path} HTTP/1.1`, ...headers, `Content-Length: ${Buffer.byteLength(body)}`, "", body].join("\r\n"),
    ),
  ]
}

test("cloud header and form secrets stay out of live events, derived samples and replay", () => {
  const frames = request(
    "/login=v1?apiKey=private-query?still-private-query&marker=visible",
    "password=private-user@example.invalid&pass%77ord=private-encoded&password=private-repeat#private-suffix&api-key=private-api&marker=PUBLIC_CANARY",
    [
      "Content-Type: application/x-www-form-urlencoded; charset=UTF-8",
      "api-key: private-api-header",
      "X-Goog-Api-Key: private-goog@example.invalid",
      "X-Amz-Security-Token: /home/private-session",
      "X-Auth-Token: private-token",
      "X-Custom: visible",
    ],
  )
  const raw = capture(frames, { redactSecrets: false })
  expect(JSON.stringify(raw.events)).toContain("private-")
  const live = capture(frames, { sentinels: ["private-", "PUBLIC_CANARY"] })
  for (const events of [live.events, raw.events.map((event) => redactXrayEvent(event, true))]) {
    expect(JSON.stringify(events)).not.toContain("private-")
    const req = events.find((event) => event.type === "request")
    expect(req?.headers["X-Custom"]).toBe("visible")
    expect(req?.bodyPreview).toContain("PUBLIC_CANARY")
  }
  expect(live.summary.findingCounts.high).toBe(1)
})

test("query redaction cannot consume subsequent JSON field names during replay", () => {
  const body = JSON.stringify({
    url: "/path=v1?api_key=private-key",
    password: "first private-suffix",
    marker: "visible",
  })
  const frames = request("/login", body)
  const raw = capture(frames, { redactSecrets: false })
  for (const events of [capture(frames).events, raw.events.map((event) => redactXrayEvent(event, true))]) {
    expect(JSON.stringify(events)).not.toContain("private-")
    expect(events.find((e) => e.type === "request")?.bodyPreview).toContain("visible")
  }
})

test("JSON aliases and truncated credentials are redacted before preview and leak detection", () => {
  const frames = request(
    "/login",
    JSON.stringify({
      auth: { clientSecret: "private-client", apiKey: "private-api", "access-token": "private-value".repeat(40) },
    }),
  )
  const raw = capture(frames, { redactSecrets: false })
  expect(JSON.stringify(raw.events)).toContain("private-")
  expect(JSON.stringify(capture(frames).events)).not.toContain("private-")
  expect(JSON.stringify(raw.events.map((event) => redactXrayEvent(event, true)))).not.toContain("private-")
})

test("opaque and HTTP/2 sentinel matching respects connection boundaries, UTF-8 and prior hits", () => {
  const options = { sentinels: ["SAMPLE", "样本", "SAMPLE_EXTRA_LONG"] }
  for (const prefix of ["PRI * HTTP/2.0\r\n\r\nSM\r\n\r\n", "opaque bytes\r\n"]) {
    const start = [frame("SSNI", "localhost"), frame("SSLW", prefix)]
    const chunks = [...Buffer.from("SAMPLE样本")].map((byte) => frame("SSLW", Buffer.from([byte])))
    const result = capture([...start, ...chunks, frame("SSLW", "other")], options)
    expect(result.summary.findingCounts.high).toBe(2)
    expect(capture([...start, frame("SSLW", "SAMP"), ...start, frame("SSLW", "LE")], options).summary.verdict).toBe(
      "CLEAN",
    )
    expect(
      capture(
        [
          ...start,
          frame("SSLW", "SAMP"),
          frame("SSNI", "localhost", 2n),
          frame("SSLW", prefix, 2n),
          frame("SSLW", "LE", 2n),
        ],
        options,
      ).summary.verdict,
    ).toBe("CLEAN")
  }
})

test("new unpopulated user_id keys trigger drift during both live and replay comparisons", async () => {
  const baseline = validateEgressBaseline(
    await Bun.file(
      new URL("../../../docs/records/2026-12-28-aot-egress-baseline-2.1.358-linux-x64.json", import.meta.url),
    ).json(),
  )
  const body = JSON.stringify({ metadata: { user_id: JSON.stringify({ novel_key: "" }) } })
  const result = capture(request("/v1/messages?beta=true", body), { baseline })
  const req = result.events.find((event) => event.type === "request")
  if (!req) throw new Error("Missing request")
  expect(req.classification.baselineDrift?.addedMetadataUserIdKeys).toEqual(["novel_key"])
  expect(req.classification.baselineDrift?.addedMetadataUserIdPopulatedKeys).toEqual([])
  expect(result.summary.verdict).toBe("WARN")
  expect(replayBaseline(baseline, req).driftParts.join(" ")).toContain("novel_key")
})
