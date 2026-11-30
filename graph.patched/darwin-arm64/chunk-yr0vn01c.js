// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{t}from"./chunk-7f9wwz2z.js";import{R}from"./chunk-hb5923nq.js";function yJl(n){switch(n){case"hipaa":return"HIPAA";case"zdr":return"ZDR (Zero Data Retention)";default:return t(`Unknown compliance_taint '${n}' from policyLimits`,{level:"warn"}),r}}var r="Organization policy",OTn="Per your organization's policy, some features are limited",fGr="HIPAA configured",o=new Set(["hipaa","zdr"]);function Bjo(n){return o.has(n)||!1}function Wjo(n){let e=R(n),i=e.filter(Bjo);if(i.length===e.length)return i;return t(`Unknown compliance_taint values from policyLimits (${e.length-i.length})`,{level:"warn"}),[...i,r]}var a=new Set(["hipaa"]);function fDe(n){return R(n).filter((e)=>a.has(e))}
export{yJl,OTn,fGr,Bjo,Wjo,fDe};
