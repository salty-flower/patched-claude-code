// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{ee,fr,xA}from"./chunk-rtrpjy8e.js";import{c3e}from"./chunk-0d2ecs3h.js";import{i}from"./chunk-8k72f2yb.js";import{CN}from"./chunk-x5e99ch5.js";import{Da}from"./chunk-mmebyn9x.js";var fnr=5,i3a="Structured output was retracted by a model fallback and no retry produced a valid result",a=600;function a3a(t,r,e){if(r>0)return`Failed to provide surviving structured output after ${t} attempts (${r} retracted by a model fallback)`;let n=`Failed to provide valid structured output after ${t} attempts`;return e===void 0?n:`${n} \u2014 last StructuredOutput error: ${e}`}function ipi(t){let r=typeof t==="string"?t:Array.isArray(t)?t.flatMap((d)=>d.type==="text"?[d.text]:[]).join(`
`):void 0;if(r===void 0)return;let n=r.replace(/^<tool_use_error>/,"").replace(/<\/tool_use_error>$/,"").replace(c3e,`
`).split(`
`).map(xA).join(`
`),o=CN(n,{prependMarker:!1}).sanitized,u=fr(o);if(u.length===0)return;let s=u.length>a?ee(u,a)+"\u2026":u;return CN(s,{prependMarker:!1}).sanitized}function l3a(t,r){try{let e=r===void 0?0:t.lastIndexOf(r)+1;return c(e===0?t:t.slice(e))}catch(e){i(e);return}}function c(t){let r=new Set;for(let e of t){if(e?.type!=="assistant")continue;let n=e.message.content;if(!Array.isArray(n))continue;for(let o of n)if(o.type==="tool_use"&&o.name===Da)r.add(o.id)}if(r.size===0)return;for(let e=t.length-1;e>=0;e--){let n=t[e];if(n?.type!=="user")continue;let o=n.message.content;if(!Array.isArray(o))continue;for(let u=o.length-1;u>=0;u--){let s=o[u];if(s?.type==="tool_result"&&s.is_error===!0&&r.has(s.tool_use_id))return ipi(s.content)}}return}
export{fnr,i3a,a3a,ipi,l3a};
