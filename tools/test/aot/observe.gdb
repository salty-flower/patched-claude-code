# Linux x64 2.1.347 only. Keep CLI stdout and stderr separate from debugger output.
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
condition 1 $r9 == 0x89d2000 && $rdx == 5 && $rax == $rdi
run
disable 1
set $base=$rax-0x89d2000
# Require execution inside this mapping even on a negative run.
tbreak *($base+0x89f9572)
commands
silent
printf "AOT live\n"
continue
end

# OTel recorder, BatchLogRecordProcessor constructor/enqueue, and flush probes.
break *($base+0x9586390)
commands
silent
printf "AOT recorder %lx\n", *(long*)$rsp-$base
continue
end
break *($base+0x95863ba)
commands
silent
printf "AOT body %lx\n", *(long*)$rsp-$base
continue
end
break *($base+0x8efba84)
commands
silent
printf "AOT constructor %lx\n", *(long*)$rsp-$base
continue
end
break *($base+0x8fa9814)
commands
silent
printf "AOT enqueue\n"
continue
end
break *($base+0x8fa99f3)
commands
silent
printf "AOT appended\n"
continue
end
break *($base+0x9587f1b)
commands
silent
printf "AOT inline-enqueue\n"
continue
end
break *($base+0x937e2cb)
commands
silent
printf "AOT flush-check\n"
continue
end

# Tier-2 structural choke-point POST-GUARD effect probes (zero on patched).
break *($base+0x8e6873c)
commands
silent
printf "AOT wrapper-body\n"
continue
end
break *($base+0x8e687ac)
commands
silent
printf "AOT pending-allocation\n"
continue
end
break *($base+0x8e687fa)
commands
silent
printf "AOT dispatch\n"
continue
end
break *($base+0x8f5cc94)
commands
silent
printf "AOT-T2 attach-sink-entry\n"
continue
end
break *($base+0x8f5cd1c)
commands
silent
printf "AOT sink-attached\n"
continue
end
break *($base+0x8e6880a)
commands
silent
set $queueCaller=*(long*)$rsp-$base
printf "AOT-T2 queue-entry %lx\n", $queueCaller
continue
end
break *($base+0x8e68810)
commands
silent
printf "AOT early-queue\n"
continue
end
break *($base+0x8e6888f)
commands
silent
set $before=*(unsigned int*)(*(long*)($rax+8)-8)
printf "AOT pending-push\n"
continue
end
break *($base+0x8e68894)
commands
silent
set $array=*(long*)($rbx+0x18)
printf "AOT append %lx %u %u\n", $queueCaller, $before, *(unsigned int*)(*(long*)($array+8)-8)
printf "AOT pending-length %u %u\n", $before, *(unsigned int*)(*(long*)($array+8)-8)
continue
end
break *($base+0x8e6891c)
commands
silent
printf "AOT pending-slow-push\n"
continue
end
break *($base+0x8f5cde2)
commands
silent
printf "AOT-T2 async-entry %lx\n", *(long*)$rsp-$base
continue
end
break *($base+0x8f5ce05)
commands
silent
printf "AOT async-body\n"
continue
end

# Tier-1 shared helpers and early builders.
break *($base+0x8e689b1)
commands
silent
printf "AOT feature-builder\n"
continue
end
break *($base+0x8ede762)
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
argument 0x8e68921
argument 0x8f5ce2d
argument 0x8f5ce78

# Shared feature-flag helpers (fn#6553 feature_sad, fn#6557 feature_bad).
argument 0xa0808f2
argument 0xa080931
argument 0xa58b116
argument 0xa58b155

# Tier-1 OAuth refresh failure helper (fn#87398).
argument 0xcb586ff
argument 0xcb58814

# Tier-1 local profiler state/builder probes.
argument 0x8cc8f96
argument 0x9a76f0f
argument 0xa087ded

# Tier-1 direct OTel recorder builders, refusal, beta-tracing, and auth call sites.
argument 0x9ce16c8
argument 0x9ce16d8
argument 0x9cedc4b
argument 0x9e68f01
argument 0xa050399
argument 0xa0504de
argument 0xadd49be
argument 0xadd4a52
argument 0xadd4ab2
argument 0xadd4ad3
argument 0xbc15271
argument 0xbc153a9
argument 0xc71d372
argument 0xc71d82f
argument 0xc71de3e
argument 0xcf434c4
argument 0xcf57a31
argument 0xcf57e6e
argument 0xcfb0f2c
argument 0xd3809de
argument 0x100e5d73
argument 0x100e5da2

# Tier-1 outbound W3C traceparent helpers.
argument 0x9710260
argument 0x9fe2e69

# Inline 6538 sink-dispatch branches (must never be reached on patched because attach_sink keeps sink === null).
define inline_dispatch
break *($base+$arg0)
commands
silent
printf "AOT inline-dispatch %lx\n", $pc-$base
continue
end
end
inline_dispatch 0x9390e54
inline_dispatch 0x93913f4
inline_dispatch 0x97f0820
inline_dispatch 0x97f113b
inline_dispatch 0x9dc3bcb
inline_dispatch 0x94acdf7

if $pending
# Exercise the no-sink branches after async and inline sink lookups.
# On stock, an attached sink ($rax != 2) is overridden to null (2) to prove queue push growth.
# On patched, attach_sink keeps $rax == 2 natively, so only AOT-T2 inline-null-sink fires.
break *($base+0x8f5ce22)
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
inline_nosink 0x9390df7
inline_nosink 0x939138e
inline_nosink 0x97f078c
inline_nosink 0x97f10a2
inline_nosink 0x9dc3b50
if $pending_tail
inline_nosink 0x94acd8d
end
end

if $analytics
# Supply tagged zero after the profiler's random draw, before the 5% comparison.
# The patched Tier-1 initializer bypasses the draw and this instruction entirely.
break *($base+0x8cc8fba)
commands
silent
set $rax=*(long*)($r13+0x60)
printf "AOT profiler draw\n"
continue
end
# Select the sampled branch after attachment computation on both binaries.
break *($base+0x9b0f5cb)
commands
silent
set $eax=1
printf "attachment sampling selected\n"
continue
end
break *($base+0x8e68732)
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
