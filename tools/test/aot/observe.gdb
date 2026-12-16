# Linux x64 2.1.347 only. Keep CLI stdout and stderr separate from debugger output.
set pagination off
set logging file native.log
set logging redirect on
set logging enabled on
set disable-randomization off
set print thread-events off
handle SIGPWR SIGUSR1 SIGUSR2 SIGPIPE nostop noprint pass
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

continue
printf "AOT exit %d\n", $_exitcode
