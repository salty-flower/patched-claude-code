import { describe, expect, test } from "bun:test"
import { existsSync, readdirSync, readFileSync } from "node:fs"
import { resolve } from "node:path"
import { verifyTargetMidFunctionJumpSafety } from "../debug/aot/jump-safety"
import { loadPatchObligationLedger, loadPatchObligationRegistry, obligationKey } from "../lib/patch-obligations"
import { validateAotHeader } from "../patch/aot/blob"
import { getContainerBackend } from "../patch/aot/engine"
import { type AotTargetLockfile, loadTargetLockfile, parseTargetLockfile, selectTargetEdits } from "../patch/aot/target"
import {
  directory as darwinDirectory,
  inputHash as darwinInputHash,
  stock as darwinStock,
  target as darwinTarget,
  targetPath as darwinTargetPath,
} from "../patch/aot-darwin"
import { directory, inputHash, stock, target, targetPath } from "../patch/aot-linux"
import { packageSources, verifyRegistrations } from "../patch/aot-package"
import { observeSymbolArgs, sym, whex } from "./aot/target-symbols"
import { recordOracleCheck } from "./helpers/oracle-evidence"

const root = resolve(import.meta.dir, "../..")
const lockfilePath = resolve(root, "aot/targets/2.1.358/linux-x64.json")
const darwinLockfilePath = resolve(root, "aot/targets/2.1.358/darwin-arm64.json")

function cloneTarget(): AotTargetLockfile {
  return structuredClone(loadTargetLockfile(lockfilePath))
}

describe("AOT target lockfile", () => {
  test("2.1.358 linux-x64 lockfile validates cleanly and preserves back-compat exports", () => {
    expect(targetPath).toBe(lockfilePath)
    expect(target.schema).toBe(1)
    expect(target.version).toBe("2.1.358")
    expect(target.platform).toBe("linux-x64")
    expect(target.os).toBe("linux")
    expect(target.arch).toBe("x64")
    expect(target.format).toBe("elf64-x86_64")
    expect(stock).toBe("staging/2.1.358/platform-merge/linux-x64/claude")
    expect(directory).toBe("dist/aot/2.1.358/linux-x64")
    expect(inputHash).toBe("b4867406bbf4053e627d466a46dde08b509962e4f0cd240deefc08ed440617d5")
    expect(target.aot.magic).toBe("BUNAOT01")
    expect(target.aot.fileOffset).toBe(0x51e0000)
    expect(target.preload.appendSourceFiles).toEqual(["per-model-prepare-options.js"])

    expect(target.editGroups).toHaveLength(15)
    const probeEdits = selectTargetEdits(target, true)
    expect(probeEdits.map((e) => e.name)).toEqual(["no_compile_function_source", "compile_inspector"])

    const fullEdits = selectTargetEdits(target, false)
    expect(fullEdits).toHaveLength(239)
    expect(fullEdits[0]).toEqual({
      name: "no_compile_function_source",
      fileOffset: 0x51e0059,
      original: "01",
      patched: "00",
    })
    expect(fullEdits[fullEdits.length - 1]?.name).toBe("tier1.error.log_error_dispatcher.fn4645")
    expect(getContainerBackend(target.format).format).toBe("elf64-x86_64")
  })

  test("2.1.358 darwin-arm64 lockfile validates cleanly and resolves macho64-arm64 backend", () => {
    expect(darwinTargetPath).toBe(darwinLockfilePath)
    expect(darwinTarget.schema).toBe(1)
    expect(darwinTarget.version).toBe("2.1.358")
    expect(darwinTarget.platform).toBe("darwin-arm64")
    expect(darwinTarget.os).toBe("darwin")
    expect(darwinTarget.arch).toBe("arm64")
    expect(darwinTarget.format).toBe("macho64-arm64")
    expect(darwinStock).toBe("staging/2.1.358/platform-merge/darwin-arm64/claude")
    expect(darwinDirectory).toBe("dist/aot/2.1.358/darwin-arm64")
    expect(darwinInputHash).toBe("82c0947e258f28cc8531d6d37fb367f06f2731c9bc06368a54038250c34b8d89")
    expect(darwinTarget.aot.magic).toBe("BUNAOT01")
    expect(darwinTarget.aot.fileOffset).toBe(0x3e54000)
    expect(darwinTarget.preload.appendSourceFiles).toEqual(["per-model-prepare-options.js", "macos-keychain.js"])
    expect(darwinTarget.editGroups.map((g) => g.id)).toEqual([
      ...target.editGroups.map((g) => g.id),
      "explicit-macos-keychain",
    ])
    expect(darwinTarget.editGroups.map((g) => g.id)).toEqual([
      "header",
      "tier2-chokepoints",
      "tier1-producers",
      "native-interrupt",
      "native-prompt-privacy",
      "native-tools-policy",
      "native-picker-effort",
      "statusline-footer-control",
      "native-agent-history",
      "thinking-display",
      "per-model-endpoint",
      "tier1-otel-metrics-spans",
      "tier1-profilers",
      "tier1-trace-propagation",
      "tier1-exporters-spool-error",
      "explicit-macos-keychain",
    ])
    const probeEdits = selectTargetEdits(darwinTarget, true)
    expect(probeEdits.map((e) => e.name)).toEqual(["no_compile_function_source", "compile_inspector"])
    const fullEdits = selectTargetEdits(darwinTarget, false)
    expect(fullEdits).toHaveLength(255)
    expect(fullEdits[fullEdits.length - 1]?.name).toBe("explicit_macos_keychain.cave")
    expect(getContainerBackend(darwinTarget.format).format).toBe("macho64-arm64")
  })

  test("2.1.358 linux-x64 static realizations map every static ported obligation to verified lockfile edits and manifest registrations", async () => {
    const registry = loadPatchObligationRegistry(root)
    const ledger = loadPatchObligationLedger(root, "2.1.358")
    const manifestText = readFileSync(resolve(root, "runtime/aot/manifest.toml"), "utf8")
    const knownObligationIds = new Set(registry.obligations.map(obligationKey))
    const { patches } = packageSources(manifestText, { repoRoot: root, knownObligationIds })
    await verifyRegistrations(manifestText)

    const editsByName = new Map(selectTargetEdits(target, false).map((e) => [e.name, e]))
    const featuresByName = new Map(patches.map((f) => [f.name, f]))
    const decisionByKey = new Map(ledger.decisions.map((d) => [obligationKey(d), d]))

    const verifiedStaticOracleIds: string[] = []
    for (const obligation of registry.obligations) {
      if (!obligation.requiredPlatforms.includes("linux-x64") || obligation.evidenceClass !== "static") continue
      const key = obligationKey(obligation)
      const decision = decisionByKey.get(key)
      if (!decision || decision.disposition !== "ported") continue

      const linuxRealizations = (decision.realizations ?? []).filter((r) => r.platforms.includes("linux-x64"))
      expect(linuxRealizations.length, `${key} missing linux-x64 realization`).toBeGreaterThan(0)
      for (const realization of linuxRealizations) {
        if (realization.kind === "aot-native") {
          for (const editName of realization.edits) {
            const edit = editsByName.get(editName)
            expect(edit, `${key} missing edit ${editName}`).toBeDefined()
            expect(edit?.original.length).toBeGreaterThan(0)
            expect(edit?.original.length).toBe(edit?.patched.length)
          }
        } else {
          const feature = featuresByName.get(realization.feature)
          expect(feature, `${key} missing feature ${realization.feature}`).toBeDefined()
          expect(feature?.obligation_ids).toContain(key)
        }
      }
      verifiedStaticOracleIds.push(...obligation.oracleIds)
    }

    expect(verifiedStaticOracleIds).toHaveLength(56)
    recordOracleCheck({
      oracleIds: verifiedStaticOracleIds,
      platform: "linux-x64",
      evidenceClass: "static",
      check:
        "aot-target-lockfile.test.ts: verified 239-edit linux-x64 ELF lockfile and 14-feature manifest AST/runtime registrations for all 56 static ported obligations",
      outcome: "passed",
    })
  })

  test("verifies mid-function forward jumps initialize live stack slots across staged stock binaries and rejects skipped slot writes", () => {
    const linuxStockFullPath = resolve(root, stock)
    expect(existsSync(linuxStockFullPath)).toBe(true)
    const linuxStockBytes = readFileSync(linuxStockFullPath)
    const linuxJumpReport = verifyTargetMidFunctionJumpSafety(linuxStockBytes, target)
    expect(linuxJumpReport.checkedBodies).toBe(199)
    expect(linuxJumpReport.checkedForwardJumps).toBeGreaterThanOrEqual(65)
    expect(linuxJumpReport.violations).toEqual([])

    // Rejoin the stock no-span path before both live register reloads.
    const bashSpan = selectTargetEdits(target, false).find(
      (edit) => edit.name === "tier1.otel.span.bash_subprocess.fn514996",
    )
    if (!bashSpan) throw new Error("missing Bash span edit")
    const jump = Buffer.from(bashSpan.patched, "hex")
    expect(jump[0]).toBe(0xe9)
    const resume = bashSpan.fileOffset + 5 + jump.readInt32LE(1)
    const stockBranch = 0x96c2dbb
    expect(linuxStockBytes.readUInt16BE(stockBranch)).toBe(0x0f84)
    expect(resume).toBe(stockBranch + 6 + linuxStockBytes.readInt32LE(stockBranch + 2))
    expect(linuxStockBytes.toString("hex", resume, resume + 14)).toBe("488bb560ffffff4c8bbd68ffffff")

    const unfixedPluginLoaded = cloneTarget()
    for (const group of unfixedPluginLoaded.editGroups) {
      for (const edit of group.edits) {
        if (edit.name === "plugin_loaded") {
          edit.original = "bf86606001"
          edit.patched = "e924010000"
        }
      }
    }
    expect(() => verifyTargetMidFunctionJumpSafety(linuxStockBytes, unfixedPluginLoaded)).toThrow(
      /plugin_loaded .* skips write to \[rsp\+0x10\]/,
    )

    const unfixedLinuxCompaction = cloneTarget()
    for (const group of unfixedLinuxCompaction.editGroups) {
      for (const edit of group.edits) {
        if (edit.name === "tier1.otel.span.compaction.fn511739") {
          edit.patched = "e9880000009090909090909090909090"
        }
      }
    }
    expect(() => verifyTargetMidFunctionJumpSafety(linuxStockBytes, unfixedLinuxCompaction)).toThrow(
      /tier1\.otel\.span\.compaction\.fn511739 .* skips write to \[rbp-0xc0\]/,
    )

    const darwinStockFullPath = resolve(root, darwinStock)
    if (existsSync(darwinStockFullPath)) {
      const darwinStockBytes = readFileSync(darwinStockFullPath)
      const darwinJumpReport = verifyTargetMidFunctionJumpSafety(darwinStockBytes, darwinTarget)
      expect(darwinJumpReport.checkedBodies).toBe(212)
      expect(darwinJumpReport.checkedForwardJumps).toBeGreaterThanOrEqual(69)
      expect(darwinJumpReport.violations).toEqual([])

      const unfixedDarwinCompaction = structuredClone(darwinTarget)
      for (const group of unfixedDarwinCompaction.editGroups) {
        for (const edit of group.edits) {
          if (edit.name === "tier1.otel.span.compaction.fn513949") {
            edit.patched = "1f2003d51f2003d521000014"
          }
        }
      }
      expect(() => verifyTargetMidFunctionJumpSafety(darwinStockBytes, unfixedDarwinCompaction)).toThrow(
        /tier1\.otel\.span\.compaction\.fn513949 .* skips write to \[sp\+0xd8\]/,
      )
    }
  }, 30_000)

  test("2.1.358 darwin-arm64 static realizations map every static ported obligation to verified lockfile edits and manifest registrations", async () => {
    const registry = loadPatchObligationRegistry(root)
    const ledger = loadPatchObligationLedger(root, "2.1.358")
    const manifestText = readFileSync(resolve(root, "runtime/aot/manifest.toml"), "utf8")
    const knownObligationIds = new Set(registry.obligations.map(obligationKey))
    const { patches } = packageSources(manifestText, { repoRoot: root, knownObligationIds })
    await verifyRegistrations(manifestText)

    const editsByName = new Map(selectTargetEdits(darwinTarget, false).map((e) => [e.name, e]))
    const featuresByName = new Map(patches.map((f) => [f.name, f]))
    const decisionByKey = new Map(ledger.decisions.map((d) => [obligationKey(d), d]))

    const verifiedStaticOracleIds: string[] = []
    for (const obligation of registry.obligations) {
      if (!obligation.requiredPlatforms.includes("darwin-arm64") || obligation.evidenceClass !== "static") continue
      const key = obligationKey(obligation)
      const decision = decisionByKey.get(key)
      if (!decision || decision.disposition !== "ported") continue

      const darwinRealizations = (decision.realizations ?? []).filter((r) => r.platforms.includes("darwin-arm64"))
      expect(darwinRealizations.length, `${key} missing darwin-arm64 realization`).toBeGreaterThan(0)
      for (const realization of darwinRealizations) {
        if (realization.kind === "aot-native") {
          for (const editName of realization.edits) {
            const edit = editsByName.get(editName)
            expect(edit, `${key} missing edit ${editName}`).toBeDefined()
            expect(edit?.original.length).toBeGreaterThan(0)
            expect(edit?.original.length).toBe(edit?.patched.length)
          }
        } else {
          const feature = featuresByName.get(realization.feature)
          expect(feature, `${key} missing feature ${realization.feature}`).toBeDefined()
          expect(feature?.obligation_ids).toContain(key)
        }
      }
      verifiedStaticOracleIds.push(...obligation.oracleIds)
    }

    expect(verifiedStaticOracleIds).toHaveLength(56)
    recordOracleCheck({
      oracleIds: verifiedStaticOracleIds,
      platform: "darwin-arm64",
      evidenceClass: "static",
      check:
        "aot-target-lockfile.test.ts: verified 255-edit darwin-arm64 Mach-O lockfile and 14-feature manifest AST/runtime registrations for all 56 static ported obligations",
      outcome: "passed",
    })
  })

  test("rejects unsupported schema, format, and malformed digests", () => {
    const badSchema = { ...cloneTarget(), schema: 2 }
    expect(() => parseTargetLockfile(badSchema)).toThrow(/unsupported schema/)

    const badFormat = { ...cloneTarget(), format: "macho-arm64" }
    expect(() => parseTargetLockfile(badFormat)).toThrow(/unsupported format/)

    const badStockHash = cloneTarget()
    badStockHash.stock.sha256 = "not-a-sha256"
    expect(() => parseTargetLockfile(badStockHash)).toThrow(/sha256/)

    const badProbeHash = cloneTarget()
    badProbeHash.probe.sha256 = "ABCD".repeat(16)
    expect(() => parseTargetLockfile(badProbeHash)).toThrow(/sha256/)
  })

  test("rejects duplicate edit names, overlapping byte ranges, bad hex, and pre-AOT offsets", () => {
    const dupGroup = cloneTarget()
    dupGroup.editGroups[1].id = dupGroup.editGroups[0].id
    expect(() => parseTargetLockfile(dupGroup)).toThrow(/duplicate edit group id/)

    const dupEdit = cloneTarget()
    dupEdit.editGroups[1].edits[0].name = dupEdit.editGroups[0].edits[0].name
    expect(() => parseTargetLockfile(dupEdit)).toThrow(/duplicate AOT edit name/)

    const overlap = cloneTarget()
    overlap.editGroups[0].edits[1].fileOffset = overlap.editGroups[0].edits[0].fileOffset
    expect(() => parseTargetLockfile(overlap)).toThrow(/overlapping AOT edits/)

    const mismatchLen = cloneTarget()
    mismatchLen.editGroups[0].edits[0].patched = "0000"
    expect(() => parseTargetLockfile(mismatchLen)).toThrow(/bad hex length/)

    const upperHex = cloneTarget()
    upperHex.editGroups[0].edits[0].patched = "FF"
    expect(() => parseTargetLockfile(upperHex)).toThrow(/invalid lowercase hex/)

    const beforeAot = cloneTarget()
    beforeAot.editGroups[0].edits[0].fileOffset = beforeAot.aot.fileOffset - 1
    expect(() => parseTargetLockfile(beforeAot)).toThrow(/precedes aot\.fileOffset/)

    const noProbe = cloneTarget()
    for (const group of noProbe.editGroups) group.applyInProbe = false
    expect(() => parseTargetLockfile(noProbe)).toThrow(/applyInProbe/)

    const sameModule = cloneTarget()
    sameModule.probe.moduleName = sameModule.preload.moduleName
    expect(() => parseTargetLockfile(sameModule)).toThrow(/probe\.moduleName must differ/)

    const nulSource = cloneTarget()
    nulSource.probe.source = "ok\0"
    expect(() => parseTargetLockfile(nulSource)).toThrow(/NUL byte/)
  })

  test("accepts 24-byte fixed and 8-byte positional image string-header tables and rejects malformed forms", () => {
    const header = (imageForm: number, implsLen: number) => {
      const data = Buffer.alloc(0x400)
      data.write("BUNAOT01", 0, "ascii")
      data[0x5d] = imageForm
      data.writeUInt32LE(0x100, 0xf8)
      data.writeUInt32LE(implsLen, 0xfc)
      return { data, tableOff: 0x300 } as unknown as Parameters<typeof validateAotHeader>[0]
    }
    expect(() => validateAotHeader(header(0, 48), 0)).not.toThrow()
    expect(() => validateAotHeader(header(1, 16), 0)).not.toThrow()
    expect(() => validateAotHeader(header(1, 20), 0)).toThrow(/imageForm 1/)
    expect(() => validateAotHeader(header(2, 16), 0)).toThrow(/unsupported AOT image form 2/)
  })

  test("GDB probes resolve by target symbol ID instead of hardcoded offsets", () => {
    const observe = readFileSync(resolve(root, "tools/test/aot/observe.gdb"), "utf8")
    expect(observe).not.toMatch(/0x[0-9a-f]{5,}/)
    expect(observe).toContain("$SYM_")
    expect(observeSymbolArgs().length).toBeGreaterThan(0)
    expect(sym("mapping_aot_offset")).toBeGreaterThan(0)
    expect(whex("otel_recorder_wrapper", 5)).toBe((sym("otel_recorder_wrapper") + 5).toString(16))
    const symbolsPath = resolve(root, "aot/targets", target.version, `${target.platform}.gdb-symbols.json`)
    const raw = JSON.parse(readFileSync(symbolsPath, "utf8")) as {
      version: string
      platform: string
      symbols: Record<string, string>
    }
    expect(raw.version).toBe(target.version)
    expect(raw.platform).toBe(target.platform)
    const offsets = new Set<string>()
    for (const [id, offset] of Object.entries(raw.symbols)) {
      expect(id, `address-like symbol key ${id}`).not.toMatch(/(^|[._-])[0-9a-f]{6,8}($|[._-])/)
      expect(offsets.has(offset), `duplicate symbol offset ${offset}`).toBe(false)
      offsets.add(offset)
    }
    const testDir = resolve(root, "tools/test/aot")
    for (const file of readdirSync(testDir).filter((name) => name.endsWith(".test.ts"))) {
      const source = readFileSync(resolve(testDir, file), "utf8")
      expect(source, file).not.toMatch(/break \*\(\$base\+0x[0-9a-f]{5,}/)
      expect(source, file).not.toMatch(/condition 1 \$r9 == 0x[0-9a-f]{5,}/)
      expect(source, file).not.toMatch(/set \$base=\$rax-0x[0-9a-f]{5,}/)
      expect(source, file).not.toMatch(
        /\b(argument|recorder|body|constructor|append|inline-[a-z-]+|queue-entry|async-entry|wrapper-entry)\s+[0-9a-f]{6,8}\b/,
      )
    }
  })
})
