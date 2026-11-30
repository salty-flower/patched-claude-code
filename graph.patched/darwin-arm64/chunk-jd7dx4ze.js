// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{xX,dxa}from"./chunk-bhankhfx.js";import{i}from"./chunk-8k72f2yb.js";import{O9n,W6l}from"./chunk-svke5dhb.js";import{SEl,VBi}from"./chunk-btha9b3h.js";function y(t){return t.length>0&&t.every((e)=>e==="prometheus")}async function JGa(t,e){let{initializeTelemetry:s}=await import("./chunk-j32yy20p.js"),{meter:r,metricsExporterKinds:a}=await s(t,e);if(r){SEl(r,(u,m)=>{let c=r?.createCounter(u,m);return{add(d,p={}){let l={...O9n(),...p};c?.add(d,l)}}},{omitUnits:y(a)});let o=VBi();if(o&&!xX())await n(o)}}function QGa(){let t=VBi();if(t)n(t).catch(i)}async function n(t){await W6l(),t.add(1,{start_type:dxa()})}
export{JGa,QGa};
