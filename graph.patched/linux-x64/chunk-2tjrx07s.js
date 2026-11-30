// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Qs,uV,Ks,_x}from"./chunk-6bm6jz2w.js";import{le}from"./chunk-eektcnv0.js";var i=le({inFlight:void 0},(e)=>{e.inFlight=void 0});async function Ckt(){if(await Ks().catch(()=>null),Qs()||uV())return;i.inFlight??=_x().catch(()=>{}).finally(()=>{i.inFlight=void 0}),await i.inFlight}
export{Ckt};
