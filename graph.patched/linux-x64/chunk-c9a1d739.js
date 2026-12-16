// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{n,T,ce,P,Le}from"./chunk-pkcz3wzh.js";import{A}from"./chunk-dw4qt6hy.js";import{f}from"./chunk-m2j3hc35.js";import{Nr}from"./chunk-zbv50q6e.js";import{b}from"./chunk-rrfbwyvc.js";var Fno="ReadCalls",i=240000,O4s=32,s=32,d=f(()=>Le({seen:T().int().min(0).optional(),life:n().max(64).optional(),hold_ms:T().int().min(0).max(i).optional(),told:P(n().max(64)).max(O4s).optional(),tool_use_ids:P(n().min(1).max(256)).max(s).optional(),tool_host_interface:ce().optional()}));function O9l(e){let l={told:O4s,tool_use_ids:s},r=b(e)?Object.entries(l).find(([t,o])=>{let a=Nr(e,t);return Array.isArray(a)&&a.length>o}):void 0;if(r!==void 0){let[t,o]=r;throw new A(`ReadCalls: ${t} has more than ${o} entries`,"ReadCalls: a list has more entries than are taken")}return d().parse(e)}
export{Fno,O4s,O9l};
