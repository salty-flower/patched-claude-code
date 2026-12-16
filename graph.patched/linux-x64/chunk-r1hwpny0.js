// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{ve}from"./chunk-jrabtc4a.js";import{Jt,Ym,kc,O$}from"./chunk-tppzf85d.js";import{Cae,nJd,YDt,hpr,nI}from"./chunk-v1kyay09.js";import{uS}from"./chunk-hvgepgba.js";import{nar}from"./chunk-s7gwz2jx.js";import{V}from"./chunk-81xagee8.js";function yus(r){let t=nJd.has(r)?O$:Cae.get(r)??YDt.get(r);if(t===void 0)return[Jt,Ym,kc,O$];let o=t===Jt?[Jt]:uS()?[Jt,t]:[t,Jt];return hpr.has(r)?[kc,...o]:o}function Cwi(){return V("tengu_tidy_toast",{safe:!0})}function S4a(r,t){let o=!ve()&&nar(r);if(t.mcpInfo===void 0||!(o||ve()&&nI(r.config)))return;let n=t.mcpInfo.toolName;t.mcpInfo={...t.mcpInfo,standsInForBuiltIn:!0,...o&&{hostedContainersEntry:!0}},t.hookMatcherFamilyNames=()=>ve()&&!Cwi()?[]:yus(n)}
export{yus,Cwi,S4a};
