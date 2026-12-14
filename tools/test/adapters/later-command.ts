// Later-command adapter.
//
// Materializes the shipped `/later` submit-hook transform against the staged
// platform graph and captures every composer/history/paste binding it calls.

import { prepareAstTransformPatches } from "../../lib/ast-transform-patches"
import {
  type Adapter,
  AdapterResolutionError,
  adapterTargetVersion,
  type Platform,
  type Resolved,
  ROOT,
  requireActivePatch,
  requireCapture,
  resolved,
} from "./core"
import { candidateFilesForPatches, loadCachedPatchFile, loadStagedGraph } from "./graph-cache"

const FEATURE = "later-command"
const PATCH_FILE = "later-command.toml"

export type LaterCommandBindings = {
  ownerFile: Resolved<string>
  submitCode: Resolved<string>
  historyIsDirectCallback: Resolved<boolean>
  mode: Resolved<string>
  input: Resolved<string>
  notify: Resolved<string>
  setInput: Resolved<string>
  setPastes: Resolved<string>
  cursor: Resolved<string>
  clear: Resolved<string>
  history: Resolved<string>
  pastes: Resolved<string>
  submit: Resolved<string>
}

const bindingsCache = new Map<string, LaterCommandBindings>()

function load(platform: Platform): LaterCommandBindings {
  const version = adapterTargetVersion()
  const key = `${ROOT}\0${version}\0${platform}`
  const cached = bindingsCache.get(key)
  if (cached) return cached

  const entries = loadCachedPatchFile(ROOT, PATCH_FILE)
  const entry = requireActivePatch(entries, version, FEATURE, platform, "later-command-submit-hook-")
  if (!entry.transform) {
    throw new AdapterResolutionError(
      "LAYOUT_CHANGED",
      FEATURE,
      platform,
      "submit transform",
      "missing submit transform",
    )
  }

  let ownerFile = entry.name
  let code: string
  if ("code" in entry.transform && !entry.transform.code.includes("%%CAPTURE:")) {
    code = entry.transform.code
  } else {
    if (!entry.ast) {
      throw new AdapterResolutionError(
        "LAYOUT_CHANGED",
        FEATURE,
        platform,
        "submit locator",
        "missing AST locator for captured submit transform",
      )
    }
    const bundle = loadStagedGraph(ROOT, version, platform)
    const candidates = candidateFilesForPatches(bundle.files, [entry])
    const chunks: Array<{ file: string; code: string }> = []
    for (const file of candidates) {
      const prepared = prepareAstTransformPatches(
        file.text,
        [{ name: entry.name, ast: entry.ast, transform: entry.transform, expectedMatches: entry.expected_matches }],
        { collectMatches: true, validateIndividually: true },
      )
      const result = prepared.results[0]
      if (!result?.ok) {
        throw new AdapterResolutionError(
          "LAYOUT_CHANGED",
          FEATURE,
          platform,
          "submit transform",
          `${file.path}: ${result?.message ?? "missing transform result"}`,
        )
      }
      if (result.matches === 0) continue
      const report = prepared.reports[0]
      if (!report || result.matches !== 1) {
        throw new AdapterResolutionError("OWNER_AMBIGUOUS", FEATURE, platform, "submit transform", file.path)
      }
      const original = file.text.slice(report.start, report.end)
      const replacement = prepared.source.slice(report.start, report.end + prepared.source.length - file.text.length)
      if (!replacement.startsWith(original)) {
        throw new AdapterResolutionError(
          "LAYOUT_CHANGED",
          FEATURE,
          platform,
          "submit guard preservation",
          "submit transform must preserve its original guard before inserting the scheduler",
        )
      }
      chunks.push({ file: file.path, code: replacement.slice(original.length) })
    }
    const firstChunk = chunks[0]
    if (chunks.length !== 1 || !firstChunk) {
      throw new AdapterResolutionError(
        chunks.length === 0 ? "OWNER_MISSING" : "OWNER_AMBIGUOUS",
        FEATURE,
        platform,
        "staged submit hook",
        `expected 1 staged submit hook, found ${chunks.length}`,
      )
    }
    ownerFile = firstChunk.file
    code = firstChunk.code
    if (!code.includes("globalThis.__acc_later_jobs") || code.includes("%%CAPTURE:")) {
      throw new AdapterResolutionError(
        "LAYOUT_CHANGED",
        FEATURE,
        platform,
        "materialized scheduler",
        "scheduler was not fully materialized",
      )
    }
  }

  if (!code.includes("pastedContentsOverride:")) {
    throw new AdapterResolutionError(
      "LAYOUT_CHANGED",
      FEATURE,
      platform,
      "direct submit",
      "submit hook does not forward pastedContentsOverride",
    )
  }

  const cap = (role: string, pattern: RegExp) =>
    resolved(requireCapture(code, FEATURE, platform, role, pattern), ownerFile, role)
  const historyIsDirectCallback = /resetHistory:[\w$]+/.test(code)

  const result: LaterCommandBindings = {
    ownerFile: resolved(ownerFile, ownerFile, "submit hook owner"),
    submitCode: resolved(code, ownerFile, "submit hook code"),
    historyIsDirectCallback: resolved(historyIsDirectCallback, ownerFile, "direct history callback"),
    mode: cap("composer mode", /if\(([\w$]+)\.mode==="prompt"\)/),
    input: cap("normalized input", /let __trim=([\w$]+)\.trim\(\)/),
    notify: cap("feedback", /([\w$]+)\(\{key:"later-list"/),
    setInput: cap("input cleanup", /([\w$]+)\(""\);/),
    setPastes: cap("paste cleanup", /([\w$]+)\(\{\}\);/),
    cursor: cap("cursor", /setCursorOffset:([\w$]+)/),
    clear: cap("buffer", /clearBuffer:([\w$]+)/),
    history: historyIsDirectCallback
      ? cap("history", /resetHistory:([\w$]+)/)
      : cap("history", /resetHistory:\(\)=>([\w$]+)\.current/),
    pastes: cap("pasted contents", /pastedContentsOverride:([\w$]+)/),
    submit: cap("delayed submit", /([\w$]+)\(__prompt,\{setCursorOffset:/),
  }
  bindingsCache.set(key, result)
  return result
}

export type LaterJob = { prompt: string; at: number }
export type LaterTimer = { callback: () => void; delay: number }
export type LaterNotice = { kind: string; text: string }

export type LaterCommandHarness = {
  run: (input: string) => void
  jobs: Map<string, LaterJob>
  timers: LaterTimer[]
  notices: LaterNotice[]
  submitted: unknown[][]
  cleanup: string[]
  pastes: Record<number, { id: number; type: "image"; content: string }>
  now: number
}

export function createLaterCommandHarness(
  platform: Platform,
  now = new Date(2030, 0, 15, 12).getTime(),
): LaterCommandHarness {
  const b = load(platform)
  const jobs = new Map<string, LaterJob>()
  const timers: LaterTimer[] = []
  const notices: LaterNotice[] = []
  const submitted: unknown[][] = []
  const cleanup: string[] = []
  const pastes = { 1: { id: 1, type: "image" as const, content: "local-fixture" } }
  const resetHistory = () => cleanup.push("history")
  class Clock extends Date {
    static now() {
      return now
    }
  }
  const bindings: Record<string, unknown> = {
    globalThis: { __acc_later_jobs: jobs },
    Date: Clock,
    setTimeout: (callback: () => void, delay: number) => {
      timers.push({ callback, delay })
      return timers.length
    },
    [b.mode.value]: { mode: "prompt" },
    [b.notify.value]: (notice: LaterNotice) => notices.push(notice),
    [b.setInput.value]: (value: string) => cleanup.push(`input:${value}`),
    [b.setPastes.value]: (value: object) => cleanup.push(`pastes:${JSON.stringify(value)}`),
    [b.cursor.value]: (value: number) => cleanup.push(`cursor:${value}`),
    [b.clear.value]: () => cleanup.push("clear"),
    [b.history.value]: b.historyIsDirectCallback.value ? resetHistory : { current: { resetHistory } },
    [b.pastes.value]: pastes,
    [b.submit.value]: (...args: unknown[]) => submitted.push(args),
  }
  const execute = new Function(...Object.keys(bindings), b.input.value, b.submitCode.value) as (
    ...args: unknown[]
  ) => unknown
  return {
    run: (input: string) => {
      execute(...Object.values(bindings), input)
    },
    jobs,
    timers,
    notices,
    submitted,
    cleanup,
    pastes,
    now,
  }
}

export const adapter: Adapter<LaterCommandBindings> = {
  feature: FEATURE,
  platforms: ["darwin-arm64", "linux-x64"],
  load,
}
