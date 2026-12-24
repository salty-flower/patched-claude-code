import { strict as assert } from "node:assert"
import { existsSync, lstatSync, readdirSync, readFileSync } from "node:fs"
import { resolve } from "node:path"
import { pathToFileURL } from "node:url"
import { parseSync } from "oxc-parser"
import { loadPatchObligationRegistry, obligationKey } from "../lib/patch-obligations"

export const AOT_FEATURE_KINDS = ["preload", "mod-hook"] as const
export type AotFeatureKind = (typeof AOT_FEATURE_KINDS)[number]

export type AotManifestFeature = {
  name: string
  kind: AotFeatureKind
  file: string
  events: string[]
  rationale_ref?: string
  obligation_ids: string[]
}

export type PackageSourcesOptions = {
  repoRoot?: string
  aotRoot?: string
  knownObligationIds?: ReadonlySet<string>
  skipReferenceRangeCheck?: boolean
}

const DEFAULT_REPO_ROOT = resolve(import.meta.dir, "../..")
const FEATURE_NAME_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const EVENT_NAME_RE = /^[a-z]+(?:\.[a-z]+)+$/
const OBLIGATION_ID_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*\/[a-z0-9]+(?:-[a-z0-9]+)*$/
const RATIONALE_REF_RE = /^(reference\/v2\.1\.88\/sources\/.+)#L(\d+)-L(\d+)$/
const ALLOWED_TOP_LEVEL_KEYS = new Set(["schema", "features"])
const ALLOWED_FEATURE_KEYS = new Set(["name", "kind", "file", "events", "rationale_ref", "obligation_ids"])

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function assertUniqueStrings(values: unknown, label: string, pattern: RegExp, allowEmpty: boolean): string[] {
  assert(Array.isArray(values), `${label}: expected string array`)
  if (!allowEmpty) assert(values.length > 0, `${label}: must not be empty`)
  const seen = new Set<string>()
  const out: string[] = []
  for (const [index, item] of values.entries()) {
    assert(typeof item === "string" && pattern.test(item), `${label}[${index}]: invalid value ${String(item)}`)
    assert(!seen.has(item), `${label}: duplicate value ${item}`)
    seen.add(item)
    out.push(item)
  }
  return out
}

function assertSafeRelativePath(file: unknown, label: string): string {
  assert(typeof file === "string" && file.length > 0, `${label}: expected non-empty path`)
  assert(!file.startsWith("/") && !file.includes("\\"), `${label}: path must be normalized relative`)
  const segments = file.split("/")
  assert(
    segments.every((segment) => segment.length > 0 && segment !== "." && segment !== ".."),
    `${label}: invalid path segment in ${file}`,
  )
  return file
}

export function normalizeAotFeatureShape(
  raw: unknown,
  label: string,
  knownObligationIds?: ReadonlySet<string>,
): AotManifestFeature {
  assert(isRecord(raw), `${label}: expected feature object`)
  for (const key of Object.keys(raw)) {
    assert(ALLOWED_FEATURE_KEYS.has(key), `${label}: unsupported manifest field ${key}`)
  }
  const name = raw.name
  assert(typeof name === "string" && FEATURE_NAME_RE.test(name), `${label}.name: invalid feature name ${String(name)}`)
  const kind = raw.kind
  assert(
    kind === "preload" || kind === "mod-hook",
    `${label}.kind: expected "preload" or "mod-hook", got ${String(kind)}`,
  )
  const file = assertSafeRelativePath(raw.file, `${label}.file`)
  if (kind === "preload") {
    assert.equal(file, "anti-trace.js", `${label}.file: preload feature must target anti-trace.js`)
  } else {
    assert.equal(file, `mods/hooks/${name}.js`, `${label}.file: mod-hook ${name} must target mods/hooks/${name}.js`)
  }
  const events = assertUniqueStrings(raw.events, `${label}.events`, EVENT_NAME_RE, kind === "preload")
  if (kind === "preload") {
    assert.equal(events.length, 0, `${label}.events: preload feature must not declare hook events`)
  }
  let rationaleRef: string | undefined
  if (raw.rationale_ref !== undefined) {
    assert(
      typeof raw.rationale_ref === "string" && RATIONALE_REF_RE.test(raw.rationale_ref),
      `${label}.rationale_ref: invalid reference ${String(raw.rationale_ref)}`,
    )
    rationaleRef = raw.rationale_ref
  }
  const obligationIds = assertUniqueStrings(raw.obligation_ids, `${label}.obligation_ids`, OBLIGATION_ID_RE, false)
  if (knownObligationIds) {
    for (const id of obligationIds) {
      assert(knownObligationIds.has(id), `${label}.obligation_ids: unknown obligation ${id}`)
    }
  }
  return {
    name,
    kind,
    file,
    events,
    ...(rationaleRef !== undefined ? { rationale_ref: rationaleRef } : {}),
    obligation_ids: obligationIds,
  }
}

export function validateAotReceiptFeatures(
  value: unknown,
  hashes?: Record<string, string>,
  knownObligationIds?: ReadonlySet<string>,
): AotManifestFeature[] {
  assert(Array.isArray(value) && value.length > 0, "invalid AOT receipt patches: expected non-empty array")
  const names = new Set<string>()
  const files = new Set<string>()
  let preloadCount = 0
  let modHookCount = 0
  const normalized: AotManifestFeature[] = []
  for (const [index, entry] of value.entries()) {
    let feature: AotManifestFeature
    try {
      feature = normalizeAotFeatureShape(entry, `receipt.patches[${index}]`, knownObligationIds)
    } catch (error) {
      throw new Error(`invalid AOT receipt patches entry: ${(error as Error).message}`)
    }
    if (names.has(feature.name)) {
      throw new Error(`invalid AOT receipt patches entry: duplicate feature name ${feature.name}`)
    }
    if (files.has(feature.file)) {
      throw new Error(`invalid AOT receipt patches entry: duplicate feature file ${feature.file}`)
    }
    if (hashes && typeof hashes[feature.file] !== "string") {
      throw new Error(`invalid AOT receipt patches entry: missing receipt hash for ${feature.file}`)
    }
    names.add(feature.name)
    files.add(feature.file)
    if (feature.kind === "preload") preloadCount++
    else modHookCount++
    normalized.push(feature)
  }
  if (preloadCount !== 1 || modHookCount === 0) {
    throw new Error("invalid AOT receipt patches entry: expected one preload and at least one mod-hook feature")
  }
  return normalized
}

type AstNode = Record<string, unknown>

function visitAst(value: unknown, visitor: (node: AstNode) => void): void {
  if (!value || typeof value !== "object") return
  if (Array.isArray(value)) {
    for (const item of value) visitAst(item, visitor)
    return
  }
  const node = value as AstNode
  if (typeof node.type === "string") visitor(node)
  for (const child of Object.values(node)) {
    if (child && typeof child === "object") visitAst(child, visitor)
  }
}

function stringLiteralValue(node: unknown): string | null {
  if (!isRecord(node)) return null
  if ((node.type === "Literal" || node.type === "StringLiteral") && typeof node.value === "string") {
    return node.value
  }
  return null
}

function extractModHookEvents(file: string, source: string): string[] {
  const parsed = parseSync(file, source, { lang: "js", sourceType: "module" })
  assert.equal(parsed.errors.length, 0, `${file}: JS parse error: ${parsed.errors[0]?.message ?? "unknown"}`)
  let registerFn: AstNode | null = null
  for (const statement of parsed.program.body as unknown as AstNode[]) {
    if (statement.type !== "ExportNamedDeclaration" || !isRecord(statement.declaration)) continue
    const decl = statement.declaration
    if (decl.type === "FunctionDeclaration" && isRecord(decl.id) && decl.id.name === "register") {
      assert(!registerFn, `${file}: duplicate exported register function`)
      registerFn = decl
    }
  }
  assert(registerFn, `${file}: mod-hook must export function register(on, ...)`)
  const params = Array.isArray(registerFn.params) ? (registerFn.params as AstNode[]) : []
  const firstParam = params[0]
  assert(
    isRecord(firstParam) && firstParam.type === "Identifier" && typeof firstParam.name === "string",
    `${file}: exported register function must take an 'on' callback identifier as first parameter`,
  )
  const onIdentifier = firstParam.name
  const events: string[] = []
  visitAst(registerFn.body, (node) => {
    if (node.type !== "CallExpression" || !isRecord(node.callee)) return
    if (node.callee.type !== "Identifier" || node.callee.name !== onIdentifier) return
    const args = Array.isArray(node.arguments) ? node.arguments : []
    const eventName = stringLiteralValue(args[0])
    assert(
      typeof eventName === "string" && EVENT_NAME_RE.test(eventName),
      `${file}: ${onIdentifier}(...) must register a static hook event literal`,
    )
    events.push(eventName)
  })
  assert(events.length > 0, `${file}: mod-hook registers zero hook events`)
  assert.equal(new Set(events).size, events.length, `${file}: duplicate on(...) event registration`)
  return events
}

export function assertPreloadHasNoHookRegistrations(file: string, source: string): void {
  const parsed = parseSync(file, source, { lang: "js", sourceType: "module" })
  assert.equal(parsed.errors.length, 0, `${file}: JS parse error: ${parsed.errors[0]?.message ?? "unknown"}`)
  for (const statement of parsed.program.body as unknown as AstNode[]) {
    if (statement.type === "ExportNamedDeclaration" && isRecord(statement.declaration)) {
      const decl = statement.declaration
      assert(
        !(decl.type === "FunctionDeclaration" && isRecord(decl.id) && decl.id.name === "register"),
        `${file}: preload module must not export a Mod hook register() function`,
      )
    }
  }
}

function verifyRegisterDispatchModule(registerSource: string, expectedHookFiles: ReadonlySet<string>): void {
  const parsed = parseSync("mods/hooks/register.js", registerSource, { lang: "js", sourceType: "module" })
  assert.equal(
    parsed.errors.length,
    0,
    `mods/hooks/register.js: JS parse error: ${parsed.errors[0]?.message ?? "unknown"}`,
  )
  const importedAliasToFile = new Map<string, string>()
  const importedFiles = new Set<string>()
  let registerBody: unknown = null

  for (const statement of parsed.program.body as unknown as AstNode[]) {
    if (statement.type === "ImportDeclaration") {
      const specifier = isRecord(statement.source) ? stringLiteralValue(statement.source) : null
      assert(
        typeof specifier === "string" && specifier.startsWith("./") && specifier.endsWith(".js"),
        `mods/hooks/register.js: unexpected import source ${String(specifier)}`,
      )
      const normalizedFile = `mods/hooks/${specifier.slice(2)}`
      assert(!importedFiles.has(normalizedFile), `mods/hooks/register.js: duplicate import ${normalizedFile}`)
      importedFiles.add(normalizedFile)
      const specifiers = Array.isArray(statement.specifiers) ? (statement.specifiers as AstNode[]) : []
      assert.equal(specifiers.length, 1, `mods/hooks/register.js: expected single register import from ${specifier}`)
      const spec = specifiers[0]
      assert(
        isRecord(spec) &&
          spec.type === "ImportSpecifier" &&
          isRecord(spec.imported) &&
          spec.imported.name === "register" &&
          isRecord(spec.local) &&
          typeof spec.local.name === "string",
        `mods/hooks/register.js: import from ${specifier} must import { register as <alias> }`,
      )
      importedAliasToFile.set(spec.local.name, normalizedFile)
    } else if (statement.type === "ExportNamedDeclaration" && isRecord(statement.declaration)) {
      const decl = statement.declaration
      if (decl.type === "FunctionDeclaration" && isRecord(decl.id) && decl.id.name === "register") {
        registerBody = decl.body
      }
    }
  }

  assert(registerBody, "mods/hooks/register.js: missing export function register(on, options)")
  assert.deepEqual(
    [...importedFiles].sort(),
    [...expectedHookFiles].sort(),
    "mods/hooks/register.js imports do not match declared mod-hook files",
  )

  const calledFiles = new Set<string>()
  visitAst(registerBody, (node) => {
    if (node.type !== "CallExpression" || !isRecord(node.callee) || node.callee.type !== "Identifier") return
    const targetFile = importedAliasToFile.get(node.callee.name as string)
    if (targetFile) {
      assert(!calledFiles.has(targetFile), `mods/hooks/register.js: duplicate dispatch to ${targetFile}`)
      calledFiles.add(targetFile)
    }
  })
  assert.deepEqual(
    [...calledFiles].sort(),
    [...expectedHookFiles].sort(),
    "mods/hooks/register.js does not dispatch every declared mod-hook module",
  )
}

function loadKnownObligationIds(repoRoot: string): Set<string> {
  const registry = loadPatchObligationRegistry(repoRoot)
  return new Set(registry.obligations.map(obligationKey))
}

export function packageSources(toml?: string, options: PackageSourcesOptions = {}) {
  const repoRoot = options.repoRoot ?? DEFAULT_REPO_ROOT
  const aotRoot = options.aotRoot ?? resolve(repoRoot, "runtime/aot")
  const read = (relativePath: string): Buffer => {
    const fullPath = resolve(aotRoot, relativePath)
    assert(existsSync(fullPath) && lstatSync(fullPath).isFile(), `missing AOT source file: ${relativePath}`)
    return readFileSync(fullPath)
  }

  const rawManifestText = toml ?? read("manifest.toml").toString("utf8")
  const parsed = Bun.TOML.parse(rawManifestText) as unknown
  assert(isRecord(parsed), "AOT manifest: expected TOML table")
  for (const key of Object.keys(parsed)) {
    assert(ALLOWED_TOP_LEVEL_KEYS.has(key), `AOT manifest: unsupported top-level field ${key}`)
  }
  assert.equal(parsed.schema, 1, `AOT manifest: expected schema = 1, got ${String(parsed.schema)}`)
  assert(Array.isArray(parsed.features) && parsed.features.length > 0, "AOT manifest: expected non-empty [[features]]")

  const knownObligationIds = options.knownObligationIds ?? loadKnownObligationIds(repoRoot)
  const files = new Map<string, Buffer>()
  for (const staticPath of ["mods/.claude-plugin/plugin.json", "mods/hooks/hooks.json", "mods/hooks/register.js"]) {
    files.set(staticPath, read(staticPath))
  }
  assert.deepEqual(JSON.parse(read("mods/hooks/hooks.json").toString("utf8")), { modules: ["./register.js"] })

  const seenNames = new Set<string>()
  const seenFiles = new Set<string>()
  const expectedHookFiles = new Set<string>()
  const patches: AotManifestFeature[] = []
  let preloadCount = 0

  for (const [index, rawFeature] of parsed.features.entries()) {
    const feature = normalizeAotFeatureShape(rawFeature, `features[${index}]`, knownObligationIds)
    assert(!seenNames.has(feature.name), `duplicate AOT feature name: ${feature.name}`)
    assert(!seenFiles.has(feature.file), `duplicate AOT feature file: ${feature.file}`)
    seenNames.add(feature.name)
    seenFiles.add(feature.file)

    if (feature.rationale_ref !== undefined && !options.skipReferenceRangeCheck) {
      const ref = RATIONALE_REF_RE.exec(feature.rationale_ref)
      assert(ref, `invalid rationale_ref format: ${feature.name}`)
      const refPath = resolve(repoRoot, ref[1])
      assert(existsSync(refPath) && lstatSync(refPath).isFile(), `missing rationale_ref target: ${feature.name}`)
      const startLine = Number(ref[2])
      const endLine = Number(ref[3])
      const totalLines = readFileSync(refPath, "utf8").trimEnd().split("\n").length
      assert(
        startLine > 0 && startLine <= endLine && endLine <= totalLines,
        `invalid rationale_ref range: ${feature.name}`,
      )
    }

    const bytes = read(feature.file)
    assert(bytes.length > 0 && !bytes.includes(0), `invalid source bytes in ${feature.file}`)
    const sourceText = bytes.toString("utf8")

    if (feature.kind === "preload") {
      preloadCount++
      assertPreloadHasNoHookRegistrations(feature.file, sourceText)
    } else {
      expectedHookFiles.add(feature.file)
      const actualEvents = extractModHookEvents(feature.file, sourceText)
      assert.deepEqual(
        actualEvents,
        feature.events,
        `declared events for ${feature.name} (${JSON.stringify(feature.events)}) do not match on(...) registrations (${JSON.stringify(actualEvents)})`,
      )
    }

    files.set(feature.file, bytes)
    patches.push(feature)
  }

  assert.equal(preloadCount, 1, `AOT manifest must declare exactly 1 preload feature, got ${preloadCount}`)
  assert(expectedHookFiles.size > 0, "AOT manifest must declare at least 1 mod-hook feature")

  const hooksDir = resolve(aotRoot, "mods/hooks")
  const diskHookFiles = readdirSync(hooksDir)
    .filter((entry) => entry.endsWith(".js") && entry !== "register.js")
    .map((entry) => `mods/hooks/${entry}`)
    .sort()
  assert.deepEqual(
    diskHookFiles,
    [...expectedHookFiles].sort(),
    "AOT manifest mod-hook files do not match runtime/aot/mods/hooks/*.js on disk",
  )

  const registerSource = files.get("mods/hooks/register.js")?.toString("utf8") ?? ""
  verifyRegisterDispatchModule(registerSource, expectedHookFiles)

  return { files, patches }
}

export function composeTargetPreloadSource(
  baseFiles: ReadonlyMap<string, Buffer>,
  preload: { sourceFile: string; appendSourceFiles?: string[] },
  options: { repoRoot?: string; aotRoot?: string } = {},
): Buffer | undefined {
  const base = baseFiles.get(preload.sourceFile)
  if (!base) return undefined
  if (!preload.appendSourceFiles?.length) return base

  const repoRoot = options.repoRoot ?? DEFAULT_REPO_ROOT
  const aotRoot = options.aotRoot ?? resolve(repoRoot, "runtime/aot")
  const chunks: Buffer[] = [base]
  for (const extraFile of preload.appendSourceFiles) {
    const safePath = assertSafeRelativePath(extraFile, "preload.appendSourceFiles")
    const fullPath = resolve(aotRoot, safePath)
    assert(existsSync(fullPath) && lstatSync(fullPath).isFile(), `missing AOT preload append file: ${safePath}`)
    const bytes = readFileSync(fullPath)
    assert(bytes.length > 0 && !bytes.includes(0), `invalid source bytes in ${safePath}`)
    assertPreloadHasNoHookRegistrations(safePath, bytes.toString("utf8"))
    chunks.push(Buffer.from("\n"), bytes)
  }
  return Buffer.concat(chunks)
}

const WITNESS_OPTIONS = { sectionId: "test", expectedSha256: "test", replacement: "test" }

export async function verifyRegistrations(toml?: string, options: PackageSourcesOptions = {}) {
  const repoRoot = options.repoRoot ?? DEFAULT_REPO_ROOT
  const aotRoot = options.aotRoot ?? resolve(repoRoot, "runtime/aot")
  const { patches } = packageSources(toml, options)

  const expectedAllEvents: string[] = []
  for (const feature of patches) {
    if (feature.kind !== "mod-hook") continue
    expectedAllEvents.push(...feature.events)
    const modUrl = pathToFileURL(resolve(aotRoot, feature.file)).href
    const mod = (await import(modUrl)) as { register: (on: (name: string) => void, opts?: unknown) => void }
    const moduleEvents: string[] = []
    mod.register((name: string) => moduleEvents.push(name), WITNESS_OPTIONS)
    assert.deepEqual(
      moduleEvents,
      feature.events,
      `runtime registration mismatch in ${feature.file}: expected ${JSON.stringify(feature.events)}, got ${JSON.stringify(moduleEvents)}`,
    )
  }

  const registerUrl = pathToFileURL(resolve(aotRoot, "mods/hooks/register.js")).href
  const { register } = (await import(registerUrl)) as {
    register: (on: (name: string) => void, opts?: unknown) => void
  }
  const dispatchedEvents: string[] = []
  register((name: string) => dispatchedEvents.push(name), WITNESS_OPTIONS)
  assert.deepEqual(dispatchedEvents.sort(), expectedAllEvents.sort())
}
