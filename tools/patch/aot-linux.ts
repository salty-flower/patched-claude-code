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
const producerEdits = [
  // Initialize detailed and sampled profiling to tagged false before the
  // environment read and random draw. Keep both native stores and their flags.
  { name: "analytics.profiler.detailed", fileOffset: 0x8cc8f8f, original: "498b852013d3ff", patched: "b806000000eb05" },
  {
    name: "analytics.profiler.sample",
    fileOffset: 0x8cc8faa,
    original: "4889c1e8b311e2ff",
    patched: "4889c3eb29909090",
  },
  // Prevent the analytics wrapper from building a pending record or dispatching
  // to an installed sink. This does not eliminate its callers' arguments.
  { name: "analytics.pending_and_dispatch", fileOffset: 0x8e68732, original: "4157535548", patched: "418d460ac3" },
  // Preserve the async frame and resume with the original completion token.
  // The three observed callers also skip construction and their analytics await.
  {
    name: "analytics.async.pending_and_dispatch",
    fileOffset: 0x8f5ce00,
    original: "e891000000",
    patched: "e949000000",
  },
  {
    name: "analytics.async.feature_ok",
    fileOffset: 0x905e896,
    original: "31c989ca488b75f8",
    patched: "e93e000000909090",
  },
  {
    name: "analytics.async.feature_sad",
    fileOffset: 0xa78975f,
    original: "31c989ca488b75d0",
    patched: "e95b000000909090",
  },
  { name: "analytics.async.mcp_list", fileOffset: 0x10c0b6d7, original: "bf7c100100", patched: "e92d000000" },
  // MCP list with a stored account takes a separate eligibility branch.
  {
    name: "analytics.claudeai_mcp_eligibility.list",
    fileOffset: 0x94cfb16,
    original: "bf23190000",
    patched: "e930000000",
  },
  // Two startup producers observed before sink registration.
  { name: "analytics.feature_ok", fileOffset: 0x8e689a6, original: "5531c989ca", patched: "418d460ac3" },
  {
    name: "analytics.managed_settings_os_read",
    fileOffset: 0x8ede75a,
    original: "488b75a8488b7dc8",
    patched: "e91a000000909090",
  },
  // Caller blocks and dedicated helpers in docs/records/2026-12-17-aot-analytics.tsv.
  // Split edits below keep shared values live across the skipped builders.
  { name: "analytics.shell_set_cwd", fileOffset: 0x8fe45ec, original: "bfab0c0000", patched: "e91c000000" },
  { name: "analytics.uds_startup_bind", fileOffset: 0x8ffbfde, original: "488b742430", patched: "e95a000000" },
  { name: "analytics.started", fileOffset: 0x8ffd6b9, original: "498b952013d3ff", patched: "e9aa0000009090" },
  { name: "analytics.plugin_skills_dir_loaded", fileOffset: 0x90e1b4f, original: "488b442450", patched: "e97a000000" },
  { name: "analytics.feature_ok_90fb8f9", fileOffset: 0x90fb8b1, original: "4889c631c9", patched: "e943000000" },
  { name: "analytics.config_cache_stats", fileOffset: 0x9282ea2, original: "4157535549", patched: "418d460ac3" },
  { name: "analytics.managed_config_ready", fileOffset: 0x9283f00, original: "e839040000", patched: "e90d000000" },
  {
    name: "analytics.org_config_gate_shadow",
    fileOffset: 0x928425f,
    original: "498bbda8f6d3ff",
    patched: "e97a0000009090",
  },
  { name: "analytics.cache_eviction_hint", fileOffset: 0x93d964c, original: "e8604662ff", patched: "418d460ac3" },
  { name: "analytics.single_word_prompt", fileOffset: 0x9422fb7, original: "488b4308a801", patched: "e90a00000090" },
  { name: "analytics.dir_search", fileOffset: 0x94b7c61, original: "e8568c68ff", patched: "e989000000" },
  { name: "analytics.claudeai_mcp_eligibility", fileOffset: 0x94cd6c1, original: "bf23190000", patched: "e930000000" },
  { name: "analytics.mcp_sdk_generation", fileOffset: 0x9598401, original: "bf6a1e0000", patched: "e905000000" },
  { name: "analytics.prompt_suggestion_init", fileOffset: 0x95f9561, original: "bf6a0d0000", patched: "e926000000" },
  { name: "analytics.startup_timer", fileOffset: 0x963f6aa, original: "f20f1085f8fcffff", patched: "e948000000909090" },
  {
    name: "analytics.mcp_server_connection_failed",
    fileOffset: 0x9707e18,
    original: "bfea1e0000",
    patched: "e90c050000",
  },
  { name: "analytics.claudemd__initial_load", fileOffset: 0x97d9bee, original: "bf03230000", patched: "e9af000000" },
  { name: "analytics.run_hook", fileOffset: 0x97e1d24, original: "bf4b220000", patched: "e91f010000" },
  { name: "analytics.headless_mcp_prewait", fileOffset: 0x98b3c1e, original: "4c8b442478", patched: "e99b100000" },
  {
    name: "analytics.headless_mcp_first_turn_join",
    fileOffset: 0x9a39930,
    original: "bf7a494101",
    patched: "e9ca000000",
  },
  { name: "analytics.attachments", fileOffset: 0x9ad3e90, original: "488b73784889d7", patched: "e9190000009090" },
  {
    name: "analytics.attachment_compute_duration",
    fileOffset: 0x9b0f5d3,
    original: "4989d9bf63664100",
    patched: "e97f000000909090",
  },
  { name: "analytics.input_prompt", fileOffset: 0x9b4c108, original: "488d442450", patched: "e9f4020000" },
  {
    name: "analytics.auto_compact_window_in_force",
    fileOffset: 0x9b942db,
    original: "49855d6875e8",
    patched: "e93f01000090",
  },
  {
    name: "analytics.feature_ok_9c5903f",
    fileOffset: 0x9c58ffe,
    original: "31c989ca418d760a",
    patched: "e93c000000909090",
  },
  {
    name: "analytics.api_before_normalize",
    fileOffset: 0x9cb171a,
    original: "498b4f084889c8",
    patched: "e9240000009090",
  },
  {
    name: "analytics.api_after_normalize",
    fileOffset: 0x9cb4a29,
    original: "488b95b0fdffff",
    patched: "e9cf0100009090",
  },
  {
    name: "analytics.reminder_fold_replayed",
    fileOffset: 0x9d02514,
    original: "49855d6875b6",
    patched: "e99e00000090",
  },
  {
    name: "analytics.wire_tool_input_echo_replayed",
    fileOffset: 0x9d02818,
    original: "49855d6875b6",
    patched: "e99e00000090",
  },
  { name: "analytics.tool_search_mode_decision", fileOffset: 0x9d580d1, original: "bfcd2e0000", patched: "e9e7000000" },
  {
    name: "analytics.reminder_fold_recorded",
    fileOffset: 0x9d695c4,
    original: "488b501831c0",
    patched: "e91801000090",
  },
  {
    name: "analytics.wire_tool_input_echo_recorded",
    fileOffset: 0x9d697a2,
    original: "488b501831c0",
    patched: "e91801000090",
  },
  { name: "analytics.sysprompt_block", fileOffset: 0x9dcc8cc, original: "554889e548", patched: "418d460ac3" },
  {
    name: "analytics.api_cache_breakpoints",
    fileOffset: 0x9deac09,
    original: "4889d8e88dede1fe",
    patched: "e96c000000909090",
  },
  {
    name: "analytics.feature_ok_9dfbb37",
    fileOffset: 0x9dfbaee,
    original: "31c989ca418d760a",
    patched: "e944000000909090",
  },
  { name: "analytics.api_query", fileOffset: 0x9e23934, original: "4157534883", patched: "418d460ac3" },
  { name: "analytics.shell_allow_rules_at_init", fileOffset: 0x9e62234, original: "55e81a0000", patched: "418d460ac3" },
  { name: "analytics.timer", fileOffset: 0x9e69dfe, original: "e8056acdfe", patched: "e978000000" },
  { name: "analytics.turn_first_text", fileOffset: 0x9f6d8c7, original: "4c8b8380000000", patched: "e93e0700009090" },
  // Skip success and schema sizes together. Resume at 9fe99d8 for the [rbp-60] update.
  { name: "analytics.api_success", fileOffset: 0x9fe8442, original: "e8239859ff", patched: "e991150000" },
  { name: "analytics.feature_sad", fileOffset: 0xa0808e2, original: "5357564989", patched: "418d460ac3" },
  { name: "analytics.repl_hook_finished", fileOffset: 0xa11a9e0, original: "4157535752", patched: "418d460ac3" },
  { name: "analytics.turn_end", fileOffset: 0xa14b9de, original: "554889e548", patched: "418d460ac3" },
  { name: "analytics.memdir_loaded", fileOffset: 0xa6966d6, original: "498b701055", patched: "418d460ac3" },
  {
    name: "analytics.context_rendering_recorded",
    fileOffset: 0xa70c9e0,
    original: "4889f8bfaf460000",
    patched: "e91f000000909090",
  },
  { name: "analytics.sdk_memory_summary", fileOffset: 0xa8a251a, original: "49855d687517", patched: "e97e00000090" },
  { name: "analytics.config_fallback_write", fileOffset: 0xb90916e, original: "bfc7710000", patched: "e920000000" },
  // Keep the R15 reload at 9422fc6 and the SDK generation returned in RBX at 9598430.
  {
    name: "analytics.single_word_prompt.payload",
    fileOffset: 0x9422fcd,
    original: "49034560bf3e080000",
    patched: "e91c00000090909090",
  },
  {
    name: "analytics.mcp_sdk_generation.payload",
    fileOffset: 0x9598415,
    original: "48895e18488b0424",
    patched: "e916000000909090",
  },
  // Initialize the saved object slot [rbp-70] to undefined even without the
  // allocation. Preserve R15 = RDX across the second counter update.
  {
    name: "analytics.headless_plugin_install.counts",
    fileOffset: 0x912fe90,
    original: "bfd30f0000e811458bff4c897d90",
    patched: "48c745900a000000e90d00000090",
  },
  {
    name: "analytics.headless_plugin_install.first",
    fileOffset: 0x91302de,
    original: "488b4590488b7588",
    patched: "e90e000000909090",
  },
  {
    name: "analytics.headless_plugin_install.second",
    fileOffset: 0x9130546,
    original: "488b45904989d741ba20000000",
    patched: "4989d7e90a0000009090909090",
  },
  {
    name: "analytics.headless_plugin_install.finish",
    fileOffset: 0x91307df,
    original: "488b7598e8ee1b8aff",
    patched: "e92f00000090909090",
  },
  { name: "analytics.init", fileOffset: 0x963336d, original: "498b952013d3ff", patched: "e9e00900009090" },
  { name: "analytics.skill_loaded", fileOffset: 0x9e66d7b, original: "31c989ca488b7590", patched: "e9eaffffff909090" },
  // Reload the boolean at [rbp-5c] before the existing R15 reload and pair construction.
  {
    name: "analytics.wire_shape_recorded",
    fileOffset: 0xa0708e8,
    original: "488b55a8bf26154301",
    patched: "8b45a4e9b102000090",
  },
  {
    name: "analytics.shutdown_pending_state",
    fileOffset: 0xa175b04,
    original: "4c8b7df041817f0c49cbffff",
    patched: "e9e200000090909090909090",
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
  // Remaining 23 live wrapper callers in docs/records/2026-12-17-aot-analytics-open.tsv
  // plus adjacent tool/retention/continue branches in the same native bodies.
  {
    name: "analytics.bash_tool_command_executed",
    fileOffset: 0x93390b5,
    original: "488b55d8bf6e523f01",
    patched: "e9cc06000090909090",
  },
  {
    name: "analytics.ant_overly_broad_bash_detected",
    fileOffset: 0x94dad0f,
    original: "498b952013d3ff",
    patched: "e9670100009090",
  },
  {
    name: "analytics.plugin_function_hooks_mod_load",
    fileOffset: 0x95155b0,
    original: "554889e556",
    patched: "418d460ac3",
  },
  { name: "analytics.continue_print.entry", fileOffset: 0x963b545, original: "bf2f1e0000", patched: "e917000000" },
  { name: "analytics.continue_print", fileOffset: 0x963b75d, original: "bf311e0000", patched: "e92a000000" },
  { name: "analytics.resume_print", fileOffset: 0x963b998, original: "bf371e0000", patched: "e914000000" },
  {
    name: "analytics.session_resumed",
    fileOffset: 0x963d91a,
    original: "488b55b0bf92284001",
    patched: "e9b400000090909090",
  },
  { name: "analytics.session_start", fileOffset: 0x97532fc, original: "4889cfe8420b83ff", patched: "e95d000000909090" },
  {
    name: "analytics.resume_first_turn_announcement_census",
    fileOffset: 0x97c1e10,
    original: "554889e548",
    patched: "418d460ac3",
  },
  {
    name: "analytics.worker_permission_mode_restore",
    fileOffset: 0x9837362,
    original: "4157534883",
    patched: "418d460ac3",
  },
  { name: "analytics.wire_shape_seeded", fileOffset: 0x9adcadf, original: "bf751b0000", patched: "e902010000" },
  {
    name: "analytics.fork_subagent_enabled",
    fileOffset: 0x9af57e8,
    original: "498bbdf012d6ff",
    patched: "e9250000009090",
  },
  {
    name: "analytics.query_before_attachments",
    fileOffset: 0x9c27b9a,
    original: "488b91d0000000",
    patched: "e9950000009090",
  },
  {
    name: "analytics.query_after_attachments",
    fileOffset: 0x9c2cdef,
    original: "8b55c0498d1cd6",
    patched: "e9890200009090",
  },
  // Zero [rbp-0x1b0], [rbp-0x1ac], and [rbp-0x22c] so downstream error handling never reads uninitialized slots.
  {
    name: "analytics.tool_use_can_use_tool_allowed",
    fileOffset: 0x9f1c057,
    original: "488b742470498575680f854db50000817e0c4979ffff0f8540b50000",
    patched: "48c78550feffff00000000c785d4fdffff00000000e9250200009090",
  },
  { name: "analytics.tool_use_success", fileOffset: 0x9f1eeb5, original: "bfa1320000", patched: "e946090000" },
  { name: "analytics.tool_use_error", fileOffset: 0x9f256a7, original: "bfbe320000", patched: "e9f2020000" },
  {
    name: "analytics.plugin_function_hooks_mods_first_turn",
    fileOffset: 0xa0d4dc8,
    original: "554889e548",
    patched: "418d460ac3",
  },
  { name: "analytics.feature_bad", fileOffset: 0xa58b106, original: "5357564989", patched: "418d460ac3" },
  { name: "analytics.retention_sweep.noop", fileOffset: 0xa8fda8b, original: "bf064c0000", patched: "e934000000" },
  {
    name: "analytics.retention_sweep.complete",
    fileOffset: 0xa8ff1f1,
    original: "bf0c4c0000e8195c0efe498b756048897118488971204889712848897130498b4550ba583b0000",
    patched: "48c745d80000000048c745b00000000048c745d00000000048c745e000000000e9320300009090",
  },
  { name: "analytics.retention_sweep.error", fileOffset: 0xa8ff5e5, original: "bf0f4c0000", patched: "e950000000" },
  {
    name: "analytics.agent_tool_selected",
    fileOffset: 0xab451bd,
    original: "e81d8aebfd741c498bb5f014d5ff",
    patched: "4c89fbe9e2030000909090909090",
  },
  { name: "analytics.agent_tool_completed", fileOffset: 0xac25730, original: "488b4c2448", patched: "e957020000" },
  { name: "analytics.bash_telemetry_tuple", fileOffset: 0xac568fa, original: "534889fb49", patched: "418d460ac3" },
  {
    name: "analytics.bash_ast_too_complex.primary",
    fileOffset: 0x91fb204,
    original: "488b75c04883fe0a",
    patched: "e938000000909090",
  },
  {
    name: "analytics.bash_ast_too_complex.secondary",
    fileOffset: 0x9206cc7,
    original: "488b55b0bfa4273f01",
    patched: "e93b00000090909090",
  },
  { name: "analytics.resume_model_restore", fileOffset: 0xb006e76, original: "554889f8bf", patched: "418d460ac3" },
  { name: "analytics.plain_mode_trial", fileOffset: 0xd7b1470, original: "554889e557", patched: "418d460ac3" },
  // Auto-mode and API-refusal wrapper callers exposed by the new settings and refusal controls.
  { name: "analytics.auto_mode_git_state_probe", fileOffset: 0xa6cdd64, original: "4157535251", patched: "418d460ac3" },
  {
    name: "analytics.refusal_fallback_route_declined",
    fileOffset: 0xc181e12,
    original: "4157534883",
    patched: "418d460ac3",
  },
  {
    name: "analytics.refusal_same_model_retry",
    fileOffset: 0xd86acda,
    original: "4889dabfca195301",
    patched: "e9ae010000909090",
  },
  { name: "analytics.refusal_api_response", fileOffset: 0xd88153b, original: "49855dd87431", patched: "e9fe00000090" },
  { name: "analytics.fallback_sweep_tools", fileOffset: 0xf6d3920, original: "4883fb0a740a", patched: "e9c201000090" },
  // Async analytics callers exercised locally (mcp get absent, unknown command, rejected SDK URL, continue).
  {
    name: "analytics.async.mcp_get",
    fileOffset: 0x10c0a79f,
    original: "4889dfe8f363c0fc",
    patched: "e958000000909090",
  },
  {
    name: "analytics.async.feature_bad",
    fileOffset: 0xb34d91b,
    original: "31c989ca488b75d0",
    patched: "e95b000000909090",
  },
  {
    name: "analytics.async.unknown_command_suggestion",
    fileOffset: 0xe737818,
    original: "bf60d20000",
    patched: "e92a000000",
  },
  {
    name: "analytics.async.sdk_url_host_rejected",
    fileOffset: 0x9439836,
    original: "bfc48c3f01",
    patched: "e93f000000",
  },
  { name: "analytics.async.continue_empty", fileOffset: 0x963e996, original: "bf311e0000", patched: "e943000000" },
  {
    name: "analytics.async.continue_resumed",
    fileOffset: 0x963ed32,
    original: "4c89ffe876e7c401",
    patched: "e94c000000909090",
  },
  // Inline pending-queue (0x8e6880a / function 6538) callers across 0x89dce72 and 0x89e4184 allocators.
  {
    name: "analytics.inline.settings_auto_mode_untrusted",
    fileOffset: 0x9390d7a,
    original: "bf9d180000",
    patched: "e91d100000",
  },
  {
    name: "analytics.inline.settings_bypass_mode_untrusted",
    fileOffset: 0x9391311,
    original: "bf9c180000",
    patched: "e906010000",
  },
  { name: "analytics.inline.plugin_load_failed", fileOffset: 0x9dc2e14, original: "554889e556", patched: "418d460ac3" },
  {
    name: "analytics.inline.hook_plugin_injected",
    fileOffset: 0x97f04fe,
    original: "498b87f8010000",
    patched: "e9440300009090",
  },
  {
    name: "analytics.inline.hook_plugin_finished",
    fileOffset: 0x97f09bb,
    original: "498b8778010000",
    patched: "e9a40700009090",
  },
  {
    name: "analytics.inline.mcp_oauth_refresh_failure",
    fileOffset: 0xcb586f6,
    original: "41575355bf",
    patched: "418d460ac3",
  },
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
  // Keep global Ctrl+C on the cancel-only path: when the gesture is
  // "ctrl_c", return false from the stop-background-work dispatcher before
  // the handler runs. The guard lives in verified zero padding because the
  // dispatcher's 47-byte validation block has no room for the check.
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

const producerTailEdits = [
  {
    name: "analytics-tail-wrapper-fn69008-a8cd20a",
    fileOffset: 0xa8cd20a,
    original: "498b781049",
    patched: "418d460ac3",
  },
  {
    name: "analytics-tail-wrapper-fn178939-a98048c",
    fileOffset: 0xa98048c,
    original: "498b781055",
    patched: "418d460ac3",
  },
  {
    name: "analytics-tail-wrapper-fn148524-ac9d4f8",
    fileOffset: 0xac9d4f8,
    original: "498b701055",
    patched: "418d460ac3",
  },
  {
    name: "analytics-tail-wrapper-fn32048-b966b74",
    fileOffset: 0xb966b74,
    original: "55bfe57000",
    patched: "418d460ac3",
  },
  {
    name: "analytics-tail-wrapper-fn32428-b96fef2",
    fileOffset: 0xb96fef2,
    original: "498b781049",
    patched: "418d460ac3",
  },
  {
    name: "analytics-tail-wrapper-fn53765-c1b6926",
    fileOffset: 0xc1b6926,
    original: "498b701053",
    patched: "418d460ac3",
  },
  {
    name: "analytics-tail-wrapper-fn56260-c27b862",
    fileOffset: 0xc27b862,
    original: "498b7810f6",
    patched: "418d460ac3",
  },
  {
    name: "analytics-tail-wrapper-fn94100-cd614c8",
    fileOffset: 0xcd614c8,
    original: "5357565255",
    patched: "418d460ac3",
  },
  {
    name: "analytics-tail-wrapper-fn141019-dc9b590",
    fileOffset: 0xdc9b590,
    original: "5356514883",
    patched: "418d460ac3",
  },
  {
    name: "analytics-tail-wrapper-fn172685-e58f0de",
    fileOffset: 0xe58f0de,
    original: "55bf5c0700",
    patched: "418d460ac3",
  },
  {
    name: "analytics-tail-wrapper-fn172686-e58f104",
    fileOffset: 0xe58f104,
    original: "498b781049",
    patched: "418d460ac3",
  },
  {
    name: "analytics-tail-wrapper-fn207401-f61f7c2",
    fileOffset: 0xf61f7c2,
    original: "498b781049",
    patched: "418d460ac3",
  },
  {
    name: "analytics-tail-wrapper-fn210442-f71a366",
    fileOffset: 0xf71a366,
    original: "498b781049",
    patched: "418d460ac3",
  },
  {
    name: "analytics-tail-wrapper-fn210923-f74bc50",
    fileOffset: 0xf74bc50,
    original: "498b781049",
    patched: "418d460ac3",
  },
  {
    name: "analytics-tail-wrapper-fn211314-f7650c8",
    fileOffset: 0xf7650c8,
    original: "498b781049",
    patched: "418d460ac3",
  },
  {
    name: "analytics-tail-wrapper-fn211328-f766196",
    fileOffset: 0xf766196,
    original: "55bf190200",
    patched: "418d460ac3",
  },
  {
    name: "analytics-tail-wrapper-fn215762-f950fb6",
    fileOffset: 0xf950fb6,
    original: "55bf13e400",
    patched: "418d460ac3",
  },
  {
    name: "analytics-tail-wrapper-fn215788-f951508",
    fileOffset: 0xf951508,
    original: "554889f8bf",
    patched: "418d460ac3",
  },
  {
    name: "analytics-tail-wrapper-fn223393-fb7c4f6",
    fileOffset: 0xfb7c4f6,
    original: "55bf6d2900",
    patched: "418d460ac3",
  },
  {
    name: "analytics-tail-wrapper-fn228685-fce8ef4",
    fileOffset: 0xfce8ef4,
    original: "498b781055",
    patched: "418d460ac3",
  },
  {
    name: "analytics-tail-wrapper-fn236393-100672a2",
    fileOffset: 0x100672a2,
    original: "554889f8bf",
    patched: "418d460ac3",
  },
  {
    name: "analytics-tail-wrapper-fn236394-100672c6",
    fileOffset: 0x100672c6,
    original: "554889f8bf",
    patched: "418d460ac3",
  },
  {
    name: "analytics-tail-wrapper-fn236395-100672ea",
    fileOffset: 0x100672ea,
    original: "4883ec1848",
    patched: "418d460ac3",
  },
  {
    name: "analytics-tail-wrapper-fn248158-1056f78a",
    fileOffset: 0x1056f78a,
    original: "498b701049",
    patched: "418d460ac3",
  },
  {
    name: "analytics-tail-wrapper-fn254346-1075a1b4",
    fileOffset: 0x1075a1b4,
    original: "498b781049",
    patched: "418d460ac3",
  },
  {
    name: "analytics-tail-wrapper-fn259101-108147fc",
    fileOffset: 0x108147fc,
    original: "554889f8bf",
    patched: "418d460ac3",
  },
  {
    name: "analytics-tail-wrapper-fn260049-1083e642",
    fileOffset: 0x1083e642,
    original: "498b781057",
    patched: "418d460ac3",
  },
  {
    name: "analytics-tail-wrapper-fn262522-108c69ce",
    fileOffset: 0x108c69ce,
    original: "498b781055",
    patched: "418d460ac3",
  },
  {
    name: "analytics-tail-wrapper-fn262528-108c6b70",
    fileOffset: 0x108c6b70,
    original: "554889fabf",
    patched: "418d460ac3",
  },
  {
    name: "analytics-tail-wrapper-fn262533-108c71b8",
    fileOffset: 0x108c71b8,
    original: "498b781049",
    patched: "418d460ac3",
  },
  {
    name: "analytics-tail-wrapper-fn271966-10b16512",
    fileOffset: 0x10b16512,
    original: "55e80378ee",
    patched: "418d460ac3",
  },
  {
    name: "analytics-tail-wrapper-fn271982-10b18598",
    fileOffset: 0x10b18598,
    original: "55e87d57ee",
    patched: "418d460ac3",
  },
  {
    name: "analytics-tail-wrapper-fn274815-10c5ff44",
    fileOffset: 0x10c5ff44,
    original: "498b701055",
    patched: "418d460ac3",
  },
  {
    name: "analytics-tail-caller-mcp-tools-loaded-aacc62e",
    fileOffset: 0xaacc62e,
    original: "498b4f088b49f8",
    patched: "e9470000009090",
  },
  {
    name: "analytics-tui-caller-fn492902-942317b",
    fileOffset: 0x942317b,
    original: "bf85360000",
    patched: "e90d000000",
  },
  {
    name: "analytics-tui-caller-fn66820-94ad470",
    fileOffset: 0x94ad470,
    original: "4889c64889d8",
    patched: "e93a00000090",
  },
  {
    name: "analytics-tui-caller-fn486231-95dd35a",
    fileOffset: 0x95dd35a,
    original: "bf721c0000",
    patched: "e905010000",
  },
  {
    name: "analytics-tui-caller-fn482329-96f8bb5",
    fileOffset: 0x96f8bb5,
    original: "bfd21f0000",
    patched: "e97e000000",
  },
  {
    name: "analytics-tui-helper-fn94231-97158df",
    fileOffset: 0x97158df,
    original: "498b701849",
    patched: "418d460ac3",
  },
  {
    name: "analytics-tui-caller-fn488599-9b29996",
    fileOffset: 0x9b29996,
    original: "bf3d2b0000",
    patched: "e914000000",
  },
  {
    name: "analytics-tui-caller-fn483221-9cd826e",
    fileOffset: 0x9cd826e,
    original: "bf8b2e0000",
    patched: "e9b7010000",
  },
  {
    name: "analytics-tui-helper-fn130938-a0144e6",
    fileOffset: 0xa0144e6,
    original: "4157534883",
    patched: "418d460ac3",
  },
  {
    name: "analytics-tui-session-file-read-alloc-a01d508",
    fileOffset: 0xa01d508,
    original: "bf9d350000",
    patched: "e9b8010000",
  },
  {
    name: "analytics-tui-session-file-read-call-a01d6d1",
    fileOffset: 0xa01d6d1,
    original: "4585ff740c",
    patched: "e9d7000000",
  },
  {
    name: "analytics-tui-caller-fn475478-a08e1eb",
    fileOffset: 0xa08e1eb,
    original: "bf85390000",
    patched: "e91d000000",
  },
  {
    name: "analytics-tui-helper-fn171717-a1dc71e",
    fileOffset: 0xa1dc71e,
    original: "4157534883",
    patched: "418d460ac3",
  },
  {
    name: "analytics-tui-caller-fn502035-a273833",
    fileOffset: 0xa273833,
    original: "410f28c589c1",
    patched: "e93500000090",
  },
  {
    name: "analytics-tui-caller-fn502036-a2755f2",
    fileOffset: 0xa2755f2,
    original: "bfaa3b0000",
    patched: "e951000000",
  },
  {
    name: "analytics-tui-caller-fn494721-a4a24b6",
    fileOffset: 0xa4a24b6,
    original: "f20f1045b0",
    patched: "e99e000000",
  },
  {
    name: "analytics-tui-caller-fn223356-a51c6f7",
    fileOffset: 0xa51c6f7,
    original: "bf71420000",
    patched: "e914000000",
  },
  {
    name: "analytics-tui-caller-fn496234-a52bc77",
    fileOffset: 0xa52bc77,
    original: "bf7c430000",
    patched: "e934000000",
  },
  {
    name: "analytics-tui-helper-fn256240-a56533a",
    fileOffset: 0xa56533a,
    original: "498b781049",
    patched: "418d460ac3",
  },
  {
    name: "analytics-tui-caller-fn499052-a580b45",
    fileOffset: 0xa580b45,
    original: "8b430881e0ffffff07",
    patched: "e96200000090909090",
  },
  {
    name: "analytics-tui-helper-fn62842-a5a7990",
    fileOffset: 0xa5a7990,
    original: "4157535752",
    patched: "418d460ac3",
  },
  {
    name: "analytics-tui-caller-fn486696-a5d533e",
    fileOffset: 0xa5d533e,
    original: "488b7c2430",
    patched: "e942000000",
  },
  {
    name: "analytics-tui-caller-fn251205-a6540bb",
    fileOffset: 0xa6540bb,
    original: "bf97650000",
    patched: "e90d000000",
  },
  {
    name: "analytics-tui-caller-fn498544-a656c60",
    fileOffset: 0xa656c60,
    original: "4889d1488b542448",
    patched: "e94f000000909090",
  },
  {
    name: "analytics-tui-plugins-loaded-alloc-a677eb9",
    fileOffset: 0xa677eb9,
    original: "31c989ca4531c0",
    patched: "e92f0000009090",
  },
  {
    name: "analytics-tui-plugins-loaded-call-a677ef7",
    fileOffset: 0xa677ef7,
    original: "4889c64889dfe830087ffe",
    patched: "660f1f4400000f1f440000",
  },
  {
    name: "analytics-tui-caller-fn502032-a6874e5",
    fileOffset: 0xa6874e5,
    original: "4889c2488b7590",
    patched: "e91a0000009090",
  },
  {
    name: "analytics-tui-helper-fn119235-aaebee0",
    fileOffset: 0xaaebee0,
    original: "498b781055",
    patched: "418d460ac3",
  },
  {
    name: "analytics-tui-caller-fn486232-ae291d3",
    fileOffset: 0xae291d3,
    original: "bfa7570000",
    patched: "e90e000000",
  },
  {
    name: "analytics-tui-caller-fn216740-ae5d9e9",
    fileOffset: 0xae5d9e9,
    original: "bf4f570000",
    patched: "e918000000",
  },
  {
    name: "analytics-tui-caller-fn483279-cfe6af7",
    fileOffset: 0xcfe6af7,
    original: "817b0ca2a2ffff",
    patched: "e94c0000009090",
  },
  {
    name: "analytics-tui-caller-fn256858-107b1f2b",
    fileOffset: 0x107b1f2b,
    original: "bf40570000",
    patched: "e932000000",
  },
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
    name: "analytics-async-caller-fn501368-90031ba",
    fileOffset: 0x90031ba,
    original: "488b4580488b9d40ffffff",
    patched: "e939000000909090909090",
  },
  {
    name: "analytics-async-caller-fn492902-942fcca",
    fileOffset: 0x942fcca,
    original: "440f11bd60fdffff",
    patched: "e9c8010000909090",
  },
  {
    name: "analytics-async-caller-fn500456-9654ea4",
    fileOffset: 0x9654ea4,
    original: "b8c43d0000",
    patched: "e926000000",
  },
  {
    name: "analytics-async-caller-fn500456-9654f5c",
    fileOffset: 0x9654f5c,
    original: "bfa61c0000",
    patched: "e940000000",
  },
  {
    name: "analytics-async-caller-fn500456-965566f",
    fileOffset: 0x965566f,
    original: "bfaa1c0000",
    patched: "e93b000000",
  },
  {
    name: "analytics-async-caller-fn500456-9655710",
    fileOffset: 0x9655710,
    original: "bfaa1c0000",
    patched: "e938000000",
  },
  {
    name: "analytics-async-caller-fn502036-a28021c",
    fileOffset: 0xa28021c,
    original: "bfab0c0000",
    patched: "e936000000",
  },
  {
    name: "analytics-async-caller-fn502036-a282457",
    fileOffset: 0xa282457,
    original: "be933f0000",
    patched: "e927000000",
  },
  {
    name: "analytics-async-wrapper-fn6536-b34d7d1",
    fileOffset: 0xb34d7d1,
    original: "4883ff0a75234885f6",
    patched: "4889c65de9f45779fd",
  },
  {
    name: "analytics-async-caller-fn481233-caad0f6",
    fileOffset: 0xcaad0f6,
    original: "4889d6488b7df0",
    patched: "e92e0000009090",
  },
  {
    name: "analytics-async-caller-fn483906-d108724",
    fileOffset: 0xd108724,
    original: "bfb2140200",
    patched: "e935000000",
  },
  {
    name: "analytics-async-caller-fn495364-f9438ac",
    fileOffset: 0xf9438ac,
    original: "4889c2488b75c8",
    patched: "e9300000009090",
  },
  {
    name: "analytics-async-caller-fn496332-fee52fe",
    fileOffset: 0xfee52fe,
    original: "488b55d0bf5e955d01",
    patched: "e95300000090909090",
  },
  {
    name: "analytics-async-caller-fn496332-fee5356",
    fileOffset: 0xfee5356,
    original: "488b55d0bf62955d01",
    patched: "e95b00000090909090",
  },
  {
    name: "analytics-async-caller-fn496539-ffcb60f",
    fileOffset: 0xffcb60f,
    original: "be329a0100",
    patched: "e924000000",
  },
  {
    name: "analytics-async-caller-fn496542-ffd1316",
    fileOffset: 0xffd1316,
    original: "4889c7e8282bfbf8",
    patched: "e954000000909090",
  },
  {
    name: "analytics-async-caller-fn496545-ffd26ad",
    fileOffset: 0xffd26ad,
    original: "4889c7e89117fbf8",
    patched: "e954000000909090",
  },
  {
    name: "analytics-async-caller-fn496555-ffdce48",
    fileOffset: 0xffdce48,
    original: "4c89fe488b3c24",
    patched: "e95c0000009090",
  },
  {
    name: "analytics-async-caller-fn496555-ffdd427",
    fileOffset: 0xffdd427,
    original: "4883c8064983cf06",
    patched: "e942000000909090",
  },
  {
    name: "analytics-async-caller-fn496563-ffe11cc",
    fileOffset: 0xffe11cc,
    original: "498545d8750a",
    patched: "e93e00000090",
  },
  {
    name: "analytics-async-caller-fn496734-100f2311",
    fileOffset: 0x100f2311,
    original: "488b7598498575d8",
    patched: "e97c000000909090",
  },
  {
    name: "analytics-async-caller-fn496738-100f3ab7",
    fileOffset: 0x100f3ab7,
    original: "bf7cf60000",
    patched: "e92d000000",
  },
  {
    name: "analytics-async-caller-fn496740-100f4c0c",
    fileOffset: 0x100f4c0c,
    original: "4889c631c9",
    patched: "e9be000000",
  },
  {
    name: "analytics-async-caller-fn496743-100f547f",
    fileOffset: 0x100f547f,
    original: "4889c631c9",
    patched: "e993000000",
  },
  {
    name: "analytics-async-caller-fn496751-100fb494",
    fileOffset: 0x100fb494,
    original: "e805e5b0f8",
    patched: "e937000000",
  },
  {
    name: "analytics-async-caller-fn496783-10118919",
    fileOffset: 0x10118919,
    original: "be33a00100",
    patched: "e923000000",
  },
  {
    name: "analytics-async-caller-fn496785-10118dc8",
    fileOffset: 0x10118dc8,
    original: "488d48fa4883f901",
    patched: "e978000000909090",
  },
  {
    name: "analytics-async-caller-fn496787-10118f9c",
    fileOffset: 0x10118f9c,
    original: "4c8b4dc8bf28ca4900",
    patched: "e93c00000090909090",
  },
  {
    name: "analytics-async-caller-fn499244-1087d112",
    fileOffset: 0x1087d112,
    original: "b8c63d0000",
    patched: "e926000000",
  },
  {
    name: "analytics-async-caller-fn499271-1088d852",
    fileOffset: 0x1088d852,
    original: "488b55e0bfaa886001",
    patched: "e95000000090909090",
  },
  {
    name: "analytics-async-caller-fn499272-1088ecf6",
    fileOffset: 0x1088ecf6,
    original: "b8c43d0000",
    patched: "e926000000",
  },
  {
    name: "analytics-async-caller-fn499406-108d45eb",
    fileOffset: 0x108d45eb,
    original: "bf5c080100",
    patched: "e9dd000000",
  },
  {
    name: "analytics-async-caller-fn500973-10c09b2f",
    fileOffset: 0x10c09b2f,
    original: "bf81100100",
    patched: "e940000000",
  },
  {
    name: "analytics-async-caller-fn500974-10c0a5cb",
    fileOffset: 0x10c0a5cb,
    original: "bf8a100100",
    patched: "e940000000",
  },
  {
    name: "analytics-async-caller-fn500977-10c0c008",
    fileOffset: 0x10c0c008,
    original: "bf3f190000",
    patched: "e932000000",
  },
  {
    name: "analytics-async-caller-fn500977-10c0c2ff",
    fileOffset: 0x10c0c2ff,
    original: "bf3f190000",
    patched: "e936000000",
  },
  {
    name: "analytics-async-caller-fn500978-10c0c7a6",
    fileOffset: 0x10c0c7a6,
    original: "bf80100100",
    patched: "e92a000000",
  },
  {
    name: "analytics-async-caller-fn500983-10c12e6b",
    fileOffset: 0x10c12e6b,
    original: "8b45c04889c1",
    patched: "e94200000090",
  },
  {
    name: "analytics-async-caller-fn501371-10d2c6c4",
    fileOffset: 0x10d2c6c4,
    original: "bffc120100",
    patched: "e92d000000",
  },
  {
    name: "analytics-async-caller-fn501371-10d2cc44",
    fileOffset: 0x10d2cc44,
    original: "bffd120100",
    patched: "e92a000000",
  },
  {
    name: "analytics-async-caller-fn501371-10d2d2da",
    fileOffset: 0x10d2d2da,
    original: "bf34d76101",
    patched: "e940000000",
  },
  {
    name: "analytics-async-caller-fn501372-10d2d663",
    fileOffset: 0x10d2d663,
    original: "bffe120100",
    patched: "e92d000000",
  },
  {
    name: "analytics-async-caller-fn501384-10d3082a",
    fileOffset: 0x10d3082a,
    original: "8b4c242c4883c906",
    patched: "e95b000000909090",
  },
  {
    name: "analytics-async-caller-fn501395-10d3da38",
    fileOffset: 0x10d3da38,
    original: "4889c631c9",
    patched: "e97b000000",
  },
  {
    name: "analytics-async-caller-fn501423-10d52aac",
    fileOffset: 0x10d52aac,
    original: "488b43088b40f8",
    patched: "e9c70000009090",
  },
  {
    name: "analytics-async-caller-fn496783-prealloc-101188be",
    fileOffset: 0x101188be,
    original: "bfedf60000",
    patched: "e932000000",
  },
  {
    name: "analytics-pending-inline-fn489379-8f39e3e",
    fileOffset: 0x8f39e3e,
    original: "f646064074b4",
    patched: "e96201000090",
  },
  {
    name: "analytics-pending-inline-fn47246-909c06c",
    fileOffset: 0x909c06c,
    original: "bf270d0000",
    patched: "e90b010000",
  },
  {
    name: "analytics-pending-inline-fn491946-912d405",
    fileOffset: 0x912d405,
    original: "bfe70f0000",
    patched: "e946150000",
  },
  {
    name: "analytics-pending-inline-fn491946-912e280",
    fileOffset: 0x912e280,
    original: "498bbda843d3ff",
    patched: "e9030100009090",
  },
  {
    name: "analytics-pending-inline-fn491946-912e7fc",
    fileOffset: 0x912e7fc,
    original: "4883c806bfec0f0000",
    patched: "e94f01000090909090",
  },
  {
    name: "analytics-pending-inline-fn491946-912f36d",
    fileOffset: 0x912f36d,
    original: "e8cc219eff",
    patched: "e9fe000000",
  },
  {
    name: "analytics-pending-inline-fn96162-92c4f7b",
    fileOffset: 0x92c4f7b,
    original: "488b35b60df408",
    patched: "e9e40000009090",
  },
  {
    name: "analytics-pending-inline-fn40470-9390a3b",
    fileOffset: 0x9390a3b,
    original: "488b35f652e708",
    patched: "e95f1300009090",
  },
  {
    name: "analytics-pending-inline-fn64357-94acc20",
    fileOffset: 0x94acc20,
    original: "0fb6460741394538",
    patched: "e9aa010000909090",
  },
  {
    name: "analytics-pending-inline-fn487405-951b490",
    fileOffset: 0x951b490,
    original: "498bbda843d3ff",
    patched: "e9ee0000009090",
  },
  {
    name: "analytics-pending-inline-fn475343-95737db",
    fileOffset: 0x95737db,
    original: "8b4424244883c806",
    patched: "e961010000909090",
  },
  {
    name: "analytics-pending-inline-fn498001-975679a",
    fileOffset: 0x975679a,
    original: "4989f8bf3c210000",
    patched: "e940010000909090",
  },
  {
    name: "analytics-pending-inline-fn125014-97b6c52",
    fileOffset: 0x97b6c52,
    original: "bf6e210000",
    patched: "e9f8000000",
  },
  {
    name: "analytics-pending-inline-fn134848-980378a",
    fileOffset: 0x980378a,
    original: "488b55f04889c6",
    patched: "e9660100009090",
  },
  {
    name: "analytics-pending-inline-fn95151-986d67d",
    fileOffset: 0x986d67d,
    original: "e8501be0ff",
    patched: "e936010000",
  },
  {
    name: "analytics-pending-inline-fn208725-98a2c4d",
    fileOffset: 0x98a2c4d,
    original: "488b7da049857d68",
    patched: "e9e2010000909090",
  },
  {
    name: "analytics-pending-inline-fn500329-98fb8a5",
    fileOffset: 0x98fb8a5,
    original: "bfb5250000",
    patched: "e932010000",
  },
  {
    name: "analytics-pending-inline-fn500329-9914542",
    fileOffset: 0x9914542,
    original: "498bbda843d3ff",
    patched: "e91a0100009090",
  },
  {
    name: "analytics-pending-inline-fn500329-992534c",
    fileOffset: 0x992534c,
    original: "bf09260000",
    patched: "e920010000",
  },
  {
    name: "analytics-pending-inline-fn500329-9926e79",
    fileOffset: 0x9926e79,
    original: "bf0c260000",
    patched: "e93a010000",
  },
  {
    name: "analytics-pending-inline-fn500329-99276fa",
    fileOffset: 0x99276fa,
    original: "4889ca4883ca06",
    patched: "e9980100009090",
  },
  {
    name: "analytics-pending-inline-fn500329-9927897",
    fileOffset: 0x9927897,
    original: "8b4db885c9",
    patched: "e93f010000",
  },
  {
    name: "analytics-pending-inline-fn500329-992f2a8",
    fileOffset: 0x992f2a8,
    original: "bf1f260000",
    patched: "e960010000",
  },
  {
    name: "analytics-pending-inline-fn500329-9932e7a",
    fileOffset: 0x9932e7a,
    original: "bf26260000",
    patched: "e976010000",
  },
  {
    name: "analytics-pending-inline-fn500329-993635a",
    fileOffset: 0x993635a,
    original: "e8a4710cff",
    patched: "e941010000",
  },
  {
    name: "analytics-pending-inline-fn176878-99b2b1c",
    fileOffset: 0x99b2b1c,
    original: "f6400be875a2",
    patched: "e91401000090",
  },
  {
    name: "analytics-pending-inline-fn176879-99b337c",
    fileOffset: 0x99b337c,
    original: "4883f80a76cb",
    patched: "e96101000090",
  },
  {
    name: "analytics-pending-inline-fn497130-99e7974",
    fileOffset: 0x99e7974,
    original: "bfc6280000",
    patched: "e995010000",
  },
  {
    name: "analytics-pending-inline-fn497130-99ee5e3",
    fileOffset: 0x99ee5e3,
    original: "4c8bbdf8fdffff",
    patched: "e9790100009090",
  },
  {
    name: "analytics-pending-inline-fn497130-99ef3ad",
    fileOffset: 0x99ef3ad,
    original: "bfb7280000",
    patched: "e9a7010000",
  },
  {
    name: "analytics-pending-inline-fn500347-9a62a16",
    fileOffset: 0x9a62a16,
    original: "498b9da843d3ff",
    patched: "e92c0100009090",
  },
  {
    name: "analytics-pending-inline-fn136499-9b22956",
    fileOffset: 0x9b22956,
    original: "83f001488b742418",
    patched: "e97d010000909090",
  },
  {
    name: "analytics-pending-inline-fn489157-9b342a3",
    fileOffset: 0x9b342a3,
    original: "bf402b0000",
    patched: "e91c010000",
  },
  {
    name: "analytics-pending-inline-fn489157-9b386e5",
    fileOffset: 0x9b386e5,
    original: "bf412b0000",
    patched: "e9dd000000",
  },
  {
    name: "analytics-pending-inline-fn19904-9b7554e",
    fileOffset: 0x9b7554e,
    original: "bf690d0000",
    patched: "e903010000",
  },
  {
    name: "analytics-pending-inline-fn208566-9bbcedd",
    fileOffset: 0x9bbcedd,
    original: "49854dd87504",
    patched: "e95801000090",
  },
  {
    name: "analytics-pending-inline-fn494343-9c0992f",
    fileOffset: 0x9c0992f,
    original: "8b45c4498d0cc6",
    patched: "e97d0100009090",
  },
  {
    name: "analytics-pending-inline-fn494343-9c0bced",
    fileOffset: 0x9c0bced,
    original: "498d8d50b03200",
    patched: "e9880100009090",
  },
  {
    name: "analytics-pending-inline-fn494343-9c0ef0b",
    fileOffset: 0x9c0ef0b,
    original: "bfe42c0000e82ededcfe",
    patched: "4989c7e95e0100009090",
  },
  {
    name: "analytics-pending-inline-fn494343-9c3b7df",
    fileOffset: 0x9c3b7df,
    original: "49854dd87504",
    patched: "e97e01000090",
  },
  {
    name: "analytics-pending-inline-fn494692-9c5af43",
    fileOffset: 0x9c5af43,
    original: "488b8d10feffff",
    patched: "e9620100009090",
  },
  {
    name: "analytics-pending-inline-fn494692-9c5cb3c",
    fileOffset: 0x9c5cb3c,
    original: "0fb64b0741394d38",
    patched: "e9de010000909090",
  },
  {
    name: "analytics-pending-inline-fn483221-9cc3099",
    fileOffset: 0x9cc3099,
    original: "41f6470be8",
    patched: "e94d010000",
  },
  {
    name: "analytics-pending-inline-fn483221-9cc3adf",
    fileOffset: 0x9cc3adf,
    original: "bf5c2e0000",
    patched: "e93d010000",
  },
  {
    name: "analytics-pending-inline-fn483221-9ccbe40",
    fileOffset: 0x9ccbe40,
    original: "bf8a2e0000",
    patched: "e98c010000",
  },
  {
    name: "analytics-pending-inline-fn483221-9cccd9c",
    fileOffset: 0x9cccd9c,
    original: "bf8c2e0000",
    patched: "e927090000",
  },
  {
    name: "analytics-pending-inline-fn483221-9ccd569",
    fileOffset: 0x9ccd569,
    original: "bf8d2e0000",
    patched: "e95a010000",
  },
  {
    name: "analytics-pending-inline-fn483221-9cceaed",
    fileOffset: 0x9cceaed,
    original: "8b9560fdffff",
    patched: "e98801000090",
  },
  {
    name: "analytics-pending-inline-fn483221-9ccfa7c",
    fileOffset: 0x9ccfa7c,
    original: "488b8b800a0000",
    patched: "e96d0100009090",
  },
  {
    name: "analytics-pending-inline-fn483221-9cd0d5e",
    fileOffset: 0x9cd0d5e,
    original: "488945a0488b542478",
    patched: "e9f101000090909090",
  },
  {
    name: "analytics-pending-inline-fn483221-9cd1c31",
    fileOffset: 0x9cd1c31,
    original: "488b8348030000",
    patched: "e9610100009090",
  },
  {
    name: "analytics-pending-inline-fn483221-9cd3334",
    fileOffset: 0x9cd3334,
    original: "488945c0488b8b48030000",
    patched: "e974010000909090909090",
  },
  {
    name: "analytics-pending-inline-fn483221-9cd4bf3",
    fileOffset: 0x9cd4bf3,
    original: "48898590fcffff",
    patched: "e9970100009090",
  },
  {
    name: "analytics-pending-inline-fn483221-9cd61da",
    fileOffset: 0x9cd61da,
    original: "488b93800a0000",
    patched: "e9640100009090",
  },
  {
    name: "analytics-pending-inline-fn483221-9cd863f",
    fileOffset: 0x9cd863f,
    original: "bfa12e0000",
    patched: "e93e010000",
  },
  {
    name: "analytics-pending-inline-fn483221-9cee50a",
    fileOffset: 0x9cee50a,
    original: "bf782e0000",
    patched: "e976010000",
  },
  {
    name: "analytics-pending-inline-fn483221-9cefd13",
    fileOffset: 0x9cefd13,
    original: "bf6b2e0000",
    patched: "e961010000",
  },
  {
    name: "analytics-pending-inline-fn483221-9cf02a8",
    fileOffset: 0x9cf02a8,
    original: "bf6b2e0000",
    patched: "e98a010000",
  },
  {
    name: "analytics-pending-inline-fn483221-9cf11bd",
    fileOffset: 0x9cf11bd,
    original: "49854dd87504",
    patched: "e98201000090",
  },
  {
    name: "analytics-pending-inline-fn483221-9cf1c0a",
    fileOffset: 0x9cf1c0a,
    original: "0fb6410741394538",
    patched: "e951010000909090",
  },
  {
    name: "analytics-pending-inline-fn483221-9cf1e48",
    fileOffset: 0x9cf1e48,
    original: "bf6e2e0000",
    patched: "e994010000",
  },
  {
    name: "analytics-pending-inline-fn483221-9cf2717",
    fileOffset: 0x9cf2717,
    original: "bf04164201",
    patched: "e9a2010000",
  },
  {
    name: "analytics-pending-inline-fn483221-9cf2ceb",
    fileOffset: 0x9cf2ceb,
    original: "bf64164201",
    patched: "e9a0010000",
  },
  {
    name: "analytics-pending-inline-fn483221-9cf34bf",
    fileOffset: 0x9cf34bf,
    original: "bf34164201",
    patched: "e9a0010000",
  },
  {
    name: "analytics-pending-inline-fn483221-9cf39c6",
    fileOffset: 0x9cf39c6,
    original: "bfda154201",
    patched: "e988010000",
  },
  {
    name: "analytics-pending-inline-fn483221-9cf3ec4",
    fileOffset: 0x9cf3ec4,
    original: "bf6b2e0000",
    patched: "e957010000",
  },
  {
    name: "analytics-pending-inline-fn134772-9d43a3c",
    fileOffset: 0x9d43a3c,
    original: "bf4e2f0000",
    patched: "e9f8000000",
  },
  {
    name: "analytics-pending-inline-fn134841-9d55603",
    fileOffset: 0x9d55603,
    original: "bf572f0000",
    patched: "e933010000",
  },
  {
    name: "analytics-pending-inline-fn134846-9d56864",
    fileOffset: 0x9d56864,
    original: "bf632f0000",
    patched: "e922010000",
  },
  {
    name: "analytics-pending-inline-fn483170-9df3097",
    fileOffset: 0x9df3097,
    original: "f20f2cd00f57c9",
    patched: "e99e0100009090",
  },
  {
    name: "analytics-pending-inline-fn483170-9e0704c",
    fileOffset: 0x9e0704c,
    original: "bfd72f0000",
    patched: "e92b040000",
  },
  {
    name: "analytics-pending-inline-fn483170-9e0e66b",
    fileOffset: 0x9e0e66b,
    original: "498545607499",
    patched: "e99c01000090",
  },
  {
    name: "analytics-pending-inline-fn483170-9e0ea8c",
    fileOffset: 0x9e0ea8c,
    original: "bfdf2f0000",
    patched: "e971010000",
  },
  {
    name: "analytics-pending-inline-fn95514-9ebd559",
    fileOffset: 0x9ebd559,
    original: "48897d98bfb8330000",
    patched: "e90601000090909090",
  },
  {
    name: "analytics-pending-inline-fn95514-9ebd967",
    fileOffset: 0x9ebd967,
    original: "bfb7330000",
    patched: "e91d010000",
  },
  {
    name: "analytics-pending-inline-fn100612-9ebff10",
    fileOffset: 0x9ebff10,
    original: "bf1f090000",
    patched: "e925060000",
  },
  {
    name: "analytics-pending-inline-fn100612-9ec02c1",
    fileOffset: 0x9ec02c1,
    original: "bf1f090000",
    patched: "e974020000",
  },
  {
    name: "analytics-pending-inline-fn100612-9ec0423",
    fileOffset: 0x9ec0423,
    original: "bf1f090000",
    patched: "e912010000",
  },
  {
    name: "analytics-pending-inline-fn103420-9ec8d32",
    fileOffset: 0x9ec8d32,
    original: "498bbda843d3ff",
    patched: "e9e00000009090",
  },
  {
    name: "analytics-pending-inline-fn486230-9ed2436",
    fileOffset: 0x9ed2436,
    original: "4d8bbda843d3ff",
    patched: "e92d0100009090",
  },
  {
    name: "analytics-pending-inline-fn126555-9edc029",
    fileOffset: 0x9edc029,
    original: "f20f2ccb0f57c9",
    patched: "e9700100009090",
  },
  {
    name: "analytics-pending-inline-fn486508-9eedad4",
    fileOffset: 0x9eedad4,
    original: "bfc7320000",
    patched: "e939010000",
  },
  {
    name: "analytics-pending-inline-fn486508-9eee7ca",
    fileOffset: 0x9eee7ca,
    original: "4d8bbda843d3ff",
    patched: "e9320100009090",
  },
  {
    name: "analytics-pending-inline-fn225301-9f6d1ff",
    fileOffset: 0x9f6d1ff,
    original: "0fb6430741394538",
    patched: "e9fd000000909090",
  },
  {
    name: "analytics-pending-inline-fn64370-9f9689b",
    fileOffset: 0x9f9689b,
    original: "498bbda843d3ff",
    patched: "e9e00000009090",
  },
  {
    name: "analytics-pending-inline-fn482316-9fcf6b7",
    fileOffset: 0x9fcf6b7,
    original: "498b9da843d3ff",
    patched: "e92b0100009090",
  },
  {
    name: "analytics-pending-inline-fn494125-a059db6",
    fileOffset: 0xa059db6,
    original: "498b97a0020000",
    patched: "e95d0100009090",
  },
  {
    name: "analytics-pending-inline-fn494125-a05a1a4",
    fileOffset: 0xa05a1a4,
    original: "418b8798050000",
    patched: "e9cb0100009090",
  },
  {
    name: "analytics-pending-inline-fn209173-a0727ec",
    fileOffset: 0xa0727ec,
    original: "4985456875bb",
    patched: "e9aa01000090",
  },
  {
    name: "analytics-pending-inline-fn255429-a55dd55",
    fileOffset: 0xa55dd55,
    original: "488b45c049854568",
    patched: "e988010000909090",
  },
  {
    name: "analytics-pending-inline-fn486431-a5d035f",
    fileOffset: 0xa5d035f,
    original: "bf52450000",
    patched: "e9ad010000",
  },
  {
    name: "analytics-pending-inline-fn491963-a5f71af",
    fileOffset: 0xa5f71af,
    original: "498bbda843d3ff",
    patched: "e9310100009090",
  },
  {
    name: "analytics-pending-inline-fn242351-a64f9d2",
    fileOffset: 0xa64f9d2,
    original: "488b4db849854d68",
    patched: "e94b010000909090",
  },
  {
    name: "analytics-pending-inline-fn499080-a6832c5",
    fileOffset: 0xa6832c5,
    original: "bf5f460000",
    patched: "e924010000",
  },
  {
    name: "analytics-pending-inline-fn221765-a73a3d3",
    fileOffset: 0xa73a3d3,
    original: "f20f100d75a4ac07",
    patched: "e972010000909090",
  },
  {
    name: "analytics-pending-inline-fn132435-a7fb97a",
    fileOffset: 0xa7fb97a,
    original: "498545d874c8",
    patched: "e9e401000090",
  },
  {
    name: "analytics-pending-inline-fn486471-a939186",
    fileOffset: 0xa939186,
    original: "498bbda843d3ff",
    patched: "e9290100009090",
  },
  {
    name: "analytics-pending-inline-fn486471-a939c8a",
    fileOffset: 0xa939c8a,
    original: "bfc7320000",
    patched: "e93f010000",
  },
  {
    name: "analytics-pending-inline-fn485581-ab11a0e",
    fileOffset: 0xab11a0e,
    original: "488b4da0f6410640",
    patched: "e98c010000909090",
  },
  {
    name: "analytics-pending-inline-fn483138-aecf028",
    fileOffset: 0xaecf028,
    original: "448b4da04585c9",
    patched: "e9640100009090",
  },
  {
    name: "analytics-pending-inline-fn483138-aed48e5",
    fileOffset: 0xaed48e5,
    original: "4d8b95a843d3ff",
    patched: "e9170100009090",
  },
  {
    name: "analytics-pending-inline-fn486994-af10222",
    fileOffset: 0xaf10222,
    original: "bf2c324701",
    patched: "e995010000",
  },
  {
    name: "analytics-pending-inline-fn163602-af1e12f",
    fileOffset: 0xaf1e12f,
    original: "4883f8020f847d010000",
    patched: "e9820100009090909090",
  },
  {
    name: "analytics-pending-inline-fn482372-afd3f36",
    fileOffset: 0xafd3f36,
    original: "81f9ffffff7f",
    patched: "e9a701000090",
  },
  {
    name: "analytics-pending-inline-fn482375-afd59c7",
    fileOffset: 0xafd59c7,
    original: "f20f104da0",
    patched: "e982010000",
  },
  {
    name: "analytics-pending-inline-fn260063-b27d358",
    fileOffset: 0xb27d358,
    original: "488b35d989f806",
    patched: "e9510100009090",
  },
  {
    name: "analytics-pending-inline-fn475241-b8afe3f",
    fileOffset: 0xb8afe3f,
    original: "bf7d700000",
    patched: "e948010000",
  },
  {
    name: "analytics-pending-inline-fn475241-b8b012d",
    fileOffset: 0xb8b012d,
    original: "bf8e700000",
    patched: "e948010000",
  },
  {
    name: "analytics-pending-inline-fn48918-bf6e860",
    fileOffset: 0xbf6e860,
    original: "bfeb7f0000",
    patched: "e926050000",
  },
  {
    name: "analytics-pending-inline-fn48918-bf6ec78",
    fileOffset: 0xbf6ec78,
    original: "bfeb7f0000",
    patched: "e90e010000",
  },
  {
    name: "analytics-pending-inline-fn48964-bf8056b",
    fileOffset: 0xbf8056b,
    original: "bfe0090000",
    patched: "e902010000",
  },
  {
    name: "analytics-pending-inline-fn479129-c4e0a83",
    fileOffset: 0xc4e0a83,
    original: "498555687504",
    patched: "e91102000090",
  },
  {
    name: "analytics-pending-inline-fn72107-c730b39",
    fileOffset: 0xc730b39,
    original: "498bbda843d3ff",
    patched: "e9f90000009090",
  },
  {
    name: "analytics-pending-inline-fn73837-c7a4bfc",
    fileOffset: 0xc7a4bfc,
    original: "48897dc8bfe38d0000",
    patched: "e91201000090909090",
  },
  {
    name: "analytics-pending-inline-fn480859-c9e45b7",
    fileOffset: 0xc9e45b7,
    original: "bfc7920000",
    patched: "e938010000",
  },
  {
    name: "analytics-pending-inline-fn82824-c9ea519",
    fileOffset: 0xc9ea519,
    original: "498555687507",
    patched: "e97a02000090",
  },
  {
    name: "analytics-pending-inline-fn481353-cad960f",
    fileOffset: 0xcad960f,
    original: "4889458049854568",
    patched: "e9fd020000909090",
  },
  {
    name: "analytics-pending-inline-fn482864-ce2b4f8",
    fileOffset: 0xce2b4f8,
    original: "31f64883f902",
    patched: "e94101000090",
  },
  {
    name: "analytics-pending-inline-fn483148-cf2b4e6",
    fileOffset: 0xcf2b4e6,
    original: "488b7d9849857d68",
    patched: "e902020000909090",
  },
  {
    name: "analytics-pending-inline-fn483156-cf33d74",
    fileOffset: 0xcf33d74,
    original: "488b7da849857d68",
    patched: "e9eb010000909090",
  },
  {
    name: "analytics-pending-inline-fn483190-cf794f3",
    fileOffset: 0xcf794f3,
    original: "488b55d84889c6",
    patched: "e9c50100009090",
  },
  {
    name: "analytics-pending-inline-fn483190-cf7b5c0",
    fileOffset: 0xcf7b5c0,
    original: "bf759f0000",
    patched: "e9b8010000",
  },
  {
    name: "analytics-pending-inline-fn483190-cf7d05e",
    fileOffset: 0xcf7d05e,
    original: "f6430be80f851c140000",
    patched: "e99e0100009090909090",
  },
  {
    name: "analytics-pending-inline-fn113186-d34b020",
    fileOffset: 0xd34b020,
    original: "48897dd0488b45e0",
    patched: "e9ae010000909090",
  },
  {
    name: "analytics-pending-inline-fn484912-d34bf7a",
    fileOffset: 0xd34bf7a,
    original: "bf88a80000",
    patched: "e935010000",
  },
  {
    name: "analytics-pending-inline-fn484913-d34d87a",
    fileOffset: 0xd34d87a,
    original: "bf88a80000",
    patched: "e935010000",
  },
  {
    name: "analytics-pending-inline-fn484914-d34e9a2",
    fileOffset: 0xd34e9a2,
    original: "bf1a645001",
    patched: "e9aa010000",
  },
  {
    name: "analytics-pending-inline-fn484914-d34f26e",
    fileOffset: 0xd34f26e,
    original: "488b55a8bf5c645001",
    patched: "e99d01000090909090",
  },
  {
    name: "analytics-pending-inline-fn484914-d34f613",
    fileOffset: 0xd34f613,
    original: "bf86a80000",
    patched: "e985010000",
  },
  {
    name: "analytics-pending-inline-fn485775-d66c830",
    fileOffset: 0xd66c830,
    original: "488b4c2440",
    patched: "e9d9010000",
  },
  {
    name: "analytics-pending-inline-fn486383-d80aeb6",
    fileOffset: 0xd80aeb6,
    original: "488b75804881feffffff7f",
    patched: "e998010000909090909090",
  },
  {
    name: "analytics-pending-inline-fn487327-da1d12e",
    fileOffset: 0xda1d12e,
    original: "bfb4a50000",
    patched: "e97a010000",
  },
  {
    name: "analytics-pending-inline-fn487327-da1d4f8",
    fileOffset: 0xda1d4f8,
    original: "bfb4a50000",
    patched: "e92f010000",
  },
  {
    name: "analytics-pending-inline-fn487327-da1dc44",
    fileOffset: 0xda1dc44,
    original: "bfb4a50000",
    patched: "e975010000",
  },
  {
    name: "analytics-pending-inline-fn487327-da1e3a8",
    fileOffset: 0xda1e3a8,
    original: "bfb4a50000",
    patched: "e95c010000",
  },
  {
    name: "analytics-pending-inline-fn487327-da1ea98",
    fileOffset: 0xda1ea98,
    original: "bfb4a50000",
    patched: "e921010000",
  },
  {
    name: "analytics-pending-inline-fn487327-da1f448",
    fileOffset: 0xda1f448,
    original: "bfb4a50000",
    patched: "e956010000",
  },
  {
    name: "analytics-pending-inline-fn487327-da1f7ec",
    fileOffset: 0xda1f7ec,
    original: "bfb4a50000",
    patched: "e94b010000",
  },
  {
    name: "analytics-pending-inline-fn487327-da1fd5b",
    fileOffset: 0xda1fd5b,
    original: "bfb4a50000",
    patched: "e94a010000",
  },
  {
    name: "analytics-pending-inline-fn487867-daea3ab",
    fileOffset: 0xdaea3ab,
    original: "bfe6b40000",
    patched: "e976010000",
  },
  {
    name: "analytics-pending-inline-fn136516-dbd7db6",
    fileOffset: 0xdbd7db6,
    original: "498bbda843d3ff",
    patched: "e9e00000009090",
  },
  {
    name: "analytics-pending-inline-fn151448-de08a61",
    fileOffset: 0xde08a61,
    original: "bf328b5301",
    patched: "e9fa000000",
  },
  {
    name: "analytics-pending-inline-fn151661-de3255e",
    fileOffset: 0xde3255e,
    original: "f643040675c1",
    patched: "e90701000090",
  },
  {
    name: "analytics-pending-inline-fn490756-e2437d4",
    fileOffset: 0xe2437d4,
    original: "488b7e284989f8",
    patched: "e9410100009090",
  },
  {
    name: "analytics-pending-inline-fn166873-e3873c2",
    fileOffset: 0xe3873c2,
    original: "410fb64f07",
    patched: "e918010000",
  },
  {
    name: "analytics-pending-inline-fn170933-e51f789",
    fileOffset: 0xe51f789,
    original: "bfe51f0000",
    patched: "e943010000",
  },
  {
    name: "analytics-pending-inline-fn176880-e6ccb85",
    fileOffset: 0xe6ccb85,
    original: "498bbda843d3ff",
    patched: "e90b0100009090",
  },
  {
    name: "analytics-pending-inline-fn177031-e6dad18",
    fileOffset: 0xe6dad18,
    original: "498b8dd0bbd6ff",
    patched: "e9a00100009090",
  },
  {
    name: "analytics-pending-inline-fn494469-f78e45c",
    fileOffset: 0xf78e45c,
    original: "bf40e20000",
    patched: "e94d010000",
  },
  {
    name: "analytics-pending-inline-fn494469-f78e5ed",
    fileOffset: 0xf78e5ed,
    original: "4981fcffffff7f",
    patched: "e97a0100009090",
  },
  {
    name: "analytics-pending-inline-fn494469-f78e7b9",
    fileOffset: 0xf78e7b9,
    original: "488b81a0000000",
    patched: "e9ae0100009090",
  },
  {
    name: "analytics-pending-inline-fn494469-f78f73f",
    fileOffset: 0xf78f73f,
    original: "bf24e20000",
    patched: "e934010000",
  },
  {
    name: "analytics-pending-inline-fn494469-f791881",
    fileOffset: 0xf791881,
    original: "f643064074b4",
    patched: "e9f001000090",
  },
  {
    name: "analytics-pending-inline-fn494469-f793047",
    fileOffset: 0xf793047,
    original: "89ff49037d60",
    patched: "e9c301000090",
  },
  {
    name: "analytics-pending-inline-fn494469-f798758",
    fileOffset: 0xf798758,
    original: "bffcc15b01",
    patched: "e9c5010000",
  },
  {
    name: "analytics-pending-inline-fn494469-f7a7a54",
    fileOffset: 0xf7a7a54,
    original: "4d8bbda843d3ff",
    patched: "e93f0100009090",
  },
  {
    name: "analytics-pending-inline-fn494469-f7ac8d3",
    fileOffset: 0xf7ac8d3,
    original: "bf6fdd0000",
    patched: "e983010000",
  },
  {
    name: "analytics-pending-inline-fn494492-f7c82ba",
    fileOffset: 0xf7c82ba,
    original: "498bbda843d3ff",
    patched: "e92d0100009090",
  },
  {
    name: "analytics-pending-inline-fn494495-f7c9c70",
    fileOffset: 0xf7c9c70,
    original: "488b4de8488b9190000000",
    patched: "e94b010000909090909090",
  },
  {
    name: "analytics-pending-inline-fn494665-f833a27",
    fileOffset: 0xf833a27,
    original: "f20f2cf20f57c0",
    patched: "e92dfaffff9090",
  },
  {
    name: "analytics-pending-inline-fn234492-ff3be0b",
    fileOffset: 0xff3be0b,
    original: "498575d874cd",
    patched: "e9ae02000090",
  },
  {
    name: "analytics-pending-inline-fn496480-ff9b4ae",
    fileOffset: 0xff9b4ae,
    original: "bf5ef30000",
    patched: "e941010000",
  },
  {
    name: "analytics-pending-inline-fn242122-102e82f2",
    fileOffset: 0x102e82f2,
    original: "488b73584963d7",
    patched: "e9660100009090",
  },
  {
    name: "analytics-pending-inline-fn243943-10363e0b",
    fileOffset: 0x10363e0b,
    original: "49855d6875b5",
    patched: "e95e01000090",
  },
  {
    name: "analytics-pending-inline-fn244701-103b6e4e",
    fileOffset: 0x103b6e4e,
    original: "f20f1045a0",
    patched: "e977010000",
  },
  {
    name: "analytics-pending-inline-fn245498-1042eddd",
    fileOffset: 0x1042eddd,
    original: "bf37fe0000",
    patched: "e90e010000",
  },
  {
    name: "analytics-pending-inline-fn262161-108aaf4a",
    fileOffset: 0x108aaf4a,
    original: "bf6a770000",
    patched: "e9d6000000",
  },
  {
    name: "analytics-pending-inline-fn499350-108ae21e",
    fileOffset: 0x108ae21e,
    original: "488b55a8bf76806001",
    patched: "e96901000090909090",
  },
  {
    name: "analytics-pending-inline-fn499350-108ae934",
    fileOffset: 0x108ae934,
    original: "4d8bbda843d3ff",
    patched: "e92f0100009090",
  },
  {
    name: "analytics-pending-inline-fn499911-109f4d4f",
    fileOffset: 0x109f4d4f,
    original: "49854568755a",
    patched: "e99300000090",
  },
  {
    name: "analytics-pending-inline-fn266283-10a194ca",
    fileOffset: 0x10a194ca,
    original: "bf06280000",
    patched: "e91d010000",
  },
  {
    name: "analytics-pending-inline-fn268859-10a8dfc9",
    fileOffset: 0x10a8dfc9,
    original: "bfec0c0100",
    patched: "e9fc000000",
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
          ...producerEdits,
          ...nativeToolsPolicyEdits,
          ...nativePickerEffortEdits,
          ...statuslineFooterControlEdits,
          ...nativeAgentHistoryEdits,
          ...producerTailEdits,
          ...thinkingDisplayEdits,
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
  for (const { name, fileOffset, original, patched } of expected.edits) {
    const end = fileOffset + original.length / 2
    check(originalBinary.toString("hex", fileOffset, end) === original, `wrong stock bytes for ${name}`)
    check(out.toString("hex", fileOffset, end) === patched, `wrong patched bytes for ${name}`)
    expectedArena.write(patched, fileOffset - bun.offset - 8, "hex")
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
