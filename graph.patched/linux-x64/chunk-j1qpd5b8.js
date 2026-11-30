// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{w}from"./chunk-6bm6jz2w.js";import{d,V}from"./chunk-8wjf2a0h.js";import{Ua}from"./chunk-8q1xh8ej.js";import{t}from"./chunk-625sh1p3.js";import{A}from"./chunk-04a43aph.js";import{Am}from"./chunk-fn7g10bh.js";import{Ir}from"./chunk-3w6s0j5x.js";import{constants as r}from"fs";import{open as f}from"fs/promises";import{join as s}from"path";var c="tengu_enchanted_island",O=1040;function yyi(){return A()!=="windows"&&process.getuid?.()!==0&&w(c,!0)}async function a7a(){let e=Ua();if(e===null||!yyi())return;for(let n of[Am(),s(e,"plans"),s(e,"debug")])try{let o=await f(n,r.O_RDONLY|r.O_DIRECTORY|r.O_NOFOLLOW|r.O_NONBLOCK|Ir);try{let{mode:i,uid:m}=await o.stat();if((i&7)!==0&&m===process.getuid?.()){let a=(i&O)!==0;await o.chmod(i&4095&~(a?7:63))}}finally{await o.close()}}catch(o){if(!V(o))t(`Did not change the permissions of ${n}: ${d(o)}`)}}
export{yyi,a7a};
