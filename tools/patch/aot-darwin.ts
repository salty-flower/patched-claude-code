// Thin CLI entrypoint for the pinned Darwin arm64 2.1.347 Mach-O AOT target.
import { resolve } from "node:path"
import { runAotCli } from "./aot/engine"
import { loadTargetLockfile } from "./aot/target"

export const targetPath = resolve(import.meta.dir, "../../aot/targets/2.1.347/darwin-arm64.json")
export const target = loadTargetLockfile(targetPath)
export const stock = target.stock.path
export const directory = target.output.directory
export const inputHash = target.stock.sha256

if (import.meta.main) await runAotCli(target, Bun.argv.slice(2), "aot-darwin.ts")
