// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{s}from"./chunk-xc5r471z.js";import{Rt,NT}from"./chunk-xygbzv11.js";import{yo,q9n,vP,gAe,JMt,sc}from"./chunk-6bm6jz2w.js";function nso(){let e=NT("model"),t=e==="policySettings"||e==="flagSettings"?Rt().model:JMt()?.model??Rt().model,i=s.ANTHROPIC_MODEL||t||gAe()||void 0;return i&&i_i(i,"persisted")||sc()}function i_i(e,t){if(!yo(e))return vP(e)??void 0;return q9n(e,t)?void 0:e}
export{nso,i_i};
