// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Ur}from"./chunk-kpsx6rkm.js";import{DX}from"./chunk-s6kqsxxs.js";import{j}from"./chunk-0e40zycy.js";var A4r=new j(()=>({route:void 0}));function ROa({api_base_url:e,session_id:o,session_token:n}){return{address:`${e}/v2/ccr-sessions/${encodeURIComponent(o)}/mcp`,token:()=>Ur(DX).renewedToken??n}}
export{A4r,ROa};
