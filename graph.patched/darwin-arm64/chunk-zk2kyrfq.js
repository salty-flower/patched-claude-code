// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{aDt,goc}from"./chunk-qtezsymf.js";import{de}from"./chunk-rv7c80y7.js";import{H2e}from"./chunk-ban7p5s1.js";import{cn,LHe}from"./chunk-n6s5vycd.js";import{K}from"./chunk-81dhvhjc.js";import{b}from"./chunk-qyjf3j8y.js";var t="tengu_glowing_nygaard";function pM(){if(de().readOthersWriting=!0,aDt()!==void 0&&K(t,{safe:!0}))goc()}function G5e(e){let r=cn(e);return r?.mode==="owner"&&!r.isSharedLive&&!LHe(r)}function Hor(e,r,n){return H2e(n,e,r)&&de().readOthersWriting!==!0}function xor(e,r,n){if(!G5e(e)&&!Hor(e,r,n))pM()}function ZBd(e){return b(e)&&Object.values(e).some((r)=>b(r)&&(r.foreign===!0||Array.isArray(r.pulled)&&r.pulled.length>0))}
export{pM,G5e,Hor,xor,ZBd};
