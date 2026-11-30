// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{lp,oKe,eTe,bZe}from"./chunk-k28dx2rb.js";import{me}from"./chunk-qqdsv32d.js";function api(e){return me("tengu_harmonic_bumblebee",{safe:!1})&&lp(e,{peek:!0})==="arbiter"}async function lfo(e,r){let s=await oKe(e,r),t=eTe(s,r);if(t.kind!=="verdict")return;return t.outcome==="flagged"?{flagged:!0,reason:bZe(s,r,()=>{return}).reason}:{flagged:!1}}
export{api,lfo};
