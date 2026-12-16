// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{N}from"./chunk-fq96j556.js";import{j}from"./chunk-q3r3pmdc.js";var s=new j(()=>({}));async function dnt(n,t){let{turns:e}=s.of(N().host);return e===void 0?n.map((i)=>t(i)):e.mapInTurns(n,t)}function zas(n,t){let{turns:e}=s.of(N().host);return e?.startListing===void 0?t():e.startListing(n,t)}
export{dnt,zas};
