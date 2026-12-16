// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Ye,ye}from"./chunk-zcwbv349.js";import{i}from"./chunk-9yd6jbks.js";import{v,vo}from"./chunk-shk5kwby.js";var l=256;function u7i(e){let n=new Set(vo(ye().seenSecurityWarnings));return e.filter((r)=>r.seenKey===void 0||!n.has(r.seenKey))}function rBl(e,n){if(e.length===0)return;Ye((r)=>{let t=vo(r.seenSecurityWarnings),s=new Set(t),o=v(e).filter((a)=>!s.has(a));if(o.length===0)return r;return{...r,seenSecurityWarnings:[...t,...o].slice(-l)}},n)}async function ULr(){try{let[{getAllBaseTools:e},{collectPermissionRuleAdvisories:n},{loadAllPermissionRulesFromDisk:r}]=await Promise.all([import("./chunk-g7ft28q6.js"),import("./chunk-nxqc0w0y.js"),import("./chunk-8fz8fmkq.js")]);return v(n(r(),e).map((t)=>t.line))}catch(e){return i(e),[]}}
export{u7i,rBl,ULr};
