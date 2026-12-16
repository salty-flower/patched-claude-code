// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{ot}from"./chunk-fkyy2fbg.js";import{ric}from"./chunk-07bvef7d.js";import{oec,ksl}from"./chunk-zcwbv349.js";import{xBn}from"./chunk-w2kgg9eh.js";var r=4096;function Zma(...n){for(let[e,o]of n.flatMap(Object.entries)){let t=eha(e,o);if(t!==void 0)for(let i of d(e,o).values().filter(s))ot().heldConnectorLimits.set(i,t)}}function eha(n,e){{let o=new Set([xBn(Reflect.get(e,"orgMaxPermission")),...d(n,e).map((t)=>s(t)?ot().heldConnectorLimits.get(t):"blocked")]);return o.has("blocked")?"blocked":o.has("ask")?"ask":void 0}return}function s(n){let e=ot().heldConnectorLimits;return e.has(n)||e.size<r&&n.length<=r}function d(n,e){let o=Reflect.get(e,"url"),t=typeof o==="string"?URL.parse(o,"http://ccr")?.href:void 0,i=oec(t??"");return[n.toLowerCase(),...t!==void 0&&i.length===0?[t]:i,...ksl(t??"").flatMap(ric).filter((c)=>c.length>=24)]}
export{Zma,eha};
