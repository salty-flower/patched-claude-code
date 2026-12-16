// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{xT}from"./chunk-14hzcvc2.js";import{gu}from"./chunk-7cgtp6xd.js";import{randomUUID as u}from"crypto";function yss(o,e,n,i,r){if(xT(e,"sessionId"),!i)return{url:`${o}/v1/sessions/${e}/events`,body:{events:n}};let s=gu(e);return{url:`${o}/v1/code/sessions/${encodeURIComponent(s)}/events`,body:{events:n.map((t)=>({payload:typeof t.uuid==="string"&&t.uuid?t:{...t,uuid:u()},...r&&{device_attestation:r}}))}}}
export{yss};
