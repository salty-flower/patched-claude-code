// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{r,Xr}from"./chunk-yqe5b9pc.js";import{b6}from"./chunk-2dje7dvs.js";import{G}from"./chunk-8fptgj7w.js";class u{deps;loggedDowngrade=!1;constructor(e){this.deps=e}resolve(){return this.decide().state}verdict(){return this.decide().verdict}decide(){return{state:{member:!1},verdict:"external_build"}}}var m=null;var S=new G(()=>new u(()=>m));function p(e,t){if(!Array.isArray(e))return!1;return P(e,t.mainModelOverrideKeys())}function P(e,t){let i=new Set,n=[];for(let o of e){if(typeof o!=="string")continue;if(o.length>1&&o.endsWith("*"))n.push(o.slice(0,-1));else i.add(o)}if(i.size===0&&n.length===0)return!1;return t.some((o)=>i.has(o)||n.some((s)=>o.startsWith(s)))}function v(e){if(!e||typeof e!=="object")return{};let t=e,i=(o)=>typeof o==="string"&&o.trim()!==""?o:void 0,n=t.severity;return{model:i(t.model),s1Suffix:i(t.s1Suffix),s2Suffix:i(t.s2Suffix),s1Prefill:i(t.s1Prefill)?.trimEnd(),severity:n!==null&&typeof n==="object"?n:void 0}}function uss(e){if(typeof e==="string")return e;if(!Array.isArray(e))return"";return e.filter((t)=>t!=null&&t.type==="text"&&typeof t.text==="string").map((t)=>t.text).join(`
`)}
export{uss};
