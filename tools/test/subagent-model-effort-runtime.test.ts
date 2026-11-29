import { expect, test } from "bun:test"
import { join, resolve } from "node:path"
import { parseSync } from "oxc-parser"
import { gte } from "semver"
import { loadPatchEntriesFromFile } from "../lib/patch-files"
import { targetVersion } from "../lib/target"
import { activePatch, captureIdentifier } from "./helpers/patch-contract"
import { patchedEntryFunction } from "./helpers/patched-function"

const entries = loadPatchEntriesFromFile(resolve(import.meta.dir, "../../patches/subagent-model-effort.toml"))
const version = targetVersion()
const resolvesModelFacts = gte(version, "2.1.332")

type Definition = { effort?: string }
type Result = {
  absolute?: string
  relative?: string
  override?: string
  model?: string
  definition: Definition
  requestEffort?: string
  teammateEffort?: string
  adjustments: number[]
  resolutionEfforts: Array<string | undefined>
}

for (const platform of ["darwin-arm64", "linux-x64"]) {
  test(`${platform}: shipped Agent launcher separates relative effort from absolute overrides`, async () => {
    const patch = activePatch(entries, version, platform, "agent-effective-effort-")
    const { patched: source } = patchedEntryFunction({
      graph: join(import.meta.dir, "../../staging", version, "graph", platform),
      entries,
      version,
      platform,
      patch,
    })
    const binding = (role: string, pattern: RegExp) => captureIdentifier(source, role, pattern)
    // Execute the shipped initialization, model selection and effort calculation
    // intact. Omit unrelated filesystem/hooks/task-launch work between them.
    const input = binding("Agent input", /agentInput:([\w$]+)/)
    const native = parseSync("agent-launcher.js", source).program.body[0]
    if (native?.type !== "FunctionDeclaration" || !native.body) {
      throw new Error("shipped Agent launcher is not a function")
    }
    const [initializers, coordinatorGuard] = native.body.body
    if (initializers?.type !== "VariableDeclaration" || coordinatorGuard?.type !== "IfStatement") {
      throw new Error("shipped Agent effort initialization boundaries changed")
    }
    const initialization = source.slice(initializers.start, coordinatorGuard.end)
    const absolute = binding("absolute effort", /patchedAgentEffort=([\w$]+);if/)
    const model = binding("requested model", /;if\([^;]+\)([\w$]+)=patchedAgentEffort=/)
    const relative = binding("relative effort", /patchedAgentEffort=[\w$]+=([\w$]+)=void 0/)
    const effortStart = source.indexOf("if(patchedAgentEffort!==void 0")
    const policyDeclaration = native.body.body.find(
      (statement) =>
        statement.type === "VariableDeclaration" &&
        source.slice(statement.start, statement.end).includes('"inherit"') &&
        source.slice(statement.start, statement.end).includes("spawnedByWorkflowRunId"),
    )
    if (gte(version, "2.1.325")) expect(policyDeclaration).toBeDefined()
    const tail = source.slice(effortStart).match(/;([\w$]+)=[\w$]+\?\.agentDefinition\?\?\1;/)
    if (effortStart < 0 || !tail || tail.index === undefined) {
      throw new Error("shipped Agent effort calculation boundaries changed")
    }
    const calculation = source.slice(policyDeclaration?.start ?? effortStart, effortStart + tail.index + tail[0].length)
    const definition = tail[1]
    if (!definition) throw new Error("shipped Agent definition binding missing")
    const forkSelection = calculation.match(/let ([\w$]+)=([\w$]+)\?"inherit":([\w$]+),/)
    const selection = calculation.match(
      /(?:let |,)([\w$]+)=([\w$]+)\(([\w$]+)\(([\w$]+),([\w$]+)\),\5,([\w$]+),([\w$]+)(,\{agentDef:\4\})?\);/,
    )
    const modelFacts = calculation.match(
      /await ([\w$]+)\(\{agentDefinition:([\w$]+),model:([\w$]+),toolUseContext:([\w$]+),run:"spawn",detached:([\w$]+)/,
    )
    if (
      !forkSelection ||
      (resolvesModelFacts
        ? modelFacts?.[2] !== definition
        : !selection || selection[4] !== definition || selection[6] !== forkSelection[1])
    ) {
      throw new Error("shipped Agent model selection changed")
    }
    const [, , modelResolver, definitionReader, , parentModel, , permissionMode, definitionOption] = selection ?? []
    const [, , fork, modelAlias] = forkSelection
    if (
      !fork ||
      !modelAlias ||
      (!resolvesModelFacts && (!modelResolver || !definitionReader || !parentModel || !permissionMode))
    ) {
      throw new Error("shipped Agent model selection bindings missing")
    }
    const requestEffort = captureIdentifier(calculation, "request effort", /,([\w$]+)=[\w$]+\?void 0:[\w$]+\?\?[\w$]+;/)
    const remote = captureIdentifier(calculation, "remote predicate", /let [\w$]+=([\w$]+)\?void 0:/)
    const toolContext = binding("tool context", /effortState:([\w$]+)\.getAppState/)
    const pickedEffortModel = calculation.match(/pickedEffortModel:([\w$]+)\(([\w$]+)\)/)
    if (pickedEffortModel && pickedEffortModel[2] !== toolContext) {
      throw new Error("shipped Agent picked-effort model uses an unexpected context")
    }
    const teammateFallback = source.match(/effort:(patchedAgentEffort\?\?(?:[\w$]+\?\?)?([\w$]+)\?\.effort)/)
    const teammateExpression = teammateFallback?.[1]
    const teammateDefinition = teammateFallback?.[2]
    if (!teammateExpression || !teammateDefinition) throw new Error("shipped teammate effort fallback missing")
    const definitionPolicy =
      policyDeclaration &&
      source
        .slice(policyDeclaration.start, policyDeclaration.end)
        .match(/:([\w$]+)\(([\w$]+),\{parentModel:((?:[\w$]+\([\w$]+\)|[\w$]+\.loopModel)),callModel:([\w$]+),/)
    if (policyDeclaration && (!definitionPolicy || definitionPolicy[2] !== definition)) {
      throw new Error("shipped Agent definition policy changed")
    }
    const run = async (
      effort?: string,
      coordinator = false,
      relativeEnabled = true,
      isFork = false,
      policyEffort?: string,
    ): Promise<Result> => {
      const adjustments: number[] = []
      const resolutionEfforts: Array<string | undefined> = []
      const context = {
        getAppState: () => ({}),
        permissionLayers: [],
        loopModel: "parent-model",
        rootToolSurface: { mainLoopModel: "parent-model" },
      }
      const bindings: Record<string, unknown> = {
        [input]: { effort, model: "custom-worker" },
        [captureIdentifier(initialization, "relative effort flag", /,[\w$]+=([\w$]+)\(\)&&/)]: () => relativeEnabled,
        [binding("coordinator guard", /if\(([\w$]+)\(\)&&[\w$]+\.CLAUDE_CODE_COORDINATOR_FORCE_WORKER_INHERIT_MODEL/)]:
          () => coordinator,
        [binding("settings", /if\([\w$]+\(\)&&([\w$]+)\.CLAUDE_CODE_COORDINATOR_FORCE_WORKER_INHERIT_MODEL/)]: {
          CLAUDE_CODE_COORDINATOR_FORCE_WORKER_INHERIT_MODEL: true,
        },
        [fork]: isFork,
        [binding("permission effort resolver", /:([\w$]+)\(\{agentDefinition:[\w$]+,isFork:/)]: (options: {
          agentDefinition: Definition
          pickedEffortModel?: string
        }) => {
          if (pickedEffortModel) expect(options.pickedEffortModel).toBe("parent-model")
          return { agentDefinition: options.agentDefinition, subagentEffort: options.agentDefinition.effort }
        },
        [binding("native relative adjustment", /\?([\w$]+)\([\w$]+,[\w$]+\.subagentEffort,[\w$]+===/)]: (
          _model: string,
          _base: string,
          direction: number,
        ) => {
          adjustments.push(direction)
          return direction === 1 ? "high" : "low"
        },
        [toolContext]: context,
        [teammateDefinition]: { effort: "medium" },
        [definition]: { effort: "medium" },
        [remote]: false,
      }
      if (modelFacts?.[1] && modelFacts[5]) {
        bindings[modelFacts[1]] = async (options: {
          agentDefinition: Definition
          model?: string
          toolUseContext: unknown
          run: string
        }) => {
          expect(options.toolUseContext).toBe(context)
          expect(options.run).toBe("spawn")
          resolutionEfforts.push(options.agentDefinition.effort)
          return { model: options.model && options.model !== "inherit" ? options.model : context.loopModel }
        }
        bindings[modelFacts[5]] = false
        bindings[
          captureIdentifier(calculation, "usage-credit guard", /if\(![\w$]+&&([\w$]+)\([\w$]+,[\w$]+\.rootToolSurface/)
        ] = () => false
      } else if (modelResolver && definitionReader && parentModel && permissionMode) {
        bindings[modelResolver] = (
          selectedDefinition: Definition,
          parent: string,
          selected: string | undefined,
          mode: string,
          options?: { agentDef: Definition },
        ) => {
          expect(parent).toBe("parent-model")
          expect(mode).toBe("default")
          expect(options).toEqual(definitionOption ? { agentDef: selectedDefinition } : undefined)
          return selected ?? "parent-model"
        }
        bindings[definitionReader] = (definition: Definition) => {
          resolutionEfforts.push(definition.effort)
          return definition
        }
        bindings[parentModel] = "parent-model"
        bindings[permissionMode] = "default"
      }
      if (definitionPolicy?.[1] && definitionPolicy[3]) {
        bindings[definitionPolicy[1]] = (
          definition: Definition,
          options: {
            parentModel: string
            callModel: string
            inheritedLayers: unknown[]
            isResume: boolean
          },
        ) => {
          expect(options).toMatchObject({
            parentModel: "parent-model",
            callModel: isFork ? "inherit" : coordinator ? undefined : "custom-worker",
            inheritedLayers: context.permissionLayers,
            isResume: false,
          })
          return { definition: { ...definition, effort: policyEffort ?? definition.effort } }
        }
        const parentReader = definitionPolicy[3].match(/^([\w$]+)\(/)?.[1]
        if (parentReader) {
          bindings[parentReader] = (actualContext: unknown) => {
            expect(actualContext).toBe(context)
            return "parent-model"
          }
        }
      }
      if (pickedEffortModel?.[1]) {
        bindings[pickedEffortModel[1]] = (actualContext: unknown) => {
          expect(actualContext).toBe(context)
          return "parent-model"
        }
      }
      const result = (await new Function(
        ...Object.keys(bindings),
        `return (async()=>{${initialization}let ${modelAlias}=${model};${calculation}return {absolute:${absolute},relative:${relative},override:patchedAgentEffort,model:${model},definition:${definition},requestEffort:${requestEffort},teammateEffort:${teammateExpression}}})()`,
      )(...Object.values(bindings))) as Omit<Result, "adjustments" | "resolutionEfforts">
      return { ...result, adjustments, resolutionEfforts }
    }

    for (const [relative, direction, expected] of [
      ["lower", -1, "low"],
      ["higher", 1, "high"],
    ] as const) {
      expect(await run(relative)).toMatchObject({
        relative,
        absolute: undefined,
        override: undefined,
        definition: { effort: expected },
        requestEffort: expected,
        teammateEffort: "medium",
        adjustments: [direction],
        resolutionEfforts: ["medium"],
      })
      expect(await run(relative, false, false)).toMatchObject({
        absolute: undefined,
        relative: undefined,
        override: undefined,
        definition: { effort: "medium" },
        requestEffort: undefined,
        adjustments: [],
      })
    }
    expect(await run("xhigh")).toMatchObject({
      absolute: "xhigh",
      relative: undefined,
      override: "xhigh",
      definition: { effort: "xhigh" },
      requestEffort: "xhigh",
      teammateEffort: "xhigh",
      adjustments: [],
      resolutionEfforts: ["xhigh"],
    })
    expect(await run()).toMatchObject({
      definition: { effort: "medium" },
      teammateEffort: "medium",
      requestEffort: undefined,
    })
    if (policyDeclaration) {
      expect(await run(undefined, false, true, false, "low")).toMatchObject({
        definition: { effort: "low" },
        resolutionEfforts: ["low"],
      })
    }
    for (const effort of ["lower", "higher", "xhigh"]) {
      expect(await run(effort, true)).toMatchObject({
        absolute: undefined,
        relative: undefined,
        override: undefined,
        model: undefined,
        definition: { effort: "medium" },
        teammateEffort: "medium",
        requestEffort: undefined,
        adjustments: [],
      })
      expect(await run(effort, false, true, true)).toMatchObject({
        definition: { effort: "medium" },
        requestEffort: undefined,
        adjustments: [],
      })
    }
  }, 120_000)
}

if (resolvesModelFacts) {
  for (const platform of ["darwin-arm64", "linux-x64"]) {
    test(`${platform}: native teammate process emits one effort flag with explicit precedence`, async () => {
      const graph = join(import.meta.dir, "../../staging", version, "graph", platform)
      const launchers: string[] = []
      for await (const file of new Bun.Glob("*.js").scan(graph)) {
        const source = await Bun.file(join(graph, file)).text()
        if (source.includes("tmux_pane_id") && source.includes('"--agent-id"')) launchers.push(source)
      }
      expect(launchers).toHaveLength(1)
      const source = launchers[0] ?? ""
      const forwarded = [
        ...source.matchAll(
          /([\w$]+)\(\{planModeRequired:[\w$]+,permissionMode:[^,]+,proactivityLevel:[^,]+,autoPickedByLevel:[^,]+,sessionEffort:[\w$]+\([^;]+?\)\.sessionEffort,effort:[\w$]+\.effort,permissionRules:/g,
        ),
      ]
      expect(forwarded).toHaveLength(1)
      const serializer = forwarded[0]?.[1]
      const helper = parseSync("teammate-launcher.js", source).program.body.find(
        (node) => node.type === "FunctionDeclaration" && node.id?.name === serializer,
      )
      if (!helper) throw new Error("native teammate argument serializer missing")
      const body = source.slice(helper.start, helper.end)
      expect([...body.matchAll(/"--effort"/g)]).toHaveLength(1)
      const choice = body.match(
        /let ([\w$]+)=([\w$]+)\?\?\(([\w$]+)&&([\w$]+)\(\3\)\);if\(\1!==void 0\)([\w$]+)\.push\(([\w$]+)\("--effort",\1\)\);/,
      )
      if (!choice) throw new Error("native teammate effort serialization changed")
      const [expression, , explicit, inherited, level, flags, format] = choice
      const run = (override?: string, sessionEffort?: { value: string }) =>
        new Function(explicit!, inherited!, level!, flags!, format!, `${expression}return ${flags}`)(
          override,
          sessionEffort,
          (session: { value: string }) => session.value,
          [],
          (flag: string, value: string) => [flag, value],
        )
      expect(run("high", { value: "low" })).toEqual([["--effort", "high"]])
      expect(run(undefined, { value: "low" })).toEqual([["--effort", "low"]])
      expect(run()).toEqual([])
    }, 120_000)
  }
}
