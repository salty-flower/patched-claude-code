// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Ye,ye}from"./chunk-v1kyay09.js";import{c,a}from"./chunk-dwtesng1.js";import{TQa,AQa}from"./chunk-ydtc05rq.js";function P0r(e){let r=AQa(e);if(r===null){a("feedback_refusal_memory","no_principal");return}c("feedback_refusal_memory"),Ye((o)=>({...o,feedbackRefusedByServer:r}))}function RGl(){let e=ye().feedbackRefusedByServer;if(typeof e?.principal==="string"&&typeof e.at==="number")TQa(e)}
export{P0r,RGl};
