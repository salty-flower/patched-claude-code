// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Ye,ye}from"./chunk-zcwbv349.js";import{c,a}from"./chunk-g34f0fj3.js";import{Ftl,$tl}from"./chunk-3nvd5yhw.js";function z0r(e){let r=$tl(e);if(r===null){a("feedback_refusal_memory","no_principal");return}c("feedback_refusal_memory"),Ye((o)=>({...o,feedbackRefusedByServer:r}))}function ezl(){let e=ye().feedbackRefusedByServer;if(typeof e?.principal==="string"&&typeof e.at==="number")Ftl(e)}
export{z0r,ezl};
