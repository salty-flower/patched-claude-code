// Per-model-endpoint adapter.
//
// Locates the bundled Anthropic SDK client class and initializer across both
// platform graphs and injects the test harness into rendered copies without
// exposing `@babel/parser` or graph directory scans to Layer-1 tests.

import { existsSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { parse } from "@babel/parser"
import {
  type Adapter,
  AdapterResolutionError,
  adapterTargetVersion,
  type Platform,
  type Resolved,
  ROOT,
  requireMatchingFile,
  resolved,
} from "./core"
import { loadStagedGraph } from "./graph-cache"

const FEATURE = "per-model-endpoint"

const ANTHROPIC_CLIENT_PATTERN =
  /(?:([A-Za-z_$][\w$]*)=class \1|class ([A-Za-z_$][\w$]*)) extends [A-Za-z_$][\w$]*\{constructor\(\)\{super\(\.\.\.arguments\);this\.completions=[\s\S]*?this\.messages=new [A-Za-z_$][\w$]*\(this\)/

export type PerModelEndpointBindings = {
  ownerFile: Resolved<string>
  client: Resolved<string>
  init: Resolved<string>
  hasExportBlock: Resolved<boolean>
}

const cache = new Map<string, PerModelEndpointBindings>()

function findBundledAnthropicClientSymbols(source: string, platform: Platform): { init: string; client: string } {
  const classMatch = source.match(ANTHROPIC_CLIENT_PATTERN)
  const client = classMatch?.[1] ?? classMatch?.[2]
  if (!client || classMatch?.index === undefined) {
    throw new AdapterResolutionError(
      "SYMBOL_MISSING",
      FEATURE,
      platform,
      "Anthropic client class",
      "could not locate bundled Anthropic client symbols",
    )
  }
  // Native SDK chunks can hide the class behind an IIFE. Its inner class name
  // is not available to the module-level harness; resolve the containing binding.
  const program = parse(source, { sourceType: "module" }).program
  for (const statement of program.body) {
    if (statement.type !== "VariableDeclaration") continue
    for (const declaration of statement.declarations) {
      if (declaration.id.type !== "Identifier" || declaration.init?.type !== "CallExpression") continue
      const factory = declaration.init.callee
      if (factory.type !== "ArrowFunctionExpression" || factory.body.type !== "BlockStatement") continue
      const sdkClass = factory.body.body.find(
        (node) => node.type === "ClassDeclaration" && node.start === classMatch.index && node.id?.name === client,
      )
      if (sdkClass) return { init: "", client: declaration.id.name }
    }
  }
  const initializerMatches = [
    ...source.slice(0, classMatch.index).matchAll(/var ([A-Za-z_$][\w$]*)=[A-Za-z_$][\w$]*\(\(\)=>\{/g),
  ]
  const initializerMatch = initializerMatches.at(-1)
  return { init: initializerMatch?.[1] ?? "", client }
}

function load(platform: Platform): PerModelEndpointBindings {
  const version = adapterTargetVersion()
  const key = `${ROOT}\0${version}\0${platform}`
  const hit = cache.get(key)
  if (hit) return hit

  const bundle = loadStagedGraph(ROOT, version, platform)
  const owner = requireMatchingFile(
    bundle.files,
    [ANTHROPIC_CLIENT_PATTERN],
    FEATURE,
    platform,
    "Anthropic client module",
  )
  const { init, client } = findBundledAnthropicClientSymbols(owner.text, platform)
  const hasExportBlock = owner.text.lastIndexOf("export{") !== -1
  if (!hasExportBlock) {
    throw new AdapterResolutionError(
      "LAYOUT_CHANGED",
      FEATURE,
      platform,
      "module export block",
      `could not locate export{ block in ${owner.path}`,
    )
  }

  const result: PerModelEndpointBindings = {
    ownerFile: resolved(owner.path, owner.path, "Anthropic client module"),
    client: resolved(client, owner.path, "Anthropic client class"),
    init: resolved(init, owner.path, "SDK module initializer"),
    hasExportBlock: resolved(hasExportBlock, owner.path, "module export block"),
  }
  cache.set(key, result)
  return result
}

function injectSdkHarness(source: string, init: string, client: string): string {
  const replacement = `${init ? `${init}();` : ""}(async()=>{try{let __pcc_client=new ${client}({baseURL:process.env.ANTHROPIC_BASE_URL,apiKey:process.env.ANTHROPIC_API_KEY,authToken:process.env.ANTHROPIC_AUTH_TOKEN,maxRetries:0}),t={model:process.env.CLAUDE_STUB_HARNESS_MODEL,max_tokens:1,messages:[{role:"user",content:"hello"}]},n={headers:{"x-api-key":"caller-key",Authorization:"Bearer caller-token"}};await __pcc_client.messages.create({...t,stream:false},n);await __pcc_client.beta.messages.create({...t,stream:false,betas:["token-counting-2024-11-01"]},n);await __pcc_client.messages.countTokens(t,n);await __pcc_client.beta.messages.countTokens({...t,betas:["token-counting-2024-11-01"]},n);process.stdout.write("ok\\n")}catch(r){console.error(r?.stack??String(r));process.exit(1)}})();`
  const exportIndex = source.lastIndexOf("export{")
  if (exportIndex !== -1) {
    return `${source.slice(0, exportIndex)}${replacement}${source.slice(exportIndex)}`
  }
  throw new Error("could not locate graph module export block")
}

export function injectPerModelEndpointHarness(renderedEntrypoint: string, platform: Platform): string {
  const b = load(platform)
  const graphDir = join(renderedEntrypoint, "..", "graph.patched", platform)
  if (!existsSync(graphDir)) {
    throw new Error(`rendered graph directory missing: ${graphDir}`)
  }
  const graphFile = join(graphDir, b.ownerFile.value)
  const source = readFileSync(graphFile, "utf8")
  writeFileSync(graphFile, injectSdkHarness(source, b.init.value, b.client.value))
  return graphFile
}

export const adapter: Adapter<PerModelEndpointBindings> = {
  feature: FEATURE,
  platforms: ["darwin-arm64", "linux-x64"],
  load,
}
