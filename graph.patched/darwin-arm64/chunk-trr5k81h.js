// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{S}from"./chunk-zcwbv349.js";import{d,X}from"./chunk-gxs6n6hw.js";import{ei}from"./chunk-gjwxd6ta.js";import{t}from"./chunk-nr4akrds.js";import{Oo}from"./chunk-tbw5c8kf.js";import{Ip}from"./chunk-jc2hmmtn.js";import{E}from"./chunk-sqsdnyej.js";import{constants as r}from"fs";import{open as f}from"fs/promises";import{join as s}from"path";var c="tengu_enchanted_island",O=1040;function Nua(){return E()!=="windows"&&process.getuid?.()!==0&&S(c,!0)}async function xQl(){let e=ei();if(e===null||!Nua())return;for(let n of[Ip(),s(e,"plans"),s(e,"debug")])try{let o=await f(n,r.O_RDONLY|r.O_DIRECTORY|r.O_NOFOLLOW|r.O_NONBLOCK|Oo);try{let{mode:i,uid:m}=await o.stat();if((i&7)!==0&&m===process.getuid?.()){let a=(i&O)!==0;await o.chmod(i&4095&~(a?7:63))}}finally{await o.close()}}catch(o){if(!X(o))t(`Did not change the permissions of ${n}: ${d(o)}`)}}
export{Nua,xQl};
