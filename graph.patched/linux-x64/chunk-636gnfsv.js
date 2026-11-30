// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{qe,ye}from"./chunk-6bm6jz2w.js";import{i}from"./chunk-tf0snzjn.js";import{R,Lr}from"./chunk-5kq44zrd.js";var l=256;function tBa(e){let n=new Set(Lr(ye().seenSecurityWarnings));return e.filter((r)=>r.seenKey===void 0||!n.has(r.seenKey))}function nBa(e,n){if(e.length===0)return;qe((r)=>{let t=Lr(r.seenSecurityWarnings),s=new Set(t),o=R(e).filter((a)=>!s.has(a));if(o.length===0)return r;return{...r,seenSecurityWarnings:[...t,...o].slice(-l)}},n)}async function g7r(){try{let[{getAllBaseTools:e},{collectPermissionRuleAdvisories:n},{loadAllPermissionRulesFromDisk:r}]=await Promise.all([import("./chunk-yv3ana4y.js"),import("./chunk-kb7p95za.js"),import("./chunk-tm4jty8z.js")]);return R(n(r(),e).map((t)=>t.line))}catch(e){return i(e),[]}}
export{tBa,nBa,g7r};
