// Thin CLI and back-compat entrypoint for the pinned Linux x64 2.1.347 AOT target.
import { resolve } from "node:path"
import { runAotCli } from "./aot/engine"
import { loadTargetLockfile } from "./aot/target"

export const targetPath = resolve(import.meta.dir, "../../aot/targets/2.1.347/linux-x64.json")
export const target = loadTargetLockfile(targetPath)
export const stock = target.stock.path
export const directory = target.output.directory
export const inputHash = target.stock.sha256

if (import.meta.main) await runAotCli(target, Bun.argv.slice(2), "aot-linux.ts")
