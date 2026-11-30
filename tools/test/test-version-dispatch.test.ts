import { describe, expect, test } from "bun:test"
import { findVersionDispatches, findingFingerprint } from "../lib/test-version-dispatch"

// Positive cases are the shapes that actually forced test edits in the 2.1.332
// bump, including the ones the first draft of this detector missed: a roster
// guard reaching the version through a closure, and a version-keyed chunk table.
const POSITIVE: Array<[string, string]> = [
  ["equality flag", `const targetUses332ThinkingLayout = TARGET_VERSION === "2.1.332"`],
  ["parameter equality", `function f(version: string) { if (version === "2.1.332") {} }`],
  ["negated equality", `function f() { if (TARGET_VERSION !== "2.1.325") { return } }`],
  ["reversed equality", `function f() { if ("2.1.310" === TARGET_VERSION) { return } }`],
  ["membership roster", `const modern = ["2.1.318", "2.1.325", "2.1.332"].includes(TARGET_VERSION)`],
  ["roster guard", `const supported = ["2.1.285", "2.1.332"]\nconst version = targetVersion()\nif (!supported.some((s) => s === version)) {}`],
  ["range helper", `function f() { if (isVersionAtLeast(TARGET_VERSION, "2.1.181")) {} }`],
  ["factory argument", `const migrated = isVersionAtLeast(targetVersion(), "2.1.258")`],
  ["short gte helper", `function f(version: string) { return gte(version, "2.1.332") }`],
  ["switch discriminant", `switch (TARGET_VERSION) { case "2.1.250": break }`],
  ["options carrier", `function f() { if (options.version !== "2.1.285") { return 0 } }`],
  ["alias chain", `const version = targetVersion()\nconst modern = version === "2.1.318"`],
  ["version keyed table", `const table = {}\nconst version = targetVersion()\nconst row = table[version][platform]`],
  ["table with keyof cast", `const table = {}\nconst version = targetVersion()\nconst row = table[version as keyof typeof table][platform]`],
  ["fixture key lookup", `function f() { const fixture = fixtures[TARGET_VERSION][platform] }`],
]

const NEGATIVE: Array<[string, string]> = [
  ["active patch prefix", `const entry = activePatch(entries, version, platform, "statusline-json-permission-mode-")`],
  ["semver validity", `function f() { assert(valid(options.version), "--version must be an explicit semver") }`],
  ["synthetic ledger input", `const ledger = { targetVersion: "2.1.332", decisions: [] }`],
  ["unrelated numeric compare", `function f() { if (parts.length >= 3) return }`],
  ["version passed to a helper", `const report = verifyPatchObligations({ version: args.version, mode: "admission" })`],
  ["manifest version shadow", `import pkg from "./package.json"\nconst version = pkg.version\nif (version === "1.2.3") {}`],
  ["renamed parameter", `function f(release: string) { if (release === "2.1.332") {} }`],
  ["renamed import", `import { targetVersion as readVersion } from "../lib/target"\nif (readVersion() === "2.1.332") {}`],
  ["destructured version", `const { version: v } = options\nif (v === "2.1.332") {}`],
]

describe("version dispatch detector", () => {
  for (const [name, source] of POSITIVE) {
    test(`reports ${name}`, () => {
      const findings = findVersionDispatches("probe.test.ts", source)
      expect(findings.length).toBeGreaterThan(0)
      expect(findings[0]!.file).toBe("probe.test.ts")
      expect(findings[0]!.line).toBeGreaterThan(0)
      expect(findings[0]!.expression.length).toBeGreaterThan(0)
    })
  }

  for (const [name, source] of NEGATIVE) {
    test(`ignores ${name}`, () => {
      expect(findVersionDispatches("probe.test.ts", source)).toEqual([])
    })
  }

  test("parse failures fail the audit instead of passing silently", () => {
    expect(() => findVersionDispatches("broken.ts", "const x = {")).toThrow("parse error")
  })

  test("fingerprints ignore layout but keep the compared version", () => {
    const early = findVersionDispatches("probe.test.ts", `const x = TARGET_VERSION === "2.1.332"`)
    const reflowed = findVersionDispatches(
      "probe.test.ts",
      `\n\n// moved\nconst x =\n  TARGET_VERSION  ===  '2.1.332'`,
    )
    expect(early[0]!.line).not.toBe(reflowed[0]!.line)
    expect(findingFingerprint(early[0]!)).toBe(findingFingerprint(reflowed[0]!))

    const different = findVersionDispatches("probe.test.ts", `const x = TARGET_VERSION === "2.1.325"`)
    expect(findingFingerprint(early[0]!)).not.toBe(findingFingerprint(different[0]!))
  })

  test("identical sites in one file collapse to one fingerprint", () => {
    const findings = findVersionDispatches(
      "probe.test.ts",
      `function a() { if (TARGET_VERSION === "2.1.325") return }\nfunction b() { if (TARGET_VERSION === "2.1.325") return }`,
    )
    expect(findings).toHaveLength(2)
    expect(new Set(findings.map(findingFingerprint)).size).toBe(1)
  })
})
