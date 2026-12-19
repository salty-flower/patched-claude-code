// Read-only relocation helper for prior AOT edit byte patterns on a new stock ELF.
import { parseHeader } from "./image"

function ensure(ok: unknown, message: string): asserts ok {
  if (!ok) throw new Error(message)
}

const byString = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)

export type RelocatedEditStatus = "unique" | "multiple" | "missing"

export type RelocatedEdit = {
  name: string
  originalBytes: number
  previousFileOffset: string | null
  status: RelocatedEditStatus
  matchCount: number | null
  matches: string[]
  truncated: boolean
}

export type RelocationSummary = {
  total: number
  unique: number
  multiple: number
  missing: number
  uniquePatterns: number
}

export type RelocationReport = {
  schemaVersion: 1
  tool: "aot-relocate-edits"
  input: {
    sha256: string
    fileSize: number
    formatVersion: number
    stamp: string
    identity: string
  }
  summary: RelocationSummary
  edits: RelocatedEdit[]
}

export type EditableReceiptEntry = {
  name: string
  fileOffset?: number
  original: string
}

function decodeHex(hex: string, label: string): Buffer {
  ensure(hex.length > 0 && hex.length % 2 === 0 && /^[0-9a-f]+$/.test(hex), `invalid hex for ${label}`)
  return Buffer.from(hex, "hex")
}

function findMatches(file: Buffer, pattern: Buffer, maxMatches: number) {
  const matches: number[] = []
  let from = 0
  while (matches.length <= maxMatches) {
    const at = file.indexOf(pattern, from)
    if (at < 0) break
    matches.push(at)
    from = at + 1
  }
  const truncated = matches.length > maxMatches
  return { matches: matches.slice(0, maxMatches), truncated }
}

export function parseReceiptEdits(data: unknown): EditableReceiptEntry[] {
  ensure(typeof data === "object" && data !== null, "receipt must be a JSON object")
  const edits = (data as { aotEdits?: unknown }).aotEdits
  ensure(Array.isArray(edits), "receipt aotEdits must be an array")
  const seen = new Set<string>()
  const parsed: EditableReceiptEntry[] = []
  for (const edit of edits) {
    ensure(typeof edit === "object" && edit !== null, "receipt edit entry is invalid")
    const entry = edit as { name?: unknown; fileOffset?: unknown; original?: unknown }
    ensure(typeof entry.name === "string" && entry.name.length > 0, "receipt edit name is invalid")
    ensure(!seen.has(entry.name), `duplicate receipt edit name: ${entry.name}`)
    seen.add(entry.name)
    ensure(typeof entry.original === "string", `receipt edit original is invalid: ${entry.name}`)
    ensure(
      entry.fileOffset === undefined || typeof entry.fileOffset === "number",
      `receipt edit offset is invalid: ${entry.name}`,
    )
    parsed.push({
      name: entry.name,
      fileOffset: entry.fileOffset,
      original: entry.original,
    })
  }
  return parsed
}

export function searchEditPatterns(
  file: Buffer,
  edits: readonly EditableReceiptEntry[],
  maxMatches = 8,
): { edits: RelocatedEdit[]; summary: RelocationSummary } {
  ensure(Number.isSafeInteger(maxMatches) && maxMatches >= 1 && maxMatches <= 64, "maxMatches must be 1..64")
  const patterns = new Map<string, Buffer>()
  for (const edit of edits) {
    if (!patterns.has(edit.original)) patterns.set(edit.original, decodeHex(edit.original, edit.name))
  }
  const resultsByPattern = new Map<string, ReturnType<typeof findMatches>>()
  for (const [hex, pattern] of patterns) resultsByPattern.set(hex, findMatches(file, pattern, maxMatches))

  let unique = 0
  let multiple = 0
  let missing = 0
  const results = [...edits]
    .sort((a, b) => byString(a.name, b.name))
    .map((edit) => {
      const found = resultsByPattern.get(edit.original)
      ensure(found, `missing search result for ${edit.name}`)
      const status: RelocatedEditStatus = found.truncated
        ? "multiple"
        : found.matches.length === 1
          ? "unique"
          : found.matches.length === 0
            ? "missing"
            : "multiple"
      if (status === "unique") unique++
      else if (status === "multiple") multiple++
      else missing++
      return {
        name: edit.name,
        originalBytes: edit.original.length / 2,
        previousFileOffset: edit.fileOffset === undefined ? null : `0x${edit.fileOffset.toString(16)}`,
        status,
        matchCount: found.truncated ? null : found.matches.length,
        matches: found.matches.map((offset) => `0x${offset.toString(16)}`),
        truncated: found.truncated,
      } satisfies RelocatedEdit
    })
  return {
    edits: results,
    summary: {
      total: results.length,
      unique,
      multiple,
      missing,
      uniquePatterns: patterns.size,
    },
  }
}

export function relocateEdits(
  file: Buffer,
  edits: readonly EditableReceiptEntry[],
  expectedSha256: string,
  maxMatches = 8,
): RelocationReport {
  ensure(/^[0-9a-f]{64}$/.test(expectedSha256), "expected SHA-256 must be 64 lowercase hex characters")
  const sha256 = new Bun.CryptoHasher("sha256").update(file).digest("hex")
  ensure(sha256 === expectedSha256, `stock SHA-256 mismatch (got ${sha256}, expected ${expectedSha256})`)
  const header = parseHeader(file, "any")
  const { edits: results, summary } = searchEditPatterns(file, edits, maxMatches)
  return {
    schemaVersion: 1,
    tool: "aot-relocate-edits",
    input: {
      sha256,
      fileSize: file.length,
      formatVersion: header.formatVersion,
      stamp: header.stamp,
      identity: header.identity,
    },
    summary,
    edits: results,
  }
}
