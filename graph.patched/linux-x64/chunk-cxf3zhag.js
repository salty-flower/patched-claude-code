// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{r}from"./chunk-yqe5b9pc.js";import{Ct,EA}from"./chunk-qzxj00db.js";import{cr,Xvo,hD,BNe,h5t,Uc}from"./chunk-v1kyay09.js";function uWr(){let e=EA("model"),t=e==="policySettings"||e==="flagSettings"?Ct().model:h5t()?.model??Ct().model,i=r.ANTHROPIC_MODEL||t||BNe()||void 0;return i&&Qla(i,"persisted")||Uc()}function Qla(e,t){if(!cr(e))return hD(e)??void 0;return Xvo(e,t)?void 0:e}
export{uWr,Qla};
