// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Cr}from"./chunk-xw6rnqhx.js";import{Vue}from"./chunk-y5m6e9fd.js";import{De}from"./chunk-qyjf3j8y.js";function i(r){return r}function Trs(r){return i(new Set(r))}function pMd(r){let t=new Set,n=(e)=>{if(Array.isArray(e))e.forEach(n);else if(De(e)){let{properties:o}=e;if(typeof o==="object"&&o!==null)for(let a of Object.keys(o))t.add(a);Object.values(e).forEach(n)}};try{n(Vue(r,{unrepresentable:"any"}))}catch{}return i(t)}function g$n(r,t){let n;return Cr((r??[]).map((e)=>typeof e==="number"||typeof e==="string"&&(n??=t()).has(e)?String(e):"*").join("."))}var l=new Set(["type","subtype","hook_event_name"]);function sBa(r){if(r?.code!=="invalid_union")return r?.path??[];let t=[];for(let n of r.errors){let e=n.some(({path:o})=>o.length===1&&o.every((a)=>l.has(a)))?[]:sBa(n[0]);if(e.length>t.length)t=e}return[...r.path,...t]}
export{Trs,pMd,g$n,sBa};
