# ADR-0014 Architecture Review for Native AOT Binaries (2.1.347)

## Recommendation and maintainer decision

**Adopt a Two-Tier AOT Privacy Architecture via an explicit maintainer amendment to [ADR-0014](../decisions/0014-enforce-privacy-outside-functional-mods.md), paired with structural host choke points (~40–70 seam-anchored edits) instead of per-call-site binary rewriting.**
Keep `releaseEligible: false` until the maintainer explicitly decides between the two viable paths below under [ADR-0007](../decisions/0007-limit-agent-authority-to-proposals.md).

Full 100%-coverage static CFG, backward-slice, SESE, and liveness analysis of all **3,580** direct `E8 -> 0x8e68732` analytics wrapper sites in the pinned Linux x64 2.1.347 ELF (`tools/debug/aot-analytics-audit.ts`) establishes three structural facts:

1. **No universal pre-construction choke point exists in the AOT binary.**
   All 436 discovered JS object allocators, 133 string literal resolvers, and property-mutation stubs are generic JS runtime primitives where analytics accounts for 0.41%–10.98% of global callers.
   No application-level shared event builder exists (the top non-stub function called within 256 bytes before `0x8e68732` precedes only 7.2% of sites and is 96.8% non-analytics).
2. **Automated binary SESE rewriting cannot satisfy literal ADR-0014 and hits a 35.7% irreducible tail.**
   Of the **3,421** remaining unpatched sites across **2,163** native bodies, only **318 (9.3%)** are provably free of pre-allocation attribute computation (52 strict pure analytics bodies + 266 constant/empty-payload SESE sites).
   Strict single-block/multi-block SESE from object allocation to call covers **1,180 (34.5%)**, of which **798 of 862 (92.6%)** non-constant sites still read pre-allocation dead inputs computed before the allocator call.
   Even relaxing `HasHandlers` (1,781 sites) and `GetById` getters (179 sites) reaches only **2,199 (64.3%)**, leaving **1,222 sites (35.7%)** with caller/helper arguments, interleaved business heap writes, impure calls, non-SESE control flow, or live-out register/stack hazards.
3. **All sensitive and observable telemetry surfaces outside `0x8e68732` are small and structurally tractable.**
   OTel event recording (`0x9586390`/`0x95863ba`: 53 sites, already 100% patched pre-construction), OTel metrics/spans (`claude_code.*`: 16 literals across 9 bodies), local profilers (`CLAUDE_CODE_PERFETTO_TRACE`, `CLAUDE_CODE_FRAME_TIMING_LOG`, startup/query profilers: 1–3 bodies), outbound `traceparent`/`tracestate` helpers (7 bodies), and exporters/queues/spools each sit behind small, stable seams.
   Only the ephemeral in-memory `{ ... }` objects passed to direct `E8 -> 0x8e68732` (`tengu_*`) callers explode to O(3,500) un-chokepointable sites.

**The sole maintainer must decide between two mutually exclusive policies:**

- **Decision A (Recommended — Amend ADR-0014 for AOT binaries):**
  Keep strict pre-construction blocking for all sensitive, user-content, profiling, OTel metric/span, error, trace-propagation, and storage/export producers (Tier 1), and accept unconditional zero-effect sink/queue/dispatch isolation (`0x8e68732`, `0x8f5cde2`, `0x8e6880a`, OTel processors, preload) for high-cardinality anonymous `tengu_*` analytics callers (Tier 2), explicitly surrendering elimination of transient garbage-collected `{ ... }` arguments in those callers.
- **Decision B (Preserve literal ADR-0014 everywhere):**
  Acknowledge that upstream compiled `BUNAOT01` binaries cannot sustainably satisfy literal "no caller-side argument construction anywhere" under a solo-maintainer model; keep `releaseEligible: false` indefinitely on 2.1.347+ AOT targets and stay on JS-bundle targets (2.1.337) unless an uncompiled JS bundle or compiler-IR build becomes available.

## Empirical measurements on the 2.1.347 ELF

Reproduce every number below on the pinned stock ELF (`staging/2.1.347/platform-merge/linux-x64/claude`, SHA-256 `4e4eea994ca6eb684ac161b897e1871aa286d900b57cd7a0a813c96cdc394fb9`) in ~6 seconds without executing target code:

```sh
bun tools/debug/aot-analytics-audit.ts
```

The tool parses the `BUNAOT01` image via [image.ts](../../tools/debug/aot/image.ts), parses all 512 `aotEdits` in [aot-linux.ts](../../tools/patch/aot-linux.ts), disassembles all 2,271 owning bodies (9.61 MiB) in a single GNU `objdump` pass, builds exact per-body basic-block CFGs, and runs bitset-backed backward GPR and stack-slot liveness plus single-block/multi-block SESE verification.

### Current edit budget vs remaining call sites

Of the 512 current `aotEdits` in [aot-linux.ts](../../tools/patch/aot-linux.ts), **464 (90.6%)** are privacy/telemetry edits (`142` in `producerEdits` excluding the two Ctrl+C interrupt guard edits, plus `322` in `producerTailEdits`), compared to 2 header edits and 46 native feature edits.
Those 464 edits directly bypass **159 of 3,580 (4.4%)** `E8 -> 0x8e68732` sites (43 via body-entry `return undefined`, 116 via forward jump intervals) alongside all 33 `E9` tail-call wrappers, 179 inline `6538` pending-queue sites, 54 async `8f5cde2` sites, 53 OTel recorder sites, and three trace-header helpers.
**3,421 direct `E8 -> 0x8e68732` sites (95.6%) across 2,163 distinct native bodies remain unpatched.**

### Structural classification of the 3,421 unpatched sites

| Category | Unpatched sites | Share | Automatable? | Why / residual risk |
| --- | ---: | ---: | --- | --- |
| `pure_body_entry_return` | 52 | 1.5% | Yes (5-byte entry return) | Entire body builds/emits analytics and returns `undefined`; zero business side effects. |
| `auto_constant_or_empty_sese` | 266 | 7.8% | Yes (safe SESE jump) | Allocates `{}` or constant-only payload in one block; zero pre-alloc inputs, zero hazards. |
| `auto_single_block_sese_with_inputs` | 856 | 25.0% | Partial (alloc-to-call only) | Clean single-block SESE from `allocStart` to `callEnd`, but **798/862 (92.6%)** read dead pre-alloc inputs. |
| `auto_multi_block_sese` | 6 | 0.2% | Partial (alloc-to-call only) | Multi-block SESE hammock; same pre-alloc input limitation. |
| `blocked_by_handlers_only` | 1,019 | 29.8% | Only after handler decoding | Body sets `HasHandlers` (`bits & 2`); undecoded catch targets make skipping unsafe without decoding `SideTables` handler PCs. |
| `complex_external_or_param_arg` | 646 | 18.9% | No | `%rsi` originates from a caller parameter, helper function, closure capture, or cross-branch merge (includes inlined `6553`/`6556`/`6557` patterns). |
| `complex_interleaved_or_impure` | 223 | 6.5% | No | Impure user calls (`334` total sites) or non-local heap/global writes (`58` total sites) inside `[allocStart, callEnd)` (e.g. HTTP MCP `0x9707242`). |
| `complex_non_sese_cfg` | 185 | 5.4% | No | External branch lands inside construction (`83` `non_sese_entry`), interior branch exits early (`80` `non_sese_exit`), or body uses indirect jump tables (`99`). |
| `complex_liveout_hazard` | 168 | 4.9% | No (requires state repair) | Callee-saved register (`205` total) or stack slot (`81` total) written during construction is live after `call 0x8e68732` (causes crashes without zeroing/restores). |
| **Total unpatched** | **3,421** | **100.0%** | **9.3% complete / 34.5% strict / 64.3% relaxed** | **1,222 sites (35.7%) defeat even relaxed SESE; 1,502 of 2,199 relaxed sites still compute dead pre-alloc inputs.** |

Summary totals across the 3,421 unpatched sites (and 3,580 total sites):

- **Strict auto-safe (zero hazards):** `1,180 / 3,421` (**34.5%**), of which only **318 (9.3%)** are provably free of pre-allocation attribute computation (`52` pure bodies + `266` constant/empty SESE) and **798** have dead pre-allocation inputs (`64` read only live-out business values).
- **Relaxed auto-safe (ignoring `HasHandlers` and `GetById` getters):** `2,199 / 3,421` (**64.3%**), of which **596 (17.4%)** are pre-collection-free and **1,502 (43.9%)** have dead pre-allocation inputs.
- **Irreducible complex tail:** `1,222 / 3,421` (**35.7%**).
- **Argument origin breakdown (unpatched):** `2,392` same-block allocation (69.9%), `381` multi-block allocation (11.1%), `648` helper/parameter/merge (18.9%), `0` bare `undefined` (even empty-metadata callers allocate `{}` via `0x89dce72`).
- **Inlined feature-flag helpers (`6553`, `6556`, `6557`):** `333` unpatched sites (`339` total across the binary; their three out-of-line bodies already neutralize 8,940 direct callers).
- **Statically resolvable event literals:** `2,900 / 3,421` (84.8%) resolve to an explicit string ID before `0x8e68732`.

### Calibration against the 159 hand-patched sites: the pre-allocation wall

Running the exact same classifier on the **159 already-patched** `E8 -> 0x8e68732` sites provides an empirical soundness check:

1. **Zero false positives on crash-prone state-repair sites:**
   All 21 patched sites classified as `strictAutoSafe` have **0** special hand-written fixes (`calibrationWithSpecialHandFix: []`).
   Every tricky hand-patched site that needed stack-slot zeroing (`0x912fe90` HeapHelper fault, `0x9f1c057`, `0xa8ff1f1`), register restoration (`0xab451bd`), or split jumps (`0x9422fb7`, `0x9598401`, `0xa01d508`) was caught and rejected by the liveness/CFG rules.
2. **Pre-allocation attribute collection defeats alloc-to-call SESE on nearly half of jump-patched sites:**
   Among the 19 jump-patched calibration sites classified as `strictAutoSafe`, **9 (47.4%)** required human edits starting **earlier** than `allocStart`, and **16 of 21 (76.2%)** had dead pre-allocation inputs.
   Two concrete examples from the pinned binary illustrate why:
   - **`tengu_refusal_api_response` (`fn#128190`, call `0xd881639`):**
     Object allocation begins at `0xd881609` (`mov $0xbd7d, %edi; call 0x89e5155`).
     However, `0xd88153b..0xd881608` (205 bytes earlier) executes four helper calls (`0x8a8f489`, `0x8f83e46`, `0xc176926`, `0xc174928`, `0xc174c86`) and six conditional branches solely to compute five telemetry attributes into stack slots `[rbp-0x3c]`, `[rbp-0x48]`, `[rbp-0x50]`, `[rbp-0x40]`.
     Because JavaScript evaluates object-literal property expressions *before* allocating the `JSFinalObject`, jumping only at `allocStart` (`0xd881609`) leaves all five attribute computations executing.
   - **`tengu_session_start` (`fn#178968`, call `0x9753359`):**
     Allocation starts at `0x9753318` (`mov $0x20e1, %edi; call 0x89e6029`), but `0x97532fc..0x9753317` calls `0x8f83e46` and reads five fields beforehand specifically for the telemetry object.

Walking backward past `allocStart` to eliminate pre-allocation attribute collection is **not safely automatable on compiled AOT machine code**: distinguishing a telemetry-only helper call (like `0xc174928` or `0x8f83e46`) from a side-effecting business call requires inter-procedural purity proofs and domain semantics unavailable in an obfuscated `BUNAOT01` image.

### Disproof of a universal pre-construction choke point

Testing every candidate runtime and application seam disproves the existence of a shared pre-construction choke point:

#### 1. Shared runtime stubs (allocators, resolvers, property helpers)

All 436 bump-pointer `JSFinalObject` allocators and 133 string resolvers discovered in `[0x89d2000, 0x8c540e4)` are generic JS primitives overwhelmingly used by business code:

| Shared stub | Role | Near analytics sites (of 3,580) | Global calls | Analytics share of global calls |
| --- | --- | ---: | ---: | ---: |
| `0x89f95af` | String literal resolver (`%rdi`) | 3,084 (86.1%) | 66,111 | 4.66% |
| `0x8a7eb8f` | `GetById` property lookup | 1,134 (31.7%) | 276,786 | 0.41% |
| `0x89e3210` | `JSFinalObject` allocator (0x20B) | 958 (26.8%) | 8,725 | 10.98% |
| `0x89e4184` | `JSFinalObject` allocator (0x30B) | 909 (25.4%) | 17,836 | 5.10% |
| `0x89fdb0e` | `ToBoolean` | 719 (20.1%) | 121,967 | 0.59% |
| `0x89f948e` | String literal resolver (`%rax`) | 568 (15.9%) | 48,819 | 1.16% |
| `0x8aa2026` | Object property define/put | 477 (13.3%) | 26,001 | 1.83% |
| `0x8ab6ed2` | Object shallow copy / alloc | 360 (10.1%) | 15,924 | 2.26% |

#### 2. Shape-ID filtering inside allocators

Across all locally allocated analytics metadata objects, **2,007** distinct `allocationForm` shape IDs appear: **1,828 (91.1%)** are unique to analytics call sites while **179 (8.9%)** are shared with non-analytics objects (such as empty `{}` or common `{ error }` shapes).
Even for the 1,828 unique shape IDs, hooking the allocator cannot satisfy ADR-0014:

- The caller immediately dereferences the returned pointer to write inline fields (`mov %rcx, 0x18(%rsi)`); returning `undefined`/`null` crashes the process, while returning a dummy object still runs all field computations, spreads, and writes (plus introduces GC write-barrier and aliasing hazards if a singleton is mutated).
- Attribute computation happens *before* the allocator call (`0xd88153b..0xd881608`).
- It misses all **648** unpatched `helper_or_param` sites and **179** shared-shape sites.

#### 3. String literal resolver hooks (`tengu_*`)

In Bun AOT codegen, `call 0x89f95af` for the event name almost always runs *after* the metadata object has already been allocated and populated (immediately before `call 0x8e68732`), and a string resolver cannot redirect caller control flow around construction.

#### 4. Application-level shared helpers

| Non-stub callee (within 256B before `0x8e68732`) | FunctionID | Near analytics sites | Global calls | Analytics share |
| --- | ---: | ---: | ---: | ---: |
| `0x8e642a8` | 4181 | 257 (7.2%) | 7,934 | 3.2% |
| `0x8f83e46` | 19808 | 199 (5.6%) | 441 | 45.1% |
| `0x8e65e40` | 4258 | 159 (4.4%) | 5,513 | 2.9% |
| `0x8e5efba` | 4099 | 141 (3.9%) | 3,409 | 4.1% |
| `0x92827e8` | 28182 | 76 (2.1%) | 178 | 42.7% |
| `0x916ec48` | 28880 | 73 (2.0%) | 143 | 51.0% |

No shared pre-construction event-builder helper exists.
The only real choke points in the application are **post-argument dispatch/queue boundaries** (`0x8e68732`, `0x8f5cde2`, `0x8e6880a`, `0x9586390`/`0x95863ba`, `0x8efba84`, `0x8fa9814`) and the three already-patched feature-flag helpers (`6553`, `6556`, `6557`).

#### 5. JS preload and runtime-flag hooks

`runtime/aot/anti-trace.js` freezes `DISABLE_TELEMETRY=1`, `OTEL_SDK_DISABLED=true`, `CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC=1`, and `DISABLE_ERROR_REPORTING=1`, but compiled `E8 -> 0x8e68732` callers invoke the wrapper unconditionally without testing those env vars before constructing `{ ... }`.
(Also note a concrete preload gap found during this audit: `CLAUDE_CODE_FRAME_TIMING_LOG` and `CLAUDE_CODE_FRAME_TIMING_SAMPLE_EVERY` exist in the binary but are absent from `protectedKey` in [anti-trace.js](../../runtime/aot/anti-trace.js#L16).)
Built-ins are read-only in compiled Bun AOT, direct `E8` calls bypass JS module bindings, and `BUNAOT01` ships precompiled machine code with `IsObfuscated=1` and `omitsFunctionSource=1` (no JS source text to AST-patch).

### Disproof of static dead-code elimination

Across all **2,271** bodies owning `E8 -> 0x8e68732` sites:

- **1,554** bodies have direct `E8`/`E9` callers only.
- **478** bodies appear in `ClosureWords` (indirect/closure dispatch) only.
- **39** bodies have both direct callers and `ClosureWords`.
- Only **200** bodies (**320** calls, **8.9%**) have zero direct `E8`/`E9` callers, zero `ClosureWords`, and zero `MethodTable` entries (`InnerEntries` is empty).

Crucially, **even those 200 zero-direct-ref bodies are not dead code**: **125** are high-ID async state-machine bodies (`FunctionID >= 473000`), **52** have RIP-relative code references, and the set includes **proven-live hot bodies** such as `fn#474921` (`0x8ede54e`, `managed_settings_os_read`, runs on every startup) and `fn#489140` (`0x9331570`, `tengu_bash_tool_command_executed`, runs on every SDK Bash tool call).
Static reachability cannot retire a meaningful fraction of the 3,421 sites.

### Asymmetry across ADR-0014 telemetry surfaces

Measuring the remaining non-`0x8e68732` telemetry surfaces in the same 2.1.347 ELF exposes a sharp architectural split:

| Telemetry surface | Scale in 2.1.347 binary | Current status | Structural choke point available? |
| --- | --- | --- | --- |
| OTel event recorder (`0x9586390`/`0x95863ba`: prompts, responses, raw bodies, tools, auth) | 53 external sites | 100% patched pre-construction (some lack live witnesses) | Yes — small finite caller set + recorder entry + `beta_tracing_gate` |
| OTel metrics & spans (`claude_code.*`) | 16 distinct metric/span literals across 9 bodies | Open | Yes — 9 producer bodies + `MeterProvider`/`TracerProvider` constructors |
| Local profilers (`PERFETTO_TRACE`, `FRAME_TIMING_LOG`, `PROFILE_STARTUP`, `PROFILE_QUERY`) | 1–3 bodies + `8cc8f8f`/`8cc8faa` gates | Partially closed (`8cc8f8f`/`8cc8faa`); `FRAME_TIMING_*` missing from preload | Yes — env preload + 1–3 initializer/gate edits |
| Outbound trace propagation (`traceparent`, `tracestate`, `baggage`) | 10 literal refs across 7 bodies | 3 helpers patched (`9fe2e4c`, `971025b`, `b62e492`) | Yes — 7 bodies + preload env strip |
| Exporters, console, Prometheus, error reporting, 1P spool/retry (`1p_failed_events.`) | ~20–30 bodies (`OTEL_*_EXPORTER`, `OTEL_EXPORTER_PROMETHEUS_HOST`, `DISABLE_ERROR_REPORTING`, `1p_failed_events.`) | Partially closed (OTLP + `8efba84`/`8fa9814` + `bc14fe2`) | Yes — exporter/reader/spool constructors & writers |
| Inline pending queue (`6538` -> `0x8e6880a`), async (`0x8f5cde2`), `E9` tail wrappers | 179 inline + 54 async + 33 tail-call | 100% patched (most lack positive witnesses) | Yes — `0x8e6880a` and `0x8f5cde2` are single sink/queue choke points |
| **Direct 1P analytics callers (`E8 -> 0x8e68732`, `tengu_*`)** | **3,580 sites across 2,271 bodies (3,421 unpatched)** | **4.4% caller-patched; `0x8e68732` itself returns `undefined`** | **No pre-construction choke point; single zero-effect sink choke point at `0x8e68732`** |

## Candidate architecture comparison

| Option | Satisfies literal ADR-0014? | Coverage of 3,421 sites | Crash / regression risk | Bump cost per upstream AOT release | Sole-maintainer feasibility | Verdict |
| --- | --- | --- | --- | --- | --- | --- |
| **A. Automated binary SESE rewriter** (bulk pre-construction skip generation) | **No** — only 9.3% pre-collection-free; 92.6% of non-constant strict SESE still run pre-alloc computations; 35.7% irreducible tail | 34.5% strict / 64.3% relaxed (0% on 1,222 complex sites) | **High** — unexercised sites lack live witnesses; undecoded handlers (`1,781` sites) and subtle register/stack liveness bugs crash TUI/CLI | **Very High** — regenerating & verifying 1,200–2,200+ raw binary jumps every bump | Unviable | **Reject** as primary architecture (only safe as optional hygiene for 52 pure bodies + 266 constant/empty sites) |
| **B. Universal pre-construction runtime choke point** (allocator / shape / string / engine hook) | **No** — disproved in binary | 0% safe pre-construction | **Critical** — allocator hooks break 89%–99.6% non-analytics callers or segfault on caller field stores | N/A | Impossible on `BUNAOT01` | **Reject** (disproved) |
| **C. Revised Two-Tier AOT Privacy Contract + Structural Choke Points** (proposed ADR-0014 amendment) | **Amends ADR-0014** explicitly for AOT (Tier 1 strict pre-construction; Tier 2 zero-effect sink/queue/export isolation) | **100%** zero-effect isolation for all 3,580 sites via `0x8e68732` + `0x8f5cde2` + `0x8e6880a`; 100% pre-construction for Tier 1 | **Low** — ~40–70 seam-anchored edits, each small, auditable, and coverable by paired live controls | **Low–Medium** — ~40–70 seams rediscoverable via `aot-image` + `aot-seams` on every bump | **Viable** for sole maintainer + CI | **Recommend** (pending maintainer sign-off) |
| **D. Static reachability / dead-code elimination pipeline** | **No** | <= 0–8.9% (and zero-ref set includes live async bodies) | **High** — unsound on async/closure dispatch | High | Unviable | **Reject** (disproved) |
| **E. Keep literal ADR-0014 unchanged; block AOT releases indefinitely** | **Yes** (by never shipping AOT) | N/A — stay on JS bundle (2.1.337) | Zero on AOT (no AOT release) | Zero on AOT; blocks upgrading past JS-bundled releases | Viable only while JS bundles exist | **Fallback** if maintainer rejects Decision A |

## Recommended architecture: Two-Tier AOT Privacy Contract

This proposal does **not** silently relax [ADR-0014](../decisions/0014-enforce-privacy-outside-functional-mods.md).
Under [ADR-0007](../decisions/0007-limit-agent-authority-to-proposals.md), only the maintainer may amend an ADR or accept a surrendered invariant.

### Tier 1 — Strict pre-construction blocking (sensitive and low-cardinality producers)

Retain unconditional pre-construction blocking (zero attribute collection, zero payload construction, zero local files/queues/network) for every producer whose inputs include user/model content, credentials, local files, traces, metrics, spans, errors, or profiler data:

1. **Sensitive content & auth OTel producers:**
   Keep pre-construction edits for `user_prompt`, `assistant_response`, `api_request`, `tool_decision`, `tool_result`, `raw_api_bodies`, `beta_tracing_gate`, `system_prompt_and_tools`, `auth_transition`, `api_error`, `api_refusal`, `plugin_loaded`, `plugin_skipped`, `hook_registered`, `hook_execution_*`, `managed_settings_resolved`, `retention_sweep`, `internal_error`, and `account-email-context`.
2. **OTel metrics and spans (`claude_code.*`):**
   Block all 9 producer bodies (16 `claude_code.*` literals) plus `MeterProvider`/`TracerProvider` initialization and `PeriodicExportingMetricReader` / `SpanProcessor` constructors.
3. **Local profilers:**
   Extend [anti-trace.js](../../runtime/aot/anti-trace.js) to block `CLAUDE_CODE_FRAME_TIMING_LOG` and `CLAUDE_CODE_FRAME_TIMING_SAMPLE_EVERY`, keep `8cc8f8f`/`8cc8faa` profiler state gates, and unconditionally disable Perfetto, startup-profile, query-profile, and frame-timing writers in their 1–3 owning bodies.
4. **Outbound trace propagation:**
   Block all 7 bodies handling `traceparent`/`tracestate`/`baggage` injection alongside preload env stripping.
5. **Exporters, console/Prometheus, error reporting, and spools:**
   Unconditionally neutralize OTLP/console/Prometheus exporter constructors, `1p_failed_events.` spool writers/replayers, shutdown flushers, and error-reporting dispatchers.

### Tier 2 — Unconditional zero-effect sink/queue/dispatch isolation (high-cardinality `tengu_*` analytics)

For the 3,580 direct `E8 -> 0x8e68732` callers (plus 33 `E9` tail wrappers, 54 async callers, and 179 inline `6538` pending-queue sites):

- **Enforce at the five structural dispatch/queue choke points:**
  1. `0x8e68732` (`logEvent` sync wrapper): immediate `return undefined` (`418d460ac3`) before pending-record allocation or sink dispatch.
  2. `0x8f5cde2` (`logEventAsync`): immediate completion-token resume before allocation, queue, or sink dispatch.
  3. `0x8e6880a` (`enqueuePendingEvent`): immediate `return undefined` (`418d460ac3`) so no inline `6538` site can ever push to the pending queue (retiring the need to maintain 179 brittle per-site inline skips as a correctness gate).
  4. `0x8efba84` / `0x8fa9814` (OTel `BatchLogRecordProcessor` constructor & enqueue) and `0x9586390`/`0x95863ba` (OTel recorder wrapper & body).
  5. `runtime/aot/anti-trace.js` host preload (enforced unconditionally on every entrypoint and host-owned worker).
- **Retire brittle per-caller `tengu_*` jump edits:**
  Under Decision A, ~300–380 of the current 464 version-pinned caller-skip edits in [aot-linux.ts](../../tools/patch/aot-linux.ts) (specifically the per-caller `tengu_*` jump skips, the 172 un-witnessed inline `6538` skips, the 44 un-witnessed async skips, and the 33 tail-call wrapper edits) become unnecessary for privacy correctness and can be retired in favor of the structural choke points, reducing the privacy patch surface by **~80%** (from 464 to ~50–70 edits) while *increasing* runtime safety by eliminating un-witnessed binary jumps!
- **Explicitly surrendered invariant (for ADR-0014 amendment):**
  - *Upheld:* Zero telemetry events, metrics, spans, profiles, or trace headers leave the process, enter any pending/batch queue, write to disk/stdout/stderr, or replay across restarts, across all host-owned workers and even with Mods disabled or broken; zero sensitive prompt/assistant/auth/PII payloads are constructed by Tier-1 producers.
  - *Surrendered:* At direct `E8 -> 0x8e68732` (`tengu_*`) call sites, transient caller-side evaluation of non-sensitive `{ ... }` JS argument objects in memory may still execute before `0x8e68732` immediately returns `undefined` and the object is garbage-collected.
  - *Explicit exclusions (unchanged from ADR-0014):* Arbitrary external programs or third-party Mods spawned by the user remain outside the artifact boundary; unreachable upstream telemetry code may remain in the binary bytes.

### Optional non-gating hygiene (Tier 2b)

If the maintainer wants to reduce heap churn without adding risk, `tools/debug/aot-analytics-audit.ts` can optionally emit only the **zero-risk** subset: the 52 strict pure analytics bodies (`418d460ac3`) and 266 constant/empty-payload single-block SESE sites (318 sites total, 9.3%).
This must remain strictly optional and **never** a release admission gate.

### Revised release admission contract (compatible with ADR-0007)

Under Decision A, `releaseEligible` becomes deterministically reachable without requiring 3,421 unreachable GDB fixtures:

1. **Structural choke-point receipts:**
   Automated static verification proves every Tier-2 sink/queue/dispatcher entry (`0x8e68732`, `0x8f5cde2`, `0x8e6880a`, `0x9586390`, `0x95863ba`, OTel processor/meter/tracer/exporter constructors, spool writers) is patched at entry AND paired GDB controls prove stock hits each queue/exporter while patched hits **zero** queue appends, **zero** spool writes, **zero** exporter calls, and **zero** network/console/Prometheus/profiler outputs.
2. **Tier-1 sensitive-producer receipts:**
   Paired stock/patched controls verify zero construction on every exercised Tier-1 sensitive producer (prompt, assistant, raw API bodies, tool decision/result, auth logout, beta tracing, outbound `traceparent`/`tracestate`, profilers, OTel metrics/spans) plus static pre-construction proof for unexercised OAuth/survey branches (explicitly acknowledged by the maintainer under ADR-0007 where first-party endpoints prevent local positive witnesses).
3. **Host-owned worker and entrypoint coverage:**
   Every host-owned CLI/worker entrypoint (`--bg-pty-host`, `--daemon-worker`, `--bg-spare`, `--attach-serve`, `--claude-in-chrome-mcp`, `--chrome-native-host`, `--voice-call-helper`, subagent workers) executes from the same patched AOT image and preload, with paired startup/lifecycle controls proving zero queue growth or telemetry export (and any genuinely unreachable/unsupported entrypoint such as `--session-tunnel` explicitly dispositioned by the maintainer).
4. **Business-path controls:**
   All paired model/auth/tool/resume/history/PTY controls pass identically with missing, disabled, throwing, and load-failing Mods.

## Concrete next stages and acceptance criteria

### Maintainer policy decision on ADR-0014

- **Owner:** Sole maintainer (under [ADR-0007](../decisions/0007-limit-agent-authority-to-proposals.md)).
- **Action:** Choose Decision A (amend ADR-0014 to the Two-Tier AOT Privacy Contract) or Decision B (keep literal ADR-0014 and freeze AOT `releaseEligible: false`).
- **Acceptance criteria:** Signed ADR-0014 amendment (or explicit Decision B record) committed before any runtime/patch changes begin.

### Close remaining non-analytics sensitive surfaces (if Decision A)

- **Scope:**
  1. Add `CLAUDE_CODE_FRAME_TIMING_LOG` and `CLAUDE_CODE_FRAME_TIMING_SAMPLE_EVERY` to `runtime/aot/anti-trace.js`.
  2. Audit and patch the 9 OTel metric/span bodies (16 `claude_code.*` literals), `MeterProvider`/`TracerProvider` constructors, console/Prometheus exporters, 1–3 local profiler bodies (`PERFETTO_TRACE`, `FRAME_TIMING_LOG`, `PROFILE_STARTUP`, `PROFILE_QUERY`), the remaining 4 `traceparent`/`tracestate` bodies, error-reporting dispatchers, and `1p_failed_events.` spool/retry writers & readers.
- **Acceptance criteria:** Paired stock/patched tests show positive stock emission (local OTLP/console/Prometheus/file/header/profiler) and zero patched construction, file creation, or export for every Tier-1 surface.

### Consolidate structural choke points and audit worker entrypoints (if Decision A)

- **Scope:**
  1. Patch `0x8e6880a` (`enqueuePendingEvent`) directly at entry (`418d460ac3`) alongside existing `0x8e68732`, `0x8f5cde2`, and `0x9586390`/`0x95863ba` entry guards.
  2. Retire un-witnessed per-caller `tengu_*` jump skips from `producerEdits`/`producerTailEdits`, keeping all Tier-1 sensitive-producer pre-construction edits and the structural choke points (target: ~50–70 privacy edits total, down from 464).
  3. Complete post-claim / active-lifecycle controls (or explicit maintainer scope dispositions) for `--daemon-worker`, `--bg-spare`, `--attach-serve`, `--claude-in-chrome-mcp`, `--chrome-native-host`, and `--voice-call-helper`.
- **Acceptance criteria:** `just aot-verify`, `just aot-producer-check`, `just aot-test`, `just typecheck`, and Biome pass; GDB wrapper/queue observer confirms zero pending-queue pushes, zero OTel enqueues, zero spool files, and zero telemetry network requests across all paired fixtures.

### Seam-finder automation for target bumps (if Decision A)

- **Scope:** Build a deterministic seam-locator tool (extending `tools/debug/aot-image.ts` and `tools/debug/aot-seams.ts`) that rediscovers all ~50–70 Tier-1 and Tier-2 choke points by string/shape/call-graph signature on future `BUNAOT01` releases, eliminating manual offset hunting across 3,580 sites.
- **Acceptance criteria:** Running the seam-locator on 2.1.347 rediscovers 100% of the active privacy choke points with zero ambiguity, and produces a machine-checkable candidate manifest for ADR-0007 admission.

## What to present to the maintainer

Present the empirical trade-off starkly in one decision:

1. **Literal ADR-0014 cannot be met structurally on `BUNAOT01` AOT binaries:**
   There is no pre-construction choke point, dead-code elimination fails, and automated SESE rewriting leaves 90.7% of the 3,421 remaining `0x8e68732` sites either computing pre-allocation dead inputs (798 strict / 1,502 relaxed) or structurally unrewritable (1,222 complex sites = 35.7%), while ballooning the patch table to ~3,500+ version-pinned hex edits that break on every upstream release.
2. **A clean Two-Tier amendment unlocks sustainable, auditable AOT releases:**
   Amending ADR-0014 to enforce **Tier-1 strict pre-construction** on all sensitive/metric/span/profiler/trace/error/spool producers (~50–70 stable seams) and **Tier-2 unconditional zero-effect sink/queue/dispatch isolation** on anonymous `tengu_*` analytics callers preserves 100% of the real privacy guarantee (zero data collected into queues, stored, or exported; zero sensitive payload construction) while cutting privacy binary edits by ~80%.
3. **Ask the maintainer to choose between Decision A (amend ADR-0014 to the Two-Tier AOT Privacy Contract and execute the consolidation stages above) and Decision B (keep literal ADR-0014, keep AOT `releaseEligible: false` indefinitely, and remain on JS-bundle targets).**
