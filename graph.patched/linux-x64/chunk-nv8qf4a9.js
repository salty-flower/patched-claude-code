// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{SX,_Ca}from"./chunk-kpsx6rkm.js";import{i}from"./chunk-tf0snzjn.js";import{W3n,Rzl}from"./chunk-4es9153b.js";import{gbl,sBi}from"./chunk-ndv419ry.js";function y(t){return t.length>0&&t.every((e)=>e==="prometheus")}async function ZWa(t,e){let{initializeTelemetry:s}=await import("./chunk-w2a883vp.js"),{meter:r,metricsExporterKinds:a}=await s(t,e);if(r){gbl(r,(u,m)=>{let c=r?.createCounter(u,m);return{add(d,p={}){let l={...W3n(),...p};c?.add(d,l)}}},{omitUnits:y(a)});let o=sBi();if(o&&!SX())await n(o)}}function eGa(){let t=sBi();if(t)n(t).catch(i)}async function n(t){await Rzl(),t.add(1,{start_type:_Ca()})}
export{ZWa,eGa};
