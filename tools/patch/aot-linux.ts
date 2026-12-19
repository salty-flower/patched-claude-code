// Fixed Linux x64 2.1.347 fixture. No arbitrary preload or alternate target.
import {
  chmodSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  unlinkSync,
  writeFileSync,
} from "node:fs"
import { dirname, resolve } from "node:path"
import { directNativeBinaryUrl } from "../lib/upstream-channels"
import { packageSources, verifyRegistrations } from "./aot-package"

export const stock = "staging/2.1.347/platform-merge/linux-x64/claude"
export const directory = "dist/aot/2.1.347/linux-x64"
export const inputHash = "4e4eea994ca6eb684ac161b897e1871aa286d900b57cd7a0a813c96cdc394fb9"
const probeHash = "7fc1ea86a96f6e69cfe360e0b2901fc3e27d6e75239021bf7c49b9ca5b0fdcf1"
const TRAILER = Buffer.from("\n---- Bun! ----\n", "ascii")
const OFFSETS_SIZE = 32
const RECORD = 52
const ALIGN = 128

const FLAG_SOURCE_TEXT_CONTIGUOUS = 1 << 4
const FLAG_HAS_SOURCE_HASHES = 1 << 5
const FLAG_AOT = 1 << 14

const SHT_NOBITS = 8
const SHF_ALLOC = 0x2
const PT_LOAD = 1
const PT_BUN_AOT = 0x6fb00002

const AOT_MAGIC = Buffer.from("BUNAOT01", "ascii")
const AOT_PAGE_OFFSET = 0x3ff8
const AOT_HEADER_MIN = 0x100
const AOT_OFF_STRING_IMPLS = 0xf8
const aotFileOffset = 0x51ca000
const headerEdits = [
  { name: "no_compile_function_source", fileOffset: aotFileOffset + 0x59, original: "01", patched: "00" },
  { name: "compile_inspector", fileOffset: aotFileOffset + 0x5c, original: "00", patched: "01" },
]
// ADR-0014 Two-Tier Amendment (2026-12-20): Tier-2 structural choke points
// guarantee zero pending-queue pushes, zero sink attachment/dispatch, zero OTel
// recording, and zero BatchLogRecordProcessor buffering/timers across all
// anonymous tengu_* callers without brittle per-call-site binary jumps.
const tier2ChokepointEdits = [
  // Sync analytics wrapper (fn#6538): immediate return undefined before pending allocation or sink dispatch.
  { name: "analytics.pending_and_dispatch", fileOffset: 0x8e68732, original: "4157535548", patched: "418d460ac3" },
  // Pending queue enqueue (fn#6540): immediate return undefined before array length check or push.
  { name: "analytics.pending_enqueue", fileOffset: 0x8e6880a, original: "5356554889fb", patched: "418d460ac390" },
  // Analytics sink attachment (fn#6535): immediate return false so state.sink stays null permanently,
  // drain microtask fn#6544 never schedules, and all 179 inline 6538 sites route only to 0x8e6880a.
  { name: "analytics.attach_sink", fileOffset: 0x8f5cc94, original: "554889e557", patched: "31c0c39090" },
  // Async analytics wrapper (fn#473386, entry 0x8f5cde2): resume completion token via 0x8f5ce4e -> 0x8ae2fce
  // before sink lookup, pending allocation, queue push, or sink dispatch.
  {
    name: "analytics.async.pending_and_dispatch",
    fileOffset: 0x8f5ce00,
    original: "e891000000",
    patched: "e949000000",
  },
  // OTel recorder wrapper (fn#39251, entry 0x9586390): resolve freshly allocated Promise with undefined
  // via 0-saved-reg stub 0x8ae2caa before arg validation or body dispatch.
  {
    name: "otel.recorder_wrapper",
    fileOffset: 0x9586399,
    original: "4883ff0a7510807e0502",
    patched: "4889c6e909c955ff9090",
  },
  // OTel recorder async body (fn#476744, entry 0x95863ba): jump directly to native completion-token exit
  // 0x9586997 (-> 0x8ae32fe) before attribute allocation, logger lookup, Event dropped diagnostic, or emit.
  {
    name: "otel.recorder_body",
    fileOffset: 0x95863e2,
    original: "4883fa0a750f",
    patched: "e9b005000090",
  },
  // OTel BatchLogRecordProcessor constructor (fn#30860, entry 0x8efba84): preserve exact 0xffff494d/0x60000
  // instance shape for callers while initializing _isExporting (+0x60) and _isShutdown (+0x68) to true (0x7).
  {
    name: "otel.blrp_ctor.exporting",
    fileOffset: 0x8efbd2d,
    original: "48c7406006000000",
    patched: "48c7406007000000",
  },
  {
    name: "otel.blrp_ctor.shutdown",
    fileOffset: 0x8efbd49,
    original: "48c7406806000000",
    patched: "48c7406807000000",
  },
  // OTel BatchLogRecordProcessor enqueue (fn#30867, entry 0x8fa980e/0x8fa9814): immediate return false (0x6)
  // before array append or timer start, covering both closure entry 0x8fa980e and all 23 direct callers.
  {
    name: "otel.blrp_enqueue",
    fileOffset: 0x8fa9814,
    original: "4883ec28493b6528",
    patched: "418d4606c3909090",
  },
  // Shared feature-flag analytics helpers (fn#6556, fn#6553, fn#6557): three 5-byte entry returns
  // neutralizing 8,940 direct feature-flag telemetry callers before metadata construction.
  { name: "analytics.feature_ok", fileOffset: 0x8e689a6, original: "5531c989ca", patched: "418d460ac3" },
  { name: "analytics.feature_sad", fileOffset: 0xa0808e2, original: "5357564989", patched: "418d460ac3" },
  { name: "analytics.feature_bad", fileOffset: 0xa58b106, original: "5357564989", patched: "418d460ac3" },
]

// ADR-0014 Tier-1 strict pre-construction edits for sensitive and low-cardinality
// producers: local profilers, local OS settings, OAuth/auth transitions, prompts,
// assistant responses, raw API bodies, tool decisions/results, errors, refusals,
// beta tracing, all 53 external OTel recorder sites, and outbound W3C trace headers.
const tier1ProducerEdits = [
  // Initialize detailed and sampled profiling to tagged false before the
  // environment read and random draw. Keep both native stores and their flags.
  { name: "analytics.profiler.detailed", fileOffset: 0x8cc8f8f, original: "498b852013d3ff", patched: "b806000000eb05" },
  {
    name: "analytics.profiler.sample",
    fileOffset: 0x8cc8faa,
    original: "4889c1e8b311e2ff",
    patched: "4889c3eb29909090",
  },
  // Local OS managed-settings early telemetry builder (fn#474921).
  {
    name: "analytics.managed_settings_os_read",
    fileOffset: 0x8ede75a,
    original: "488b75a8488b7dc8",
    patched: "e91a000000909090",
  },
  // OAuth refresh failure auth telemetry helper (fn#87398).
  {
    name: "analytics.inline.mcp_oauth_refresh_failure",
    fileOffset: 0xcb586f6,
    original: "41575355bf",
    patched: "418d460ac3",
  },
  // Omit the notification after settings resolution, preserving the result in rbx.
  { name: "managed_settings_resolved", fileOffset: 0x95f7882, original: "e81b070000", patched: "0f1f440000" },
  // Return undefined before classifying the MCP server for telemetry.
  { name: "mcp_server_connection", fileOffset: 0x96f3e16, original: "554889e557", patched: "418d460ac3" },
  // Take the existing no-event branches before either hook attribute object.
  { name: "hook_execution_start", fileOffset: 0x97e208d, original: "0f8515020000", patched: "90e915020000" },
  { name: "hook_execution_complete", fileOffset: 0x97f12df, original: "0f844e050000", patched: "90e94e050000" },
  // Both registration loops call the recorder body directly, bypassing its wrapper.
  { name: "hook_registered", fileOffset: 0x9e67b4c, original: "554889e541", patched: "418d460ac3" },
  // The sweep itself runs in the caller. Skip only its reporting helper.
  { name: "retention_sweep", fileOffset: 0xa8a6220, original: "554889f8bf", patched: "418d460ac3" },
  // Take the recursion guard's no-report exit before reading the error.
  { name: "internal_error", fileOffset: 0xbc14fe2, original: "0f84ce000000", patched: "90e9ce000000" },
  // The API failure logger builds both tengu_api_error and the OTel error/retry events.
  { name: "api_error", fileOffset: 0xcf556c4, original: "554889e541", patched: "418d460ac3" },
  // Return JS undefined before the prompt length and redaction helpers.
  { name: "user_prompt", fileOffset: 0x9aba7c4, original: "534883ec10", patched: "418d460ac3" },
  // Return undefined from the two logging helpers, outside tool dispatch.
  { name: "tool_decision", fileOffset: 0x9edcd0c, original: "554889e556", patched: "418d460ac3" },
  { name: "tool_result", fileOffset: 0x9f4084a, original: "554889e557", patched: "418d460ac3" },
  // Jump to 0x9f95ac8 before collecting attributes and allocating the plugin event input.
  { name: "plugin_loaded", fileOffset: 0x9f9599f, original: "bf34064301", patched: "e924010000" },
  // Keep 0x9febc64..0x9febc79, which also supplies a later consumer via [rbp-0x268].
  { name: "api_request.input", fileOffset: 0x9febb77, original: "498b8528770200", patched: "e9e80000009090" },
  { name: "api_request.merge", fileOffset: 0x9febc7a, original: "41f6470f80", patched: "e9ba010000" },
  { name: "assistant_response", fileOffset: 0x9febe46, original: "488b75b849857568", patched: "e983010000909090" },
  { name: "subagent_completed", fileOffset: 0xac259d1, original: "498b952013d3ff", patched: "e9c40300009090" },
  // Direct OTel recorder boundaries: api_refusal, plugin_skipped, beta tracing system_prompt/tool, and auth transitions.
  { name: "api_refusal", fileOffset: 0xcf57a2a, original: "4157534883", patched: "418d460ac3" },
  { name: "api_refusal.non_streaming", fileOffset: 0xcfb0f1a, original: "4157535648", patched: "418d460ac3" },
  { name: "api_refusal.streaming", fileOffset: 0x9cedc3a, original: "e8b16a2f00", patched: "e9d2000000" },
  { name: "plugin_skipped", fileOffset: 0xa05021c, original: "488b7d804883ff0a", patched: "e9ce020000909090" },
  { name: "beta_tracing_gate", fileOffset: 0x92ac14e, original: "55498b9520", patched: "418d4606c3" },
  { name: "system_prompt_and_tools", fileOffset: 0xc71d36e, original: "554889e541", patched: "418d460ac3" },
  { name: "auth_transition", fileOffset: 0xbc1526c, original: "534883ec20", patched: "418d460ac3" },
  { name: "auth_transition.oauth_login", fileOffset: 0xbc1d461, original: "bfd4770000", patched: "e930000000" },
  { name: "auth_transition.cli_logout", fileOffset: 0xd3809d9, original: "bf14a90000", patched: "e92c000000" },
  { name: "auth_transition.token_login", fileOffset: 0xfb64c37, original: "bf14a90000", patched: "e92c000000" },
  { name: "auth_transition.callback_login", fileOffset: 0x100c03d8, original: "bf14a90000", patched: "e92c000000" },
  { name: "auth_transition.slash_logout_alloc", fileOffset: 0x100e5d6e, original: "bf14a90000", patched: "e905000000" },
  {
    name: "auth_transition.slash_logout_emit",
    fileOffset: 0x100e5d87,
    original: "4c89f948c1e903",
    patched: "e91b0000009090",
  },
  // Remaining pure OTel recorder bodies, mixed-body recorder callers, non-streaming refusal callers,
  // and outbound W3C traceparent/tracestate propagation helpers.
  {
    name: "otel-recorder-body-fn132447-9f107fe",
    fileOffset: 0x9f107fe,
    original: "4157534883",
    patched: "418d460ac3",
  },
  {
    name: "otel-recorder-body-fn64400-9f973f2",
    fileOffset: 0x9f973f2,
    original: "4157534883",
    patched: "418d460ac3",
  },
  {
    name: "otel-recorder-body-fn126163-a6dc280",
    fileOffset: 0xa6dc280,
    original: "4157535648",
    patched: "418d460ac3",
  },
  {
    name: "otel-recorder-body-fn64359-a9d2512",
    fileOffset: 0xa9d2512,
    original: "4157535752",
    patched: "418d460ac3",
  },
  {
    name: "otel-recorder-body-fn39275-add4982",
    fileOffset: 0xadd4982,
    original: "564883ec10",
    patched: "418d460ac3",
  },
  {
    name: "otel-recorder-body-fn39276-add4a82",
    fileOffset: 0xadd4a82,
    original: "55488b4710",
    patched: "418d460ac3",
  },
  {
    name: "otel-recorder-body-fn39259-aebc5a6",
    fileOffset: 0xaebc5a6,
    original: "4883ec1848",
    patched: "418d460ac3",
  },
  {
    name: "otel-recorder-body-fn100642-cf4330a",
    fileOffset: 0xcf4330a,
    original: "4157535752",
    patched: "418d460ac3",
  },
  {
    name: "otel-recorder-body-fn131880-da0de7a",
    fileOffset: 0xda0de7a,
    original: "4157535752",
    patched: "418d460ac3",
  },
  {
    name: "otel-recorder-body-fn134260-dafb5a8",
    fileOffset: 0xdafb5a8,
    original: "e86e27f0fa",
    patched: "418d460ac3",
  },
  {
    name: "otel-recorder-body-fn252388-106c1c02",
    fileOffset: 0x106c1c02,
    original: "4157535648",
    patched: "418d460ac3",
  },
  {
    name: "otel-recorder-body-fn252389-106c1c9e",
    fileOffset: 0x106c1c9e,
    original: "4157534883",
    patched: "418d460ac3",
  },
  {
    name: "otel-recorder-body-fn252435-106ca426",
    fileOffset: 0x106ca426,
    original: "4157535756",
    patched: "418d460ac3",
  },
  {
    name: "otel-recorder-body-fn252438-106cb1c0",
    fileOffset: 0x106cb1c0,
    original: "4157535548",
    patched: "418d460ac3",
  },
  {
    name: "otel-recorder-body-fn252439-106cb238",
    fileOffset: 0x106cb238,
    original: "4157535548",
    patched: "418d460ac3",
  },
  {
    name: "otel-recorder-body-fn252440-106cb2c2",
    fileOffset: 0x106cb2c2,
    original: "4157535548",
    patched: "418d460ac3",
  },
  {
    name: "otel-recorder-body-fn255759-10790806",
    fileOffset: 0x10790806,
    original: "498b701049",
    patched: "418d460ac3",
  },
  {
    name: "otel-recorder-body-fn255765-1079166c",
    fileOffset: 0x1079166c,
    original: "498b501049",
    patched: "418d460ac3",
  },
  {
    name: "otel-recorder-body-fn255774-10792148",
    fileOffset: 0x10792148,
    original: "498b701041",
    patched: "418d460ac3",
  },
  {
    name: "otel-recorder-body-fn255775-107923ce",
    fileOffset: 0x107923ce,
    original: "498b501041",
    patched: "418d460ac3",
  },
  {
    name: "otel-recorder-body-fn255776-10792684",
    fileOffset: 0x10792684,
    original: "498b701041",
    patched: "418d460ac3",
  },
  {
    name: "otel-recorder-body-fn258423-107f6954",
    fileOffset: 0x107f6954,
    original: "498b781049",
    patched: "418d460ac3",
  },
  {
    name: "otel-recorder-body-fn134260-alt-dafb5d8",
    fileOffset: 0xdafb5d8,
    original: "554889e556",
    patched: "418d460ac3",
  },
  {
    name: "otel-recorder-caller-fn152280-95f81c0",
    fileOffset: 0x95f81c0,
    original: "bea93d0000",
    patched: "e917000000",
  },
  {
    name: "otel-recorder-caller-fn486247-d7bf4f5",
    fileOffset: 0xd7bf4f5,
    original: "49854d68753c",
    patched: "e94301000090",
  },
  {
    name: "otel-recorder-caller-fn130488-d9746af",
    fileOffset: 0xd9746af,
    original: "31c989ca4531c0",
    patched: "e94b0000009090",
  },
  {
    name: "otel-recorder-caller-fn152265-de46b46",
    fileOffset: 0xde46b46,
    original: "bf60bf0000",
    patched: "e95c000000",
  },
  {
    name: "otel-recorder-caller-fn255756-10790008",
    fileOffset: 0x10790008,
    original: "488b442420",
    patched: "e9f4010000",
  },
  {
    name: "otel-recorder-caller-fn255757-1079026b",
    fileOffset: 0x1079026b,
    original: "488b542410",
    patched: "e91f020000",
  },
  {
    name: "otel-recorder-caller-fn255766-arm1-107917f9",
    fileOffset: 0x107917f9,
    original: "488b442418",
    patched: "e90d010000",
  },
  {
    name: "otel-recorder-caller-fn255766-arm2-10791926",
    fileOffset: 0x10791926,
    original: "488b442418",
    patched: "e9a1010000",
  },
  {
    name: "otel-recorder-caller-fn265404-109bc96c",
    fileOffset: 0x109bc96c,
    original: "498b853075d7ff",
    patched: "e9480000009090",
  },
  {
    name: "otel-recorder-caller-fn265412-109bd137",
    fileOffset: 0x109bd137,
    original: "498b952013d3ff",
    patched: "e9a00000009090",
  },
  {
    name: "refusal-nonstreaming-caller1-9ce16a5",
    fileOffset: 0x9ce16a5,
    original: "bfbe1d4201",
    patched: "e933000000",
  },
  {
    name: "refusal-nonstreaming-caller2-9ce74e0",
    fileOffset: 0x9ce74e0,
    original: "488b4590488b4028",
    patched: "e97a000000909090",
  },
  {
    name: "refusal-nonstreaming-caller3-cfafaa8",
    fileOffset: 0xcfafaa8,
    original: "488b76284883c906",
    patched: "e9c6000000909090",
  },
  {
    name: "otel-trace-header-helper-fn100442-9fe2e4c",
    fileOffset: 0x9fe2e4c,
    original: "554889e552",
    patched: "418d460ac3",
  },
  {
    name: "otel-trace-header-caller-fn482435-971025b",
    fileOffset: 0x971025b,
    original: "e8dec5f5ff",
    patched: "e965000000",
  },
  {
    name: "otel-trace-propagator-inject-fn17919-b62e492",
    fileOffset: 0xb62e492,
    original: "4157535652",
    patched: "418d460ac3",
  },
]

// Keep global Ctrl+C on the cancel-only path: when the gesture is
// "ctrl_c", return false from the stop-background-work dispatcher before
// the handler runs. The guard lives in verified zero padding because the
// dispatcher's 47-byte validation block has no room for the check.
const nativeInterruptEdits = [
  {
    name: "disable-background-agent-kill-on-global-interrupt.ctrl_c_guard",
    fileOffset: 0x1077dead,
    original: "498bb5386cd5ff",
    patched: "e94e41d4009090",
  },
  {
    name: "disable-background-agent-kill-on-global-interrupt.ctrl_c_guard_cave",
    fileOffset: 0x114c2000,
    original: "00000000000000000000000000000000000000000000000000000000000000000000",
    patched: "4c8b4da04c8b1565c0d400e8b7de61f70f84f6c12bff498bb5386cd5ffe992be2bff",
  },
]

const nativeToolsPolicyEdits = [
  { name: "ask_user_question_unlimited.host_description_length", fileOffset: 0x5dc034c, original: "c7", patched: "ad" },
  {
    name: "ask_user_question_unlimited.extended_description_length",
    fileOffset: 0x5dc837c,
    original: "d3",
    patched: "c3",
  },
  { name: "ask_user_question_unlimited.tool_description_length", fileOffset: 0x5dba694, original: "8f", patched: "89" },
  {
    name: "ask_user_question_unlimited.host_description_text",
    fileOffset: 0x6296fd2,
    original:
      "5100750065007300740069006f006e007300200074006f002000610073006b002000740068006500200075007300650072002000280031002d00340020007100750065007300740069006f006e00730029002e002000540068006500200031002d00340020007100750065007300740069006f006e007300200061006e006400200032002d00340020006f007000740069006f006e007300200062006f0075006e0064007300200061007200650020006800610072006400200073006300680065006d006100200063006f006e00730074007200610069006e00740073003b00200064006f0020006e006f007400200065007800630065006500640020007400680065006d0020006500760065006e0020006900660020007400680065002000750073006500720020007200650071007500650073007400730020006d006f0072006500200014202000730070006c0069007400200069006e00",
    patched:
      "5100750065007300740069006f006e007300200074006f002000610073006b00200074006800650020007500730065007200200028006f006e00650020006f00720020006d006f00720065003b0020006e006f0020006600690078006500640020006d006100780069006d0075006d0029002e002000470072006f00750070002000720065006c00610074006500640020007100750065007300740069006f006e007300200069006e0020006f006e0065002000630061006c006c0020007700680065006e00200074006800610074002000690073002000650061007300690065007200200074006f00200061006e0073007700650072002e00200045006100630068002000630068006f0069006300650020007100750065007300740069006f006e0020007300740069006c006c0020006100630063006500700074007300200032002d00340020006f007000740069006f006e0073002e00",
  },
  {
    name: "ask_user_question_unlimited.extended_description_text",
    fileOffset: 0x6496298,
    original:
      "5100750065007300740069006f006e007300200074006f002000610073006b002000740068006500200075007300650072002000280031002d0034002c0020006d006f0073007400200069006d0070006f007200740061006e00740020006600690072007300740029002e002000540068006500200031002d00340020007100750065007300740069006f006e007300200061006e006400200032002d00340020006f007000740069006f006e007300200062006f0075006e0064007300200061007200650020006800610072006400200073006300680065006d006100200063006f006e00730074007200610069006e00740073003b00200064006f0020006e006f007400200065007800630065006500640020007400680065006d0020006500760065006e0020006900660020007400680065002000750073006500720020007200650071007500650073007400730020006d006f0072006500200014202000730070006c0069007400200069006e0074006f0020006d0075006c007400690070006c00",
    patched:
      "5100750065007300740069006f006e007300200074006f002000610073006b00200074006800650020007500730065007200200028006f006e00650020006f00720020006d006f00720065003b0020006e006f0020006600690078006500640020006d006100780069006d0075006d002c0020006d006f0073007400200069006d0070006f007200740061006e00740020006600690072007300740029002e002000470072006f00750070002000720065006c00610074006500640020007100750065007300740069006f006e007300200069006e0020006f006e0065002000630061006c006c0020007700680065006e00200074006800610074002000690073002000650061007300690065007200200074006f00200061006e0073007700650072002e00200045006100630068002000630068006f0069006300650020007100750065007300740069006f006e0020007300740069006c006c0020006100630063006500700074007300200032002d00340020006f007000740069006f006e0073002e00",
  },
  {
    name: "ask_user_question_unlimited.sdk_description_text",
    fileOffset: 0x6297160,
    original: "5175657374696f6e7320746f2061736b2074686520757365722028312d34207175657374696f6e7329",
    patched: "5175657374696f6e7320286f6e65206f72206d6f72653b206e6f206669786564206d6178696d756d29",
  },
  {
    name: "ask_user_question_unlimited.tool_description_text",
    fileOffset: 0x607940b,
    original:
      "41736b73207468652075736572206d756c7469706c652063686f696365207175657374696f6e7320746f2067617468657220696e666f726d6174696f6e2c20636c617269667920616d626967756974792c20756e6465727374616e6420707265666572656e6365732c206d616b65206465636973696f6e73206f72206f66666572207468656d206368",
    patched:
      "41736b73207468652075736572206d756c7469706c652063686f696365207175657374696f6e7320696e206f6e652063616c6c20746f2067617468657220696e666f726d6174696f6e2c20636c617269667920616d626967756974792c206f72206465636964652e204e6f206669786564207175657374696f6e2d636f756e74206d6178696d756d2e",
  },
  {
    name: "ask_user_question_unlimited.standard_question_cap",
    fileOffset: 0xa6aca62,
    original: "e84e2f3efe",
    patched: "9090909090",
  },
  {
    name: "ask_user_question_unlimited.extended_question_cap",
    fileOffset: 0xcb96943,
    original: "e86d90effb",
    patched: "9090909090",
  },
  { name: "channel_access.feature_predicate", fileOffset: 0xcb0e5f8, original: "55e8dc", patched: "31c0c3" },
  { name: "channel_access.feature_js", fileOffset: 0xcb0e47a, original: "55bfe31402", patched: "418d4607c3" },
  { name: "channel_access.provider_gate", fileOffset: 0x9982eae, original: "743b", patched: "eb3b" },
]

const nativePickerEffortEdits = [
  // Extend supportsUltracode (40336, 0x9863e20) to accept max-capable models
  // when xhigh is unavailable and getOrgEffortCap(model, undefined) === null,
  // preserving workflow-disabled (40282), xhigh preference (40337), and
  // locked-effort (40334) gates. Cave lives in verified executable zero padding
  // disjoint from ctrl_c_guard_cave (0x114c2000..0x114c2022).
  {
    name: "ultracode_opus46_max.capability_fallback",
    fileOffset: 0x9863e49,
    original: "e8c09c19ff742f",
    patched: "e9b2e2c5079090",
  },
  {
    name: "ultracode_opus46_max.capability_fallback_cave",
    fileOffset: 0x114c2100,
    original:
      "000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
    patched:
      "e809ba53f70f85451d3af84889dfe8b3d4ccf8e8f6b953f70f845d1d3af84889df418d760ae8d856dcf74883f8020f841c1d3af8e9421d3af8",
  },
  // Native custom-model-slots (slots 1..10): alias-aware picker dedup and
  // slot 2..10 insertion in 53238, recognition in 28992/29262, probe-free
  // validation in 484763/30014, and per-slot default effort in 40361/40430.
  // Cave lives in verified executable zero padding at 0x114c2300..0x114c295c,
  // disjoint from 0x114c2000, 0x114c2100 and 0x114c2200.
  {
    name: "custom_model_slots.picker_slot1_dedup",
    fileOffset: 0xa19743a,
    original: "498b952013d3ff",
    patched: "e9beb332079090",
  },
  {
    name: "custom_model_slots.picker_append_slots",
    fileOffset: 0xa1975eb,
    original: "4983ff027407",
    patched: "e953b2320790",
  },
  {
    name: "custom_model_slots.recognize_is_known",
    fileOffset: 0xb8d79c3,
    original: "4889dfe83b78dbfe",
    patched: "e99aaebe05909090",
  },
  {
    name: "custom_model_slots.recognize_env_array",
    fileOffset: 0xa89bac5,
    original: "e8e4f4ffff",
    patched: "e9b76dc206",
  },
  {
    name: "custom_model_slots.validate_async_skip_probe",
    fileOffset: 0xd30ffef,
    original: "488b7dd0e8d059e6fe",
    patched: "e9a0281b0490909090",
  },
  {
    name: "custom_model_slots.validate_sync_prevalidate",
    fileOffset: 0xb8fd71f,
    original: "e86c17e7fd",
    patched: "e99451bc05",
  },
  {
    name: "custom_model_slots.default_effort_getter",
    fileOffset: 0x928764e,
    original: "4c89ffe8802a0000",
    patched: "e981b22308909090",
  },
  {
    name: "custom_model_slots.resolve_effort_precedence",
    fileOffset: 0x92881d4,
    original: "e8d5000000",
    patched: "e9cbad2308",
  },
  {
    name: "custom_model_slots.cave",
    fileOffset: 0x114c2300,
    original: "00".repeat(1631),
    patched:
      "5341574883ec084889fb498b45f80fb60b84c97412498b5558488b14cae84d6461f748ffc3ebe74883c408415f5bc3534889fbe8178562f7bfc05d3e01e84ac85bf74889dee84e895ff749854568752280780502751c41ba6afc3f01e828d15cf74889c3e8357674f785c074054889d85bc3418d460a5bc35341574883ec0889fb4989f7b8d3ec0100e8007153f783fb027c43498b5558488b92f8020000e8cc6361f783fb0a741489d983c130498b5558488b14cae8b56361f7eb1a48890424b83e540200e8c47053f74889c2488b0424e8996361f74d85ff7418488904244c89ffe819ffffff4889c2488b0424e87c6361f74883c408415f5bc3554889e55341574883ec1049857d68755f807f0502755948897de88975e0bb0200000083fb0a7f4889df31f6e84cffffff4889c7e8fbfeffff4883f80a7426837de00075124889c7488b75e8e8dc9eeaf985c07514eb0e4889c6488b45e8e8d3d053f77404ffc3ebbab801000000eb0231c04883c410415f5b5dc3554889e55341574883ec3048897de84889f7e8a7b33df9488945e0488b45e8e8047574f78945d831db3b5dd80f8de7000000488b45e889dee80b4354f7498545d80f84c4000000bf72ac4001e8c5c65bf7498545680f85b0000000807805020f85a60000004889c7e851b33df9488945d0488b75e0e841d053f70f8492000000b862fb0100e88e6f53f7488b75d0e828d053f7bfddec0100744eb863fb0100e8746f53f7488b75d0e80ed053f7bfe0ec01007434b84afb0100e85a6f53f7488b75d0e8f4cf53f7bfd9ec0100741ab85bfb0100e8406f53f7488b75d0e8dacf53f7bfd6ec01007523e84c7053f7e8c7fdffff4883f80a74134889c7e8beb23df9488b75e0e8b2cf53f77407ffc3e917ffffffb801000000eb0231c04883c430415f5b5dc3554889e55341574883ec3048897de8bb0200000083fb0a0f8f2801000089df31f6e8b8fdffff4889c7e867fdffff4883f80a0f8406010000488945e0488b7de84889c6e894feffff85c00f85ee00000089df488d353a030000e880fdffff4889c7e82ffdffff4883f80a7504488b45e0488945d889df488d351c030000e85cfdffff4889c7e80bfdffff4883f80a7574488d3d1d030000e8cafcffff83fb0a741489d983c130498b5558488b14cae8226161f7eb1a488945d0b83e540200e8316e53f74889c2488b45d0e8066161f7488945d0488d3de8020000e887fcffff4889c2488b45d0e8ea6061f7488b55e0e8e16061f7498b5558488b9248010000e8d16061f7488945d0bf243d0000e87e2852f7488b4de048894a18488b4dd848894a20488b4dd048894a2848c74230070000004889d7488b45e8e889bc62f7ffc3e9cffeffff4883c430415f5b5dc3554889e55341574989ffbb0200000083fb0a7f2689df31f6e873fcffff4889c7e822fcffff4883f80a740b4889c74c89f8e843bc62f7ffc3ebd5415f5b5dc3554889e55341574883ec2049857d680f858a000000807f05020f8580000000e8e9b03df9488945e8bb0100000083fb0a7f6d89df31f6e816fcffff4889c7e8c5fbffff4883f80a74524889c7e8bcb03df9488b75e8e8b0cd53f7753f89df488d35b4010000e8e7fbffff4889c7e896fbffff4883f80a742341ba6cfc3f01e82a6055f7488945e04889c7e8568d79fa4883f8077506488b45e0eb08ffc3eb8e418d460a4883c420415f5b5dc34883ec08bff9f00100e8ce6d53f7418d760ae8ca4989f74883f80a74084889c7e8109c79fa4883c408c3488b7c24585341574989ffbfd3ec0100e89d6d53f7e818fbffff4883f80a740f4c89ff4889c6e84efcffff85c0750f415f5b498b952013d3ffe9064ccdf8415f5be9a84dcdf8488b7c2458534157e84afdffff415f5b4983ff020f849b4dcdf8e98f4dcdf84889df31f6e88ffbffff85c00f85725141fa4889dfe88ac91cf9e94a5141fa488b7d90e85efeffffe81f873df9e936923df9488b7dd0be01000000e859fbffff85c00f85dfd7e4fb488b7dd0e81531cbfae940d7e4fb4889df31f6e839fbffff85c00f85bbae43fae8c1c52af8e950ae43fa4c89ffe84bfeffff4883f80a0f85d04ddcf74c89ffe8e877dcf7e9634ddcf7e8dbfeffff4883f80a752748837df00a751648837df80a750f488b7dd8e812feffff4883f80a750ae88e59dcf7e9b458dcf74889c3e91559dcf75f4e414d45005f4445534352495054494f4e005f4546464f52545f4c4556454c00437573746f6d206d6f64656c2000202800",
  },
  // Native model-effort-ui: per-model effort table in RW .data alignment padding
  // (0x0a3e8800..0x0a3e8fff, 16x128B ASCII slug + enum byte, zero JS mutations),
  // CLI --effort launch-pin guard in /effort command & slider (235008/485791),
  // non-persisting per-model setter (476846), slider initial & scope footer
  // (235002/235004), /effort current source report (121374), and inline &
  // picker confirmation echoes (484773/496928). Cave lives at 0x114c2a00..0x114c354d.
  {
    name: "model_effort_ui.app_state_effort",
    fileOffset: 0x9287dc0,
    original: "4889dabf4e553f01",
    patched: "e992b12308909090",
  },
  {
    name: "model_effort_ui.persist_effort_session_only",
    fileOffset: 0xbc5e847,
    original: "4889f3488955e8",
    patched: "e99a4786059090",
  },
  {
    name: "model_effort_ui.command_cli_pin_guard",
    fileOffset: 0xd6790fb,
    original: "418d7e0ae82addffff",
    patched: "e90d9fe40390909090",
  },
  {
    name: "model_effort_ui.effort_current_report",
    fileOffset: 0xd676f0e,
    original: "e8593d94fd",
    patched: "e982c2e403",
  },
  {
    name: "model_effort_ui.slider_guard",
    fileOffset: 0xff6ae61,
    original: "e84b2ea9f8",
    patched: "e91c845501",
  },
  {
    name: "model_effort_ui.slider_initial",
    fileOffset: 0xff63937,
    original: "e8307305fb",
    patched: "e995f95501",
  },
  {
    name: "model_effort_ui.slider_scope_footer_a",
    fileOffset: 0xff659dc,
    original: "8b85f4fdffff",
    patched: "e90ed9550190",
  },
  {
    name: "model_effort_ui.slider_scope_footer_b",
    fileOffset: 0xff65dec,
    original: "41b9f07e0000e83238a9f8",
    patched: "e912d55501909090909090",
  },
  {
    name: "model_effort_ui.inline_echo",
    fileOffset: 0xd31639f,
    original: "4989c7e8bf6ec4fb",
    patched: "e973cf1a04909090",
  },
  {
    name: "model_effort_ui.model_echo",
    fileOffset: 0x101ffc43,
    original: "488b4de04883f90a",
    patched: "e914372c01909090",
  },
  {
    name: "model_effort_ui.cave",
    fileOffset: 0x114c2a00,
    original: "00".repeat(2894),
    patched:
      "554889e5534883ec0849857d680f859e000000807f05020f85940000004889fb488d3d85090000e8d4f8ffff4889dee8fdca53f77507b801000000eb76488d3d6c090000e8b7f8ffff4889dee8e0ca53f77507b802000000eb59488d3d56090000e89af8ffff4889dee8c3ca53f77507b803000000eb3c488d3d3e090000e87df8ffff4889dee8a6ca53f77507b804000000eb1f488d3d27090000e860f8ffff4889dee889ca53f77507b805000000eb0231c04883c4085b5dc383ff01750c488d3de6080000e935f8ffff83ff02750c488d3dd9080000e924f8ffff83ff03750c488d3dcf080000e913f8ffff83ff04750c488d3dc3080000e902f8ffff83ff05750c488d3db8080000e9f1f7ffff418d460ac3554889e55341574883ec2048897de8488975e04889f8e86f6e74f783f87e7605b87e0000008945dc31db3b5ddc735f488b45e889dee8703c54f74989c74d8b4d58b9200000004d3b3cc97437ffc183f97f72f3c745d8200000008b4dd883f97f731c4d8b4d58498b34c94c89f8e8abc953f77405ff45d8ebe18b4dd8eb05b93f000000488b55e0880c1affc3eb9c488b55e0c6041a004883c420415f5b5dc3554889e55341574883ec1049857d687559807f05027553e865ac3df94889c341bf00883e0ac745ec00000000837dec10733841807f01007431498d7f01e80bf7ffff4889dee834c953f7740c4981c780000000ff45ecebd4410fb63fe8a6feffff4883c410415f5b5dc3418d460a4883c410415f5b5dc3554889e55341574883ec2048897de8488975e0e891fbffff4883f80a0f8583000000488b7de849857dd87508e8bd34adf74889c749857d68756b807f05027565e8c5ab3df94889c3488b7de0e885fdffff8945dc41bf00883e0ac745d800000000837dd810732641807f01007425498d7f01e85ff6ffff4889dee888c853f7741e4981c780000000ff45d8ebd441bf808f3e0a4889df498d7701e84bfeffff8b45dc4188074883c420415f5b5dc3554889e55341574883ec304989f749857dd87508e82734adf74889c749857d687408e81934adf74889c748897de8e829ab3df9498907e8c0faffff488945e031c94883f80a0f95c141894f18488b7de8e83319cbf7e8dcad53f77525418d460a49894708488d3df0060000e8b8f5ffff4989471041c7471c01000000e960010000488b45e04883f80a7421488945d8488d3d58060000e88df5ffff488945d041c7471c01000000e9da000000488b7de8e826feffff4883f80a7421488945d8488d3d35060000e85df5ffff488945d041c7471c01000000e9aa000000488b7de8e86af9ffff4883f80a741e488945d8488d3d12060000e82df5ffff488945d041c7471c00000000eb7de8c854dcf74883f8027525418d460a49894708488d3d0c060000e800f5ffff4989471041c7471c00000000e9a80000004883f80a741e488945d8488d3dd1050000e8d9f4ffff488945d041c7471c00000000eb29488b7de8418d760ae8e047dcf7488945d8488d3dd8050000e8aef4ffff488945d041c7471c00000000488b7dd84883ff0a7445488b75e8418d560ae8af46dcf74889c3488b75d8e8b0c653f7741c488d3dbe050000e871f4ffff4889c2488b45d0e8d45861f7488945d049895f08488b45d049894710eb0c49897f08488b45d0498947104883c430415f5b5dc3554889e55341574883ec104989f7e82bf4ffff4889c3498b57084883fa0a750f488d3d79050000e812f4ffff4889c24889d8e8765861f74889c3488d3d6f050000e8f8f3ffff4889c24889d8e85c5861f7498b5710e8535861f74889c3488d3d56050000e8d5f3ffff4889c24889d8e8395861f7498b17e8315861f7498b5558488b9248010000e8215861f74883c410415f5b5dc34d857dd875304889dabf60553f01e816065cf7498545d875184889dabf62553f01e803065cf7498545d87505e89031adf74889c7eb034c89ffe81efcffff4883f80a0f85d74edcf7e9894edcf7e82af8ffff4883f80a752f48837df00a751e488b7dd8e8f4fbffff4883f80a7519488b7dd8e859f7ffff4883f80a750ae8d552dcf7e9fb51dcf74889c3e95c52dcf74889f3488955e84c8945e04c894dd84889d74889dee82afcffff4c8b4dd8418d4e06e949b879fa488b442430493b45f80f84be000000488d3dcd040000e8d8f2ffff488b742430e8ffc453f70f84a2000000e896f7ffff4883f80a0f84400100004883ec30418d7e0a4889e6e881fcffff488d3d27040000e89df2ffff488b1424e8035761f74889442420488d3d2e040000e883f2ffff4889c2488b442420e8e55661f74889442420488b5424084883fa0a750f488d3dc1030000e85af2ffff4889c2488b442420e8bc5661f74889442420488d3dec030000e83cf2ffff4889c2488b442420e89e5661f74883c430e92b611bfc4883ec30418d7e0a4889e6e8eefbffff488d3de8030000e80af2ffff4889442420488b5424084883fa0a750f488d3d55030000e8eef1ffff4889c2488b442420e8505661f74889442420488d3d57030000e8d0f1ffff4889c2488b442420e8325661f7488b542410e8285661f74889442420488d3d29030000e8a8f1ffff4889c2488b442420e80a5661f7488b1424e8015661f7498b5558488b9248010000e8f15561f74883c430e97e601bfc418d7e0ae89e3c1bfce96f5f1bfc488b7c24084883ec304889e6e832fbffff837c241c00753048837c24080a7428488d3dfe020000e83ff1ffff488b542408e8a45561f7498b5558488b9248010000e8945561f7eb35488d3df5020000e817f1ffff4889442420488b5424084883fa0a750f488d3d62020000e8fbf0ffff4889c2488b442420e85d5561f74889dae8555561f74889442420488d3d5c020000e8d5f0ffff4889c2488b442420e8375561f7488b542410e82d5561f74889442420488d3d2e020000e8adf0ffff4889c2488b442420e80f5561f7488b1424e8065561f7498b5558488b9248010000e8f65461f74883c430e9753d1bfc4883ec304889742420418d7e0a4889e6e841faffff837c241800751b48837c24080a7413488b7424204883c430e8fda953f7e9ad7baafe4883c430488d3d2c020000e837f0ffff4889c6e9337caafe4883ec20488b7dd84889e6e8f7f9ffff488b5c24084883c420e9f407aafe488d3d02020000e805f0ffff4989c1e9fb26aafe488d3d02020000e8f1efffff4989c1e9e02aaafe4989c74883ec204889dfe84c0ee5fb4889c74889e6e8a7f9ffff488d3df50100004889e6e882fbffff4889c24c89f8e8245461f74989c74883c420e80f9fa9f7e94b30e5fb4883ec204889dfe80a0ee5fb4889c74889e6e865f9ffff488b7c24084883ff0a740ae877b6b2f94889442408488d3db80100004889e6e82bfbffff4889c2488b4598e8cc5361f74883c420e92dcad3fe6c6f77006d656469756d0068696768007868696768006d617800434c49202d2d6566666f727400746869732073657373696f6e00636f6e666967757265642064656661756c7400656e7669726f6e6d656e742064656661756c74006566666f7274206f6d697474656420627920656e7669726f6e6d656e74006d6f64656c2064656661756c74006566666f7274206e6f7420737570706f72746564003b206c696d69746564206279206f7267616e697a6174696f6e006261636b656e642064656661756c7400206566666f727420280020666f7220002028004e6f74206170706c6965643a20434c49202d2d6566666f727420686f6c64732000206174200020746869732073657373696f6e2e004566666f7274206c6576656c3a206175746f202863757272656e746c79200043757272656e74206566666f7274206c6576656c3a200063757272656e74006170706c7920746f2074686973206d6f64656c006170706c79202874686973206d6f64656c2c20746869732073657373696f6e29000a43757272656e74206d6f64656c2072756e732077697468200020776974682000",
  },
]

// Guard nullish statusLine.command.length reads in mount/update telemetry and
// emit permission_mode plus flat effort_level in buildStatusLineCommandInput.
// Cave lives in verified executable zero padding at 0x114c2200..0x114c228f,
// disjoint from ctrl_c_guard_cave (0x114c2000) and capability_fallback_cave (0x114c2100).
const statuslineFooterControlEdits = [
  {
    name: "statusline_footer_control.json_permission_mode_save",
    fileOffset: 0xb196ee3,
    original: "488b4770488945e0",
    patched: "e94ab33206909090",
  },
  {
    name: "statusline_footer_control.json_permission_mode_pass",
    fileOffset: 0xb1977c3,
    original: "418d4e0a4889ca",
    patched: "e97baa32069090",
  },
  {
    name: "statusline_footer_control.json_effort_level_unsupported_1",
    fileOffset: 0xb197bd8,
    original: "0f84fb000000",
    patched: "0f8472a63206",
  },
  {
    name: "statusline_footer_control.json_effort_level_unsupported_2",
    fileOffset: 0xb197bfe,
    original: "0f84d5000000",
    patched: "0f844ca63206",
  },
  {
    name: "statusline_footer_control.json_effort_level_set",
    fileOffset: 0xb197ccb,
    original: "4889d841bad4030000e84da390fd",
    patched: "e997a53206909090909090909090",
  },
  {
    name: "statusline_footer_control.command_length_mount",
    fileOffset: 0xb19bbd8,
    original: "e8c1dda6fd",
    patched: "e923663206",
  },
  {
    name: "statusline_footer_control.command_length_update",
    fileOffset: 0xb1a00c6,
    original: "e8d398a6fd",
    patched: "e94e213206",
  },
  {
    name: "statusline_footer_control.cave",
    fileOffset: 0x114c2200,
    original:
      "0000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
    patched:
      "498545d8740ae8937774f7e9cd99cdf9498b4560e9c499cdf9498545d8740ae87a7774f7e9a8decdf9498b4560e99fdecdf9488b4770488945e048890424e9a84ccdf9418d4e0a488b1424e97a55cdf94889d8418d760241ba2a2f0000e8c4fd5df7e9725acdf94989f74889d841bad4030000e8aefd5df7498b77184889d841ba2a2f0000e89cfd5df7e94a5acdf9",
  },
]

// Preserve structured toolUseResult on every subagent runAgent (fn#485579)
// regardless of interactive host opt-in, and return filtered messages in
// cleanMessagesForLogging (fn#125250) before transformMessagesForExternalTranscript.
const nativeAgentHistoryEdits = [
  {
    name: "subagent_preserve_tool_results.enable_all_subagents",
    fileOffset: 0xaaef8e7,
    original: "488b9568feffff",
    patched: "418d5607909090",
  },
  {
    name: "transcript_preserve_repl_history.skip_external_rewrite",
    fileOffset: 0x9ac105d,
    original: "e8787292ff",
    patched: "eb23909090",
  },
]

const thinkingDisplayEdits = [
  // Default interactive showThinkingSummaries nullish fallback to JS true
  // in function 29466 (0x9579eb4-0x9579f44); preserves explicit false,
  // --thinking-display overrides, and noninteractive arms.
  { name: "thinking_display.interactive_default", fileOffset: 0x9579f25, original: "06", patched: "07" },
  // Bypass (!isTranscriptMode && !verbose) return-null gate in AssistantMessage
  // case "thinking" (function 222128, 0xa74ff32-0xa751e0c) while keeping
  // narration (0xa751224) and redacted_thinking intact.
  { name: "thinking_display.render_blocks", fileOffset: 0xa751424, original: "7517", patched: "eb17" },
  // Force expanded Markdown rendering in AssistantThinkingMessage (function
  // 221852, 0xb01ad60-0xb01b712) and return null when W.trim() === "" using
  // the dead collapsed-branch slot at 0xb01af3b.
  {
    name: "thinking_display.render_expanded_force",
    fileOffset: 0xb01af35,
    original: "0f85af000000",
    patched: "90e9af000000",
  },
  {
    name: "thinking_display.render_expanded_trim_guard",
    fileOffset: 0xb01af3b,
    original: "4d8b8550eed6ff4c89442448498bbde0f2d6ff48897c2440",
    patched: "493b45f80f8473ffffffbffb5a0000e9b700000090909090",
  },
  {
    name: "thinking_display.render_expanded_trim_jump",
    fileOffset: 0xb01b001,
    original: "bffb5a0000",
    patched: "e935ffffff",
  },
  // Flush the active Read/Search collapse group whenever P !== void 0 in
  // collapseReadSearch (function 115426, 0xa28fb32-0xa29bfb4) instead of
  // requiring Axn(P.message) narration.
  {
    name: "thinking_display.preserve_summary_boundaries",
    fileOffset: 0xa29a9fd,
    original: "488b5010bfe4f44301",
    patched: "e9c000000090909090",
  },
  // Clear onStreamingThinking(() => null) on every completed thinking block in
  // function 127385 (0xa6e1fe0-0xa6e26e2) instead of mirroring streamingEndedAt.
  { name: "thinking_display.render_live_complete", fileOffset: 0xa6e2310, original: "7426", patched: "9090" },
]

// Tier-1 strict pre-construction cuts for OTel claude_code.* metrics/spans (16 literals across 9 bodies) and provider/reader/processor builders.
const tier1OtelMetricsSpansEdits = [
  {
    name: "tier1.otel.metrics.set_meter_arity_entry.fn3053",
    fileOffset: 0x9d73a66,
    original: "4889d14889",
    patched: "418d460ac3",
  },
  {
    name: "tier1.otel.metrics.set_meter_body_entry.fn3053",
    fileOffset: 0x9d73a72,
    original: "4157534883",
    patched: "418d460ac3",
  },
  {
    name: "tier1.otel.span.bash_subprocess.fn486238",
    fileOffset: 0x92d8588,
    original: "bf89130000",
    patched: "e969010000",
  },
  {
    name: "tier1.otel.span.compaction.fn483156",
    fileOffset: 0xcf33888,
    original: "8b55d485d2742eb96ff20100e8225cac",
    patched: "48c78540ffffff0a000000e97d000000",
  },
  {
    name: "tier1.otel.span.interaction_nonrecording.fn71654",
    fileOffset: 0x9972d95,
    original: "0f8581010000",
    patched: "909090909090",
  },
  {
    name: "tier1.otel.span.llm_request_nonrecording.fn71573",
    fileOffset: 0x9dccc65,
    original: "0f8599010000",
    patched: "909090909090",
  },
  {
    name: "tier1.otel.span.tool_blocked_on_user_nonrecording.fn71569",
    fileOffset: 0x9eb4b7b,
    original: "0f856c010000",
    patched: "909090909090",
  },
  {
    name: "tier1.otel.span.tool_execution_nonrecording.fn71574",
    fileOffset: 0x9eb4ee8,
    original: "0f858e000000",
    patched: "909090909090",
  },
  {
    name: "tier1.otel.span.tool_fast_gate_nonrecording.fn71592",
    fileOffset: 0x9eb5589,
    original: "7516",
    patched: "9090",
  },
  {
    name: "tier1.otel.span.tool_body_gate_nonrecording.fn71592",
    fileOffset: 0x9eb5603,
    original: "0f857b010000",
    patched: "909090909090",
  },
  {
    name: "tier1.otel.span.hook_nonrecording.fn71587",
    fileOffset: 0xa0a4d2f,
    original: "0f858e000000",
    patched: "909090909090",
  },
  {
    name: "tier1.otel.gate.enhanced_telemetry_env.fn71605",
    fileOffset: 0x92ac0b8,
    original: "53498b",
    patched: "31c0c3",
  },
  {
    name: "tier1.otel.gate.enhanced_telemetry_enabled.fn71576",
    fileOffset: 0x92abf26,
    original: "55498bbd70",
    patched: "418d4606c3",
  },
  {
    name: "tier1.otel.span_end.hook.fn71594",
    fileOffset: 0xa0a4fe0,
    original: "534883ec10",
    patched: "418d460ac3",
  },
  {
    name: "tier1.otel.span_end.tool_blocked_on_user.fn71566",
    fileOffset: 0x9eb48ac,
    original: "4157535248",
    patched: "418d460ac3",
  },
  {
    name: "tier1.otel.span_end.tool.fn71600",
    fileOffset: 0x9eb5a50,
    original: "4157534883",
    patched: "418d460ac3",
  },
  {
    name: "tier1.otel.span_end.llm_request.fn71572",
    fileOffset: 0x9fa7d7e,
    original: "e8985fa5fe",
    patched: "418d460ac3",
  },
  {
    name: "tier1.otel.gate.is_telemetry_enabled.fn113802",
    fileOffset: 0x9e48d20,
    original: "55498b85a8",
    patched: "418d4606c3",
  },
  {
    name: "tier1.otel.gate.is_bigquery_metrics_enabled.fn113827",
    fileOffset: 0x9e48d5a,
    original: "53493b6528",
    patched: "418d4606c3",
  },
  {
    name: "tier1.otel.init.configure_global_context.fn113797",
    fileOffset: 0x9e479d0,
    original: "4157534883",
    patched: "418d460ac3",
  },
  {
    name: "tier1.otel.init.initialize_telemetry_async.fn485035",
    fileOffset: 0x9e47de7,
    original: "b814510000e89d16bbfe4889c7",
    patched: "4889ce418d5602e9dca9c9fe90",
  },
  {
    name: "tier1.otel.init.initialize_beta_tracing.fn113858",
    fileOffset: 0xd3723cc,
    original: "554889e548",
    patched: "418d460ac3",
  },
  {
    name: "tier1.otel.init.do_initialize_beta_tracing_async.fn485044",
    fileOffset: 0xd372ab9,
    original: "498b852013d3ff",
    patched: "eb1a9090909090",
  },
  {
    name: "tier1.otel.readers.build_metric_readers_async.fn485045",
    fileOffset: 0xb231ad4,
    original: "498b852013d3ffbfcad14701e8981a85fd",
    patched: "e851fa81fd488b75e8e9ea0c8bfd909090",
  },
  {
    name: "tier1.otel.processors.build_span_processors_async.fn485046",
    fileOffset: 0xd372f4f,
    original: "498b952013d3ffbf206f5001e8200671fb",
    patched: "e8d6e56dfb4889dee970f876fb90909090",
  },
  {
    name: "tier1.otel.processors.build_3p_log_processors_async.fn485034",
    fileOffset: 0xb22e20e,
    original: "498b952013d3ffbf4ed34701e8615385fd",
    patched: "e8173382fd4889dee9b1458bfd90909090",
  },
]

// Tier-1 strict pre-construction cuts for startup/query/Perfetto/frame-timing and runtime timing/GC/CPU/diagnostics profilers.
const tier1ProfilerEdits = [
  {
    name: "tier1.profiler.startup_report_flag.fn19811",
    fileOffset: 0x8cc90d9,
    original: "498b852013d3ffe82cbfeaff",
    patched: "418d46069090909090909090",
  },
  {
    name: "tier1.profiler.startup_report_sample_skip.fn19811",
    fileOffset: 0x8cc90f4,
    original: "4889c1e86910e2ff",
    patched: "4989c7eb23909090",
  },
  {
    name: "tier1.profiler.startup_checkpoint.fn19817",
    fileOffset: 0x8cc92ee,
    original: "4157534883",
    patched: "418d4606c3",
  },
  {
    name: "tier1.profiler.startup_report_writer.fn19836",
    fileOffset: 0x906725e,
    original: "498b852090",
    patched: "418d460ac3",
  },
  {
    name: "tier1.profiler.startup_report_getter.fn19835",
    fileOffset: 0xb67a701,
    original: "498b852090d3ff",
    patched: "eb0c9090909090",
  },
  {
    name: "tier1.profiler.query_start.fn100401",
    fileOffset: 0xa5c2616,
    original: "4983bd186c",
    patched: "418d460ac3",
  },
  {
    name: "tier1.profiler.query_checkpoint.fn100435",
    fileOffset: 0x9ab289c,
    original: "4983bd186c",
    patched: "418d460ac3",
  },
  {
    name: "tier1.profiler.query_report_logger.fn100557",
    fileOffset: 0xa7de2bc,
    original: "554889e541",
    patched: "418d460ac3",
  },
  {
    name: "tier1.profiler.query_report_getter.fn101431",
    fileOffset: 0xcf94806,
    original: "4983bd186cd5ff07",
    patched: "e9500c0000909090",
  },
  {
    name: "tier1.profiler.perfetto_init.fn71551",
    fileOffset: 0x9dccb06,
    original: "534883ec10",
    patched: "418d460ac3",
  },
  {
    name: "tier1.profiler.perfetto_getter.fn71559",
    fileOffset: 0x9972ac8,
    original: "534883ec10",
    patched: "418d4602c3",
  },
  {
    name: "tier1.profiler.frame_timing_log_env.fn242316",
    fileOffset: 0xa24cd48,
    original: "498b952013d3ffbf4c974301e8276883fe",
    patched: "418d460a90909090909090909090909090",
  },
  {
    name: "tier1.profiler.frame_timing_sample_env.fn242316",
    fileOffset: 0xa24cd6c,
    original: "498b952013d3ff4889c6bf4e974301e8006883fee8890d7bfe7504",
    patched: "4889c6eb1690909090909090909090909090909090909090909090",
  },
  {
    name: "tier1.profiler.startup_timing_gate.fn35908",
    fileOffset: 0x9a7a44e,
    original: "55498b",
    patched: "31c0c3",
  },
  {
    name: "tier1.profiler.startup_timing_record_arity.fn35804",
    fileOffset: 0xaa9f74b,
    original: "4989c84889",
    patched: "418d460ac3",
  },
  {
    name: "tier1.profiler.startup_timing_record_entry.fn35804",
    fileOffset: 0xaa9f75a,
    original: "49857d6875",
    patched: "418d460ac3",
  },
  {
    name: "tier1.profiler.startup_timing_emit.fn35824",
    fileOffset: 0x9a77d22,
    original: "554889e548",
    patched: "418d460ac3",
  },
  {
    name: "tier1.profiler.per_turn_timing_gate.fn28884",
    fileOffset: 0x9c74a60,
    original: "57498b9550",
    patched: "418d4606c3",
  },
  {
    name: "tier1.profiler.gc_timer_init.fn1054",
    fileOffset: 0x8c69e46,
    original: "554889e548",
    patched: "418d460ac3",
  },
  {
    name: "tier1.profiler.gc_count_init.fn1062",
    fileOffset: 0x8c6a3c6,
    original: "554889e548",
    patched: "418d460ac3",
  },
  {
    name: "tier1.profiler.thread_cpu_init.fn4497",
    fileOffset: 0x8c7e124,
    original: "554889e548",
    patched: "418d460ac3",
  },
  {
    name: "tier1.profiler.diagnostics_file_path.fn7023",
    fileOffset: 0x8e6e21c,
    original: "55e8220000",
    patched: "418d460ac3",
  },
  {
    name: "tier1.profiler.diagnostics_log_event.fn7014",
    fileOffset: 0x8e6dfa0,
    original: "554889e557",
    patched: "418d460ac3",
  },
  {
    name: "tier1.profiler.resource_watchdog_telemetry_gate.fn54821",
    fileOffset: 0x959abfe,
    original: "55498b9520",
    patched: "418d4606c3",
  },
  {
    name: "tier1.profiler.resource_watchdog_raw_gate.fn87198",
    fileOffset: 0x96d1204,
    original: "498b85",
    patched: "31c0c3",
  },
]

// Tier-1 strict pre-construction cuts for remaining W3C/env/API/MCP/query/subprocess trace propagation surfaces.
const tier1TracePropagationEdits = [
  {
    name: "tier1.trace.w3c_propagator_extract.fn17920",
    fileOffset: 0xb62e6aa,
    original: "41575357",
    patched: "4889f8c3",
  },
  {
    name: "tier1.trace.extract_env_context.fn39264",
    fileOffset: 0x9587326,
    original: "53e824fcff",
    patched: "418d460ac3",
  },
  {
    name: "tier1.trace.should_propagate_traceparent.fn7636",
    fileOffset: 0x966c83e,
    original: "55e84edd80",
    patched: "418d4606c3",
  },
  {
    name: "tier1.trace.get_current_traceparent.fn71583",
    fileOffset: 0x9a9d242,
    original: "534883ec10",
    patched: "418d460ac3",
  },
  {
    name: "tier1.trace.get_active_traceparent.fn71611",
    fileOffset: 0x92ac2a2,
    original: "4157535549",
    patched: "418d460ac3",
  },
  {
    name: "tier1.trace.get_trace_headers_for_span.fn71582",
    fileOffset: 0x9dcd4a4,
    original: "535755493b",
    patched: "418d460ac3",
  },
  {
    name: "tier1.trace.record_llm_attempt_trace_event.fn71575",
    fileOffset: 0x9dcd3f6,
    original: "4157535549",
    patched: "418d460ac3",
  },
  {
    name: "tier1.trace.extract_span_context_from_traceparent.fn71601",
    fileOffset: 0xc71c02a,
    original: "e8ec1c2efc",
    patched: "418d460ac3",
  },
  {
    name: "tier1.trace.api_request_skip_propagate_branch.fn101537",
    fileOffset: 0x9e2f0e3,
    original: "837c240c00",
    patched: "eb18909090",
  },
  {
    name: "tier1.trace.query_metadata_skip_traceparent.fn75687",
    fileOffset: 0x92b5632,
    original: "e85b4fbcff",
    patched: "e991000000",
  },
  {
    name: "tier1.trace.subprocess_traceparent_tracker.fn129034",
    fileOffset: 0xab2449a,
    original: "554889e548",
    patched: "418d460ac3",
  },
]

// Tier-1 strict pre-construction cuts for console/BigQuery/Datadog exporters, 1p_failed_events. spool/retry/replay, and error-reporting dispatch.
const tier1ExportersSpoolErrorEdits = [
  {
    name: "tier1.exporter.bigquery_reader_builder.fn113875",
    fileOffset: 0xa92ddbe,
    original: "4157535549",
    patched: "418d4602c3",
  },
  {
    name: "tier1.exporter.wrap_console_exporter.fn114012",
    fileOffset: 0xb236cfa,
    original: "41575356",
    patched: "4889f8c3",
  },
  {
    name: "tier1.spool.is_1p_event_logging_disabled.fn28526",
    fileOffset: 0x8ee9a06,
    original: "55e802d3f7",
    patched: "418d4601c3",
  },
  {
    name: "tier1.spool.initialize_1p_event_logging.fn29025",
    fileOffset: 0x8eeb762,
    original: "554889e556",
    patched: "418d460ac3",
  },
  {
    name: "tier1.spool.flush_queued_1p_events.fn30249",
    fileOffset: 0x8ef0010,
    original: "554889e548",
    patched: "418d460ac3",
  },
  {
    name: "tier1.spool.export_1p_events_async.fn475734",
    fileOffset: 0xb9439e1,
    original: "4889c8e830672cfd",
    patched: "e9ba000000909090",
  },
  {
    name: "tier1.spool.schedule_1p_retry_loop_async.fn475735",
    fileOffset: 0x8efd051,
    original: "4889d841bac8873e01",
    patched: "e9ec02000090909090",
  },
  {
    name: "tier1.spool.force_flush_1p_async.fn475736",
    fileOffset: 0xb943af5,
    original: "49855d68754e",
    patched: "eb6c90909090",
  },
  {
    name: "tier1.spool.shutdown_1p_async.fn475737",
    fileOffset: 0xb943c87,
    original: "e8844251fd",
    patched: "e9ee000000",
  },
  {
    name: "tier1.spool.write_failed_events_to_spool_async.fn475738",
    fileOffset: 0xb94402f,
    original: "4889d841bab29d4901",
    patched: "e9a407000090909090",
  },
  {
    name: "tier1.spool.replay_failed_events_from_spool_async.fn475742",
    fileOffset: 0x9383221,
    original: "488945c849855d68",
    patched: "4889c1e95c040000",
  },
  {
    name: "tier1.spool.send_1p_batch_async.fn475753",
    fileOffset: 0x93848cb,
    original: "4883fa0a750a",
    patched: "e98000000090",
  },
  {
    name: "tier1.exporter.is_datadog_logs_enabled.fn92659",
    fileOffset: 0x8fd5c98,
    original: "554889e548",
    patched: "418d4606c3",
  },
  {
    name: "tier1.exporter.is_datadog_allowed_in_env.fn39102",
    fileOffset: 0xbc11016,
    original: "534883",
    patched: "31c0c3",
  },
  {
    name: "tier1.exporter.datadog_flush_async.fn476727",
    fileOffset: 0xa7b6495,
    original: "49855d687507",
    patched: "e95c04000090",
  },
  {
    name: "tier1.exporter.datadog_send_async.fn476725",
    fileOffset: 0xa8a588b,
    original: "4889d841ba46444501",
    patched: "e9b402000090909090",
  },
  {
    name: "tier1.error.is_error_reporting_disabled.fn34424",
    fileOffset: 0x8f0b7fa,
    original: "55498b85a8",
    patched: "418d4601c3",
  },
  {
    name: "tier1.error.attach_error_log_sink.fn4470",
    fileOffset: 0xb339c3c,
    original: "498b851011",
    patched: "418d460ac3",
  },
  {
    name: "tier1.error.log_error_dispatcher.fn4471",
    fileOffset: 0xb339c82,
    original: "554889e548",
    patched: "418d460ac3",
  },
]

// Fixed, harmless marker only. No imports, no hooks, no interception.
const MARKER = "__FLASH_347_PRELOAD_OK__"
const probeName = "/$bunfs/root/__flash_347_probe.js"
const PRELOAD_SOURCE = `process.stderr.write("${MARKER}\\n");\n`

type Section = {
  index: number
  name: string
  type: number
  flags: number
  addr: number
  offset: number
  size: number
  align: number
}

type Segment = {
  index: number
  type: number
  flags: number
  offset: number
  vaddr: number
  paddr: number
  filesz: number
  memsz: number
  align: number
}

type Elf = {
  phoff: number
  shoff: number
  phentsize: number
  phnum: number
  shentsize: number
  shnum: number
  sections: Section[]
  segments: Segment[]
}

type Pair = { off: number; len: number }

type Module = {
  index: number
  pairs: Pair[]
  name: Pair
  contents: Pair
  flagsBytes: Buffer
  loader: number
}

type Blob = {
  data: Buffer
  modules: Module[]
  tableOff: number
  tableLen: number
  tableEnd: number
  entryPointId: number
  argvOff: number
  argvLen: number
  flags: number
  offsetsAt: number
}

function fail(message: string): never {
  throw new Error(message)
}

function check(condition: unknown, message: string): asserts condition {
  if (!condition) fail(message)
}

function hasFilePayload(s: Section): boolean {
  return s.type !== SHT_NOBITS && s.size > 0
}

function isAlloc(s: Section): boolean {
  return (s.flags & SHF_ALLOC) !== 0
}

function readU64(buf: Buffer, offset: number): number {
  const value = buf.readBigUInt64LE(offset)
  check(value <= BigInt(Number.MAX_SAFE_INTEGER), `u64 at ${offset} exceeds safe integer`)
  return Number(value)
}

function writeU64(buf: Buffer, value: number, offset: number): void {
  buf.writeBigUInt64LE(BigInt(value), offset)
}

function parseElf(buf: Buffer): Elf {
  check(buf.length >= 64, "file too small for ELF64 header")
  check(buf.subarray(0, 4).equals(Buffer.from([0x7f, 0x45, 0x4c, 0x46])), "not ELF")
  check(buf[4] === 2, "not ELF64")
  check(buf[5] === 1, "not little-endian ELF")
  check(buf.readUInt16LE(16) === 2, "not an executable ELF")
  check(buf.readUInt16LE(18) === 0x3e, "not x86-64")

  const phoff = readU64(buf, 32)
  const shoff = readU64(buf, 40)
  const phentsize = buf.readUInt16LE(54)
  const phnum = buf.readUInt16LE(56)
  const shentsize = buf.readUInt16LE(58)
  const shnum = buf.readUInt16LE(60)
  const shstrndx = buf.readUInt16LE(62)

  check(shnum > 0 && shstrndx < shnum, "invalid section header count/index")
  check(shentsize >= 64 && phoff + phnum * phentsize <= buf.length, "invalid program header table")
  check(shoff + shnum * shentsize <= buf.length, "section header table out of file")

  const shstrBase = shoff + shstrndx * shentsize
  const strOff = readU64(buf, shstrBase + 24)
  const strSize = readU64(buf, shstrBase + 32)
  check(strOff + strSize <= buf.length, "section name string table out of file")
  const strtab = buf.subarray(strOff, strOff + strSize)

  const sections: Section[] = []
  for (let index = 0; index < shnum; index++) {
    const base = shoff + index * shentsize
    const nameOff = buf.readUInt32LE(base)
    check(nameOff < strtab.length, `section ${index} has out-of-range name offset`)
    let nameEnd = strtab.indexOf(0, nameOff)
    if (nameEnd === -1) nameEnd = strtab.length
    const name = strtab.subarray(nameOff, nameEnd).toString("utf8")
    const section: Section = {
      index,
      name,
      type: buf.readUInt32LE(base + 4),
      flags: readU64(buf, base + 8),
      addr: readU64(buf, base + 16),
      offset: readU64(buf, base + 24),
      size: readU64(buf, base + 32),
      align: readU64(buf, base + 48),
    }
    if (hasFilePayload(section)) {
      check(section.offset + section.size <= buf.length, `section ${name || index} out of file`)
    }
    sections.push(section)
  }

  const segments: Segment[] = []
  for (let index = 0; index < phnum; index++) {
    const base = phoff + index * phentsize
    const segment: Segment = {
      index,
      type: buf.readUInt32LE(base),
      flags: buf.readUInt32LE(base + 4),
      offset: readU64(buf, base + 8),
      vaddr: readU64(buf, base + 16),
      paddr: readU64(buf, base + 24),
      filesz: readU64(buf, base + 32),
      memsz: readU64(buf, base + 40),
      align: readU64(buf, base + 48),
    }
    if (segment.filesz > 0) {
      check(segment.offset + segment.filesz <= buf.length, `segment ${index} out of file`)
    }
    segments.push(segment)
  }

  return { phoff, shoff, phentsize, phnum, shentsize, shnum, sections, segments }
}

function parseBlob(data: Buffer): Blob {
  check(data.length >= OFFSETS_SIZE + TRAILER.length, "blob too small")
  check(data.subarray(data.length - TRAILER.length).equals(TRAILER), "missing Bun trailer")

  const offsetsAt = data.length - TRAILER.length - OFFSETS_SIZE
  const byteCount = readU64(data, offsetsAt)
  const tableOff = data.readUInt32LE(offsetsAt + 8)
  const tableLen = data.readUInt32LE(offsetsAt + 12)
  const entryPointId = data.readUInt32LE(offsetsAt + 16)
  const argvOff = data.readUInt32LE(offsetsAt + 20)
  const argvLen = data.readUInt32LE(offsetsAt + 24)
  const flags = data.readUInt32LE(offsetsAt + 28)

  check(byteCount === offsetsAt, `blob byteCount ${byteCount} != offsetsAt ${offsetsAt}`)
  check(tableLen > 0 && tableLen % RECORD === 0, "module table length is not a whole number of records")
  check(tableOff + tableLen <= offsetsAt, "module table runs past offsets struct")
  check(argvOff + argvLen <= offsetsAt, "compileExecArgv runs past offsets struct")

  const modules: Module[] = []
  for (let index = 0; index < tableLen / RECORD; index++) {
    const base = tableOff + index * RECORD
    const pairs: Pair[] = []
    for (let pairIndex = 0; pairIndex < 6; pairIndex++) {
      const off = data.readUInt32LE(base + pairIndex * 8)
      const len = data.readUInt32LE(base + pairIndex * 8 + 4)
      if (len > 0) {
        check(off + len <= tableOff, `module ${index} payload ${pairIndex} overlaps module table`)
      }
      pairs.push({ off, len })
    }
    const flagsBytes = Buffer.from(data.subarray(base + RECORD - 4, base + RECORD))
    modules.push({
      index,
      pairs,
      name: pairs[0],
      contents: pairs[1],
      flagsBytes,
      loader: flagsBytes[1],
    })
  }

  check(modules.length > 0, "blob has no modules")
  check(entryPointId < modules.length, "entry point id is out of range")
  if (flags & FLAG_HAS_SOURCE_HASHES) {
    check(tableOff + tableLen + 4 * modules.length <= offsetsAt, "source-hash record out of range")
  }

  return {
    data,
    modules,
    tableOff,
    tableLen,
    tableEnd: tableOff + tableLen,
    entryPointId,
    argvOff,
    argvLen,
    flags,
    offsetsAt,
  }
}

function unwrapSection(section: Buffer): Buffer {
  check(section.length >= 8, ".bun section too small")
  const size = readU64(section, 0)
  check(8 + size <= section.length, ".bun size prefix runs past section")
  return section.subarray(8, 8 + size)
}

function wrapSection(blob: Buffer): Buffer {
  const out = Buffer.alloc(8 + blob.length)
  writeU64(out, blob.length, 0)
  blob.copy(out, 8)
  return out
}

function findAotOffset(blob: Blob): number | null {
  const end = blob.tableOff
  if (
    AOT_PAGE_OFFSET + AOT_HEADER_MIN <= end &&
    blob.data.subarray(AOT_PAGE_OFFSET, AOT_PAGE_OFFSET + AOT_MAGIC.length).equals(AOT_MAGIC)
  ) {
    return AOT_PAGE_OFFSET
  }
  if (!(blob.flags & FLAG_AOT)) return null
  const found = blob.data.subarray(0, end).indexOf(AOT_MAGIC)
  if (found === -1 || found + AOT_HEADER_MIN > end) return null
  return found
}

function validateAotHeader(blob: Blob, aotOff: number): void {
  const data = blob.data
  check(aotOff + AOT_HEADER_MIN <= blob.tableOff, "BUNAOT01 header truncated")
  check(data.subarray(aotOff, aotOff + AOT_MAGIC.length).equals(AOT_MAGIC), "bad BUNAOT01 magic")
  const implsRel = data.readUInt32LE(aotOff + AOT_OFF_STRING_IMPLS)
  const implsLen = data.readUInt32LE(aotOff + AOT_OFF_STRING_IMPLS + 4)
  check(implsRel > 0 && implsLen > 0 && implsLen % 24 === 0, "invalid AOT string table shape")
  check(aotOff + implsRel + implsLen <= blob.tableOff, "AOT string table out of range")
}

function buildPatchedBlob(blob: Blob, source: Buffer, preloadName: string) {
  const aotOff = findAotOffset(blob)
  check(aotOff !== null, "expected BUNAOT01 AOT header")
  validateAotHeader(blob, aotOff)

  for (const module of blob.modules) {
    const name = blob.data.subarray(module.name.off, module.name.off + module.name.len).toString("ascii")
    check(name !== preloadName, "duplicate preload module")
  }

  const argvBytes = blob.data.subarray(blob.argvOff, blob.argvOff + blob.argvLen)
  const preloadFlag = Buffer.from(`--preload=${preloadName}`, "ascii")
  const argvTokens = argvBytes.toString("ascii").split(/\s+/).filter(Boolean)
  check(!argvTokens.some((token) => /^--preload(?:=|$)/.test(token)), "unexpected existing preload")
  const newArgv =
    argvBytes.length > 0 ? Buffer.concat([argvBytes, Buffer.from(" ", "ascii"), preloadFlag]) : preloadFlag

  const arena = Buffer.from(blob.data.subarray(0, blob.tableOff))
  const edits =
    preloadName === probeName
      ? headerEdits
      : [
          ...headerEdits,
          ...tier2ChokepointEdits,
          ...tier1ProducerEdits,
          ...nativeInterruptEdits,
          ...nativeToolsPolicyEdits,
          ...nativePickerEffortEdits,
          ...statuslineFooterControlEdits,
          ...nativeAgentHistoryEdits,
          ...thinkingDisplayEdits,
          ...tier1OtelMetricsSpansEdits,
          ...tier1ProfilerEdits,
          ...tier1TracePropagationEdits,
          ...tier1ExportersSpoolErrorEdits,
        ]
  for (const edit of edits) {
    const offset = aotOff + edit.fileOffset - aotFileOffset
    const before = Buffer.from(edit.original, "hex")
    const after = Buffer.from(edit.patched, "hex")
    check(
      before.length === after.length && arena.subarray(offset, offset + before.length).equals(before),
      `unexpected AOT bytes for ${edit.name}`,
    )
    after.copy(arena, offset)
  }

  const parts: Buffer[] = []
  let outLen = 0
  const append = (part: Buffer) => {
    parts.push(part)
    outLen += part.length
  }

  append(arena)

  const nameBytes = Buffer.from(preloadName, "ascii")
  const nameOff = outLen
  append(Buffer.concat([nameBytes, Buffer.from([0])]))

  const srcOff = outLen
  append(Buffer.concat([source, Buffer.from([0])]))

  const newArgvOff = outLen
  append(Buffer.concat([newArgv, Buffer.from([0])]))

  const pad = (((blob.tableOff - outLen) % ALIGN) + ALIGN) % ALIGN
  append(Buffer.alloc(pad))
  const newTableOff = outLen
  check(newTableOff % ALIGN === blob.tableOff % ALIGN, "new module table changed 128-byte phase")

  append(blob.data.subarray(blob.tableOff, blob.tableEnd))

  const entryBase = blob.tableOff + blob.entryPointId * RECORD
  const entryFlags = blob.data.subarray(entryBase + RECORD - 4, entryBase + RECORD)

  const record = Buffer.alloc(RECORD)
  record.writeUInt32LE(nameOff, 0)
  record.writeUInt32LE(nameBytes.length, 4)
  record.writeUInt32LE(srcOff, 8)
  record.writeUInt32LE(source.length, 12)
  // sourcemap, bytecode, moduleInfo, bytecodeOriginPath remain (0, 0)
  entryFlags.copy(record, RECORD - 4)
  append(record)

  const newTableLen = blob.tableLen + RECORD

  const tail = blob.data.subarray(blob.tableEnd, blob.offsetsAt)
  if (blob.flags & FLAG_HAS_SOURCE_HASHES) {
    const hashEnd = 4 * blob.modules.length
    check(tail.length >= hashEnd, "tail shorter than source-hash array")
    append(tail.subarray(0, hashEnd))
    append(Buffer.alloc(4)) // zero hash = compute on demand
    append(tail.subarray(hashEnd))
  } else {
    append(tail)
  }

  const newOffsetsAt = outLen
  const offsets = Buffer.alloc(OFFSETS_SIZE)
  writeU64(offsets, newOffsetsAt, 0)
  offsets.writeUInt32LE(newTableOff, 8)
  offsets.writeUInt32LE(newTableLen, 12)
  offsets.writeUInt32LE(blob.entryPointId, 16)
  offsets.writeUInt32LE(newArgvOff, 20)
  offsets.writeUInt32LE(newArgv.length, 24)
  offsets.writeUInt32LE((blob.flags & ~FLAG_SOURCE_TEXT_CONTIGUOUS) >>> 0, 28)
  append(offsets)
  append(TRAILER)

  return {
    newBlob: Buffer.concat(parts),
    aotOff,
    edits,
    nameOff,
    srcOff,
    newArgv,
    newArgvOff,
    newTableOff,
    newTableLen,
    newFlags: (blob.flags & ~FLAG_SOURCE_TEXT_CONTIGUOUS) >>> 0,
  }
}

function rewriteElf(original: Buffer, elf: Elf, bun: Section, newSection: Buffer) {
  const start = bun.offset
  const end = start + bun.size
  const virtEnd = bun.addr + bun.size

  const shiftedSections = elf.sections.filter((s) => s.index !== bun.index && hasFilePayload(s) && s.offset >= end)

  const loads = elf.segments.filter(
    (seg) =>
      seg.type === PT_LOAD &&
      seg.filesz > 0 &&
      seg.offset < end &&
      end <= seg.offset + seg.filesz &&
      seg.vaddr < virtEnd &&
      virtEnd <= seg.vaddr + seg.memsz &&
      (seg.offset <= bun.offset ||
        (bun.offset <= seg.offset && seg.offset < end && bun.addr <= seg.vaddr && seg.vaddr < virtEnd)),
  )
  check(loads.length === 1, `expected exactly one PT_LOAD owning .bun tail, found ${loads.length}`)
  const grownSegments = [loads[0]]
  for (const seg of elf.segments) {
    if (
      seg.type === PT_BUN_AOT &&
      seg.offset === bun.offset &&
      end <= seg.offset + seg.filesz &&
      seg.vaddr === bun.addr &&
      virtEnd <= seg.vaddr + seg.memsz
    ) {
      grownSegments.push(seg)
    }
  }

  check(grownSegments.length === 2, "expected exactly one PT_BUN_AOT mapping")
  const deltaRaw = newSection.length - bun.size
  check(deltaRaw > 0, "new .bun section did not grow")

  const overlapping = elf.sections.filter(
    (s) => s.index !== bun.index && hasFilePayload(s) && bun.offset < s.offset && s.offset < end,
  )
  check(overlapping.length === 0, "another section payload starts inside .bun")

  const shiftedAlloc = shiftedSections.filter(isAlloc)
  const trailingNobitsAlloc = elf.sections.filter(
    (s) => s.index !== bun.index && isAlloc(s) && s.type === SHT_NOBITS && s.size > 0 && s.addr >= virtEnd,
  )
  check(shiftedAlloc.length === 0 && trailingNobitsAlloc.length === 0, "allocated sections follow .bun")

  const shEnd = elf.shoff + elf.shentsize * elf.shnum
  check(!(elf.shoff < end && end < shEnd), "section header table overlaps .bun tail")
  const phEnd = elf.phoff + elf.phentsize * elf.phnum
  check(!(elf.phoff < end && end < phEnd), "program header table overlaps .bun tail")

  const grownIndices = new Set(grownSegments.map((s) => s.index))
  const unrelatedSpanning = elf.segments.filter(
    (seg) => !grownIndices.has(seg.index) && seg.filesz > 0 && seg.offset < end && end < seg.offset + seg.filesz,
  )
  check(unrelatedSpanning.length === 0, "unrelated segment spans .bun tail")

  let step = 1
  for (const s of shiftedSections) step = Math.max(step, s.align || 1)
  for (const seg of elf.segments) {
    if (seg.filesz > 0 && seg.offset >= end) step = Math.max(step, seg.align || 1)
  }
  const delta = Math.ceil(deltaRaw / step) * step

  for (const seg of elf.segments) {
    if (
      seg.type === PT_LOAD &&
      seg.filesz > 0 &&
      seg.offset >= end &&
      seg.align > 0 &&
      (seg.offset + delta) % seg.align !== seg.vaddr % seg.align
    ) {
      fail(`shifting LOAD segment ${seg.index} would break alignment`)
    }
  }

  const newSize = bun.size + delta
  check(newSection.length <= newSize, "new section exceeds aligned size")
  const body = Buffer.alloc(newSize)
  newSection.copy(body, 0)
  const out = Buffer.concat([original.subarray(0, start), body, original.subarray(end)])

  const newPhOff = elf.phoff >= end ? elf.phoff + delta : elf.phoff
  const newShOff = elf.shoff >= end ? elf.shoff + delta : elf.shoff
  writeU64(out, newPhOff, 32)
  writeU64(out, newShOff, 40)

  for (const s of elf.sections) {
    const base = newShOff + s.index * elf.shentsize
    if (s.index === bun.index) {
      writeU64(out, newSize, base + 32)
    } else if (delta > 0 && hasFilePayload(s) && s.offset >= end) {
      writeU64(out, s.offset + delta, base + 24)
    }
  }

  for (const seg of elf.segments) {
    const base = newPhOff + seg.index * elf.phentsize
    if (delta > 0 && grownIndices.has(seg.index)) {
      const newFilesz = seg.filesz + delta
      check(seg.offset + newFilesz <= out.length, "grown segment runs past end of file")
      writeU64(out, newFilesz, base + 32)
      writeU64(out, seg.memsz + delta, base + 40)
    } else if (delta > 0 && seg.filesz > 0 && seg.offset >= end) {
      writeU64(out, seg.offset + delta, base + 8)
    }
  }

  return {
    out,
    delta,
    newSize,
    shiftedSections,
    grownSegments,
  }
}

function verifyOutput(
  originalBinary: Buffer,
  originalElf: Elf,
  bun: Section,
  pristineBlob: Blob,
  expected: ReturnType<typeof buildPatchedBlob>,
  rewritten: ReturnType<typeof rewriteElf>,
  preloadName: string,
  source: Buffer,
): void {
  const out = rewritten.out
  const outElf = parseElf(out)
  const outBunMatches = outElf.sections.filter((s) => s.name === ".bun")
  check(outBunMatches.length === 1, "output does not have a unique .bun section")
  const outBun = outBunMatches[0]

  check(outBun.offset === bun.offset, ".bun file offset changed")
  check(outBun.addr === bun.addr, ".bun virtual address changed")
  check(outBun.size === rewritten.newSize, ".bun size mismatch")
  const outSectionBytes = out.subarray(outBun.offset, outBun.offset + outBun.size)
  const outBlob = parseBlob(unwrapSection(outSectionBytes))

  // Compare absolute ELF ranges independently of the builder's arena coordinates.
  check(outBun.offset + 8 + expected.aotOff === aotFileOffset, "unexpected AOT mapping")
  const expectedArena = Buffer.from(pristineBlob.data.subarray(0, pristineBlob.tableOff))
  const seenEditNames = new Set<string>()
  const editRanges: { start: number; end: number; name: string }[] = []
  for (const { name, fileOffset, original, patched } of expected.edits) {
    check(!seenEditNames.has(name), `duplicate AOT edit name: ${name}`)
    seenEditNames.add(name)
    check(
      original.length > 0 && original.length % 2 === 0 && original.length === patched.length,
      `bad hex length for ${name}`,
    )
    const end = fileOffset + original.length / 2
    check(originalBinary.toString("hex", fileOffset, end) === original, `wrong stock bytes for ${name}`)
    check(out.toString("hex", fileOffset, end) === patched, `wrong patched bytes for ${name}`)
    editRanges.push({ start: fileOffset, end, name })
    expectedArena.write(patched, fileOffset - bun.offset - 8, "hex")
  }
  editRanges.sort((a, b) => a.start - b.start)
  for (let i = 1; i < editRanges.length; i++) {
    check(
      editRanges[i].start >= editRanges[i - 1].end,
      `overlapping AOT edits: ${editRanges[i - 1].name} and ${editRanges[i].name}`,
    )
  }
  check(
    outBlob.data.subarray(0, pristineBlob.tableOff).equals(expectedArena),
    "pristine arena changed beyond reviewed AOT edits",
  )

  check(outBlob.modules.length === pristineBlob.modules.length + 1, "module count mismatch")
  check(
    outBlob.data
      .subarray(outBlob.tableOff, outBlob.tableOff + pristineBlob.tableLen)
      .equals(pristineBlob.data.subarray(pristineBlob.tableOff, pristineBlob.tableEnd)),
    "pristine module table changed",
  )

  const added = outBlob.modules[outBlob.modules.length - 1]
  check(
    outBlob.data.subarray(added.name.off, added.name.off + added.name.len).toString("ascii") === preloadName,
    "preload module name mismatch",
  )
  check(
    outBlob.data.subarray(added.contents.off, added.contents.off + added.contents.len).equals(source),
    "preload module source mismatch",
  )
  check(
    added.pairs[2].len === 0 && added.pairs[3].len === 0 && added.pairs[4].len === 0 && added.pairs[5].len === 0,
    "preload module has unexpected extra payloads",
  )
  const entryFlags = pristineBlob.modules[pristineBlob.entryPointId].flagsBytes
  check(added.flagsBytes.equals(entryFlags), "preload record flags differ from entry flags")
  check(added.loader === 1, "preload loader is not JS")

  const oldTail = pristineBlob.data.subarray(pristineBlob.tableEnd, pristineBlob.offsetsAt)
  const expectedTail = Buffer.concat([
    oldTail.subarray(0, 4 * pristineBlob.modules.length),
    Buffer.alloc(4),
    oldTail.subarray(4 * pristineBlob.modules.length),
  ])
  check(
    outBlob.data.subarray(outBlob.tableEnd, outBlob.offsetsAt).equals(expectedTail),
    "tail differs beyond inserted zero source hash",
  )

  check(outBlob.flags === expected.newFlags, "flags mismatch")
  check((outBlob.flags & FLAG_SOURCE_TEXT_CONTIGUOUS) === 0, "contiguity flag not cleared")
  check(outBlob.entryPointId === pristineBlob.entryPointId, "entry point changed")
  const outArgv = outBlob.data.subarray(outBlob.argvOff, outBlob.argvOff + outBlob.argvLen)
  check(outArgv.equals(expected.newArgv), "compileExecArgv mismatch")
  check(outArgv.toString("ascii").endsWith(` --preload=${preloadName}`), "preload flag not appended")

  // Reconstruct the only expected header changes and prove every byte outside
  // the grown .bun section is either identical (shifted metadata) or edits the
  // specific ELF header / program header / section header fields.
  const oldEnd = bun.offset + bun.size
  const newEnd = bun.offset + rewritten.newSize
  const grownIndices = new Set(rewritten.grownSegments.map((s) => s.index))
  const newPhOff = outElf.phoff
  const newShOff = outElf.shoff

  const expectedPrefix = Buffer.from(originalBinary.subarray(0, bun.offset))
  writeU64(expectedPrefix, newPhOff, 32)
  writeU64(expectedPrefix, newShOff, 40)
  for (const oldSeg of originalElf.segments) {
    const base = newPhOff + oldSeg.index * originalElf.phentsize
    if (grownIndices.has(oldSeg.index)) {
      writeU64(expectedPrefix, oldSeg.filesz + rewritten.delta, base + 32)
      writeU64(expectedPrefix, oldSeg.memsz + rewritten.delta, base + 40)
    } else if (oldSeg.filesz > 0 && oldSeg.offset >= oldEnd) {
      writeU64(expectedPrefix, oldSeg.offset + rewritten.delta, base + 8)
    }
  }
  check(
    out.subarray(0, bun.offset).equals(expectedPrefix),
    "bytes before .bun changed beyond expected ELF/program headers",
  )

  const expectedSuffix = Buffer.from(originalBinary.subarray(oldEnd))
  for (const oldSec of originalElf.sections) {
    const base = originalElf.shoff + oldSec.index * originalElf.shentsize - oldEnd
    if (oldSec.index === bun.index) {
      writeU64(expectedSuffix, rewritten.newSize, base + 32)
    } else if (hasFilePayload(oldSec) && oldSec.offset >= oldEnd) {
      writeU64(expectedSuffix, oldSec.offset + rewritten.delta, base + 24)
    }
  }
  check(
    out.subarray(newEnd).equals(expectedSuffix),
    "bytes after .bun changed beyond shifted metadata and expected section-header edits",
  )

  // Every original section keeps its contents; only .bun grows and trailing metadata shifts.
  // (.note.bun overlaps the ELF program header table, already checked above.)
  const oldPhEnd = originalElf.phoff + originalElf.phentsize * originalElf.phnum
  const newPhEnd = outElf.phoff + outElf.phentsize * outElf.phnum
  check(outElf.shnum === originalElf.shnum, "section count changed")
  for (const oldSec of originalElf.sections) {
    const newSec = outElf.sections[oldSec.index]
    check(newSec.name === oldSec.name, `section ${oldSec.index} name changed`)
    check(
      newSec.type === oldSec.type &&
        newSec.flags === oldSec.flags &&
        newSec.addr === oldSec.addr &&
        newSec.align === oldSec.align,
      `section ${oldSec.name || oldSec.index} metadata changed`,
    )
    if (oldSec.index === bun.index) {
      check(newSec.offset === oldSec.offset, ".bun offset changed in section table")
      check(newSec.size === rewritten.newSize, ".bun size changed in section table")
    } else if (hasFilePayload(oldSec) && oldSec.offset >= oldEnd) {
      check(newSec.offset === oldSec.offset + rewritten.delta, `section ${oldSec.name} offset not shifted by delta`)
      check(newSec.size === oldSec.size, `section ${oldSec.name} size changed`)
      check(
        out
          .subarray(newSec.offset, newSec.offset + newSec.size)
          .equals(originalBinary.subarray(oldSec.offset, oldSec.offset + oldSec.size)),
        `shifted section ${oldSec.name} contents changed`,
      )
    } else {
      check(newSec.offset === oldSec.offset, `section ${oldSec.name || oldSec.index} offset changed unexpectedly`)
      check(newSec.size === oldSec.size, `section ${oldSec.name || oldSec.index} size changed unexpectedly`)
      const overlapsOldPh = oldSec.offset < oldPhEnd && oldSec.offset + oldSec.size > originalElf.phoff
      const overlapsNewPh = newSec.offset < newPhEnd && newSec.offset + newSec.size > outElf.phoff
      if (hasFilePayload(oldSec) && !overlapsOldPh && !overlapsNewPh) {
        check(
          out
            .subarray(newSec.offset, newSec.offset + newSec.size)
            .equals(originalBinary.subarray(oldSec.offset, oldSec.offset + oldSec.size)),
          `section ${oldSec.name || oldSec.index} contents changed`,
        )
      }
    }
  }

  // Program headers: only the owning LOAD and PT_BUN_AOT grow; pinned AOT
  // rodata/RX segments stay at their original offsets and virtual addresses.
  check(outElf.phnum === originalElf.phnum, "program header count changed")
  check(outElf.phoff === originalElf.phoff, "program header table moved unexpectedly")
  for (const oldSeg of originalElf.segments) {
    const newSeg = outElf.segments[oldSeg.index]
    check(
      newSeg.type === oldSeg.type &&
        newSeg.flags === oldSeg.flags &&
        newSeg.vaddr === oldSeg.vaddr &&
        newSeg.paddr === oldSeg.paddr &&
        newSeg.align === oldSeg.align,
      `segment ${oldSeg.index} metadata changed`,
    )
    if (grownIndices.has(oldSeg.index)) {
      check(newSeg.offset === oldSeg.offset, `grown segment ${oldSeg.index} offset changed`)
      check(newSeg.filesz === oldSeg.filesz + rewritten.delta, `grown segment ${oldSeg.index} filesz mismatch`)
      check(newSeg.memsz === oldSeg.memsz + rewritten.delta, `grown segment ${oldSeg.index} memsz mismatch`)
    } else if (oldSeg.filesz > 0 && oldSeg.offset >= bun.offset + bun.size) {
      check(newSeg.offset === oldSeg.offset + rewritten.delta, `shifted segment ${oldSeg.index} offset mismatch`)
      check(
        newSeg.filesz === oldSeg.filesz && newSeg.memsz === oldSeg.memsz,
        `shifted segment ${oldSeg.index} size changed`,
      )
    } else {
      check(
        newSeg.offset === oldSeg.offset && newSeg.filesz === oldSeg.filesz && newSeg.memsz === oldSeg.memsz,
        `segment ${oldSeg.index} changed unexpectedly`,
      )
    }
  }
}

function sha256(data: Buffer): string {
  return new Bun.CryptoHasher("sha256").update(data).digest("hex")
}

function publish(path: string, bytes: Buffer, verify: boolean, executable = false) {
  if (verify) {
    const stat = lstatSync(path)
    check(stat.isFile() && (!executable || (stat.mode & 0o111) !== 0), `invalid artifact type or mode: ${path}`)
    check(readFileSync(path).equals(bytes), `artifact drift: ${path}`)
    return
  }
  mkdirSync(dirname(path), { recursive: true })
  const temp = `${path}.${crypto.randomUUID()}`
  writeFileSync(temp, bytes, { flag: "wx", mode: 0o600 })
  try {
    check(readFileSync(temp).equals(bytes), "readback mismatch")
    chmodSync(temp, executable ? 0o755 : 0o644)
    renameSync(temp, path)
  } catch (error) {
    unlinkSync(temp)
    throw error
  }
}
async function main() {
  const [mode, input = stock, ...extra] = Bun.argv.slice(2)
  check(["probe", "build", "verify"].includes(mode) && !extra.length, "usage: aot-linux.ts probe|build|verify [stock]")
  check(process.platform === "linux" && process.arch === "x64", "requires Linux x64")
  const probe = mode === "probe"
  const output = resolve(directory, probe ? "claude.probe" : "claude")
  check(resolve(input) !== output, "input must differ from output")
  if (input === stock && !(await Bun.file(stock).exists()) && mode !== "verify") {
    const response = await fetch(directNativeBinaryUrl("2.1.347", "linux-x64", "claude"))
    check(response.ok, `stock download failed: ${response.status}`)
    const bytes = Buffer.from(await response.arrayBuffer())
    check(sha256(bytes) === inputHash, "download SHA-256 mismatch")
    mkdirSync(dirname(stock), { recursive: true })
    writeFileSync(stock, bytes, { flag: "wx" })
  }
  const original = readFileSync(input)
  check(sha256(original) === inputHash, "stock SHA-256 mismatch")
  const elf = parseElf(original)
  const sections = elf.sections.filter((s) => s.name === ".bun")
  check(sections.length === 1, "expected exactly one .bun section")
  const bun = sections[0]
  const blob = parseBlob(unwrapSection(original.subarray(bun.offset, bun.offset + bun.size)))
  const preloadName = probe ? probeName : "/$bunfs/root/anti-trace.js"
  const pkg = probe ? undefined : packageSources()
  const source = pkg ? pkg.files.get("anti-trace.js") : Buffer.from(PRELOAD_SOURCE)
  check(source, "missing host source")
  check(source.length > 0 && !source.includes(0), "invalid preload text")
  const expected = buildPatchedBlob(blob, source, preloadName)
  const rewritten = rewriteElf(original, elf, bun, wrapSection(expected.newBlob))
  verifyOutput(original, elf, bun, blob, expected, rewritten, preloadName, source)
  const hash = sha256(rewritten.out)
  if (!pkg) check(hash === probeHash, "probe digest drift")
  else {
    await verifyRegistrations()
    const pluginRoot = resolve(directory, "mods")
    if (mode === "build") mkdirSync(pluginRoot, { recursive: true })
    check(lstatSync(pluginRoot).isDirectory(), "invalid plugin directory")
    for (const file of readdirSync(pluginRoot, { recursive: true, encoding: "utf8" })) {
      const stat = lstatSync(resolve(pluginRoot, file))
      check(
        stat.isDirectory()
          ? ["hooks", ".claude-plugin"].includes(file)
          : stat.isFile() && pkg.files.has(`mods/${file}`),
        `unexpected plugin entry: ${file}`,
      )
    }
    const hashes: Record<string, string> = { claude: hash }
    for (const [path, bytes] of pkg.files) {
      hashes[path] = sha256(bytes)
      if (path.startsWith("mods/")) publish(resolve(directory, path), bytes, mode === "verify")
    }
    const receipt = {
      version: "2.1.347",
      platform: "linux-x64",
      releaseEligible: false,
      inputHash,
      aotEdits: expected.edits,
      hashes,
      patches: pkg.patches,
    }
    publish(resolve(directory, "receipt.json"), Buffer.from(`${JSON.stringify(receipt, null, 2)}\n`), mode === "verify")
  }
  publish(output, rewritten.out, mode === "verify", true)
  console.log(JSON.stringify({ inputHash, output, hash }))
  if (!probe) return
  const result = Bun.spawnSync(["sh", "-c", 'exec "$1" --version 2>&1', "probe", output], {
    env: { PATH: process.env.PATH, CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1" },
    timeout: 10000,
  })
  check(
    result.exitCode === 0 && result.stdout.toString() === `${MARKER}\n2.1.347 (Claude Code)\n`,
    "probe startup failed",
  )
  console.log(result.stdout.toString().trim())
}
if (import.meta.main) await main()
