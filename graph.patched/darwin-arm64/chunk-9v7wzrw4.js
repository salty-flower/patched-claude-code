// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{d}from"./chunk-kn4g4q73.js";import{mi}from"./chunk-h5r42mbr.js";import{t,_}from"./chunk-7f9wwz2z.js";import{go}from"./chunk-fvmpg7f4.js";import{_ce}from"./chunk-tew5e22v.js";import{O6l}from"./chunk-ejppqm0g.js";import{unlinkSync as s}from"fs";import{mkdir as c}from"fs/promises";import{join as i}from"path";function WCi(){return i(O6l(),"claude","locks")}function Nvt(){return!mi(void 0)}async function vur(){let r=_ce(process.execPath);if(r===void 0||!Nvt())return;try{let o=WCi(),e=i(o,`${r}@${process.pid}.lock`),n={pid:process.pid,version:r,execPath:process.execPath,acquiredAt:Date.now()};await c(o,{recursive:!0}),await go(e,_(n,null,2)),process.on("exit",()=>{try{s(e)}catch{}})}catch(o){t(`Could not write this process's version lock, so a later update may delete the app bundle it runs from: ${d(o)}`,{level:"warn"})}}
export{WCi,Nvt,vur};
