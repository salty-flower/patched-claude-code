// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{HLt,Eec}from"./chunk-eg2mabgs.js";import{de}from"./chunk-c1yw9ee7.js";import{yGe}from"./chunk-z3f3eky3.js";import{dn,mxe}from"./chunk-w67qnp46.js";import{V}from"./chunk-81xagee8.js";import{b}from"./chunk-rrfbwyvc.js";var t="tengu_glowing_nygaard";function uL(){if(de().readOthersWriting=!0,HLt()!==void 0&&V(t,{safe:!0}))Eec()}function IYe(e){let r=dn(e);return r?.mode==="owner"&&!r.isSharedLive&&!mxe(r)}function tnr(e,r,n){return yGe(n,e,r)&&de().readOthersWriting!==!0}function nnr(e,r,n){if(!IYe(e)&&!tnr(e,r,n))uL()}function K$d(e){return b(e)&&Object.values(e).some((r)=>b(r)&&(r.foreign===!0||Array.isArray(r.pulled)&&r.pulled.length>0))}
export{uL,IYe,tnr,nnr,K$d};
