// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{t}from"./chunk-6h7haswc.js";import{qxi,zfr,ZW,vn}from"./chunk-v1kyay09.js";import{Vrt}from"./chunk-j5jgwhwp.js";import{createHash as g}from"crypto";function OUt(){let{value:e,source:r}=vn(Vrt,null);return{flag:n(e),source:r}}function n(e){let{flag:r,problem:o}=qxi(e);if(o!==void 0)t(`org-config gate: ${Vrt} is malformed (${o}); treating as off`,{level:"warn"});return r}async function OXi(e,r,o){let a=await zfr(Vrt,null,e,r,o);return a.served?{flag:n(a.value),source:"payload"}:void 0}function dRc(e=OUt,r=ZW){let{flag:o,source:a}=e();return o.enabled||a==="fallback"&&r()}function IXi(e){let r=g("sha256").update(`org_config_gate:${e}`).digest("hex");return parseInt(r.slice(0,8),16)%100}function MXi(e,r){return e.enabled&&r<e.percent}
export{OUt,OXi,dRc,IXi,MXi};
