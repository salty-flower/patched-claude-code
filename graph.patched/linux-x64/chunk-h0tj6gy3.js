// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Sf,_Xe,dvl,uvl}from"./chunk-jrabtc4a.js";import{r}from"./chunk-yqe5b9pc.js";import{c}from"./chunk-dwtesng1.js";import{$t}from"./chunk-mwmz1mec.js";import{hH}from"./chunk-crkfqaak.js";import{kPa,pf}from"./chunk-9wjpn51s.js";import{n9}from"./chunk-8z8zk56r.js";import{_e,D,lt,kt,q}from"./chunk-bg0pb9w3.js";q();var m={keep:"none"};function n(){if(pf().capabilities.now("programStatus"))return kPa;return r.CLAUDE_CODE_DISABLE_TERMINAL_TITLE?m:dvl()}function u(t){let{capabilities:o}=pf(),e=[o.onSettle("programStatus",t),uvl(t)];return()=>e.forEach((a)=>a())}function bXn(){return kt(u,n)}function kXn(t,o){let e=_e(n9);bXn(),lt(()=>t&&pf().programStatus.show({root:t,main:o})),D(()=>s(e)),D(()=>()=>s(e),[e])}function s(t){if(!t||$t())return;let{programStatus:o}=pf(),{hasReported:e}=o,a=Sf()!==null&&_Xe(),i=o.update(n(),a,hH());if(i!==""){if(t(i),!e)c("terminal_program_status")}}
export{bXn,kXn};
