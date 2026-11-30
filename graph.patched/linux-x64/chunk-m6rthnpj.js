// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
function mVe(e){return typeof e==="object"&&e!==null&&"type"in e&&e.type==="tool_reference"}function qCo(e,o){return`${e}
${o}`}function qVt(e){return mVe(e)&&"tool_name"in e&&typeof e.tool_name==="string"}function YVt(e){return typeof e==="object"&&e!==null&&"type"in e&&e.type==="tool_result"&&"content"in e&&Array.isArray(e.content)}var u=Object.freeze([]),f=new WeakMap;function RKi(e){let o=f.get(e);if(o===void 0){let t=[];for(let n of e){if(!YVt(n))continue;for(let r of n.content)if(qVt(r))t.push({toolUseId:n.tool_use_id,toolName:r.tool_name})}o=t.length===0?u:t,f.set(e,o)}return o}function hVe(e,o){let t=[];for(let n of e){let{type:r}=n;if(o?.surfacedOnWire!==void 0&&r==="attachment"&&n.attachment.type==="deferred_tools_delta"){let s=n.attachment.surfacedNames;for(let l of Array.isArray(s)?s:[])if(typeof l==="string"&&o.surfacedOnWire.has(l))t.push({toolUseId:n.uuid,toolName:l});continue}if(r!=="user")continue;let c=n.message?.content;if(!Array.isArray(c))continue;for(let{toolUseId:s,toolName:l}of RKi(c))if(typeof s==="string")t.push({toolUseId:s,toolName:l})}return t}
export{mVe,qCo,qVt,YVt,RKi,hVe};
