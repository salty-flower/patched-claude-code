// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{tve}from"./chunk-dgp87y5z.js";import{Jg}from"./chunk-pstxtxxr.js";import{wht}from"./chunk-hj95vbcf.js";import{Mtt}from"./chunk-q7mgyxnz.js";import{Sut,yTt}from"./chunk-yvp53nec.js";import{mIn}from"./chunk-m9zc4mvk.js";import{uxe}from"./chunk-k9tdnap9.js";function xVo(e){if(Mtt(e.client,e.name)!==void 0)return"file_reference";if(mIn(e.meta)!==void 0&&wht.some((o)=>uxe(e.client,o)))return"listed_mark";if(Jg(e.client.config)===void 0&&tve(e.client)===void 0)return;let{marked:r,unfilled:n,everyCall:i}=Sut(e.schema);return r.length>0||n.length>0||i||yTt(e.schema).length>0?"schema_mark":void 0}
export{xVo};
