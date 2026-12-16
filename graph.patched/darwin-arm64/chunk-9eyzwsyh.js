// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{d}from"./chunk-gxs6n6hw.js";import{Ws}from"./chunk-9wjmp5tb.js";import{t,_}from"./chunk-nr4akrds.js";import{mo}from"./chunk-tbw5c8kf.js";import{Fue}from"./chunk-8j7bv9nj.js";import{$8d}from"./chunk-2h1gpv7f.js";import{unlinkSync as s}from"fs";import{mkdir as c}from"fs/promises";import{join as i}from"path";function rwa(){return i($8d(),"claude","locks")}function MWt(){return!Ws(void 0)}async function o4r(){let r=Fue(process.execPath);if(r===void 0||!MWt())return;try{let o=rwa(),e=i(o,`${r}@${process.pid}.lock`),n={pid:process.pid,version:r,execPath:process.execPath,acquiredAt:Date.now()};await c(o,{recursive:!0}),await mo(e,_(n,null,2)),process.on("exit",()=>{try{s(e)}catch{}})}catch(o){t(`Could not write this process's version lock, so a later update may delete the app bundle it runs from: ${d(o)}`,{level:"warn"})}}
export{rwa,MWt,o4r};
