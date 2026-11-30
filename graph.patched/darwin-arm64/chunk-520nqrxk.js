// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{o,v,de,P,xe}from"./chunk-e8dbbm3k.js";import{T}from"./chunk-kn4g4q73.js";import{p}from"./chunk-9d17dr18.js";import{Or}from"./chunk-hbrwk192.js";import{E}from"./chunk-vp0h7dqq.js";var y0n="ReadCalls",i=240000,Nis=32,s=32,d=p(()=>xe({seen:v().int().min(0).optional(),life:o().max(64).optional(),hold_ms:v().int().min(0).max(i).optional(),told:P(o().max(64)).max(Nis).optional(),tool_use_ids:P(o().min(1).max(256)).max(s).optional(),tool_host_interface:de().optional()}));function y7a(e){let l={told:Nis,tool_use_ids:s},r=E(e)?Object.entries(l).find(([n,t])=>{let a=Or(e,n);return Array.isArray(a)&&a.length>t}):void 0;if(r!==void 0){let[n,t]=r;throw new T(`ReadCalls: ${n} has more than ${t} entries`,"ReadCalls: a list has more entries than are taken")}return d().parse(e)}
export{y0n,Nis,y7a};
