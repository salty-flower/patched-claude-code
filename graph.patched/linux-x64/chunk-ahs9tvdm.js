// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{t}from"./chunk-625sh1p3.js";import{R}from"./chunk-5kq44zrd.js";function s7l(n){switch(n){case"hipaa":return"HIPAA";case"zdr":return"ZDR (Zero Data Retention)";default:return t(`Unknown compliance_taint '${n}' from policyLimits`,{level:"warn"}),r}}var r="Organization policy",rTn="Per your organization's policy, some features are limited",oGo="HIPAA configured",o=new Set(["hipaa","zdr"]);function Vjr(n){return o.has(n)||!1}function qjr(n){let e=R(n),i=e.filter(Vjr);if(i.length===e.length)return i;return t(`Unknown compliance_taint values from policyLimits (${e.length-i.length})`,{level:"warn"}),[...i,r]}var a=new Set(["hipaa"]);function nLe(n){return R(n).filter((e)=>a.has(e))}
export{s7l,rTn,oGo,Vjr,qjr,nLe};
