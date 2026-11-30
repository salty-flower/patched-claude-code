// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{wa}from"./chunk-4r27abqh.js";import{Ft,st}from"./chunk-qznjcrwt.js";import{E}from"./chunk-jy8bh45d.js";function sdo(r,i){let s=r.sameTurnErroredToolUseIds;if(s===void 0||s.size===0)return null;let o=new Map;for(let t of r.sameTurnToolUses??[])for(let e of t.message.content){if(e.type!=="tool_use"||e.name!==st&&e.name!==Ft||!E(e.input))continue;let a=e.input.file_path??e.input.path??e.input.file,n=typeof a==="string"?wa(a):null;if(n===null||!i.includes(n))continue;if(s.has(e.id))o.set(n,!0);else if(e.name===Ft)o.set(n,!1)}return i.find((t)=>o.get(t)===!0)??null}
export{sdo};
