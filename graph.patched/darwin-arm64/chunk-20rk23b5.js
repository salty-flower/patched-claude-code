// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{_a}from"./chunk-v2ft0fz3.js";import{Pt,nt}from"./chunk-w32zmm28.js";import{b}from"./chunk-qyjf3j8y.js";function a3r(r,i){let s=r.sameTurnErroredToolUseIds;if(s===void 0||s.size===0)return null;let o=new Map;for(let t of r.sameTurnToolUses??[])for(let e of t.message.content){if(e.type!=="tool_use"||e.name!==nt&&e.name!==Pt||!b(e.input))continue;let a=e.input.file_path??e.input.path??e.input.file,n=typeof a==="string"?_a(a):null;if(n===null||!i.includes(n))continue;if(s.has(e.id))o.set(n,!0);else if(e.name===Pt)o.set(n,!1)}return i.find((t)=>o.get(t)===!0)??null}
export{a3r};
