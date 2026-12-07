// Shared staged-graph and candidate-filtered patching cache for Layer-2 adapters.
//
// A dual-graph target has ~3,700 JS files (~86 MB) per platform. Reading the
// staged graph once per process and narrowing Babel AST passes to sound
// candidate files turns `just adapter-check` from minutes into seconds without
// changing patch composition or bundle-wide match-count semantics.

import { join } from "node:path"
import { patchApplies } from "../../lib/apply-patches"
import { type AstTransformPatch, prepareAstTransformPatches } from "../../lib/ast-transform-patches"
import {
  applyPatchEntriesToGraphBundle,
  type GraphPatchOutcome,
  type LoadedGraphBundle,
  loadGraphBundle,
} from "../../lib/graph-bundle"
import { loadPatchEntriesFromFile, type PatchEntry } from "../../lib/patch-files"
import {
  candidateFilesForPatches,
  decodedAstMatchTokens,
  decodeJsEscapes,
  fileMatchesPatchPrefilter,
  rawAstMatchTokens,
  safeAstMatchTokens,
  unanchorSourceRegex,
} from "../../lib/patch-prefilter"
import { extractEnclosingPatchedFunction } from "../helpers/patched-function"
import type { Platform } from "./core"

export {
  candidateFilesForPatches,
  decodedAstMatchTokens,
  decodeJsEscapes,
  fileMatchesPatchPrefilter,
  rawAstMatchTokens,
  safeAstMatchTokens,
  unanchorSourceRegex,
}

export type GraphFileEntry = { path: string; text: string }

export type LocatedRange = { file: string; matches: number; start: number; end: number }

export type FeaturePatchContext = {
  root: string
  version: string
  platform: Platform
  patchFile: string
  bundle: LoadedGraphBundle
  entries: PatchEntry[]
  active: PatchEntry[]
  candidateFiles: GraphFileEntry[]
  outcome: GraphPatchOutcome
  anchors: Map<PatchEntry, LocatedRange[]>
  extracted: Map<string, { file: string; original: string; patched: string }>
}

const stagedGraphs = new Map<string, LoadedGraphBundle>()
const patchFileEntries = new Map<string, PatchEntry[]>()
const featureContexts = new Map<string, FeaturePatchContext>()

export function loadStagedGraph(root: string, version: string, platform: Platform): LoadedGraphBundle {
  const graphDir = join(root, "staging", version, "graph", platform)
  const key = `${graphDir}\0${platform}`
  let bundle = stagedGraphs.get(key)
  if (!bundle) {
    bundle = loadGraphBundle(graphDir, platform)
    stagedGraphs.set(key, bundle)
  }
  return bundle
}

export function loadCachedPatchFile(root: string, patchFile: string): PatchEntry[] {
  const path = join(root, "patches", patchFile)
  let entries = patchFileEntries.get(path)
  if (!entries) {
    entries = loadPatchEntriesFromFile(path)
    patchFileEntries.set(path, entries)
  }
  return entries
}

function astPatch(patch: PatchEntry): AstTransformPatch {
  if (!patch.ast || !patch.transform) throw new Error(`${patch.name}: missing AST transform metadata`)
  return { name: patch.name, expectedMatches: patch.expected_matches, ast: patch.ast, transform: patch.transform }
}

function nonAstMatchRange(source: string, patch: PatchEntry): { matches: number; start?: number; end?: number } {
  const locator = patch.locator_pattern
  if (!locator) throw new Error(`${patch.name}: missing locator`)
  const matches =
    patch.locator_kind === "literal"
      ? [...source.matchAll(new RegExp(locator.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "g"))]
      : [...source.matchAll(new RegExp(locator, "g"))]
  const first = matches[0]
  const last = matches.at(-1)
  return { matches: matches.length, start: first?.index, end: last ? last.index + last[0].length : undefined }
}

/**
 * Patch a feature's candidate files in memory against the cached staged graph,
 * preserving production batch composition and bundle-level match counts.
 */
export function patchFeatureGraph(
  root: string,
  version: string,
  platform: Platform,
  patchFile: string,
): FeaturePatchContext {
  const key = `${root}\0${version}\0${platform}\0${patchFile}`
  const cached = featureContexts.get(key)
  if (cached) return cached

  const bundle = loadStagedGraph(root, version, platform)
  const entries = loadCachedPatchFile(root, patchFile)
  const active = entries.filter(
    (entry) => patchApplies(entry, version) && (!entry.platforms?.length || entry.platforms.includes(platform)),
  )
  const candidateFiles = candidateFilesForPatches(bundle.files, active)
  const candidateBundle: LoadedGraphBundle = { ...bundle, files: candidateFiles }
  const anchors = new Map<PatchEntry, LocatedRange[]>(active.map((entry) => [entry, []]))
  const hasNonAstBeforeAst = active.some(
    (entry, index) =>
      entry.locator_kind !== "ast_transform" &&
      active.slice(index + 1).some((later) => later.locator_kind === "ast_transform"),
  )
  const outcome = applyPatchEntriesToGraphBundle(candidateBundle, entries, version, {
    validateIndividually: false,
    onAstFileResults: hasNonAstBeforeAst
      ? undefined
      : (filePath, batchEntries, results) => {
          for (let i = 0; i < batchEntries.length; i++) {
            const result = results[i]
            const batchEntry = batchEntries[i]
            if (
              result?.ok &&
              batchEntry &&
              result.matches > 0 &&
              result.start !== undefined &&
              result.end !== undefined
            ) {
              anchors.get(batchEntry)?.push({
                file: filePath,
                matches: result.matches,
                start: result.start,
                end: result.end,
              })
            }
          }
        },
  })

  const astEntries = hasNonAstBeforeAst ? active.filter((entry) => entry.locator_kind === "ast_transform") : []
  const astBatch = astEntries.map(astPatch)
  for (const { path, text } of candidateFiles) {
    if (astBatch.length > 0) {
      const prepared = prepareAstTransformPatches(text, astBatch, { collectMatches: true, independent: true })
      for (let i = 0; i < astEntries.length; i++) {
        const result = prepared.results[i]
        const astEntry = astEntries[i]
        if (!astEntry) continue
        if (!result?.ok) throw new Error(`${astEntry.name}: ${path}: ${result?.message ?? "missing AST result"}`)
        if (result.matches > 0) {
          if (result.start === undefined || result.end === undefined) {
            throw new Error(`${astEntry.name}: missing native match range`)
          }
          anchors.get(astEntry)?.push({ file: path, matches: result.matches, start: result.start, end: result.end })
        }
      }
    }
    for (const entry of active) {
      if (entry.locator_kind === "ast_transform") continue
      const range = nonAstMatchRange(text, entry)
      if (range.matches > 0) {
        if (range.start === undefined || range.end === undefined) {
          throw new Error(`${entry.name}: missing native match range`)
        }
        anchors.get(entry)?.push({ file: path, matches: range.matches, start: range.start, end: range.end })
      }
    }
  }

  const ctx: FeaturePatchContext = {
    root,
    version,
    platform,
    patchFile,
    bundle,
    entries,
    active,
    candidateFiles,
    outcome,
    anchors,
    extracted: new Map(),
  }
  featureContexts.set(key, ctx)
  return ctx
}

/** Return the patched text for a file if modified, else its staged text. */
export function patchedFileText(ctx: FeaturePatchContext, filePath: string): string {
  const modified = ctx.outcome.texts.get(filePath)
  if (modified !== undefined) return modified
  const original = ctx.bundle.files.find((file) => file.path === filePath)
  if (!original) throw new Error(`missing graph file: ${ctx.platform}/${filePath}`)
  return original.text
}

/** Return the single file a patch anchored in inside `ctx`. */
export function anchoredOwnerFile(
  ctx: FeaturePatchContext,
  patch: PatchEntry,
): { file: string; original: string; patched: string } {
  const located = ctx.anchors.get(patch) ?? []
  const total = located.reduce((sum, anchor) => sum + anchor.matches, 0)
  const firstLocated = located[0]
  if (located.length !== 1 || !firstLocated || total !== (patch.expected_matches ?? 1)) {
    throw new Error(`${patch.name}: expected one native graph target, found ${located.length} files / ${total} matches`)
  }
  const file = firstLocated.file
  const originalEntry = ctx.bundle.files.find((item) => item.path === file)
  if (!originalEntry) throw new Error(`${patch.name}: missing original file ${file}`)
  return {
    file,
    original: originalEntry.text,
    patched: patchedFileText(ctx, file),
  }
}

/** Extract the patched enclosing function around `patch` from `ctx`. */
export function extractPatchedFunction(
  ctx: FeaturePatchContext,
  patch: PatchEntry,
): { file: string; original: string; patched: string } {
  const cached = ctx.extracted.get(patch.name)
  if (cached) return cached
  const located = ctx.anchors.get(patch) ?? []
  const total = located.reduce((sum, anchor) => sum + anchor.matches, 0)
  const anchor = located[0]
  if (located.length !== 1 || !anchor || total !== (patch.expected_matches ?? 1)) {
    throw new Error(`${patch.name}: expected one native graph target, found ${located.length} files / ${total} matches`)
  }
  const originalEntry = ctx.bundle.files.find((item) => item.path === anchor.file)
  if (!originalEntry) throw new Error(`${patch.name}: missing original file ${anchor.file}`)
  const patchedText = patchedFileText(ctx, anchor.file)
  const extracted = extractEnclosingPatchedFunction(
    originalEntry.text,
    patchedText,
    anchor.start,
    anchor.end,
    patch.name,
  )
  const result = { file: anchor.file, ...extracted }
  ctx.extracted.set(patch.name, result)
  return result
}

/** Reset caches (intended for unit tests only). */
export function clearAdapterGraphCache(): void {
  stagedGraphs.clear()
  patchFileEntries.clear()
  featureContexts.clear()
}
