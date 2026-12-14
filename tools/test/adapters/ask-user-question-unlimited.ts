// AskUserQuestion-unlimited adapter.
//
// Patches `patches/ask-user-question-unlimited.toml` in memory against the
// cached staged graph and returns the concatenated patched owner sources so
// Layer-1 tests assert schema/prompt invariants without copying full graphs.

import {
  type Adapter,
  AdapterResolutionError,
  adapterTargetVersion,
  type Platform,
  type Resolved,
  ROOT,
  resolved,
} from "./core"
import { patchedFileText, patchFeatureGraph } from "./graph-cache"

const FEATURE = "ask-user-question-unlimited"
const PATCH_FILE = "ask-user-question-unlimited.toml"

export type AskUserQuestionUnlimitedBindings = {
  changedFiles: Resolved<string[]>
  patchedText: Resolved<string>
}

const cache = new Map<string, AskUserQuestionUnlimitedBindings>()

function load(platform: Platform): AskUserQuestionUnlimitedBindings {
  const version = adapterTargetVersion()
  const key = `${ROOT}\0${version}\0${platform}`
  const hit = cache.get(key)
  if (hit) return hit

  const ctx = patchFeatureGraph(ROOT, version, platform, PATCH_FILE)
  const changed = [...ctx.outcome.changedFiles].sort()
  const firstChanged = changed[0]
  if (!firstChanged) {
    throw new AdapterResolutionError("OWNER_MISSING", FEATURE, platform, "changed owner files", "no files modified")
  }
  const patchedText = changed.map((file) => patchedFileText(ctx, file)).join("\n")

  const result: AskUserQuestionUnlimitedBindings = {
    changedFiles: resolved(changed, firstChanged, "ask-user-question owner files"),
    patchedText: resolved(patchedText, firstChanged, "patched ask-user-question source"),
  }
  cache.set(key, result)
  return result
}

export const adapter: Adapter<AskUserQuestionUnlimitedBindings> = {
  feature: FEATURE,
  platforms: ["darwin-arm64", "linux-x64"],
  load,
}
