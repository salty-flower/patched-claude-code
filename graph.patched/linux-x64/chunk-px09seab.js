// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{fZr,Wzt}from"./chunk-bdv2j0gp.js";function SGo(e,n){return{targets:e.filter((t)=>fZr(t,n)),outOfBandNote:Wzt(e,!0,n)}}async function wGo(e,n){let t=await Promise.allSettled(e.map((o)=>n(o.name))),r=0;for(let o of t)if(o.status==="fulfilled"&&o.value.client.type==="connected")r++;return{results:t,connected:r}}
export{SGo,wGo};
