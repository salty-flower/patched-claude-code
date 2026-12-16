// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{r}from"./chunk-3sgya0kt.js";import{vt,ET}from"./chunk-whq6dad7.js";import{cr,QCo,yL,eFe,zqt,Uc}from"./chunk-zcwbv349.js";function l2r(){let e=ET("model"),t=e==="policySettings"||e==="flagSettings"?vt().model:zqt()?.model??vt().model,i=r.ANTHROPIC_MODEL||t||eFe()||void 0;return i&&Eca(i,"persisted")||Uc()}function Eca(e,t){if(!cr(e))return yL(e)??void 0;return QCo(e,t)?void 0:e}
export{l2r,Eca};
