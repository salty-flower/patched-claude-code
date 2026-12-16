// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{n,C,ce,x,Me}from"./chunk-sdc2yvh4.js";import{T}from"./chunk-gxs6n6hw.js";import{f}from"./chunk-m9cwgt3r.js";import{Nr}from"./chunk-svk5bqjy.js";import{b}from"./chunk-qyjf3j8y.js";var boo="ReadCalls",i=240000,qKs=32,s=32,d=f(()=>Me({seen:C().int().min(0).optional(),life:n().max(64).optional(),hold_ms:C().int().min(0).max(i).optional(),told:x(n().max(64)).max(qKs).optional(),tool_use_ids:x(n().min(1).max(256)).max(s).optional(),tool_host_interface:ce().optional()}));function jXl(e){let l={told:qKs,tool_use_ids:s},r=b(e)?Object.entries(l).find(([t,o])=>{let a=Nr(e,t);return Array.isArray(a)&&a.length>o}):void 0;if(r!==void 0){let[t,o]=r;throw new T(`ReadCalls: ${t} has more than ${o} entries`,"ReadCalls: a list has more entries than are taken")}return d().parse(e)}
export{boo,qKs,jXl};
