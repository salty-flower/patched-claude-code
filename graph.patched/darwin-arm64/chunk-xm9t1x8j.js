// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{qe,ye}from"./chunk-0sar3p2s.js";import{i}from"./chunk-8k72f2yb.js";import{R,Lo}from"./chunk-hb5923nq.js";var l=256;function XBa(e){let n=new Set(Lo(ye().seenSecurityWarnings));return e.filter((r)=>r.seenKey===void 0||!n.has(r.seenKey))}function JBa(e,n){if(e.length===0)return;qe((r)=>{let t=Lo(r.seenSecurityWarnings),s=new Set(t),o=R(e).filter((a)=>!s.has(a));if(o.length===0)return r;return{...r,seenSecurityWarnings:[...t,...o].slice(-l)}},n)}async function gXo(){try{let[{getAllBaseTools:e},{collectPermissionRuleAdvisories:n},{loadAllPermissionRulesFromDisk:r}]=await Promise.all([import("./chunk-k9fh3nmc.js"),import("./chunk-a5153vp8.js"),import("./chunk-k4ks83fp.js")]);return R(n(r(),e).map((t)=>t.line))}catch(e){return i(e),[]}}
export{XBa,JBa,gXo};
