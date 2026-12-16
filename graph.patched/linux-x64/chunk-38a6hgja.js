// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{mve}from"./chunk-qzxj00db.js";import{_A,Ign}from"./chunk-v1kyay09.js";import{wqe}from"./chunk-g1x4zbta.js";import{V}from"./chunk-81xagee8.js";import{khn}from"./chunk-hm6vd3qq.js";var i="tengu_peppy_quail";function vMr(e){return e?.valid===!1&&e.reason==="org_pin_mismatch"&&V(khn,{safe:!0})}function r(){return mve()&&!Ign()&&V(khn,{safe:!0})&&V(i,{safe:!0})}async function fQn(e){if(!r())return!1;return wqe(),vMr(await _A(e))}function n3i(e){if(!r())return;return{...Promise.withResolvers(),refusesAheadOfWorktree:()=>fQn(e)}}
export{vMr,fQn,n3i};
