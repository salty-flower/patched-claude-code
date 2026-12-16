// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Ye,ye}from"./chunk-v1kyay09.js";import{i}from"./chunk-j9mjsar2.js";import{C,Co}from"./chunk-sk87xpes.js";var l=256;function S3i(e){let n=new Set(Co(ye().seenSecurityWarnings));return e.filter((r)=>r.seenKey===void 0||!n.has(r.seenKey))}function M$l(e,n){if(e.length===0)return;Ye((r)=>{let t=Co(r.seenSecurityWarnings),s=new Set(t),o=C(e).filter((a)=>!s.has(a));if(o.length===0)return r;return{...r,seenSecurityWarnings:[...t,...o].slice(-l)}},n)}async function IMr(){try{let[{getAllBaseTools:e},{collectPermissionRuleAdvisories:n},{loadAllPermissionRulesFromDisk:r}]=await Promise.all([import("./chunk-gkmqtfj5.js"),import("./chunk-cwfsqxv8.js"),import("./chunk-174et1am.js")]);return C(n(r(),e).map((t)=>t.line))}catch(e){return i(e),[]}}
export{S3i,M$l,IMr};
