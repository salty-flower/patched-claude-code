// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{np,iZt,BRa,jRa}from"./chunk-bhankhfx.js";import{s}from"./chunk-e49737k9.js";import{c}from"./chunk-ggw9fgdz.js";import{Gt}from"./chunk-2zpkqm46.js";import{Boe}from"./chunk-e3hksk7s.js";import{GNi,eu}from"./chunk-3yz1rdzc.js";import{BX}from"./chunk-e1j9x5ga.js";import{Se,H,Tt,Nt,j}from"./chunk-h79psxmv.js";j();var m={keep:"none"};function n(){if(eu().capabilities.now("programStatus"))return GNi;return s.CLAUDE_CODE_DISABLE_TERMINAL_TITLE?m:BRa()}function u(t){let{capabilities:e}=eu(),r=[e.onSettle("programStatus",t),jRa(t)];return()=>r.forEach((o)=>o())}function rIn(){return Nt(u,n)}function sIn(t,e){let r=Se(BX);rIn(),Tt(()=>t&&eu().programStatus.show({root:t,main:e})),H(()=>i(r)),H(()=>()=>i(r),[r])}function i(t){if(!t||Gt())return;let{programStatus:e}=eu(),{hasReported:r}=e,o=np()!==null&&iZt(),a=e.update(n(),o,Boe());if(a!==""){if(t(a),!r)c("terminal_program_status")}}
export{rIn,sIn};
