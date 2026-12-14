// Resume-1m-model-defaults adapter.
//
// Patches the resume default-1M owner file in memory and proves via named
// backreferences that the strip helper consumes the normalized model binding
// rather than the raw configured string.

import {
  type Adapter,
  AdapterResolutionError,
  adapterTargetVersion,
  type Platform,
  type Resolved,
  ROOT,
  requireActivePatch,
  resolved,
} from "./core"
import { anchoredOwnerFile, patchFeatureGraph } from "./graph-cache"

const FEATURE = "resume-1m-model-defaults"
const PATCH_FILE = "resume-1m-model-defaults.toml"

const RESOLVED_DEFAULT =
  /,__acc_resume_model=(?<configured>[\w$]+)\?\?(?<current>[\w$]+)\(\),(?<normalized>[\w$]+)=__acc_resume_model\?(?<normalize>[\w$]+)\(__acc_resume_model\):void 0,(?<bare>[\w$]+)=\k<normalized>\?(?<strip>[\w$]+)\(\k<normalized>\):void 0;/g

export type Resume1mModelDefaultsBindings = {
  patchName: Resolved<string>
  ownerFile: Resolved<string>
  configured: Resolved<string>
  current: Resolved<string>
  normalized: Resolved<string>
  normalize: Resolved<string>
  bare: Resolved<string>
  strip: Resolved<string>
}

function load(platform: Platform): Resume1mModelDefaultsBindings {
  const version = adapterTargetVersion()
  const ctx = patchFeatureGraph(ROOT, version, platform, PATCH_FILE)
  const patch = requireActivePatch(
    ctx.entries,
    version,
    FEATURE,
    platform,
    "resume-detects-default-1m-after-alias-resolution-",
  )
  const owner = anchoredOwnerFile(ctx, patch)
  const matches = [...owner.patched.matchAll(RESOLVED_DEFAULT)]
  if (matches.length !== 1) {
    throw new AdapterResolutionError(
      matches.length === 0 ? "LAYOUT_CHANGED" : "SYMBOL_AMBIGUOUS",
      FEATURE,
      platform,
      "normalized strip dataflow",
      `expected 1 normalized-strip match in ${owner.file}, found ${matches.length}`,
    )
  }
  const groups = matches[0]?.groups
  if (
    !groups?.configured ||
    !groups.current ||
    !groups.normalized ||
    !groups.normalize ||
    !groups.bare ||
    !groups.strip
  ) {
    throw new AdapterResolutionError(
      "SYMBOL_MISSING",
      FEATURE,
      platform,
      "resume default guard bindings",
      "named capture groups incomplete",
    )
  }

  return {
    patchName: resolved(patch.name, owner.file, "active patch"),
    ownerFile: resolved(owner.file, owner.file, "resume owner"),
    configured: resolved(groups.configured, owner.file, "configured model"),
    current: resolved(groups.current, owner.file, "current model reader"),
    normalized: resolved(groups.normalized, owner.file, "normalized model"),
    normalize: resolved(groups.normalize, owner.file, "model normalizer"),
    bare: resolved(groups.bare, owner.file, "stripped model"),
    strip: resolved(groups.strip, owner.file, "1m suffix stripper"),
  }
}

export const adapter: Adapter<Resume1mModelDefaultsBindings> = {
  feature: FEATURE,
  platforms: ["darwin-arm64", "linux-x64"],
  load,
}
