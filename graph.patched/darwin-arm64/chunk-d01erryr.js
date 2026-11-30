// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{pUl,mUl,Opt}from"./chunk-xapzqsj2.js";function R2e(n){if(n.type!=="attachment")return;let{attachment:e,uuid:r}=n;if(!(e.type==="poll_events"&&pUl(e.kinds)&&Array.isArray(e.envelopes)))return;let o=e.envelopes.flatMap((t)=>mUl(t)??[]);return o.length===e.envelopes.length?o.map((t,s)=>({type:"tool_result",tool_use_id:`script_${r}_${s}`,content:Opt(t,[e.media?.[s]??[]])})):void 0}export{R2e};
