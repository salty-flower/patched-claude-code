// macOS Keychain adapter (darwin-arm64 only).
//
// Resolves all 17 native credential/keychain/prefetch bindings from
// `patches/explicit-macos-keychain.toml` against the in-memory patched
// `darwin-arm64` staged graph — so `just adapter-check` verifies every Keychain
// binding even on Linux CI. Also exports `resolveKeychainBindingsFromTexts`
// so `keychain-graph-harness.ts` can instrument rendered temp copies through
// the exact same resolver.

import { existsSync } from "node:fs"
import { join } from "node:path"
import { type AstMatch, prepareAstTransformPatches } from "../../lib/ast-transform-patches"
import {
  type Adapter,
  AdapterResolutionError,
  adapterTargetVersion,
  type ParsedAstNode,
  type Platform,
  parseModuleNodes,
  type Resolved,
  ROOT,
  requireActivePatch,
  requireCapture,
  resolved,
} from "./core"
import { loadCachedPatchFile, patchedFileText, patchFeatureGraph } from "./graph-cache"

const FEATURE = "macos-keychain"
const PATCH_FILE = "explicit-macos-keychain.toml"
const PLATFORM: Platform = "darwin-arm64"

export type KeychainBinding = { file: string; name: string; source: string }

export type KeychainRoleName =
  | "oauthSaver"
  | "accessor"
  | "legacyWrite"
  | "legacyReadSync"
  | "legacyReadAsync"
  | "legacyDelete"
  | "legacyDeleteOuter"
  | "resume"
  | "doctor"
  | "pluginEval"
  | "prefetch"
  | "enableConfigs"
  | "initSinks"
  | "legacyReadSyncPublic"
  | "legacyReadAsyncPublic"
  | "cleanup"
  | "prefetchDone"

export type MacosKeychainBindings = Record<KeychainRoleName, Resolved<KeychainBinding>>

/**
 * Resolve all 17 macOS Keychain native bindings from a map of `{ filename -> text }`.
 * Used both by `adapter.load("darwin-arm64")` (in-memory patched staged graph)
 * and by `keychain-graph-harness.ts` (temp rendered fixture graph).
 */
export function resolveKeychainBindingsFromTexts(
  texts: Map<string, string>,
  root: string,
  version: string,
): Record<KeychainRoleName, KeychainBinding> {
  const parsed = new Map<string, ParsedAstNode[]>()
  const nodes = (file: string): ParsedAstNode[] => {
    let result = parsed.get(file)
    if (!result) {
      const text = texts.get(file)
      if (text === undefined) {
        throw new AdapterResolutionError(
          "OWNER_MISSING",
          FEATURE,
          PLATFORM,
          file,
          `Missing Keychain graph owner ${file}`,
        )
      }
      result = parseModuleNodes(text, FEATURE, PLATFORM, file, file)
      parsed.set(file, result)
    }
    return result
  }

  const findFunction = (
    role: string,
    markers: string[],
    name?: string,
    owner?: string,
    match?: AstMatch,
  ): KeychainBinding => {
    const found: KeychainBinding[] = []
    let matchCount = 0
    for (const [file, text] of texts) {
      if ((owner && file !== owner) || !markers.every((marker) => text.includes(marker))) continue
      const result = match
        ? prepareAstTransformPatches(
            text,
            [{ name: role, ast: { schema: 1, match }, transform: { op: "prepend_function_body", code: "" } }],
            { collectMatches: true },
          ).results[0]
        : undefined
      if (match && !result?.ok) {
        throw new AdapterResolutionError(
          "LAYOUT_CHANGED",
          FEATURE,
          PLATFORM,
          role,
          `Cannot resolve native ${role} in ${file}: ${result?.message ?? "missing AST result"}`,
        )
      }
      if (result) {
        matchCount += result.matches
        if (result.matches !== 1) continue
      }
      for (const node of nodes(file)) {
        if (node.type !== "FunctionDeclaration") continue
        if (result && (node.start !== result.start || node.end !== result.end)) continue
        const id = node.id as { name?: string } | undefined
        const source = text.slice(node.start, node.end)
        if (id?.name && (!name || id.name === name) && markers.every((marker) => source.includes(marker))) {
          found.push({ file, name: id.name, source })
          if (!result) matchCount++
        }
      }
    }
    const binding = found[0]
    if (matchCount !== 1 || !binding) {
      throw new AdapterResolutionError(
        matchCount === 0 ? "OWNER_MISSING" : "OWNER_AMBIGUOUS",
        FEATURE,
        PLATFORM,
        role,
        `Expected one native ${role}, found ${matchCount}`,
      )
    }
    return binding
  }

  const entries = loadCachedPatchFile(root, PATCH_FILE)
  const fromPatch = (role: string): KeychainBinding => {
    const patch = requireActivePatch(entries, version, FEATURE, PLATFORM, `explicit-macos-keychain-${role}-`, role)
    const match = patch.ast?.match
    if (!match || match.node !== "FunctionDeclaration") {
      throw new AdapterResolutionError(
        "LAYOUT_CHANGED",
        FEATURE,
        PLATFORM,
        role,
        `${patch.name}: expected native function locator`,
      )
    }
    return findFunction(
      role,
      [...(match.strings ?? []), ...(match.string ? [match.string] : [])],
      match.function_name,
      undefined,
      match,
    )
  }

  const namedExport = (name: string): KeychainBinding => {
    const found: KeychainBinding[] = []
    for (const [file, text] of texts) {
      if (!text.includes(name)) continue
      for (const node of nodes(file)) {
        if (node.type !== "ExportSpecifier") continue
        if ((node.exported as { name?: string }).name === name) {
          found.push({ file, name, source: "" })
        }
      }
    }
    const binding = found[0]
    if (found.length !== 1 || !binding) {
      throw new AdapterResolutionError(
        found.length === 0 ? "SYMBOL_MISSING" : "SYMBOL_AMBIGUOUS",
        FEATURE,
        PLATFORM,
        name,
        `Expected one native ${name} export, found ${found.length}`,
      )
    }
    return binding
  }

  const oauthSaver = fromPatch("propagate-write-failures")
  const accessor = fromPatch("storage-bridge")
  const legacyWrite = fromPatch("legacy-api-key-write")
  const legacyReadSync = fromPatch("legacy-api-key-sync-read")
  const legacyReadAsync = fromPatch("legacy-api-key-async-read")
  const legacyDelete = fromPatch("legacy-api-key-delete")
  const legacyDeleteOuter = fromPatch("propagate-legacy-delete-failures")
  const resume = fromPatch("session-store-resume")
  const doctor = fromPatch("doctor-probe")
  const pluginEval = fromPatch("plugin-eval")
  const prefetch = fromPatch("disable-default-prefetch")
  const enableConfigs = namedExport("enableConfigs")
  const initSinks = namedExport("initSinks")

  const legacyReadSyncPublic = findFunction(
    "legacyReadSync public wrapper",
    [`=${legacyReadSync.name}();`, ".value"],
    undefined,
    legacyReadSync.file,
  )
  const legacyReadAsyncPublic = findFunction(
    "legacyReadAsync public wrapper",
    [`=${legacyReadAsync.name}();`, ".promise"],
    undefined,
    legacyReadAsync.file,
  )
  const cleanupName = requireCapture(resume.source, FEATURE, PLATFORM, "resume cleanup", /throw await ([\w$]+)\(/)
  const cleanup = findFunction("resume cleanup", [], cleanupName, resume.file)
  const pending = requireCapture(prefetch.source, FEATURE, PLATFORM, "prefetch promise", /([\w$]+)=Promise\.all\(/)
  const prefetchDone = findFunction("prefetch completion", [`if(!${pending})return;await`], undefined, prefetch.file)

  return {
    oauthSaver,
    accessor,
    legacyWrite,
    legacyReadSync,
    legacyReadAsync,
    legacyDelete,
    legacyDeleteOuter,
    resume,
    doctor,
    pluginEval,
    prefetch,
    enableConfigs,
    initSinks,
    legacyReadSyncPublic,
    legacyReadAsyncPublic,
    cleanup,
    prefetchDone,
  }
}

const cache = new Map<string, MacosKeychainBindings>()

function load(platform: Platform): MacosKeychainBindings {
  if (platform !== PLATFORM) {
    throw new AdapterResolutionError("PATCH_MISSING", FEATURE, platform, "platform", `${FEATURE} is darwin-arm64 only`)
  }
  const version = adapterTargetVersion()
  const key = `${ROOT}\0${version}\0${platform}`
  const hit = cache.get(key)
  if (hit) return hit

  const ctx = patchFeatureGraph(ROOT, version, PLATFORM, PATCH_FILE)
  const texts = new Map<string, string>()
  for (const file of ctx.bundle.files) {
    if (file.path === "cli.js") continue
    texts.set(file.path, patchedFileText(ctx, file.path))
  }
  const resolvedMap = resolveKeychainBindingsFromTexts(texts, ROOT, version)
  const out = {} as MacosKeychainBindings
  for (const [role, binding] of Object.entries(resolvedMap) as Array<[KeychainRoleName, KeychainBinding]>) {
    out[role] = resolved(binding, binding.file, role)
  }
  cache.set(key, out)
  return out
}

export function hasDarwinStagedGraph(root: string = ROOT, version: string = adapterTargetVersion()): boolean {
  return existsSync(join(root, "staging", version, "graph", PLATFORM, "cli.js"))
}

export const adapter: Adapter<MacosKeychainBindings> = {
  feature: FEATURE,
  platforms: [PLATFORM],
  load,
}
