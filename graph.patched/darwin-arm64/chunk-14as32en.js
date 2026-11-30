// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{t}from"./chunk-7f9wwz2z.js";import{cGs,eca,z$,xn}from"./chunk-0sar3p2s.js";import{F4e}from"./chunk-ta66jpx1.js";import{createHash as g}from"crypto";function xUt(){let{value:e,source:r}=xn(F4e,null);return{flag:n(e),source:r}}function n(e){let{flag:r,problem:o}=cGs(e);if(o!==void 0)t(`org-config gate: ${F4e} is malformed (${o}); treating as off`,{level:"warn"});return r}async function Rri(e,r,o){let a=await eca(F4e,null,e,r,o);return a.served?{flag:n(a.value),source:"payload"}:void 0}function fSd(e=xUt,r=z$){let{flag:o,source:a}=e();return o.enabled||a==="fallback"&&r()}function xri(e){let r=g("sha256").update(`org_config_gate:${e}`).digest("hex");return parseInt(r.slice(0,8),16)%100}function Ori(e,r){return e.enabled&&r<e.percent}
export{xUt,Rri,fSd,xri,Ori};
