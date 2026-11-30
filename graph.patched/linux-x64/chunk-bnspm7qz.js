// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{qe,ye}from"./chunk-6bm6jz2w.js";import{c,l}from"./chunk-za45hsjw.js";import{Fna,$na}from"./chunk-14sqc5qa.js";function TJr(e){let r=$na(e);if(r===null){l("feedback_refusal_memory","no_principal");return}c("feedback_refusal_memory"),qe((o)=>({...o,feedbackRefusedByServer:r}))}function hGa(){let e=ye().feedbackRefusedByServer;if(typeof e?.principal==="string"&&typeof e.at==="number")Fna(e)}
export{TJr,hGa};
