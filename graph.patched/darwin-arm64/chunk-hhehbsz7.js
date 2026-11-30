// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{ge}from"./chunk-bhankhfx.js";import{G,pe}from"./chunk-55jjwvba.js";import{Qe}from"./chunk-rtrpjy8e.js";import{ft}from"./chunk-tzv1r99n.js";import{bo}from"./chunk-5j155as6.js";import{Bpr}from"./chunk-yc52gktf.js";import{bta,Qg,kta}from"./chunk-vczdj0ah.js";import{Aqe,Fye}from"./chunk-65rk1gq7.js";async function Fci(){if(Qg()&&kta())await pe(Promise.resolve(ft().headlessConnectorsAtStart),Fye())}async function Sns(o,r){if(o.startsWith("claude_ai_"))return Fci();let e=Date.now()+Math.min(Fye(),Aqe());try{while(Qg()&&ge()&&Date.now()<e&&Bpr(bo(Qe(o,":")),r().filter((t)=>!bta(t.config))))await G(50)}catch{}}function tqa(o,r,e){if(o===null||!/^\/(claude_ai_|[\w-]+:)/.test(o))return null;try{return r()?Sns(o.slice(1),e):null}catch{return Sns(o.slice(1),e)}}
export{Fci,Sns,tqa};
