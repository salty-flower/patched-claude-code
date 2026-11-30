// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{qe,ye}from"./chunk-0sar3p2s.js";import{c,a}from"./chunk-ggw9fgdz.js";import{Ara,Rra}from"./chunk-5phkdm2a.js";function TQo(e){let r=Rra(e);if(r===null){a("feedback_refusal_memory","no_principal");return}c("feedback_refusal_memory"),qe((o)=>({...o,feedbackRefusedByServer:r}))}function pza(){let e=ye().feedbackRefusedByServer;if(typeof e?.principal==="string"&&typeof e.at==="number")Ara(e)}
export{TQo,pza};
