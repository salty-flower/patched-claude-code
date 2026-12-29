// Per-model endpoint routing and auth header injection now execute in
// BaseAnthropic.prototype.prepareOptions via the AOT preload bridge
// (runtime/aot/per-model-prepare-options.js) + native prepareOptions/buildURL edits,
// before validateHeaders() runs and without spawning `sh -c "env -0"` per request.
export function register(on) {
  on("http.fetch", { url: /\/v1\/messages/ }, async (_$, event, next) => next(event))
}
