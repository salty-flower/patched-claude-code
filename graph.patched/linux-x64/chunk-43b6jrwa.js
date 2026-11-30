// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{ip,zVe,Uve,iZe}from"./chunk-tddhgs5r.js";import{he}from"./chunk-gfea5xef.js";function Lui(e){return he("tengu_harmonic_bumblebee",{safe:!1})&&ip(e,{peek:!0})==="arbiter"}async function yur(e,r){let s=await zVe(e,r),t=Uve(s,r);if(t.kind!=="verdict")return;return t.outcome==="flagged"?{flagged:!0,reason:iZe(s,r,()=>{return}).reason}:{flagged:!1}}
export{Lui,yur};
