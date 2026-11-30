// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{R3l}from"./chunk-6bm6jz2w.js";import{ft}from"./chunk-v334rs6j.js";import{Mgn}from"./chunk-109tr4s2.js";var r=4096;function pwi(...n){for(let[e,o]of n.flatMap(Object.entries)){let t=mwi(e,o);if(t!==void 0)for(let i of c(e,o).values().filter(s))ft().heldConnectorLimits.set(i,t)}}function mwi(n,e){{let o=new Set([Mgn(Reflect.get(e,"orgMaxPermission")),...c(n,e).map((t)=>s(t)?ft().heldConnectorLimits.get(t):"blocked")]);return o.has("blocked")?"blocked":o.has("ask")?"ask":void 0}return}function s(n){let e=ft().heldConnectorLimits;return e.has(n)||e.size<r&&n.length<=r}function c(n,e){let o=Reflect.get(e,"url"),t=typeof o==="string"?URL.parse(o,"http://ccr")?.href:void 0,i=R3l(t??"");return[n.toLowerCase(),...t!==void 0&&i.length===0?[t]:i]}
export{pwi,mwi};
