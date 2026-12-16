// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{qu,GWe,Sie,Nht}from"./chunk-vmy6y7dc.js";import{V}from"./chunk-81xagee8.js";function Una(e){return V("tengu_harmonic_bumblebee",{safe:!1})&&qu(e,{peek:!0})==="arbiter"}async function L1o(e,r){let s=await GWe(e,r),t=Sie(s,r);if(t.kind!=="verdict")return;return t.outcome==="flagged"?{flagged:!0,reason:Nht(s,r,()=>{return}).reason}:{flagged:!1}}
export{Una,L1o};
