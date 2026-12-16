# Linux x64 2.1.347 only. Keep CLI stdout and stderr separate from debugger output.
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
break *($base+0x8e6880a)
commands
silent
set $queueCaller=*(long*)$rsp-$base
printf "AOT early-queue\n"
continue
end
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
break *($base+0x8e6888f)
commands
silent
set $before=*(unsigned int*)(*(long*)($rax+8)-8)
printf "AOT pending-push\n"
continue
end
break *($base+0x8e6891c)
commands
silent
printf "AOT pending-slow-push\n"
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
argument 0x8fe45f1
argument 0x8fe4608
argument 0x8ffc021
argument 0x8ffc038
argument 0x8ffd733
argument 0x8ffd763
argument 0x90e1ba3
argument 0x90e1bc9
argument 0x90fb8bb
argument 0x90fb8f4
argument 0x912fea2
argument 0x913080e
argument 0x9282f63
argument 0x9282f7e
argument 0x928433e
argument 0x9283f0d
argument 0x9284290
argument 0x92842d9
argument 0x93d965c
argument 0x93d9681
argument 0x9422fd6
argument 0x9422fe9
argument 0x94b7cb4
argument 0x94b7cea
argument 0x94cd6c6
argument 0x94cd6f1
argument 0x94cfb1b
argument 0x94cfb46
argument 0x9598406
argument 0x959842b
argument 0x95f9566
argument 0x95f9587
argument 0x963339e
argument 0x9633d4d
argument 0x963f6c3
argument 0x963f6f2
argument 0x9707e1d
argument 0x9708324
argument 0x97d9bf3
argument 0x97d9c9d
argument 0x97e1d29
argument 0x97e1e43
argument 0x98b3c65
argument 0x98b4cb9
argument 0x9a39959
argument 0x9a399fa
argument 0x9ad3e97
argument 0x9ad3ea9
argument 0x9b0f62f
argument 0x9b0f652
argument 0x9b4c14b
argument 0x9b4c3fc
argument 0x9b9436b
argument 0x9b9441a
argument 0x9c59009
argument 0x9c5903a
argument 0x9cb1721
argument 0x9cb173e
argument 0x9cb4a39
argument 0x9cb4bf8
argument 0x9d0258c
argument 0x9d025b2
argument 0x9d02890
argument 0x9d028b6
argument 0x9d580d6
argument 0x9d581b8
argument 0x9d695d6
argument 0x9d696dc
argument 0x9d697b4
argument 0x9d698ba
argument 0x9dcc8f5
argument 0x9dcc9d6
argument 0x9deac49
argument 0x9deac75
argument 0x9dfbaf9
argument 0x9dfbb32
argument 0x9e239af
argument 0x9e23c92
argument 0x9e62275
argument 0x9e62247
argument 0x9e66d86
argument 0x9e677e3
argument 0x9e69e09
argument 0x9e69e76
argument 0x9f6da38
argument 0x9f6e005
argument 0x9fe8460
argument 0x9fe9885
argument 0xa070919
argument 0xa070b2f
argument 0xa0808f2
argument 0xa080931
argument 0xa11aa53
argument 0xa11aabd
argument 0xa14bfea
argument 0xa14c07b
argument 0xa175bb8
argument 0xa175be6
argument 0xa69685d
argument 0xa6968eb
argument 0xa70c9e8
argument 0xa70c9ff
argument 0xa8a2560
argument 0xa8a2598
argument 0xb909173
argument 0xb90918e
# Pending push returned, or the separate async path started allocating.
break *($base+0x8e68894)
commands
silent
set $array=*(long*)($rbx+0x18)
printf "AOT append %lx %u %u\n", $queueCaller, $before, *(unsigned int*)(*(long*)($array+8)-8)
printf "AOT pending-length %u %u\n", $before, *(unsigned int*)(*(long*)($array+8)-8)
continue
end
argument 0x8e68921
argument 0x8f5ce2d
argument 0x8f5ce78
argument 0x905e8a1
argument 0x905e8c9
argument 0xa78976a
argument 0xa7897af
argument 0x10c0b6dc
argument 0x10c0b6f9
if $pending
# Exercise the no-sink branch after the async lookup, leaving the queue intact.
break *($base+0x8f5ce22)
commands
silent
set $rax=2
printf "AOT async no-sink\n"
continue
end
end
argument 0x9fe99ad
argument 0x8cc8f96
argument 0x9a76f0f
argument 0xa087ded
if $analytics
# The image decoder supplies the other 179 pending allocation calls.
source ./pending.gdb
# Supply tagged zero after the profiler's random draw, before the 5% comparison.
# The patched initializer bypasses the draw and this instruction entirely.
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
printf "AOT wrapper %lx\n", *(long*)$rsp-$base
continue
end
end

continue
printf "AOT exit %d\n", $_exitcode
