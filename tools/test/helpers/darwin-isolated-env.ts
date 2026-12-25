import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"

// Strict minimal OS environment allowlist for Darwin AOT child processes so inherited
// developer credentials, CLAUDE_SECURESTORAGE_CONFIG_DIR, PATCHED_CLAUDE_CODE_MATERIALIZED_CREDENTIALS,
// ANTHROPIC_MODEL_* per-model routing/auth overrides, custom headers, profiles, or proxies never leak.
export const ALLOWLISTED_DARWIN_INHERITED_ENV_KEYS = [
  "PATH",
  "TMPDIR",
  "USER",
  "LOGNAME",
  "SHELL",
  "TERM",
  "LANG",
  "LC_ALL",
  "LC_CTYPE",
  "__CF_USER_TEXT_ENCODING",
] as const

export function sanitizeDarwinInheritedEnv(sourceEnv: NodeJS.ProcessEnv = process.env): Record<string, string> {
  const clean: Record<string, string> = {}
  for (const key of ALLOWLISTED_DARWIN_INHERITED_ENV_KEYS) {
    const val = sourceEnv[key]
    if (typeof val === "string") {
      clean[key] = val
    }
  }
  if (!clean.PATH) clean.PATH = "/usr/bin:/bin"
  if (!clean.SHELL) clean.SHELL = "/bin/bash"
  return clean
}

// Install a refusing PATH `security` shim that NEVER forwards to `/usr/bin/security`
// and NEVER touches the maintainer's personal default Keychain.
export function installRefusingSecurityPathShim(
  parentDir: string,
  basePath: string = process.env.PATH ?? "/usr/bin:/bin",
): { shimDir: string; shimBinary: string; shimmedPath: string } {
  const shimDir = join(parentDir, "shim-bin")
  mkdirSync(shimDir, { recursive: true })
  const shimBinary = join(shimDir, "security")
  writeFileSync(
    shimBinary,
    [
      "#!/bin/sh",
      'if [ -n "$PCC_BARE_SECURITY_LOG" ]; then',
      '  printf "%s\\n" "$*" >> "$PCC_BARE_SECURITY_LOG"',
      "fi",
      'case " $* " in',
      '  *" find-generic-password "*)',
      '    if [ -n "$PCC_BARE_SECURITY_SENTINEL" ]; then',
      '      printf "%s\\n" "$PCC_BARE_SECURITY_SENTINEL"',
      "      exit 0",
      "    fi",
      "    exit 44",
      "    ;;",
      "esac",
      'printf "refused bare default-Keychain security invocation: %s\\n" "$*" >&2',
      "exit 1",
      "",
    ].join("\n"),
  )
  chmodSync(shimBinary, 0o755)
  return {
    shimDir,
    shimBinary,
    shimmedPath: `${shimDir}:${basePath}`,
  }
}

export function readRefusedBareSecurityCalls(logPath: string): string[] {
  if (!existsSync(logPath)) return []
  return readFileSync(logPath, "utf8").trim().split("\n").filter(Boolean)
}
