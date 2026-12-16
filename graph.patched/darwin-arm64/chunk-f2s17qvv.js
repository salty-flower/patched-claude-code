// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{To}from"./chunk-fq96j556.js";import{Cre}from"./chunk-zb8z57v8.js";import{j}from"./chunk-q3r3pmdc.js";var uTr=new j(()=>({route:void 0}));function Xxl({api_base_url:e,session_id:o,session_token:n}){return{address:`${e}/v2/ccr-sessions/${encodeURIComponent(o)}/mcp`,token:()=>To(Cre).renewedToken??n}}
export{uTr,Xxl};
