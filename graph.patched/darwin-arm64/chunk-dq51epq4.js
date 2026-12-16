// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Id,ar}from"./chunk-j5yspwp5.js";import{fe}from"./chunk-whq6dad7.js";import{Jt,Jm,kc,M1}from"./chunk-3efy7t75.js";import{w1}from"./chunk-j87hc7d8.js";import{Em}from"./chunk-15kvpkq5.js";import{nH}from"./chunk-hzffgjcb.js";import{_nt}from"./chunk-6c09sdk3.js";import{wms}from"./chunk-jx6de7s2.js";var t=[Jt,Jm,kc,M1],n=["NoToolHasThisName",w1(wms)];function Ayi(){return["PreToolUse","PermissionRequest"].some((e)=>[...nH(e),...Em()?[]:fe("policySettings")?.hooks?.[e]??[]].some(({matcher:i,hooks:s})=>{let r=(o)=>_nt(i,o);if(!t.some(r))return!1;let m=n.every(r);return s.some((o)=>o.type!=="callback"&&(!m||("if"in o)&&o.if!==void 0&&t.includes(Id(ar(o.if).toolName))))}))}
export{Ayi};
