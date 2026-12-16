// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Od,ar}from"./chunk-t964wspj.js";import{fe}from"./chunk-qzxj00db.js";import{Jt,Ym,kc,O$}from"./chunk-tppzf85d.js";import{g$}from"./chunk-27k1crnk.js";import{bm}from"./chunk-p8x1typf.js";import{QR}from"./chunk-6sqn551m.js";import{ont}from"./chunk-fydhgnhv.js";import{Ius}from"./chunk-415d4b1w.js";var t=[Jt,Ym,kc,O$],n=["NoToolHasThisName",g$(Ius)];function pgi(){return["PreToolUse","PermissionRequest"].some((e)=>[...QR(e),...bm()?[]:fe("policySettings")?.hooks?.[e]??[]].some(({matcher:i,hooks:s})=>{let r=(o)=>ont(i,o);if(!t.some(r))return!1;let m=n.every(r);return s.some((o)=>o.type!=="callback"&&(!m||("if"in o)&&o.if!==void 0&&t.includes(Od(ar(o.if).toolName))))}))}
export{pgi};
