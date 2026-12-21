# Invoke the shared formatter on a real JS object with fixture author fields.
# Stop at WebSearch selection only to obtain an initialized AOT VM on the main thread.
set pagination off
set disable-randomization off
set print thread-events off
handle SIGTERM SIGPWR SIGUSR1 SIGUSR2 SIGPIPE nostop noprint pass
catch syscall mmap
condition 1 $r9 == $SYM_mapping_aot_offset && $rdx == 5 && $rax == $rdi
run
disable 1
set $base=$rax-$SYM_mapping_aot_offset
break *($base+$SYM_web_search_selector)
continue
set $proc=((long(*)())($base+$SYM_process_getter))()
set $obj=((long(*)(int,long,long))($base+$SYM_get_by_id))($SYM_env_site,0,$proc)
set $result=((long(*)(long))($base+$formatter))($obj)
set $impl=*(long*)($result+8)
set $length=*(int*)($impl+4)
set $chars=*(char**)($impl+8)
set $i=0
printf "THREAD_LABEL="
while $i < $length && $i < 64
  printf "%c", $chars[$i]
  set $i=$i+1
end
printf "\n"
