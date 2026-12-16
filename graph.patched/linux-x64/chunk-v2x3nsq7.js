// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{os}from"./chunk-9sean2jj.js";import{A,k}from"./chunk-dw4qt6hy.js";import{Ui}from"./chunk-y32mf5k1.js";import{cw,bn}from"./chunk-cq28pde9.js";import{ae}from"./chunk-3ambs1f6.js";import{mkdir as c}from"fs/promises";import{join as a}from"path";async function Clt(e,o,t="create"){if(ae()&&o!==void 0&&os(e)){let r=await(t==="create"?o.ensureScope(m(e)):o.ensureScope(m(e),{parent:t}));if(!r.ok){let n=cw(r.error);throw Object.assign(new A(`job folder not made (${bn(r.error)})`,"job folder not made"),n!==void 0?{code:n}:{})}return}let i=a(Ui(e),"tmp");await(t==="create"?c(i,{recursive:!0}):c(i).catch((r)=>{if(k(r)!=="EEXIST")throw r}))}function m(e){return{namespace:"job",jobId:e,relPath:["tmp"]}}
export{Clt};
