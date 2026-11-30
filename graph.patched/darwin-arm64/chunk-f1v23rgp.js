// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Zs,SV,Ks,kx}from"./chunk-0sar3p2s.js";import{le}from"./chunk-eektcnv0.js";var i=le({inFlight:void 0},(e)=>{e.inFlight=void 0});async function Ykt(){if(await Ks().catch(()=>null),Zs()||SV())return;i.inFlight??=kx().catch(()=>{}).finally(()=>{i.inFlight=void 0}),await i.inFlight}
export{Ykt};
