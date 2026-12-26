// Install the explicit macOS Keychain preload bridge on Darwin AOT builds.
// Appended after anti-trace.js only on darwin-arm64 so linux-x64 artifacts stay bit-identical.
{
  const CLAUDE_CODE_KEYCHAIN_PATH = "CLAUDE_CODE_KEYCHAIN_PATH"
  const MACOS_KEYCHAIN_BRIDGE = Symbol.for("patched-claude-code.macos-keychain.v1")
  const BIND_NATIVE_MUTATE = Symbol("patched-claude-code.macos-keychain.bind-native-mutate")
  const SECURITY_BIN = "/usr/bin/security"
  const SECURITY_STDIN_LINE_LIMIT = 4032
  const SECURITY_TIMEOUT_MS = 30_000
  const KEYCHAIN_CACHE_TTL_MS = 30_000
  const ITEM_NOT_FOUND = 44
  // Cross-process fallback lock invariants:
  // - Live owners refresh lock mtime every 5s via heartbeat timer.
  // - Stale eviction threshold (120s = 4x SECURITY_TIMEOUT_MS) strictly exceeds max subprocess runtime.
  // - Lock removal and heartbeat updates verify { pid, token } ownership in owner.json.
  const LOCK_HEARTBEAT_MS = 5_000
  const LOCK_STALE_MS = 120_000
  const LOCK_MAX_WAIT_MS = 35_000

  const makeErrorObject = (name, message) => {
    const text = String(message)
    const err = Object.create(Error.prototype)
    Object.defineProperties(err, {
      name: { value: name, writable: true, configurable: true },
      message: { value: text, writable: true, configurable: true },
      stack: { value: `${name}: ${text}`, writable: true, configurable: true },
    })
    return err
  }

  function MacOsKeychainSelectionError(message) {
    return makeErrorObject("MacOsKeychainSelectionError", message)
  }
  MacOsKeychainSelectionError.prototype = Object.create(Error.prototype)

  const createSafeError = (_Ctor, message) => makeErrorObject("Error", message)

  const isPosixAbsolute = (value) => typeof value === "string" && value.startsWith("/")

  const validateCredentialField = (label, value) => {
    if (typeof value !== "string" || /[\0\r\n]/.test(value)) {
      throw new MacOsKeychainSelectionError(`${label} must not contain NUL, CR, or LF characters.`)
    }
  }

  const quoteSecurityOperand = (value) => {
    validateCredentialField("security command argument", value)
    return `"${value.replaceAll("\\", "\\\\").replaceAll('"', '\\"')}"`
  }

  const shellQuote = (value) => `'${String(value).replaceAll("'", "'\\''")}'`

  const serializeSecurityInteractiveCommand = (args) => {
    const [command, ...operands] = args
    if (!command || !/^[a-z][a-z-]*$/.test(command)) {
      throw new MacOsKeychainSelectionError("Invalid security command name.")
    }
    return `${command}${operands.length === 0 ? "" : ` ${operands.map(quoteSecurityOperand).join(" ")}`}\n`
  }

  const resolveExplicitKeychainPath = (env = process.env) => {
    if (env[CLAUDE_CODE_KEYCHAIN_PATH] === undefined && !Object.hasOwn(env, CLAUDE_CODE_KEYCHAIN_PATH)) {
      return null
    }
    const path = env[CLAUDE_CODE_KEYCHAIN_PATH] ?? ""
    if (/[\0\r\n]/.test(path)) {
      throw new MacOsKeychainSelectionError(`${CLAUDE_CODE_KEYCHAIN_PATH} must not contain NUL, CR, or LF characters.`)
    }
    if (!isPosixAbsolute(path)) {
      throw new MacOsKeychainSelectionError(
        `${CLAUDE_CODE_KEYCHAIN_PATH} must be an absolute path; received ${JSON.stringify(path)}.`,
      )
    }
    return path
  }

  const bunSecurityRunner = {
    runSync(args, input) {
      const result = Bun.spawnSync({
        cmd: [SECURITY_BIN, ...args],
        stdin: input === undefined ? "ignore" : Buffer.from(input, "utf8"),
        stdout: "pipe",
        stderr: "pipe",
        timeout: SECURITY_TIMEOUT_MS,
      })
      return { exitCode: result.exitCode, stdout: result.stdout.toString() }
    },
    async run(args, input) {
      const subprocess = Bun.spawn({
        cmd: [SECURITY_BIN, ...args],
        stdin: input === undefined ? "ignore" : new Blob([input]),
        stdout: "pipe",
        stderr: "pipe",
        timeout: SECURITY_TIMEOUT_MS,
      })
      const [exitCode, stdout] = await Promise.all([
        subprocess.exited,
        new Response(subprocess.stdout).text(),
        new Response(subprocess.stderr).text(),
      ])
      return { exitCode, stdout }
    },
  }

  const asyncHooks = process.getBuiltinModule("node:async_hooks")
  const fsPromises = process.getBuiltinModule("node:fs/promises")
  const osMod = process.getBuiltinModule("node:os")
  const pathMod = process.getBuiltinModule("node:path")

  const lockReentrancy = new asyncHooks.AsyncLocalStorage()
  const activeLockTokens = new Set()
  let inProcessQueue = Promise.resolve()

  const resolveConfigDir = (overrideDir) => {
    if (typeof overrideDir === "string" && overrideDir.length > 0) {
      return overrideDir.normalize("NFC")
    }
    const secureDir = process.env.CLAUDE_SECURESTORAGE_CONFIG_DIR
    if (secureDir !== undefined) {
      return (secureDir || pathMod.join(osMod.homedir(), ".claude")).normalize("NFC")
    }
    const configDir = process.env.CLAUDE_CONFIG_DIR
    return (configDir || pathMod.join(osMod.homedir(), ".claude")).normalize("NFC")
  }

  const readLockOwnerToken = async (ownerPath) => {
    try {
      const raw = await fsPromises.readFile(ownerPath, "utf8")
      const parsed = JSON.parse(raw)
      return parsed && typeof parsed === "object" && typeof parsed.token === "string" ? parsed.token : null
    } catch {
      return null
    }
  }

  const acquireCrossProcessWriteLock = async (lockOptions = {}) => {
    const configDir = resolveConfigDir(lockOptions.configDir)
    const staleMs = lockOptions.staleMs ?? LOCK_STALE_MS
    const maxWaitMs = lockOptions.maxWaitMs ?? LOCK_MAX_WAIT_MS
    const heartbeatMs = lockOptions.heartbeatMs ?? LOCK_HEARTBEAT_MS
    await fsPromises.mkdir(configDir, { recursive: true })
    const lockDir = pathMod.join(configDir, ".storage-write.lock")
    const ownerPath = pathMod.join(lockDir, "owner.json")
    const deadline = Date.now() + maxWaitMs
    let delayMs = 25

    while (true) {
      try {
        await fsPromises.mkdir(lockDir)
        const ownerToken = `${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}`
        try {
          await fsPromises.writeFile(
            ownerPath,
            JSON.stringify({ pid: process.pid, token: ownerToken, acquiredAt: Date.now() }),
            "utf8",
          )
        } catch (writeErr) {
          await fsPromises.rm(lockDir, { recursive: true, force: true }).catch(() => {})
          throw writeErr
        }

        let released = false
        const touchHeartbeat = async () => {
          if (released) return
          if ((await readLockOwnerToken(ownerPath)) !== ownerToken) return
          const nowSec = Date.now() / 1000
          await fsPromises.utimes(ownerPath, nowSec, nowSec).catch(() => {})
          await fsPromises.utimes(lockDir, nowSec, nowSec).catch(() => {})
        }
        const heartbeatTimer =
          heartbeatMs > 0
            ? setInterval(() => {
                void touchHeartbeat()
              }, heartbeatMs)
            : null
        heartbeatTimer?.unref?.()

        return async () => {
          if (released) return
          released = true
          if (heartbeatTimer !== null) clearInterval(heartbeatTimer)
          if ((await readLockOwnerToken(ownerPath)) !== ownerToken) return
          const retireDir = `${lockDir}.release.${process.pid}.${Math.random().toString(36).slice(2)}`
          try {
            await fsPromises.rename(lockDir, retireDir)
            await fsPromises.rm(retireDir, { recursive: true, force: true }).catch(() => {})
          } catch {
            // Another process already moved or cleaned up the directory after release race.
          }
        }
      } catch (err) {
        if (err && typeof err === "object" && err.code === "EEXIST") {
          let evictedStale = false
          try {
            const [dirInfo, ownerInfo] = await Promise.all([
              fsPromises.stat(lockDir),
              fsPromises.stat(ownerPath).catch(() => null),
            ])
            const newestMtimeMs = ownerInfo ? Math.max(dirInfo.mtimeMs, ownerInfo.mtimeMs) : dirInfo.mtimeMs
            if (Date.now() - newestMtimeMs > staleMs) {
              const observedToken = await readLockOwnerToken(ownerPath)
              const evictGuardDir = `${lockDir}.evict`
              const guardOwnerPath = pathMod.join(evictGuardDir, "owner.json")
              const guardToken = `guard-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}`
              let acquiredEvictGuard = false
              try {
                await fsPromises.mkdir(evictGuardDir)
                try {
                  await fsPromises.writeFile(
                    guardOwnerPath,
                    JSON.stringify({ pid: process.pid, token: guardToken, acquiredAt: Date.now() }),
                    "utf8",
                  )
                  acquiredEvictGuard = true
                } catch (guardWriteErr) {
                  await fsPromises.rm(evictGuardDir, { recursive: true, force: true }).catch(() => {})
                  throw guardWriteErr
                }
              } catch {
                // Only evict a crashed eviction guard after the full staleMs window, verifying its observed token via atomic rename.
                try {
                  const [guardDirInfo, guardOwnerInfo, staleGuardToken] = await Promise.all([
                    fsPromises.stat(evictGuardDir),
                    fsPromises.stat(guardOwnerPath).catch(() => null),
                    readLockOwnerToken(guardOwnerPath),
                  ])
                  const guardNewestMs = guardOwnerInfo
                    ? Math.max(guardDirInfo.mtimeMs, guardOwnerInfo.mtimeMs)
                    : guardDirInfo.mtimeMs
                  if (
                    Date.now() - guardNewestMs > staleMs &&
                    (await readLockOwnerToken(guardOwnerPath)) === staleGuardToken
                  ) {
                    const retiredGuard = `${evictGuardDir}.stale.${process.pid}.${Math.random().toString(36).slice(2)}`
                    await fsPromises.rename(evictGuardDir, retiredGuard)
                    await fsPromises.rm(retiredGuard, { recursive: true, force: true }).catch(() => {})
                  }
                } catch {}
              }
              if (acquiredEvictGuard) {
                try {
                  const [reDirInfo, reOwnerInfo, reToken, activeGuardToken] = await Promise.all([
                    fsPromises.stat(lockDir),
                    fsPromises.stat(ownerPath).catch(() => null),
                    readLockOwnerToken(ownerPath),
                    readLockOwnerToken(guardOwnerPath),
                  ])
                  const reNewestMtimeMs = reOwnerInfo
                    ? Math.max(reDirInfo.mtimeMs, reOwnerInfo.mtimeMs)
                    : reDirInfo.mtimeMs
                  if (
                    activeGuardToken === guardToken &&
                    reToken === observedToken &&
                    Date.now() - reNewestMtimeMs > staleMs
                  ) {
                    const staleStaging = `${lockDir}.stale.${process.pid}.${Math.random().toString(36).slice(2)}`
                    await fsPromises.rename(lockDir, staleStaging)
                    evictedStale = true
                    await fsPromises.rm(staleStaging, { recursive: true, force: true }).catch(() => {})
                  }
                } finally {
                  if ((await readLockOwnerToken(guardOwnerPath)) === guardToken) {
                    const releaseGuard = `${evictGuardDir}.rel.${process.pid}.${Math.random().toString(36).slice(2)}`
                    try {
                      await fsPromises.rename(evictGuardDir, releaseGuard)
                      await fsPromises.rm(releaseGuard, { recursive: true, force: true }).catch(() => {})
                    } catch {}
                  }
                }
              }
            }
          } catch {
            // Stale inspection or atomic rename failed (e.g., race or permission error); fall through to bounded retry.
          }
          if (evictedStale && Date.now() < deadline) {
            continue
          }
          if (Date.now() < deadline) {
            const remaining = Math.max(1, deadline - Date.now())
            const sleepFor = Math.min(remaining, delayMs + Math.floor(Math.random() * 20))
            await Bun.sleep(sleepFor)
            delayMs = Math.min(300, Math.floor(delayMs * 1.5))
            if (Date.now() < deadline) {
              continue
            }
          }
        }
        throw err
      }
    }
  }

  const withStorageWriteLock = async (fn, lockOptions = {}) => {
    const heldToken = lockReentrancy.getStore()
    if (heldToken !== undefined && activeLockTokens.has(heldToken)) {
      return fn()
    }
    const prev = inProcessQueue
    let releaseQueue
    inProcessQueue = new Promise((resolve) => {
      releaseQueue = resolve
    })
    try {
      await prev
      const releaseDirLock = await acquireCrossProcessWriteLock(lockOptions)
      const scopeToken = Symbol("macos-keychain-write-lock")
      activeLockTokens.add(scopeToken)
      try {
        return await lockReentrancy.run(scopeToken, fn)
      } finally {
        activeLockTokens.delete(scopeToken)
        await releaseDirLock()
      }
    } finally {
      releaseQueue()
    }
  }

  const defaultMutateWithLock = (storage, mutator, lockOptions) =>
    withStorageWriteLock(async () => {
      storage.invalidateCache?.()
      const current = (await (storage.readAsyncStrict ? storage.readAsyncStrict() : storage.readAsync())) ?? {}
      const next = mutator(current)
      return next === current ? { success: true } : await storage.update(next)
    }, lockOptions)

  const createMacOsKeychainStorage = (options) => {
    const { path, serviceName, accountName } = options
    const customMutateWithLock = options.mutateWithLock ?? null
    let nativeMutate = typeof options.nativeMutate === "function" ? options.nativeMutate : null
    validateCredentialField("Keychain path", path)
    validateCredentialField("service name", serviceName)
    validateCredentialField("account name", accountName)
    if (!isPosixAbsolute(path)) {
      throw new MacOsKeychainSelectionError(`${CLAUDE_CODE_KEYCHAIN_PATH} must be an absolute path.`)
    }

    const runner = options.runner ?? bunSecurityRunner
    const now = options.now ?? Date.now
    let cached = null
    let generation = 0
    let readInFlight = null

    const accessError = (operation) =>
      new MacOsKeychainSelectionError(
        `Unable to ${operation} the Keychain requested by ${CLAUDE_CODE_KEYCHAIN_PATH} (${JSON.stringify(path)}). ` +
          `Ensure it exists and is unlocked, then retry. Unlock it with: security unlock-keychain ${shellQuote(path)}`,
      )

    const parseLookup = (result) => {
      if (result.exitCode === ITEM_NOT_FOUND) return {}
      if (result.exitCode !== 0) throw accessError("read credentials from")
      try {
        const parsed = JSON.parse(result.stdout.trim())
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
          throw new Error("credential payload is not an object")
        }
        return parsed
      } catch {
        throw accessError("decode credentials in")
      }
    }

    const invalidateCache = () => {
      cached = null
      generation++
      readInFlight = null
    }

    const preflightSync = () => {
      if (runner.runSync(["show-keychain-info", path]).exitCode !== 0) {
        throw accessError("access")
      }
    }

    const preflight = async () => {
      if ((await runner.run(["show-keychain-info", path])).exitCode !== 0) {
        throw accessError("access")
      }
    }

    const lookupArgs = () => ["find-generic-password", "-a", accountName, "-w", "-s", serviceName, path]

    const readFreshSync = () => {
      cached = null
      preflightSync()
      const data = parseLookup(runner.runSync(lookupArgs()))
      cached = { data, at: now() }
      return data
    }

    const readFresh = async () => {
      await preflight()
      return parseLookup(await runner.run(lookupArgs()))
    }

    const update = async (data) => {
      invalidateCache()
      await preflight()
      const hex = Buffer.from(JSON.stringify(data), "utf8").toString("hex")
      const args = ["add-generic-password", "-U", "-a", accountName, "-s", serviceName, "-X", hex, path]
      const input = serializeSecurityInteractiveCommand(args)
      if (Buffer.byteLength(input, "utf8") > SECURITY_STDIN_LINE_LIMIT) {
        throw new MacOsKeychainSelectionError(
          "Credential data is too large for security -i; refusing to expose it through process arguments.",
        )
      }
      const result = await runner.run(["-i"], input)
      if (result.exitCode !== 0) throw accessError("write credentials to")
      invalidateCache()
      cached = { data, at: now() }
      return { success: true }
    }

    const storage = {
      name: "keychain-explicit",
      read() {
        if (cached && now() - cached.at < KEYCHAIN_CACHE_TTL_MS) return cached.data
        return readFreshSync()
      },
      async readAsync() {
        if (cached && now() - cached.at < KEYCHAIN_CACHE_TTL_MS) return cached.data
        cached = null
        if (readInFlight) return readInFlight

        const readGeneration = generation
        const promise = readFresh()
          .then((data) => {
            if (readGeneration === generation) {
              cached = { data, at: now() }
            }
            return data
          })
          .finally(() => {
            if (readInFlight === promise) readInFlight = null
          })
        readInFlight = promise
        return promise
      },
      async readAsyncStrict() {
        // Advance generation and clear readInFlight so an older in-flight readAsync()
        // cannot overwrite this fresher strict read result.
        invalidateCache()
        const readGeneration = generation
        const data = await readFresh()
        if (readGeneration === generation) cached = { data, at: now() }
        return data
      },
      invalidateCache,
      mutate(mutator, opts) {
        if (customMutateWithLock !== null) {
          return customMutateWithLock(storage, mutator)
        }
        if (nativeMutate !== null) {
          return nativeMutate(mutator, opts)
        }
        return defaultMutateWithLock(storage, mutator)
      },
      update,
      async delete() {
        invalidateCache()
        await preflight()
        const result = await runner.run(["delete-generic-password", "-a", accountName, "-s", serviceName, path])
        if (result.exitCode !== 0 && result.exitCode !== ITEM_NOT_FOUND) {
          throw accessError("delete credentials from")
        }
        invalidateCache()
        return true
      },
    }
    Object.defineProperty(storage, BIND_NATIVE_MUTATE, {
      value(fn) {
        if (!nativeMutate && typeof fn === "function") {
          nativeMutate = fn
        }
      },
      enumerable: false,
      configurable: false,
      writable: false,
    })
    return storage
  }

  const fdIsolatedStorage = Object.freeze({
    name: "fd-isolated",
    read() {
      return {}
    },
    async readAsync() {
      return {}
    },
    async readAsyncStrict() {
      return {}
    },
    invalidateCache() {},
    async mutate() {
      throw new MacOsKeychainSelectionError(
        "Descriptor-backed credential mode refuses Keychain and plaintext credential writes.",
      )
    },
    async update() {
      throw new MacOsKeychainSelectionError(
        "Descriptor-backed credential mode refuses Keychain and plaintext credential writes.",
      )
    },
    async delete() {
      throw new MacOsKeychainSelectionError(
        "Descriptor-backed credential mode refuses Keychain and plaintext credential deletion.",
      )
    },
  })

  const createLegacyApiKeyStorage = (path, runner) => {
    const accessError = (operation) =>
      new MacOsKeychainSelectionError(
        `Unable to ${operation} the Keychain requested by ${CLAUDE_CODE_KEYCHAIN_PATH} (${JSON.stringify(path)}). ` +
          `Ensure it exists and is unlocked, then retry. Unlock it with: security unlock-keychain ${shellQuote(path)}`,
      )

    const lookupArgs = (serviceName, accountName) => {
      validateCredentialField("service name", serviceName)
      validateCredentialField("account name", accountName)
      return ["find-generic-password", "-a", accountName, "-w", "-s", serviceName, path]
    }

    const parseLookup = (result) => {
      if (result.exitCode === ITEM_NOT_FOUND) return null
      if (result.exitCode !== 0) throw accessError("read the legacy API key from")
      return result.stdout.trim() || null
    }

    const preflightSync = () => {
      if (runner.runSync(["show-keychain-info", path]).exitCode !== 0) throw accessError("access")
    }

    const preflight = async () => {
      if ((await runner.run(["show-keychain-info", path])).exitCode !== 0) throw accessError("access")
    }

    const buildWriteCommand = (serviceName, accountName, apiKey) => {
      validateCredentialField("service name", serviceName)
      validateCredentialField("account name", accountName)
      validateCredentialField("legacy API key", apiKey)
      const input = serializeSecurityInteractiveCommand([
        "add-generic-password",
        "-U",
        "-a",
        accountName,
        "-s",
        serviceName,
        "-X",
        Buffer.from(apiKey, "utf8").toString("hex"),
        path,
      ])
      if (Buffer.byteLength(input, "utf8") > SECURITY_STDIN_LINE_LIMIT) {
        throw new MacOsKeychainSelectionError(
          "Legacy API key data is too large for security -i; refusing to expose it through process arguments.",
        )
      }
      return input
    }

    return {
      read(serviceName, accountName) {
        preflightSync()
        return parseLookup(runner.runSync(lookupArgs(serviceName, accountName)))
      },
      async readAsync(serviceName, accountName) {
        await preflight()
        return parseLookup(await runner.run(lookupArgs(serviceName, accountName)))
      },
      updateSync(serviceName, accountName, apiKey) {
        const input = buildWriteCommand(serviceName, accountName, apiKey)
        preflightSync()
        if (runner.runSync(["-i"], input).exitCode !== 0) {
          throw accessError("write the legacy API key to")
        }
      },
      async update(serviceName, accountName, apiKey) {
        const input = buildWriteCommand(serviceName, accountName, apiKey)
        await preflight()
        if ((await runner.run(["-i"], input)).exitCode !== 0) {
          throw accessError("write the legacy API key to")
        }
      },
      async delete(serviceName, accountName) {
        validateCredentialField("service name", serviceName)
        validateCredentialField("account name", accountName)
        await preflight()
        const result = await runner.run(["delete-generic-password", "-a", accountName, "-s", serviceName, path])
        if (result.exitCode !== 0 && result.exitCode !== ITEM_NOT_FOUND) {
          throw accessError("delete the legacy API key from")
        }
        return true
      },
    }
  }

  const unselectedLegacyApiKeyStorage = {
    read() {
      throw new MacOsKeychainSelectionError(`${CLAUDE_CODE_KEYCHAIN_PATH} is not set.`)
    },
    async readAsync() {
      throw new MacOsKeychainSelectionError(`${CLAUDE_CODE_KEYCHAIN_PATH} is not set.`)
    },
    updateSync() {
      throw new MacOsKeychainSelectionError(`${CLAUDE_CODE_KEYCHAIN_PATH} is not set.`)
    },
    async update() {
      throw new MacOsKeychainSelectionError(`${CLAUDE_CODE_KEYCHAIN_PATH} is not set.`)
    },
    async delete() {
      throw new MacOsKeychainSelectionError(`${CLAUDE_CODE_KEYCHAIN_PATH} is not set.`)
    },
  }

  const attachAotDispatcher = (bridge, legacyStorage, runner = bunSecurityRunner) => {
    const aotDispatch = (op, a, b, c) => {
      if (op === 1) {
        return bridge.secureStorage({
          defaultStorage: a,
          serviceName: b,
          accountName: c,
        })
      }
      if (op === 2) {
        const key = bridge.legacyApiKey.read(a, b)
        return key ? { key, source: "/login managed key" } : null
      }
      if (op === 3) {
        return (async () => {
          const key = await bridge.legacyApiKey.readAsync(a, b)
          return key ? { key, source: "/login managed key" } : null
        })()
      }
      if (op === 4) {
        try {
          legacyStorage.updateSync(a, b, c)
          return { ok: true }
        } catch (error) {
          return {
            ok: false,
            error: error instanceof Error ? error : createSafeError(Error, String(error)),
          }
        }
      }
      if (op === 5) {
        return (async () => {
          await bridge.legacyApiKey.delete(a, b)
          return undefined
        })()
      }
      if (op === 6) {
        return (async () => {
          try {
            await bridge.legacyApiKey.update("Claude Code-doctor-probe", a, "probe")
            await bridge.legacyApiKey.delete("Claude Code-doctor-probe", a)
            return null
          } catch (t) {
            const r = t instanceof Error ? t.message : String(t)
            return {
              issue: `macOS Keychain is not writable (${r})`,
              fix: "Create or unlock the Keychain selected by CLAUDE_CODE_KEYCHAIN_PATH, then retry.",
            }
          }
        })()
      }
      if (op === 7) {
        return makeErrorObject("Error", a)
      }
      if (op === 8) {
        if (a && typeof a === "object" && typeof a[BIND_NATIVE_MUTATE] === "function") {
          a[BIND_NATIVE_MUTATE](b)
        }
        return a
      }
      if (op === 9) {
        return fdIsolatedStorage
      }
      if (op === 10) {
        const hasOpt = Boolean(a && typeof a === "object")
        const pickEnv = (key) => (hasOpt && (a[key] !== undefined || Object.hasOwn(a, key)) ? a[key] : process.env[key])
        const rawExplicitPath = pickEnv(CLAUDE_CODE_KEYCHAIN_PATH)
        if (rawExplicitPath !== undefined) {
          try {
            const explicitPath = resolveExplicitKeychainPath({ [CLAUDE_CODE_KEYCHAIN_PATH]: rawExplicitPath })
            if (explicitPath === null || runner.runSync(["show-keychain-info", explicitPath]).exitCode !== 0) {
              throw new MacOsKeychainSelectionError(
                `Unable to access the Keychain requested by ${CLAUDE_CODE_KEYCHAIN_PATH} (${JSON.stringify(rawExplicitPath)}). ` +
                  `Ensure it exists and is unlocked, then retry. Unlock it with: security unlock-keychain ${shellQuote(rawExplicitPath)}`,
              )
            }
            return { action: 1 }
          } catch (error) {
            return {
              action: 3,
              error: error instanceof Error ? error : createSafeError(Error, String(error)),
            }
          }
        }
        if (pickEnv("PATCHED_CLAUDE_CODE_MATERIALIZED_CREDENTIALS") === "1") {
          return { action: 2 }
        }
        if (
          pickEnv("CLAUDE_CODE_OAUTH_TOKEN_FILE_DESCRIPTOR") ||
          pickEnv("CLAUDE_CODE_API_KEY_FILE_DESCRIPTOR") ||
          pickEnv("CLAUDE_CODE_GATEWAY_TOKEN_FILE_DESCRIPTOR")
        ) {
          return { action: 1 }
        }
        return { action: 0 }
      }
      if (op === 11) {
        if (a && typeof a === "object") {
          const tEnv = b && typeof b === "object" && b.options && typeof b.options === "object" ? b.options.env : null
          const hasExplicitInTransport = Boolean(
            tEnv &&
              typeof tEnv === "object" &&
              (tEnv[CLAUDE_CODE_KEYCHAIN_PATH] !== undefined || Object.hasOwn(tEnv, CLAUDE_CODE_KEYCHAIN_PATH)),
          )
          if (!hasExplicitInTransport && process.env[CLAUDE_CODE_KEYCHAIN_PATH] !== undefined) {
            a[CLAUDE_CODE_KEYCHAIN_PATH] = process.env[CLAUDE_CODE_KEYCHAIN_PATH]
          } else if (
            !hasExplicitInTransport &&
            tEnv &&
            typeof tEnv === "object" &&
            tEnv.PATCHED_CLAUDE_CODE_MATERIALIZED_CREDENTIALS === undefined &&
            process.env.PATCHED_CLAUDE_CODE_MATERIALIZED_CREDENTIALS === "1"
          ) {
            a.PATCHED_CLAUDE_CODE_MATERIALIZED_CREDENTIALS = "1"
          }
        }
        return a
      }
      throw new MacOsKeychainSelectionError(`Unknown AOT Keychain bridge operation: ${String(op)}`)
    }
    Object.defineProperty(bridge, "aot", {
      value: aotDispatch,
      enumerable: false,
      configurable: true,
      writable: false,
    })
    Object.defineProperty(bridge, "__internal", {
      value: Object.freeze({
        SECURITY_STDIN_LINE_LIMIT,
        KEYCHAIN_CACHE_TTL_MS,
        LOCK_HEARTBEAT_MS,
        LOCK_STALE_MS,
        LOCK_MAX_WAIT_MS,
        MacOsKeychainSelectionError,
        quoteSecurityOperand,
        serializeSecurityInteractiveCommand,
        resolveExplicitKeychainPath,
        withStorageWriteLock,
        defaultMutateWithLock,
        createMacOsKeychainStorage,
        createLegacyApiKeyStorage,
        fdIsolatedStorage,
      }),
      enumerable: false,
      configurable: false,
      writable: false,
    })
    return bridge
  }

  const createMacOsKeychainBridge = (env = process.env, runner = bunSecurityRunner) => {
    // Build dynamic per-call resolution if env changes after startup, while still
    // failing closed immediately at startup if CLAUDE_CODE_KEYCHAIN_PATH is set and invalid/inaccessible.
    const startupPath = resolveExplicitKeychainPath(env)
    if (startupPath !== null && runner.runSync(["show-keychain-info", startupPath]).exitCode !== 0) {
      throw new MacOsKeychainSelectionError(
        `Unable to access the Keychain requested by ${CLAUDE_CODE_KEYCHAIN_PATH} (${JSON.stringify(startupPath)}). ` +
          `Ensure it exists and is unlocked, then retry. Unlock it with: security unlock-keychain ${shellQuote(startupPath)}`,
      )
    }

    const stores = new Map()
    const legacyByPath = new Map()

    const currentLegacy = () => {
      const activePath = resolveExplicitKeychainPath(process.env)
      if (activePath === null) return unselectedLegacyApiKeyStorage
      let store = legacyByPath.get(activePath)
      if (!store) {
        store = createLegacyApiKeyStorage(activePath, runner)
        legacyByPath.set(activePath, store)
      }
      return store
    }

    const dynamicLegacy = {
      read: (s, a) => currentLegacy().read(s, a),
      readAsync: (s, a) => currentLegacy().readAsync(s, a),
      updateSync: (s, a, k) => currentLegacy().updateSync(s, a, k),
      update: (s, a, k) => currentLegacy().update(s, a, k),
      delete: (s, a) => currentLegacy().delete(s, a),
    }

    const bridge = {
      secureStorage({ defaultStorage, serviceName, accountName, mutateWithLock }) {
        const activePath = resolveExplicitKeychainPath(process.env)
        if (activePath === null) return defaultStorage
        const key = `${activePath}\0${serviceName}\0${accountName}`
        let store = stores.get(key)
        if (!store) {
          store = createMacOsKeychainStorage({
            path: activePath,
            serviceName,
            accountName,
            ...(mutateWithLock !== undefined ? { mutateWithLock } : {}),
            runner,
          })
          stores.set(key, store)
        }
        return store
      },
      legacyApiKey: dynamicLegacy,
    }

    return attachAotDispatcher(bridge, dynamicLegacy, runner)
  }

  if (process.platform === "darwin") {
    globalThis[MACOS_KEYCHAIN_BRIDGE] = createMacOsKeychainBridge()
  }
}
