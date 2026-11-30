// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{t}from"./chunk-625sh1p3.js";import{BWs,cla,j$,On}from"./chunk-6bm6jz2w.js";import{A6e}from"./chunk-ryvjjedx.js";import{createHash as g}from"crypto";function rUt(){let{value:e,source:r}=On(A6e,null);return{flag:n(e),source:r}}function n(e){let{flag:r,problem:o}=BWs(e);if(o!==void 0)t(`org-config gate: ${A6e} is malformed (${o}); treating as off`,{level:"warn"});return r}async function Xni(e,r,o){let a=await cla(A6e,null,e,r,o);return a.served?{flag:n(a.value),source:"payload"}:void 0}function t_d(e=rUt,r=j$){let{flag:o,source:a}=e();return o.enabled||a==="fallback"&&r()}function Jni(e){let r=g("sha256").update(`org_config_gate:${e}`).digest("hex");return parseInt(r.slice(0,8),16)%100}function Qni(e,r){return e.enabled&&r<e.percent}
export{rUt,Xni,t_d,Jni,Qni};
