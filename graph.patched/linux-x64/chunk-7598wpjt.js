// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{ge}from"./chunk-kpsx6rkm.js";import{G,pe}from"./chunk-knv8t9y0.js";import{Qe}from"./chunk-ep78artf.js";import{ft}from"./chunk-v334rs6j.js";import{wr}from"./chunk-zzxp7c3b.js";import{Mfo}from"./chunk-bqhgd24a.js";import{MZi,Xg,DZi}from"./chunk-fcpyfj55.js";import{h4e,vye}from"./chunk-as6str7k.js";async function hdi(){if(Xg()&&DZi())await pe(Promise.resolve(ft().headlessConnectorsAtStart),vye())}async function Zes(o,r){if(o.startsWith("claude_ai_"))return hdi();let e=Date.now()+Math.min(vye(),h4e());try{while(Xg()&&ge()&&Date.now()<e&&Mfo(wr(Qe(o,":")),r().filter((t)=>!MZi(t.config))))await G(50)}catch{}}function tVa(o,r,e){if(o===null||!/^\/(claude_ai_|[\w-]+:)/.test(o))return null;try{return r()?Zes(o.slice(1),e):null}catch{return Zes(o.slice(1),e)}}
export{hdi,Zes,tVa};
