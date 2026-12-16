#!/usr/bin/env bun
// Audit the historical research snapshot without writing release ledger decisions.
import { strict as assert } from "node:assert"
import { basename, resolve } from "node:path"
import { satisfies } from "semver"
import { loadPatchEntriesFromDirectory } from "../lib/patch-files"
import { loadPatchObligationLedger, loadPatchObligationRegistry, obligationKey } from "../lib/patch-obligations"

const root = resolve(import.meta.dir, "../..")
const version = "2.1.337"
const decisions = loadPatchObligationLedger(root, version).decisions
const obligations = loadPatchObligationRegistry(root).obligations.filter((o) =>
  satisfies(o.introducedVersion, `<=${version}`),
)
const patches = loadPatchEntriesFromDirectory(root)
const active = patches.filter((p) => p.enabled && satisfies(version, p.applies_to ?? p.target_version))
const survey = await Bun.file(resolve(root, "docs/research/2026-12-16-aot-migration.md")).text()
const stems = survey.split("\n").flatMap((line) => {
  const match = /^\| ([a-z0-9]+(?:-[a-z0-9]+)+) \|/.exec(line)
  return match ? [match[1]] : []
})
assert.deepEqual(stems.sort(), [...new Set(patches.map((p) => basename(p.file, ".toml")))].sort())
const owners = new Map(active.map((p) => [p.name, basename(p.file, ".toml")]))
assert.equal(owners.size, active.length, "Ambiguous active patch names")
assert.deepEqual(new Set(decisions.flatMap((d) => d.patchEntries ?? [])), new Set(owners.keys()))
const platforms = new Map(obligations.map((o) => [obligationKey(o), o.requiredPlatforms.join(",")]))
export function verifyAotSurvey(tsv: string) {
  const byKey = new Map(decisions.map((d) => [obligationKey(d), d]))
  assert.equal(byKey.size, decisions.length)
  assert.equal(platforms.size, obligations.length)
  assert.deepEqual(new Set(byKey.keys()), new Set(platforms.keys()))
  const [header, ...rows] = tsv.replace(/\n$/, "").split("\n")
  assert.equal(
    header,
    "family\tinvariant\tdecision_2.1.337\tactive_TOMLs_2.1.337\trequired_platforms\tassessment_2.1.347\tproposal_2.1.347\troute_or_loss_2.1.347",
  )
  for (const row of rows) {
    const fields = row.split("\t")
    assert.equal(fields.length, 8, row)
    const [family, invariant, prior, files, required, assessment, proposal, route] = fields
    const key = `${family}/${invariant}`
    const decision = byKey.get(key)
    assert(decision, `Unknown or repeated obligation ${key}`)
    assert.equal(prior, decision.disposition, key)
    assert.equal(required, platforms.get(key), key)
    const names = new Set(decision.patchEntries?.map((name) => owners.get(name)))
    assert.equal(files, [...names].sort().join(",") || "-", key)
    const category =
      prior === "retired"
        ? /^historical: /
        : prior === "upstream_equivalent"
          ? /^recheck: /
          : /^(gap|partial|host|candidate|unknown): /
    assert.match(assessment, category, key)
    assert(
      ["portable", "partial", "native-required", "retirement-proposed"].includes(proposal),
      `Invalid proposal for ${key}`,
    )
    assert(route.trim(), `Missing route for ${key}`)
    if (proposal === "partial") assert.match(route, /\S.* Loss: \S/, `Missing loss for ${key}`)
    // ADR-0014 cannot be discharged by a functional Mod even when a receiver stays quiet.
    if (
      prior !== "retired" &&
      ["anti-trace", "local-prompt-ablation", "account-email-context", "explicit-macos-keychain"].includes(family)
    ) {
      assert.equal(proposal, "native-required", `Host authority required for ${key}`)
    }
    byKey.delete(key)
  }
  assert.deepEqual([...byKey.keys()], [])
  return rows.length
}

if (import.meta.main) {
  const path = resolve(root, "docs/research/2026-12-16-aot-obligations.tsv")
  const count = verifyAotSurvey(await Bun.file(path).text())
  console.log(
    `Survey covers ${count} obligations, ${stems.length} TOMLs and ${owners.size} active entries in ${new Set(owners.values()).size} files.`,
  )
}
