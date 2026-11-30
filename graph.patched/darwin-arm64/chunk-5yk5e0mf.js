// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{apr,gTt}from"./chunk-yc52gktf.js";function omo(e,n){return{targets:e.filter((t)=>apr(t,n)),outOfBandNote:gTt(e,!0,n)}}async function rmo(e,n){let t=await Promise.allSettled(e.map((o)=>n(o.name))),r=0;for(let o of t)if(o.status==="fulfilled"&&o.value.client.type==="connected")r++;return{results:t,connected:r}}
export{omo,rmo};
