// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{s}from"./chunk-e49737k9.js";import{Rt,FT}from"./chunk-bvxf13mq.js";import{yr,D7n,CO,OCe,kHt,ic}from"./chunk-0sar3p2s.js";function Msr(){let e=FT("model"),t=e==="policySettings"||e==="flagSettings"?Rt().model:kHt()?.model??Rt().model,i=s.ANTHROPIC_MODEL||t||OCe()||void 0;return i&&myi(i,"persisted")||ic()}function myi(e,t){if(!yr(e))return CO(e)??void 0;return D7n(e,t)?void 0:e}
export{Msr,myi};
