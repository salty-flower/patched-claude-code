// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{ot}from"./chunk-73xzgksk.js";import{roc}from"./chunk-39pxrm5r.js";import{rJd,Jnl}from"./chunk-v1kyay09.js";import{CBn}from"./chunk-pc8x4pwm.js";var r=4096;function Yfa(...n){for(let[e,o]of n.flatMap(Object.entries)){let t=Xfa(e,o);if(t!==void 0)for(let i of d(e,o).values().filter(s))ot().heldConnectorLimits.set(i,t)}}function Xfa(n,e){{let o=new Set([CBn(Reflect.get(e,"orgMaxPermission")),...d(n,e).map((t)=>s(t)?ot().heldConnectorLimits.get(t):"blocked")]);return o.has("blocked")?"blocked":o.has("ask")?"ask":void 0}return}function s(n){let e=ot().heldConnectorLimits;return e.has(n)||e.size<r&&n.length<=r}function d(n,e){let o=Reflect.get(e,"url"),t=typeof o==="string"?URL.parse(o,"http://ccr")?.href:void 0,i=rJd(t??"");return[n.toLowerCase(),...t!==void 0&&i.length===0?[t]:i,...Jnl(t??"").flatMap(roc).filter((c)=>c.length>=24)]}
export{Yfa,Xfa};
