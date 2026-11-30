// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{r,v,de,O,xe}from"./chunk-j7rrrdnv.js";import{T}from"./chunk-8wjf2a0h.js";import{p}from"./chunk-qrtx2q6a.js";import{Po}from"./chunk-rkap53dk.js";import{E}from"./chunk-jy8bh45d.js";var K0n="ReadCalls",i=240000,xss=32,s=32,d=p(()=>xe({seen:v().int().min(0).optional(),life:r().max(64).optional(),hold_ms:v().int().min(0).max(i).optional(),told:O(r().max(64)).max(xss).optional(),tool_use_ids:O(r().min(1).max(256)).max(s).optional(),tool_host_interface:de().optional()}));function R8a(e){let l={told:xss,tool_use_ids:s},o=E(e)?Object.entries(l).find(([n,t])=>{let a=Po(e,n);return Array.isArray(a)&&a.length>t}):void 0;if(o!==void 0){let[n,t]=o;throw new T(`ReadCalls: ${n} has more than ${t} entries`,"ReadCalls: a list has more entries than are taken")}return d().parse(e)}
export{K0n,xss,R8a};
