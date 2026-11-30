import { existsSync } from "node:fs"
import { join } from "node:path"
import { loadPatchObligationLedger } from "../../lib/patch-obligations"

// The workflow-history PTY is the ported runtime oracle for the
// workflow-history family. Scheduling it for a target that never ported the
// family turns a missing live check into either a silent pass or a confusing
// failure, so both the smoke and its callers gate on the ledger disposition.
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
  process.exit(workflowHistoryPorted(join(import.meta.dir, "..", "..", ".."), version) ? 0 : 1)
}