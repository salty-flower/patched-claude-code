// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{t}from"./chunk-nr4akrds.js";import{v}from"./chunk-shk5kwby.js";function Bnc(n){switch(n){case"hipaa":return"HIPAA";case"zdr":return"ZDR (Zero Data Retention)";default:return t(`Unknown compliance_taint '${n}' from policyLimits`,{level:"warn"}),r}}var r="Organization policy",m4n="Per your organization's policy, some features are limited",mgr="HIPAA configured",o=new Set(["hipaa","zdr"]);function hgr(n){return o.has(n)||!1}function ggr(n){let e=v(n),i=e.filter(hgr);if(i.length===e.length)return i;return t(`Unknown compliance_taint values from policyLimits (${e.length-i.length})`,{level:"warn"}),[...i,r]}var a=new Set(["hipaa"]);function k6e(n){return v(n).filter((e)=>a.has(e))}
export{Bnc,m4n,mgr,hgr,ggr,k6e};
