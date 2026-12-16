// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{OC}from"./chunk-1vcpfzcw.js";import{yu}from"./chunk-4dsexsyv.js";import{randomUUID as u}from"crypto";function Ris(o,e,n,i,r){if(OC(e,"sessionId"),!i)return{url:`${o}/v1/sessions/${e}/events`,body:{events:n}};let s=yu(e);return{url:`${o}/v1/code/sessions/${encodeURIComponent(s)}/events`,body:{events:n.map((t)=>({payload:typeof t.uuid==="string"&&t.uuid?t:{...t,uuid:u()},...r&&{device_attestation:r}}))}}}
export{Ris};
