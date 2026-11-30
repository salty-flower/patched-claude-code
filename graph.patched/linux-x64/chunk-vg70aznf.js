// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Ve}from"./chunk-kpsx6rkm.js";import{Vt,fh,Wu,iM}from"./chunk-g6a069km.js";import{Cae,UGs,yx}from"./chunk-6bm6jz2w.js";import{F_}from"./chunk-ebg4z6f4.js";import{VDo}from"./chunk-yb7wpn9h.js";import{he}from"./chunk-gfea5xef.js";function AYi(t){let r=Cae.get(t)??UGs.get(t);if(r===void 0)return[Vt,fh,Wu,iM];return r===Vt?[Vt]:F_()?[Vt,r]:[r,Vt]}function CYi(){return he("tengu_tidy_toast",{safe:!0})}function WNl(t,r){if(r.mcpInfo===void 0||!(VDo(t)||Ve()&&yx(t.config)))return;let o=r.mcpInfo.toolName;r.mcpInfo={...r.mcpInfo,standsInForBuiltIn:!0},r.hookMatcherFamilyNames=()=>Ve()&&!CYi()?[]:AYi(o)}
export{AYi,CYi,WNl};
