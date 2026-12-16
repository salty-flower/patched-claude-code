// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{t}from"./chunk-nr4akrds.js";import{jOi,omr,r2,An}from"./chunk-zcwbv349.js";import{ist}from"./chunk-k1ba3eeg.js";import{createHash as g}from"crypto";function nUt(){let{value:e,source:r}=An(ist,null);return{flag:n(e),source:r}}function n(e){let{flag:r,problem:o}=jOi(e);if(o!==void 0)t(`org-config gate: ${ist} is malformed (${o}); treating as off`,{level:"warn"});return r}async function yQi(e,r,o){let a=await omr(ist,null,e,r,o);return a.served?{flag:n(a.value),source:"payload"}:void 0}function cOc(e=nUt,r=r2){let{flag:o,source:a}=e();return o.enabled||a==="fallback"&&r()}function SQi(e){let r=g("sha256").update(`org_config_gate:${e}`).digest("hex");return parseInt(r.slice(0,8),16)%100}function wQi(e,r){return e.enabled&&r<e.percent}
export{nUt,yQi,cOc,SQi,wQi};
