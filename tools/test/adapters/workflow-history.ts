// Workflow-history adapter.
//
// The behavior tests drive the shipped native classifier, its framing helpers,
// and the assignment worker. The owner files come from the patches that edit
// them (or a unique anchor literal for framing). Export names and gate/origin
// shapes that are not derivable from locators stay here and are asserted
// during `adapter.load(platform)`.

import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import {
  type Adapter,
  AdapterResolutionError,
  adapterTargetVersion,
  type Platform,
  parseModuleNodes,
  type Resolved,
  ROOT,
  requireActivePatch,
  requireAnchorFile,
  requireExport,
  requireSymbol,
  resolved,
} from "./core"
import { anchoredOwnerFile, extractPatchedFunction, patchFeatureGraph } from "./graph-cache"

const FEATURE = "workflow-history"
const PATCH_FILE = "workflow-history.toml"

// Exercise the actual allowlist, including native option filtering, on the
// plain-data path that needs no tool-name or command-rule dependencies.
export function workflowOptionValidators(platform: Platform, version: string) {
  const ctx = patchFeatureGraph(ROOT, version, platform, PATCH_FILE)
  const entry = requireActivePatch(ctx.entries, version, FEATURE, platform, "workflow-history-options-allowlist-")
  const { original, patched } = extractPatchedFunction(ctx, entry)
  type Validate = (options: Record<string, unknown>) => Record<string, unknown>
  const compile = (source: string): Validate => new Function(`return (${source})`)() as Validate
  return { original: compile(original), patched: compile(patched) }
}

export type WorkflowClassifierExports = {
  serialize: string
  user: string
  select: string
  history: string
  task: string
  reference: string
  description: string
}

const EXPORTS: Record<Platform, WorkflowClassifierExports> = {
  "darwin-arm64": {
    serialize: "Yfd",
    user: "$e",
    select: "jWo",
    history: "Ora",
    task: "UVs",
    reference: "nKl",
    description: "tna",
  },
  "linux-x64": {
    serialize: "Wdd",
    user: "$e",
    select: "B1o",
    history: "Gna",
    task: "fKs",
    reference: "pVl",
    description: "rea",
  },
}

type GateSpec = {
  provenanceGate: string
  classifierGate: string
  classifierCallCount: number
  historyMessage: RegExp
  taskMessage: RegExp
  runnerCoordinatorOrigins: number
  assignmentWorkerContent: string
  assignmentSynthesis: string
}

const GATES: Record<Platform, GateSpec> = {
  "darwin-arm64": {
    provenanceGate: "BWo",
    classifierGate: "Go",
    classifierCallCount: 4,
    historyMessage: /\{rowSource:"recorded",content:Ko,origin:\{kind:"human"\}\}/g,
    taskMessage: /\{rowSource:"recorded",content:pe,origin:\{kind:"coordinator"\}\}/g,
    runnerCoordinatorOrigins: 1,
    assignmentWorkerContent: 'rowSource:"recorded",content:De',
    assignmentSynthesis: "De=wQo({from:z??_c,text:h,summary:u})",
  },
  "linux-x64": {
    provenanceGate: "$1o",
    classifierGate: "Go",
    classifierCallCount: 4,
    historyMessage: /\{rowSource:"recorded",content:Ko,origin:\{kind:"human"\}\}/g,
    taskMessage: /\{rowSource:"recorded",content:pe,origin:\{kind:"coordinator"\}\}/g,
    runnerCoordinatorOrigins: 1,
    assignmentWorkerContent: 'rowSource:"recorded",content:De',
    assignmentSynthesis: "De=aJo({from:Y??_c,text:h,summary:u})",
  },
}

export type WorkflowHistoryBindings = {
  runnerFile: Resolved<string>
  workerFile: Resolved<string>
  framingFile: Resolved<string>
  framingImportFile: Resolved<string>
  classifierFile: Resolved<string>
  authoringFile: Resolved<string>
  serialize: Resolved<string>
  user: Resolved<string>
  select: Resolved<string>
  history: Resolved<string>
  task: Resolved<string>
  reference: Resolved<string>
  description: Resolved<string>
  provenanceGate: Resolved<string>
  classifierGate: Resolved<string>
  classifierCallCount: Resolved<number>
  assignmentSynthesis: Resolved<string>
}

function load(platform: Platform, version: string = adapterTargetVersion()): WorkflowHistoryBindings {
  const ctx = patchFeatureGraph(ROOT, version, platform, PATCH_FILE)
  const exports = EXPORTS[platform]
  const gates = GATES[platform]

  const ownerFor = (prefix: string) => {
    const patch = requireActivePatch(ctx.entries, version, FEATURE, platform, prefix)
    return anchoredOwnerFile(ctx, patch)
  }

  const runner = ownerFor("workflow-history-assignment-origin-runner-initial-")
  const worker = ownerFor("workflow-history-assignment-origin-teammate-transcript-")
  const framingAnchor = requireAnchorFile(
    ctx.bundle.files,
    ["CLAUDE_CODE_WORKFLOW_PROMPT_PROVENANCE"],
    FEATURE,
    platform,
    "workflow framing",
  )
  const framingImport = ownerFor("workflow-history-framing-import-")
  const classifier = ownerFor("workflow-history-classifier-import-")
  const authoring = ownerFor("workflow-history-authoring-import-")

  const checkSymbol = <T extends string | number>(value: T, text: string, role: string): T =>
    requireSymbol(value, text, FEATURE, platform, role)
  const checkExport = <T extends string>(value: T, text: string, role: string): T =>
    requireExport(value, text, FEATURE, platform, role)

  if (!worker.original.includes(gates.assignmentSynthesis)) {
    throw new AdapterResolutionError(
      "LAYOUT_CHANGED",
      FEATURE,
      platform,
      "assignment synthesis",
      `missing expected assignment synthesis ${gates.assignmentSynthesis}`,
    )
  }
  if ((runner.patched.match(gates.historyMessage) ?? []).length !== 1) {
    throw new AdapterResolutionError(
      "LAYOUT_CHANGED",
      FEATURE,
      platform,
      "runner history message",
      `expected 1 human-origin history message in ${runner.file}`,
    )
  }
  if ((runner.patched.match(gates.taskMessage) ?? []).length !== gates.runnerCoordinatorOrigins) {
    throw new AdapterResolutionError(
      "LAYOUT_CHANGED",
      FEATURE,
      platform,
      "runner task message",
      `expected ${gates.runnerCoordinatorOrigins} coordinator-origin task message(s) in ${runner.file}`,
    )
  }

  return {
    runnerFile: resolved(runner.file, runner.file, "runner file"),
    workerFile: resolved(worker.file, worker.file, "assignment worker file"),
    framingFile: resolved(framingAnchor.path, framingAnchor.path, "framing file"),
    framingImportFile: resolved(framingImport.file, framingImport.file, "framing import file"),
    classifierFile: resolved(classifier.file, classifier.file, "classifier file"),
    authoringFile: resolved(authoring.file, authoring.file, "authoring file"),
    serialize: resolved(
      checkExport(exports.serialize, classifier.patched, "classifier serialize"),
      classifier.file,
      "classifier serialize",
    ),
    user: resolved(
      checkExport(exports.user, classifier.patched, "classifier user"),
      classifier.file,
      "classifier user",
    ),
    select: resolved(
      checkExport(exports.select, framingImport.patched, "framing select"),
      framingImport.file,
      "framing select",
    ),
    history: resolved(
      checkExport(exports.history, framingImport.patched, "framing history"),
      framingImport.file,
      "framing history",
    ),
    task: resolved(
      checkExport(exports.task, framingImport.patched, "framing task"),
      framingImport.file,
      "framing task",
    ),
    reference: resolved(
      checkExport(exports.reference, authoring.patched, "authoring reference"),
      authoring.file,
      "authoring reference",
    ),
    description: resolved(
      checkExport(exports.description, authoring.patched, "authoring description"),
      authoring.file,
      "authoring description",
    ),
    provenanceGate: resolved(
      checkSymbol(gates.provenanceGate, framingAnchor.text, "provenance gate"),
      framingAnchor.path,
      "provenance gate",
    ),
    classifierGate: resolved(
      checkSymbol(gates.classifierGate, runner.original, "classifier gate"),
      runner.file,
      "classifier gate",
    ),
    classifierCallCount: resolved(gates.classifierCallCount, runner.file, "classifier call count"),
    assignmentSynthesis: resolved(gates.assignmentSynthesis, worker.file, "assignment synthesis"),
  }
}

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
}

function sourceNodes(
  source: string,
  platform: Platform,
  role: string,
  predicate: (node: Record<string, unknown>) => boolean,
): string[] {
  const nodes = parseModuleNodes(source, FEATURE, platform, role)
  return nodes.filter((node) => predicate(node)).map((node) => source.slice(node.start, node.end))
}

function functionDeclarations(source: string, name: string, platform: Platform, role: string): string[] {
  return sourceNodes(
    source,
    platform,
    role,
    (node) => node.type === "FunctionDeclaration" && record(node.id) && node.id.name === name,
  )
}

function classifierCallSites(source: string, name: string, platform: Platform, role: string): string[] {
  return sourceNodes(
    source,
    platform,
    role,
    (node) => node.type === "CallExpression" && record(node.callee) && node.callee.name === name,
  )
}

function originCount(source: string, kind: "human" | "coordinator", platform: Platform, role: string): number {
  return sourceNodes(
    source,
    platform,
    role,
    (node) =>
      node.type === "ObjectExpression" &&
      Array.isArray(node.properties) &&
      node.properties.some((property) => record(property) && record(property.key) && property.key.name === "origin"),
  ).filter((snippet) => snippet.includes(`kind:"${kind}"`)).length
}

export type WorkflowGraphInspection = {
  classifierGateOriginal: string[]
  classifierGatePatched: string[]
  classifierCallsOriginal: string[]
  classifierCallsPatched: string[]
  expectedClassifierCallCount: number
  provenanceGateOriginal: string[]
  provenanceGatePatched: string[]
  runnerHistoryMessageMatches: number
  runnerTaskMessageMatches: number
  expectedRunnerCoordinatorOrigins: number
  runnerHumanOriginDelta: number
  runnerCoordinatorOriginDelta: number
  workerHasSynthesis: boolean
  workerPlainAssignmentMatches: number
  workerCoordinatorAssignmentMatches: number
  workerCoordinatorOriginDelta: number
  supportImports: string[]
  probeSpec: {
    classifierFile: string
    framingFile: string
    authoringFile: string
    exports: WorkflowClassifierExports
  }
}

/**
 * Inspect a rendered workflow-history graph (either the all-patches release
 * graph in evidence mode or a selective test render) against the staged native
 * graph, returning domain-level comparison facts with zero minified names.
 */
export function inspectWorkflowHistoryGraph(
  platform: Platform,
  renderedGraphDir: string,
  version: string = adapterTargetVersion(),
): WorkflowGraphInspection {
  const bindings = load(platform, version)
  const gates = GATES[platform]
  const originalDir = join(ROOT, "staging", version, "graph", platform)

  const readPair = (file: string) =>
    [readFileSync(join(originalDir, file), "utf8"), readFileSync(join(renderedGraphDir, file), "utf8")] as const

  const [originalRunner, patchedRunner] = readPair(bindings.runnerFile.value)
  const [originalFraming, patchedFraming] = readPair(bindings.framingFile.value)
  const [originalWorker, patchedWorker] = readPair(bindings.workerFile.value)
  const support = readFileSync(join(renderedGraphDir, "patched-workflow-history.js"), "utf8")

  const plainAssignment = new RegExp(`\\{${gates.assignmentWorkerContent}\\}`, "g")
  const coordinatorAssignment = new RegExp(
    `\\{${gates.assignmentWorkerContent},origin:\\{kind:"coordinator"\\}\\}`,
    "g",
  )

  return {
    classifierGateOriginal: functionDeclarations(
      originalRunner,
      gates.classifierGate,
      platform,
      "original classifier gate",
    ),
    classifierGatePatched: functionDeclarations(
      patchedRunner,
      gates.classifierGate,
      platform,
      "patched classifier gate",
    ),
    classifierCallsOriginal: classifierCallSites(
      originalRunner,
      gates.classifierGate,
      platform,
      "original classifier calls",
    ),
    classifierCallsPatched: classifierCallSites(
      patchedRunner,
      gates.classifierGate,
      platform,
      "patched classifier calls",
    ),
    expectedClassifierCallCount: gates.classifierCallCount,
    provenanceGateOriginal: functionDeclarations(
      originalFraming,
      gates.provenanceGate,
      platform,
      "original provenance gate",
    ),
    provenanceGatePatched: functionDeclarations(
      patchedFraming,
      gates.provenanceGate,
      platform,
      "patched provenance gate",
    ),
    runnerHistoryMessageMatches: (patchedRunner.match(gates.historyMessage) ?? []).length,
    runnerTaskMessageMatches: (patchedRunner.match(gates.taskMessage) ?? []).length,
    expectedRunnerCoordinatorOrigins: gates.runnerCoordinatorOrigins,
    runnerHumanOriginDelta:
      originCount(patchedRunner, "human", platform, "patched runner human origins") -
      originCount(originalRunner, "human", platform, "original runner human origins"),
    runnerCoordinatorOriginDelta:
      originCount(patchedRunner, "coordinator", platform, "patched runner coordinator origins") -
      originCount(originalRunner, "coordinator", platform, "original runner coordinator origins"),
    workerHasSynthesis: originalWorker.includes(gates.assignmentSynthesis),
    workerPlainAssignmentMatches: (originalWorker.match(plainAssignment) ?? []).length,
    workerCoordinatorAssignmentMatches: (patchedWorker.match(coordinatorAssignment) ?? []).length,
    workerCoordinatorOriginDelta:
      originCount(patchedWorker, "coordinator", platform, "patched worker coordinator origins") -
      originCount(originalWorker, "coordinator", platform, "original worker coordinator origins"),
    supportImports: sourceNodes(support, platform, "support module", (node) => node.type === "ImportDeclaration"),
    probeSpec: {
      classifierFile: bindings.classifierFile.value,
      framingFile: bindings.framingImportFile.value,
      authoringFile: bindings.authoringFile.value,
      exports: {
        serialize: bindings.serialize.value,
        user: bindings.user.value,
        select: bindings.select.value,
        history: bindings.history.value,
        task: bindings.task.value,
        reference: bindings.reference.value,
        description: bindings.description.value,
      },
    },
  }
}

export function resolveWorkflowRenderedGraph(renderedRoot: string, platform: Platform, requireCli = false): string {
  const graphDir = join(renderedRoot, "graph.patched", platform)
  if (requireCli) {
    if (!existsSync(join(renderedRoot, "cli.patched.js"))) {
      throw new Error(`missing rendered entrypoint: ${join(renderedRoot, "cli.patched.js")}`)
    }
    if (!existsSync(join(graphDir, "cli.js"))) {
      throw new Error(`missing rendered platform graph entrypoint: ${join(graphDir, "cli.js")}`)
    }
  }
  return graphDir
}

export const adapter: Adapter<WorkflowHistoryBindings> = {
  feature: FEATURE,
  platforms: ["darwin-arm64", "linux-x64"],
  load,
}
