import { existsSync } from "node:fs"
import { join, resolve } from "node:path"
import { loadPatchObligationLedger } from "../../lib/patch-obligations"

// The repository root the ledger and the rendered staging tree are read from.
// Honor the same override the obligation runner and the smoke use, so a split
// layout cannot schedule the PTY against one ledger while rendering another.
export function workflowHistoryRoot(): string {
  return resolve(process.env.PATCHED_CC_ROOT ?? join(import.meta.dir, "..", "..", ".."))
}

// The workflow-history PTY is the ported runtime oracle for the
// workflow-history family. Scheduling it for a target that never ported the
// family turns a missing live check into either a silent pass or a confusing
// failure, so both the smoke and its callers gate on the ledger disposition.
// A malformed ledger throws: an unreadable decision is not "not ported".
export function workflowHistoryPorted(root: string, version: string): boolean {
  const path = join(root, "patch-obligations", "versions", `${version}.json`)
  if (!existsSync(path)) return false
  const ledger = loadPatchObligationLedger(root, version)
  return ledger.decisions.some(
    (decision) => decision.familyId === "workflow-history" && decision.disposition === "ported",
  )
}

if (import.meta.main) {
  const version = process.argv[2]
  if (!version) {
    console.error("usage: workflow-history-smoke-gate.ts <version>")
    process.exit(2)
  }
  try {
    process.exit(workflowHistoryPorted(workflowHistoryRoot(), version) ? 0 : 1)
  } catch (error) {
    console.error(`workflow history gate failed: ${error instanceof Error ? error.message : String(error)}`)
    process.exit(2)
  }
}
