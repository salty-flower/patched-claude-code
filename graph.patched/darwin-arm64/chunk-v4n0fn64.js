// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Ke}from"./chunk-bhankhfx.js";import{Kt,ph,zu,iM}from"./chunk-1ffn5c1j.js";import{$ae,dzs,Ex}from"./chunk-0sar3p2s.js";import{U_}from"./chunk-4cygw2cq.js";import{eLr}from"./chunk-r1znzw1t.js";import{me}from"./chunk-qqdsv32d.js";function _Yi(t){let r=$ae.get(t)??dzs.get(t);if(r===void 0)return[Kt,ph,zu,iM];return r===Kt?[Kt]:U_()?[Kt,r]:[r,Kt]}function yYi(){return me("tengu_tidy_toast",{safe:!0})}function oUl(t,r){if(r.mcpInfo===void 0||!(eLr(t)||Ke()&&Ex(t.config)))return;let o=r.mcpInfo.toolName;r.mcpInfo={...r.mcpInfo,standsInForBuiltIn:!0},r.hookMatcherFamilyNames=()=>Ke()&&!yYi()?[]:_Yi(o)}
export{_Yi,yYi,oUl};
