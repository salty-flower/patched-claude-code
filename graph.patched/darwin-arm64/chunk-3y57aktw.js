// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{os}from"./chunk-f7mq22yc.js";import{T,k}from"./chunk-gxs6n6hw.js";import{Bi}from"./chunk-106fc3jm.js";import{mw,bn}from"./chunk-6k3qaxk0.js";import{ae}from"./chunk-5pjvj5et.js";import{mkdir as c}from"fs/promises";import{join as a}from"path";async function jlt(e,o,t="create"){if(ae()&&o!==void 0&&os(e)){let r=await(t==="create"?o.ensureScope(m(e)):o.ensureScope(m(e),{parent:t}));if(!r.ok){let n=mw(r.error);throw Object.assign(new T(`job folder not made (${bn(r.error)})`,"job folder not made"),n!==void 0?{code:n}:{})}return}let i=a(Bi(e),"tmp");await(t==="create"?c(i,{recursive:!0}):c(i).catch((r)=>{if(k(r)!=="EEXIST")throw r}))}function m(e){return{namespace:"job",jobId:e,relPath:["tmp"]}}
export{jlt};
