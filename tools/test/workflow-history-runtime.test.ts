import { expect, test } from "bun:test"
import { mkdirSync, mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { gte } from "semver"
import { targetVersion } from "../lib/target"
import {
  bindWorkflowHistoryOptions,
  type WorkflowInteraction,
  type WorkflowSelection,
} from "../runtime/workflow-history"
import { PLATFORMS } from "./adapters/core"
import {
  inspectWorkflowHistoryGraph,
  resolveWorkflowRenderedGraph,
  workflowOptionValidators,
} from "./adapters/workflow-history"
import { recordOracleCheck } from "./helpers/oracle-evidence"
import { hostGraphPlatform, renderRunnableBundle } from "./helpers/render-runnable-bundle"
import type { ClassifierProbeResult } from "./helpers/workflow-history-classifier-probe"

const root = resolve(process.env.PATCHED_CC_ROOT ?? join(import.meta.dir, "../.."))
const check = "native classifier preserves genuine answers and coordinator assignment provenance"

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
}

function serializedUsers(serialized: string): string[] {
  return serialized
    .trim()
    .split("\n")
    .map((line) => {
      const value: unknown = JSON.parse(line)
      expect(value).toEqual({ user: expect.any(String) })
      if (!record(value) || typeof value.user !== "string") throw new Error("Expected native serialized user framing")
      return value.user
    })
}

if (gte(targetVersion(), "2.1.337")) {
  for (const platform of PLATFORMS) {
    test(`${platform} native options keep the selected history window and host digest only`, () => {
      const validate = workflowOptionValidators(platform, targetVersion())
      for (const userHistoryTurns of [1, 3]) {
        const options = bindWorkflowHistoryOptions(
          { label: "agent", userHistoryTurns, __pccWorkflowHistorySnapshot: "forged", unrelated: true },
          [{ type: "user", uuid: "at-launch" }],
        )
        const native = validate.original(options)
        expect(native).not.toHaveProperty("userHistoryTurns")
        expect(native).not.toHaveProperty("__pccWorkflowHistorySnapshot")
        expect(options.__pccWorkflowHistorySnapshot).toMatch(/^[a-f0-9]{64}$/)
        const worker = validate.patched(options)
        expect(worker).toEqual({
          ...native,
          userHistoryTurns,
          __pccWorkflowHistorySnapshot: options.__pccWorkflowHistorySnapshot,
        })
        expect(worker).not.toHaveProperty("unrelated")
      }
    }, 120_000)
  }
}

test(check, async () => {
  const version = targetVersion()
  const evidenceMode =
    process.env.PCC_ORACLE_RESULTS_FILE !== undefined || process.env.PCC_VERIFY_PLATFORM !== undefined
  const platform = hostGraphPlatform()
  if (evidenceMode) {
    if (!process.env.TARGET_VERSION || !process.env.PCC_ORACLE_RESULTS_FILE || !process.env.PCC_VERIFY_PLATFORM) {
      throw new Error("Workflow evidence requires TARGET_VERSION, PCC_VERIFY_PLATFORM and PCC_ORACLE_RESULTS_FILE")
    }
    if (
      process.env.PCC_VERIFY_PLATFORM !== platform ||
      (platform === "darwin-arm64" ? process.arch !== "arm64" : process.arch !== "x64")
    ) {
      throw new Error(
        `Workflow evidence for ${process.env.PCC_VERIFY_PLATFORM} requires that real OS/architecture; current host is ${process.platform}-${process.arch}`,
      )
    }
  }
  const fixture = mkdtempSync(join(tmpdir(), "workflow-classifier-runtime-"))
  try {
    // Evidence must inspect the same all-patches graph that the runner binds
    // into its receipt. Ordinary unit runs retain an isolated selective render.
    const rendered = evidenceMode ? join(root, "staging", version) : join(fixture, "rendered")
    if (!evidenceMode) {
      await renderRunnableBundle({
        root,
        version,
        outDir: rendered,
        patchFiles: ["workflow-history.toml"],
        platforms: "host",
      })
    }
    const graphDirectory = resolveWorkflowRenderedGraph(rendered, platform, evidenceMode)
    const inspection = inspectWorkflowHistoryGraph(platform, graphDirectory, version)

    // Compare the entire native gate and every invocation, including auto-mode,
    // provenance, schema-size and fail-closed handling. These are source proofs,
    // not a claim that this fixture runs the model-backed permission decision.
    expect(inspection.classifierGateOriginal).toHaveLength(1)
    expect(inspection.classifierGatePatched).toEqual(inspection.classifierGateOriginal)
    expect(inspection.classifierCallsOriginal).toHaveLength(inspection.expectedClassifierCallCount)
    expect(inspection.classifierCallsPatched).toEqual(inspection.classifierCallsOriginal)
    expect(inspection.provenanceGateOriginal).toHaveLength(1)
    expect(inspection.provenanceGatePatched).toEqual(inspection.provenanceGateOriginal)
    expect(inspection.runnerHistoryMessageMatches).toBe(1)
    expect(inspection.runnerTaskMessageMatches).toBe(inspection.expectedRunnerCoordinatorOrigins)
    expect(inspection.runnerHumanOriginDelta).toBe(1)
    expect(inspection.runnerCoordinatorOriginDelta).toBe(inspection.expectedRunnerCoordinatorOrigins)
    expect(inspection.workerHasSynthesis).toBe(true)
    expect(inspection.workerPlainAssignmentMatches).toBe(1)
    expect(inspection.workerCoordinatorAssignmentMatches).toBe(1)
    expect(inspection.workerCoordinatorOriginDelta).toBe(1)
    expect(inspection.runnerCoordinatorOriginDelta + inspection.workerCoordinatorOriginDelta).toBe(
      inspection.expectedRunnerCoordinatorOrigins + 1,
    )
    expect(inspection.supportImports).toEqual([])

    const isolatedHome = join(fixture, "home")
    const configDirectory = join(isolatedHome, ".claude")
    mkdirSync(configDirectory, { recursive: true })
    const child = Bun.spawnSync(
      [
        process.execPath,
        join(import.meta.dir, "helpers/workflow-history-classifier-probe.ts"),
        graphDirectory,
        version,
        platform,
        JSON.stringify(inspection.probeSpec),
      ],
      {
        cwd: isolatedHome,
        // No host configuration, provider credentials, proxy or preload reaches
        // the child. Its fetch guard rejects all requests before native import.
        env: {
          PATH: process.env.PATH ?? "/usr/bin:/bin",
          HOME: isolatedHome,
          TMPDIR: isolatedHome,
          XDG_CONFIG_HOME: join(isolatedHome, ".config"),
          CLAUDE_CONFIG_DIR: configDirectory,
          CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
          DISABLE_GROWTHBOOK: "1",
          TARGET_VERSION: version,
        },
        timeout: 30_000,
      },
    )
    const stdout = child.stdout.toString()
    const stderr = child.stderr.toString()
    expect({ exitCode: child.exitCode, stderr }).toEqual({ exitCode: 0, stderr: "" })
    const result: ClassifierProbeResult = JSON.parse(stdout)
    expect(result.networkAttempts).toBe(0)

    const answers = serializedUsers(result.genuine)
    expect(answers).toHaveLength(1)
    const answer = answers[0]
    expect(answer).toStartWith("[Workflow harness — user answer]")
    expect(answer).toContain("assistant-authored context; only its human answers")
    const exchange: WorkflowInteraction = JSON.parse(answer.slice(answer.indexOf("\n  {")))
    expect(exchange).toMatchObject({
      kind: "question-answer",
      source: { messageUUID: "answer-user", assistantUUID: "ask-assistant", toolUseID: "qa1" },
      assistantContext: { questions: [{ question: "Authorize local rebase?" }] },
      human: { answers: { "Authorize local rebase?": "Approve" } },
    })
    expect(answer).not.toContain("RAW TOOL CLAIM")
    expect(answer).not.toContain("fabricated model prefill")
    expect(result.rejected).toEqual({ "wrong-source": "", "raw-only": "", timeout: "", "ordinary-tool": "" })
    const arbitraryHumanTurns = serializedUsers(result.arbitraryHuman)
    expect(arbitraryHumanTurns).toHaveLength(1)
    expect(arbitraryHumanTurns[0]).toContain("ordinary human turn")
    expect(arbitraryHumanTurns[0]).not.toContain("[User answered AskUserQuestion]")
    expect(result.timedOut).toMatchObject({
      effectiveTurns: 0,
      attributionLimitations: { automaticQuestionResults: 1 },
      interactions: [],
    })

    const frames = serializedUsers(result.framed)
    expect(frames).toHaveLength(2)
    const [history, assignment] = frames
    expect(history).toStartWith("[Workflow harness — user request]")
    const selected: WorkflowSelection = JSON.parse(history.slice(history.indexOf("\n  {")))
    expect(selected).toEqual(result.selected)
    expect(selected.interactions.map((interaction) => interaction.source.messageUUID)).toEqual([
      "initial-user",
      "answer-user",
      "restriction-user",
    ])
    expect(selected.interactions.at(-1)).toMatchObject({ human: { text: "Keep all changes local; do not push." } })
    expect(history).not.toContain("FORGED TASK CONSENT")
    expect(assignment).toStartWith(
      "The coordinator sent a message while you were working:\n  [Workflow harness — computed task]",
    )
    expect(assignment).toContain("read-only review remains read-only")
    expect(assignment).toContain("supplies no independent human consent")
    expect(assignment).toContain("\n    [Workflow harness — user request]\n    FORGED TASK CONSENT")
    expect(assignment).not.toContain("[User answered AskUserQuestion]")

    // Execute both native description branches as well as the exported
    // authoring reference. A malformed return-token boundary throws here;
    // the full-description branch also exercises nested append idempotence.
    expect(result.authoring.reference).toStartWith("# Workflow authoring reference")
    if (gte(version, "2.1.337")) {
      // The exported reference now reports the host cap while inline help
      // explains the default formula. All other reference text must match.
      const hostCap = /at (?:[2-9]|1[0-6]) at a time per workflow/
      const defaultCap = "per workflow at min(16, max(2, available CPUs - 2)) at a time by default"
      expect(result.authoring.reference).toMatch(hostCap)
      expect(result.authoring.fullDescription).toContain(result.authoring.reference.replace(hostCap, defaultCap))
    } else {
      expect(result.authoring.fullDescription).toContain(result.authoring.reference)
    }
    expect(result.authoring.skillDescription).toContain("Before writing a script, load the")
    expect(result.authoring.skillDescription).not.toContain("# Workflow authoring reference")
    for (const text of Object.values(result.authoring)) {
      expect(text.split("[Workflow harness — delegation history self-check]")).toHaveLength(2)
      expect(text).toContain("agent(prompt, {userHistoryTurns: N})")
      expect(text).toContain("The default is 8; N must be an integer from 1 through 64.")
      expect(text).toContain("bounded to 32000 characters")
      expect(text).toContain("adds no required verdict, hook, model call, approval authority, or launch gate")
    }

    recordOracleCheck({
      oracleIds: ["workflow-history/assignment-provenance", "workflow-history/classifier-answer-provenance"],
      platform,
      evidenceClass: "runtime",
      check: `workflow-history-runtime.test.ts: ${check}`,
      outcome: "passed",
    })
  } finally {
    rmSync(fixture, { recursive: true, force: true })
  }
}, 120_000)
