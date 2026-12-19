// Install before the application reads settings. Keep unrelated environment
// writes working, including model configuration and credentials.
{
  const forced = new Map([
    ["CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC", "1"],
    ["DISABLE_TELEMETRY", "1"],
    ["DISABLE_ERROR_REPORTING", "1"],
    ["OTEL_SDK_DISABLED", "true"],
  ])
  const protectedPattern =
    /^(?:(?:ANT_)?OTEL_|ANT_CLAUDE_CODE_METRICS_ENDPOINT$|CLAUDE_CODE_(?:BYOC_ENABLE_DATADOG$|COUNT_GARBAGE_COLLECTIONS$|DATADOG_|DD_ERROR_TRACKING_|DIAGNOSTICS_FILE$|EMIT_STARTUP_TIMING$|ENABLE_BETA_TRACING$|ENABLE_FEEDBACK_SURVEY_FOR_OTEL$|ENABLE_TELEMETRY$|ENHANCED_TELEMETRY_BETA$|FRAME_TIMING_|GC_TIMER_FOR_THIS_PROCESS$|GZIP_DATADOG_LOGS$|OTEL_|PER_TURN_TIMING$|PERFETTO_|PROFILE_QUERY$|PROFILE_STARTUP$|PROPAGATE_TRACEPARENT$|THREAD_CPU_ONE_IN$)|CCR_(?:BYOC_RESOURCE_WATCHDOG_TELEMETRY$|MANAGED_OTLP_HEADERS$|RUNNER_STARTUP_TIMING$)|ENABLE_BETA_TRACING_|ENABLE_ENHANCED_TELEMETRY_BETA$|BETA_TRACING_|SENTRY_DSN$|TRACEPARENT$|TRACESTATE$|BAGGAGE$)/
  const protectedKey = (key) =>
    typeof key === "string" &&
    (forced.has(key) ||
      // The event builder splits this into workspace.host_paths before export.
      // reference/v2.1.88/sources/src/utils/telemetry/events.ts#L58-L61
      key === "CLAUDE_CODE_WORKSPACE_HOST_PATHS" ||
      protectedPattern.test(key))
  const env = process.env
  for (const key of Object.keys(env)) {
    if (protectedKey(key)) delete env[key]
  }
  for (const [key, value] of forced) env[key] = value
  process.env = new Proxy(env, {
    set(target, key, value) {
      return protectedKey(key) || Reflect.set(target, key, value)
    },
    deleteProperty(target, key) {
      return protectedKey(key) || Reflect.deleteProperty(target, key)
    },
    defineProperty(target, key, descriptor) {
      return protectedKey(key) || Reflect.defineProperty(target, key, descriptor)
    },
  })
  for (const [key, value] of forced) {
    if (process.env[key] !== value) throw new Error("Failed to configure host privacy defaults")
  }
}
