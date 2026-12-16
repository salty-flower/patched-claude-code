// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{t}from"./chunk-6h7haswc.js";import{C}from"./chunk-sk87xpes.js";function WZd(n){switch(n){case"hipaa":return"HIPAA";case"zdr":return"ZDR (Zero Data Retention)";default:return t(`Unknown compliance_taint '${n}' from policyLimits`,{level:"warn"}),r}}var r="Organization policy",Rqn="Per your organization's policy, some features are limited",nhr="HIPAA configured",o=new Set(["hipaa","zdr"]);function ohr(n){return o.has(n)||!1}function rhr(n){let e=C(n),i=e.filter(ohr);if(i.length===e.length)return i;return t(`Unknown compliance_taint values from policyLimits (${e.length-i.length})`,{level:"warn"}),[...i,r]}var a=new Set(["hipaa"]);function c2e(n){return C(n).filter((e)=>a.has(e))}
export{WZd,Rqn,nhr,ohr,rhr,c2e};
