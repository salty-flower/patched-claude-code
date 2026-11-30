// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{w}from"./chunk-0sar3p2s.js";import{d,K}from"./chunk-kn4g4q73.js";import{Ua}from"./chunk-gsfsf27m.js";import{t}from"./chunk-7f9wwz2z.js";import{C}from"./chunk-qg37gakr.js";import{Cm}from"./chunk-4267p1at.js";import{Mo}from"./chunk-d6wdnnxk.js";import{constants as r}from"fs";import{open as f}from"fs/promises";import{join as s}from"path";var c="tengu_enchanted_island",O=1040;function WSi(){return C()!=="windows"&&process.getuid?.()!==0&&w(c,!0)}async function eJa(){let e=Ua();if(e===null||!WSi())return;for(let n of[Cm(),s(e,"plans"),s(e,"debug")])try{let o=await f(n,r.O_RDONLY|r.O_DIRECTORY|r.O_NOFOLLOW|r.O_NONBLOCK|Mo);try{let{mode:i,uid:m}=await o.stat();if((i&7)!==0&&m===process.getuid?.()){let a=(i&O)!==0;await o.chmod(i&4095&~(a?7:63))}}finally{await o.close()}}catch(o){if(!K(o))t(`Did not change the permissions of ${n}: ${d(o)}`)}}
export{WSi,eJa};
