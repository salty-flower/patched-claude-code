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
break *($base+0x8f5cde2)
commands
silent
printf "AOT async %lx\n", *(long*)$rsp-$base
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
# Open wrapper callers, adjacent branches, auto-mode and refusal wrapper callers.
argument 0x91fb213
argument 0x9206ce7
argument 0x93390d0
argument 0x933970d
argument 0x94dae46
argument 0x94dae76
argument 0x95155f6
argument 0x9515639
argument 0x963b54a
argument 0x963b55c
argument 0x963b762
argument 0x963b787
argument 0x963b99d
argument 0x963b9ac
argument 0x963d923
argument 0x963d9ce
argument 0x975331d
argument 0x9753359
argument 0x97c2e8e
argument 0x97c3102
argument 0x98373be
argument 0x98374df
argument 0x9adcae4
argument 0x9adcbe1
argument 0x9af57f7
argument 0x9af580d
argument 0x9c27bfd
argument 0x9c27c2f
argument 0x9c2d04f
argument 0x9c2d078
argument 0x9f1c0b6
argument 0x9f1c291
argument 0x9f1eeba
argument 0x9f1f7fb
argument 0x9f256ac
argument 0x9f25999
argument 0xa0d4f7f
argument 0xa0d4fcf
argument 0xa58b116
argument 0xa58b155
argument 0xa6ce01e
argument 0xa6ce0d7
argument 0xa8fda90
argument 0xa8fdabf
argument 0xa8ff1f6
argument 0xa8ff3b1
argument 0xa8ff5ea
argument 0xa8ff61b
argument 0xab45204
argument 0xab455a2
argument 0xac25854
argument 0xac25987
argument 0xac56989
argument 0xac56996
argument 0xb006e7f
argument 0xb006e92
argument 0xc181e7f
argument 0xc181fb4
argument 0xd7b1510
argument 0xd7b1542
argument 0xd86ae05
argument 0xd86ae88
argument 0xd88160e
argument 0xd881639
argument 0xf6d3aaa
argument 0xf6d3ae2
# Async callers (mcp get absent, unknown command, rejected SDK URL, continue).
argument 0x9439845
argument 0x9439866
argument 0x963e99b
argument 0x963e9ce
argument 0x963ed3f
argument 0x963ed73
argument 0xb34d926
argument 0xb34d96b
argument 0xe73781d
argument 0xe737837
argument 0x10c0a7ce
argument 0x10c0a7ec
# Inline pending-queue builders and queue calls.
argument 0x9390d7f
argument 0x9390e34
argument 0x9391316
argument 0x93913cb
argument 0x97f0511
argument 0x97f07c9
argument 0x97f09ce
argument 0x97f10e4
argument 0x9dc35e1
argument 0x9dc3635
argument 0x9dc3b8d
argument 0xcb586ff
argument 0xcb58814
# Direct recorder builders and call sites.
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
# Tail-call wrappers, TUI mode-cycle/keybinding, @mention, non-streaming fallback, MCP async, and traceparent helpers.
argument 0xa8cd229
argument 0xa8cd249
argument 0xa9804a5
argument 0xa9804c2
argument 0x107b1f30
argument 0x107b1f5d
argument 0xae5d9ee
argument 0xae5da01
argument 0xa014530
argument 0xa014682
argument 0xa01d50d
argument 0xa01d7a8
argument 0xae291d8
argument 0xae291e1
argument 0x9cd8273
argument 0x9cd8425
argument 0xcfe6b18
argument 0xcfe6b43
argument 0x9b2999b
argument 0x9b299aa
argument 0x10c0a5d0
argument 0x10c0a600
argument 0x10c0c7ab
argument 0x10c0c7c5
argument 0x94acc4d
argument 0x94acdca
argument 0x9710260
argument 0x9fe2e69
if !$analytics
argument 0x9390e02
argument 0x9391399
argument 0x94acd98
argument 0x97f0796
argument 0x97f10b1
argument 0x9dc3b5b
argument 0xcb587f2
end
if $pending
# Exercise the no-sink branches after async and inline sink lookups, leaving the queue intact.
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
set $rax=2
printf "AOT inline no-sink %lx\n", $pc-$base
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
if $pty && $_isvoid($_exitcode)
call (long)signal(21, 1)
continue
end
printf "AOT exit %d\n", $_exitcode
