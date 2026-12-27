# Linux x64 2.1.358 only. Keep CLI stdout and stderr separate from debugger output.
# Probe addresses resolve through $SYM_<id> variables injected from
# aot/targets/<version>/<platform>.gdb-symbols.json by native-observer.ts.
# Under amended ADR-0014 (Two-Tier AOT Privacy Contract):
#   - "AOT ..." lines record mapping/exit witnesses, Tier-1 pre-construction hits,
#     and forbidden post-guard queue/sink/dispatch/OTel effects (patched must emit
#     ONLY "AOT live" and "AOT exit <n>").
#   - "AOT-T2 ..." lines record Tier-2 structural choke-point entries reached by
#     anonymous tengu_* callers before immediate return/resume.
set pagination off
set logging redirect on
set logging enabled on
set disable-randomization off
set print thread-events off
handle SIGTERM SIGPWR SIGUSR1 SIGUSR2 SIGPIPE nostop noprint pass
catch syscall mmap
condition 1 $r9 == $SYM_mapping_aot_offset && $rdx == 5 && $rax == $rdi
run
disable 1
set $base=$rax-$SYM_mapping_aot_offset
# Require execution inside this mapping even on a negative run.
tbreak *($base+$SYM_runtime_live_pc)
commands
silent
printf "AOT live\n"
continue
end

# OTel recorder, BatchLogRecordProcessor constructor/enqueue, and flush probes.
break *($base+$SYM_otel_recorder_wrapper)
commands
silent
printf "AOT recorder %lx\n", *(long*)$rsp-$base
continue
end
break *($base+$SYM_otel_recorder_body)
commands
silent
printf "AOT body %lx\n", *(long*)$rsp-$base
continue
end
break *($base+$SYM_otel_blrp_ctor)
commands
silent
printf "AOT constructor %lx\n", *(long*)$rsp-$base
continue
end
break *($base+$SYM_otel_blrp_enqueue)
commands
silent
printf "AOT enqueue\n"
continue
end
break *($base+$SYM_otel_blrp_appended)
commands
silent
printf "AOT appended\n"
continue
end
break *($base+$SYM_otel_inline_enqueue)
commands
silent
printf "AOT inline-enqueue\n"
continue
end
break *($base+$SYM_otel_flush_check)
commands
silent
printf "AOT flush-check\n"
continue
end

# Tier-2 structural choke-point POST-GUARD effect probes (zero on patched).
break *($base+$SYM_analytics_wrapper_body)
commands
silent
printf "AOT wrapper-body\n"
continue
end
break *($base+$SYM_analytics_pending_allocation)
commands
silent
printf "AOT pending-allocation\n"
continue
end
break *($base+$SYM_analytics_dispatch)
commands
silent
printf "AOT dispatch\n"
continue
end
break *($base+$SYM_analytics_attach_sink_entry)
commands
silent
printf "AOT-T2 attach-sink-entry\n"
continue
end
break *($base+$SYM_analytics_sink_attached)
commands
silent
printf "AOT sink-attached\n"
continue
end
break *($base+$SYM_analytics_queue_entry)
commands
silent
set $queueCaller=*(long*)$rsp-$base
printf "AOT-T2 queue-entry %lx\n", $queueCaller
continue
end
break *($base+$SYM_analytics_early_queue)
commands
silent
printf "AOT early-queue\n"
continue
end
break *($base+$SYM_analytics_pending_push)
commands
silent
set $before=*(unsigned int*)(*(long*)($rax+8)-8)
printf "AOT pending-push\n"
continue
end
break *($base+$SYM_analytics_pending_append)
commands
silent
set $array=*(long*)($rbx+0x18)
printf "AOT append %lx %u %u\n", $queueCaller, $before, *(unsigned int*)(*(long*)($array+8)-8)
printf "AOT pending-length %u %u\n", $before, *(unsigned int*)(*(long*)($array+8)-8)
continue
end
break *($base+$SYM_analytics_pending_slow_push)
commands
silent
printf "AOT pending-slow-push\n"
continue
end
break *($base+$SYM_analytics_async_entry)
commands
silent
printf "AOT-T2 async-entry %lx\n", *(long*)$rsp-$base
continue
end
break *($base+$SYM_analytics_async_body)
commands
silent
printf "AOT async-body\n"
continue
end

# Tier-1 shared helpers and early builders.
break *($base+$SYM_feature_builder)
commands
silent
printf "AOT feature-builder\n"
continue
end
break *($base+$SYM_settings_builder)
commands
silent
printf "AOT settings-builder\n"
continue
end

define argument
break *($base+$arg0)
commands
silent
printf "AOT argument %lx\n", $pc-$base
continue
end
end

# Post-guard pending slow push and async allocation/dispatch internals.
argument $SYM_analytics_pending_slow_push_tail
argument $SYM_analytics_async_allocation
argument $SYM_analytics_async_dispatch

# Shared feature-flag helpers (fn#6553 feature_sad, fn#6557 feature_bad).
argument $SYM_feature_sad_builder
argument $SYM_feature_sad_second_probe
argument $SYM_feature_bad_builder
argument $SYM_feature_bad_second_probe

# Tier-1 OAuth refresh failure helper (fn#87398).
argument $SYM_oauth_refresh_failure_builder
argument $SYM_oauth_refresh_failure_second_probe

# Tier-1 local profiler state/builder probes.
argument $SYM_profiler_startup_builder
argument $SYM_profiler_startup_timing_builder
argument $SYM_profiler_headless_builder

# Tier-1 direct OTel recorder builders, refusal, beta-tracing, and auth call sites.
argument $SYM_refusal_nonstreaming_builder
argument $SYM_refusal_nonstreaming_payload_store
# Reuse the original call and return PC solely for local cost accounting.
break *($base+$SYM_refusal_nonstreaming_fallback_call)
commands
silent
printf "local refusal counter fallback\n"
continue
end
argument $SYM_refusal_streaming_site
argument $SYM_hook_registered_second_site
argument $SYM_plugin_skipped_builder
argument $SYM_plugin_skipped_body
argument $SYM_mention_parse_builder
argument $SYM_mention_first_probe
argument $SYM_mention_second_probe
argument $SYM_mention_third_probe
argument $SYM_auth_builder
argument $SYM_auth_second_probe
argument $SYM_beta_tracing_builder
argument $SYM_beta_tracing_system_prompt
argument $SYM_beta_tracing_tool
argument $SYM_raw_api_bodies_inline
argument $SYM_refusal_wrapper_builder
argument $SYM_refusal_streaming_recorder
argument $SYM_refusal_nonstreaming_recorder
argument $SYM_logout_cli_builder
argument $SYM_logout_slash_builder
argument $SYM_logout_slash_second_probe

# Tier-1 outbound W3C traceparent helpers.
argument $SYM_trace_mcp_caller
argument $SYM_trace_mcp_helper

# Inline 6538 sink-dispatch branches (must never be reached on patched because attach_sink keeps sink === null).
define inline_dispatch
break *($base+$arg0)
commands
silent
printf "AOT inline-dispatch %lx\n", $pc-$base
continue
end
end
inline_dispatch $SYM_inline_dispatch_1
inline_dispatch $SYM_inline_dispatch_2
inline_dispatch $SYM_inline_dispatch_3
inline_dispatch $SYM_inline_dispatch_4
inline_dispatch $SYM_inline_dispatch_5
inline_dispatch $SYM_inline_dispatch_6

if $pending
# Exercise the no-sink branches after async and inline sink lookups.
# On stock, an attached sink ($rax != 2) is overridden to null (2) to prove queue push growth.
# On patched, attach_sink keeps $rax == 2 natively, so only AOT-T2 inline-null-sink fires.
break *($base+$SYM_analytics_async_no_sink)
commands
silent
set $rax=2
printf "AOT async no-sink\n"
continue
end
define inline_nosink
break *($base+$arg0)
commands
silent
if $rax != 2
printf "AOT inline-had-sink %lx\n", $pc-$base
set $rax=2
else
printf "AOT-T2 inline-null-sink %lx\n", $pc-$base
end
continue
end
end
inline_nosink $SYM_inline_nosink_1
inline_nosink $SYM_inline_nosink_2
inline_nosink $SYM_inline_nosink_3
inline_nosink $SYM_inline_nosink_4
inline_nosink $SYM_inline_nosink_5
if $pending_tail
inline_nosink $SYM_inline_nosink_6
end
end

if $analytics
# Supply tagged zero after the profiler's random draw, before the 5% comparison.
# The patched Tier-1 initializer bypasses the draw and this instruction entirely.
break *($base+$SYM_profiler_draw)
commands
silent
set $rax=*(long*)($r13+0x60)
printf "AOT profiler draw\n"
continue
end
# Select the sampled branch after attachment computation on both binaries.
break *($base+$SYM_attachment_sampling_selected)
commands
silent
set $eax=1
printf "attachment sampling selected\n"
continue
end
break *($base+$SYM_analytics_wrapper_entry)
commands
silent
printf "AOT-T2 wrapper-entry %lx\n", *(long*)$rsp-$base
continue
end
end

continue
if $pty && $_isvoid($_exitcode)
call (long)signal(21, 1)
continue
end
printf "AOT exit %d\n", $_exitcode
