// A single, opt-in replacement. Never reconstruct other sections or match on prose.
export function register(on, options) {
  const { sectionId, expectedSha256, replacement } = options ?? {}
  if (![sectionId, replacement, expectedSha256].every((value) => typeof value === "string" && value.length > 0)) return
  on("prompt.compose", async (_engine, event, next) => {
    const result = await next(event)
    const matches = result.sections.filter((section) => section.scope === "shared" && section.id === sectionId)
    if (matches.length !== 1) return result
    const [target] = matches
    const bytes = new TextEncoder().encode(target.text)
    const hash = await crypto.subtle.digest("SHA-256", bytes)
    if (`sha256-${btoa(String.fromCharCode(...new Uint8Array(hash)))}` !== expectedSha256) return result
    return {
      ...result,
      sections: result.sections.map((section) => (section === target ? { ...section, text: replacement } : section)),
    }
  })
}
