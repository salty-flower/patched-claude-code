// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{bf,xXe,MTl,NTl}from"./chunk-fq96j556.js";import{r}from"./chunk-3sgya0kt.js";import{c}from"./chunk-g34f0fj3.js";import{$t}from"./chunk-9kekh9m1.js";import{y0}from"./chunk-n8qepb3w.js";import{VIa,hf}from"./chunk-8ypbfg23.js";import{d7}from"./chunk-xbx3gjm4.js";import{_e,L,lt,kt,q}from"./chunk-1h3emvay.js";q();var m={keep:"none"};function n(){if(hf().capabilities.now("programStatus"))return VIa;return r.CLAUDE_CODE_DISABLE_TERMINAL_TITLE?m:MTl()}function u(t){let{capabilities:o}=hf(),e=[o.onSettle("programStatus",t),NTl(t)];return()=>e.forEach((a)=>a())}function aJn(){return kt(u,n)}function lJn(t,o){let e=_e(d7);aJn(),lt(()=>t&&hf().programStatus.show({root:t,main:o})),L(()=>s(e)),L(()=>()=>s(e),[e])}function s(t){if(!t||$t())return;let{programStatus:o}=hf(),{hasReported:e}=o,a=bf()!==null&&xXe(),i=o.update(n(),a,y0());if(i!==""){if(t(i),!e)c("terminal_program_status")}}
export{aJn,lJn};
