// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{D}from"./chunk-pr6csj8w.js";function QHn(t){return t==="now"||t==="next"||t==="later"?t:void 0}function Wno(t){return t.findLast((n)=>n.type==="user"||n.type==="assistant")}function bD(t){let n=(e)=>e.type==="user"&&Array.isArray(e.message.content)&&e.message.content.length>0&&e.message.content.every((o)=>o.type==="tool_result"),r=t.filter((e)=>e.type==="user"||e.type==="assistant"),s=r.length-1,a=new Set;while(s>=0&&n(r[s])){let e=D(r,s);if(e.type==="user"&&Array.isArray(e.message.content)){for(let o of e.message.content)if(o.type==="tool_result")a.add(o.tool_use_id)}s--}for(;s>=0&&D(r,s).type==="assistant";s--){let e=D(r,s);if(e.type==="assistant"&&Array.isArray(e.message.content)&&e.message.content.some((o)=>o.type==="tool_use"&&!a.has(o.id)))return!0}return!1}function C2o(t){return t.findLast((n)=>n.type==="assistant"&&Array.isArray(n.message.content)&&n.message.content.some((r)=>r.type==="tool_use"))??t.at(-1)}
export{QHn,Wno,bD,C2o};
