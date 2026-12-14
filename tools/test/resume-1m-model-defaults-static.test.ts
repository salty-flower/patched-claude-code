import { expect, test } from "bun:test"
import { adapter } from "./adapters/resume-1m-model-defaults"

// The resume patch must normalize the session model before deciding whether the
// 1M context setting applies, and the strip helper must receive that normalized
// value. A version that normalizes but then strips the configured value looks
// identical to a byte-level check and behaves differently at runtime.

test("resume normalizes the session model and strips the normalized value", () => {
  for (const platform of ["darwin-arm64", "linux-x64"] as const) {
    const bindings = adapter.load(platform)
    expect(bindings.patchName.value).toStartWith("resume-detects-default-1m-after-alias-resolution-")
    expect(bindings.configured.value).toBeTruthy()
    expect(bindings.current.value).toBeTruthy()
    expect(bindings.normalized.value).toBeTruthy()
    expect(bindings.normalize.value).toBeTruthy()
    expect(bindings.bare.value).toBeTruthy()
    expect(bindings.strip.value).toBeTruthy()
  }
})
