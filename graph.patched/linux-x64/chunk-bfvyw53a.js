// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Tr}from"./chunk-rmwzrnq2.js";import{Iue}from"./chunk-0vw37yd3.js";import{He}from"./chunk-rrfbwyvc.js";function i(r){return r}function Ons(r){return i(new Set(r))}function MOd(r){let t=new Set,n=(e)=>{if(Array.isArray(e))e.forEach(n);else if(He(e)){let{properties:o}=e;if(typeof o==="object"&&o!==null)for(let a of Object.keys(o))t.add(a);Object.values(e).forEach(n)}};try{n(Iue(r,{unrepresentable:"any"}))}catch{}return i(t)}function u$n(r,t){let n;return Tr((r??[]).map((e)=>typeof e==="number"||typeof e==="string"&&(n??=t()).has(e)?String(e):"*").join("."))}var l=new Set(["type","subtype","hook_event_name"]);function l$a(r){if(r?.code!=="invalid_union")return r?.path??[];let t=[];for(let n of r.errors){let e=n.some(({path:o})=>o.length===1&&o.every((a)=>l.has(a)))?[]:l$a(n[0]);if(e.length>t.length)t=e}return[...r.path,...t]}
export{Ons,MOd,u$n,l$a};
