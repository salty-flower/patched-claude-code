// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Ee}from"./chunk-fq96j556.js";import{Jt,Jm,kc,M1}from"./chunk-3efy7t75.js";import{Nae,tec,wMt,vmr,iI}from"./chunk-zcwbv349.js";import{pS}from"./chunk-0jeehsr3.js";import{Clr}from"./chunk-c3ghnnae.js";import{K}from"./chunk-81dhvhjc.js";function Qps(r){let t=tec.has(r)?M1:Nae.get(r)??wMt.get(r);if(t===void 0)return[Jt,Jm,kc,M1];let o=t===Jt?[Jt]:pS()?[Jt,t]:[t,Jt];return vmr.has(r)?[kc,...o]:o}function IAi(){return K("tengu_tidy_toast",{safe:!0})}function C8a(r,t){let o=!Ee()&&Clr(r);if(t.mcpInfo===void 0||!(o||Ee()&&iI(r.config)))return;let n=t.mcpInfo.toolName;t.mcpInfo={...t.mcpInfo,standsInForBuiltIn:!0,...o&&{hostedContainersEntry:!0}},t.hookMatcherFamilyNames=()=>Ee()&&!IAi()?[]:Qps(n)}
export{Qps,IAi,C8a};
