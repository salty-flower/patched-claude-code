// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{tp,NQt,YAa,JAa}from"./chunk-kpsx6rkm.js";import{s}from"./chunk-xc5r471z.js";import{c}from"./chunk-za45hsjw.js";import{Gt}from"./chunk-xv20h9sv.js";import{xre}from"./chunk-v3w532z1.js";import{Z0i,Xc}from"./chunk-pmkx33f4.js";import{OX}from"./chunk-3dssw54v.js";import{Se,D,Tt,Nt,W}from"./chunk-xmqx6azt.js";W();var m={keep:"none"};function n(){if(Xc().capabilities.now("programStatus"))return Z0i;return s.CLAUDE_CODE_DISABLE_TERMINAL_TITLE?m:YAa()}function u(t){let{capabilities:e}=Xc(),r=[e.onSettle("programStatus",t),JAa(t)];return()=>r.forEach((o)=>o())}function POn(){return Nt(u,n)}function OOn(t,e){let r=Se(OX);POn(),Tt(()=>t&&Xc().programStatus.show({root:t,main:e})),D(()=>i(r)),D(()=>()=>i(r),[r])}function i(t){if(!t||Gt())return;let{programStatus:e}=Xc(),{hasReported:r}=e,o=tp()!==null&&NQt(),a=e.update(n(),o,xre());if(a!==""){if(t(a),!r)c("terminal_program_status")}}
export{POn,OOn};
