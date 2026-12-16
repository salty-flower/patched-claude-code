// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Xu,r2e,vie,ogt}from"./chunk-fa7h56sf.js";import{K}from"./chunk-81dhvhjc.js";function vra(e){return K("tengu_harmonic_bumblebee",{safe:!1})&&Xu(e,{peek:!0})==="arbiter"}async function NWo(e,r){let s=await r2e(e,r),t=vie(s,r);if(t.kind!=="verdict")return;return t.outcome==="flagged"?{flagged:!0,reason:ogt(s,r,()=>{return}).reason}:{flagged:!1}}
export{vra,NWo};
