// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{d}from"./chunk-8wjf2a0h.js";import{pi}from"./chunk-qapb48jn.js";import{t,_}from"./chunk-625sh1p3.js";import{hr}from"./chunk-dkwtmyqx.js";import{nce}from"./chunk-pypnv9c2.js";import{gzl}from"./chunk-10cfpdyr.js";import{unlinkSync as s}from"fs";import{mkdir as c}from"fs/promises";import{join as i}from"path";function qvi(){return i(gzl(),"claude","locks")}function mvt(){return!pi(void 0)}async function _co(){let r=nce(process.execPath);if(r===void 0||!mvt())return;try{let o=qvi(),e=i(o,`${r}@${process.pid}.lock`),n={pid:process.pid,version:r,execPath:process.execPath,acquiredAt:Date.now()};await c(o,{recursive:!0}),await hr(e,_(n,null,2)),process.on("exit",()=>{try{s(e)}catch{}})}catch(o){t(`Could not write this process's version lock, so a later update may delete the app bundle it runs from: ${d(o)}`,{level:"warn"})}}
export{qvi,mvt,_co};
