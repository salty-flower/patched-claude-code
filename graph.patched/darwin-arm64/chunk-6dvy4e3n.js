// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Xes,C6t}from"./chunk-4emvr1d8.js";function gGo(e,n){return{targets:e.filter((t)=>Xes(t,n)),outOfBandNote:C6t(e,!0,n)}}async function _Go(e,n){let t=await Promise.allSettled(e.map((o)=>n(o.name))),r=0;for(let o of t)if(o.status==="fulfilled"&&o.value.client.type==="connected")r++;return{results:t,connected:r}}
export{gGo,_Go};
