// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{S}from"./chunk-v1kyay09.js";import{d,Y}from"./chunk-dw4qt6hy.js";import{Qs}from"./chunk-a47n0g33.js";import{t}from"./chunk-6h7haswc.js";import{Oo}from"./chunk-m7z4zq52.js";import{Op}from"./chunk-xebb1s39.js";import{v}from"./chunk-942w3q9z.js";import{constants as r}from"fs";import{open as f}from"fs/promises";import{join as s}from"path";var c="tengu_enchanted_island",O=1040;function Jda(){return v()!=="windows"&&process.getuid?.()!==0&&S(c,!0)}async function lXl(){let e=Qs();if(e===null||!Jda())return;for(let n of[Op(),s(e,"plans"),s(e,"debug")])try{let o=await f(n,r.O_RDONLY|r.O_DIRECTORY|r.O_NOFOLLOW|r.O_NONBLOCK|Oo);try{let{mode:i,uid:m}=await o.stat();if((i&7)!==0&&m===process.getuid?.()){let a=(i&O)!==0;await o.chmod(i&4095&~(a?7:63))}}finally{await o.close()}}catch(o){if(!Y(o))t(`Did not change the permissions of ${n}: ${d(o)}`)}}
export{Jda,lXl};
