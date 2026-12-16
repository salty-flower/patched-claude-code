// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{BAe}from"./chunk-4hqr7hjs.js";import{Yg}from"./chunk-3smqf0qk.js";import{tht}from"./chunk-cdkvx57g.js";import{Ptt}from"./chunk-cbssjta4.js";import{tut,qTt}from"./chunk-egdkppmh.js";import{NOn}from"./chunk-s1x2t6ty.js";import{qxe}from"./chunk-rnhy3ths.js";function DKo(e){if(Ptt(e.client,e.name)!==void 0)return"file_reference";if(NOn(e.meta)!==void 0&&tht.some((o)=>qxe(e.client,o)))return"listed_mark";if(Yg(e.client.config)===void 0&&BAe(e.client)===void 0)return;let{marked:r,unfilled:n,everyCall:i}=tut(e.schema);return r.length>0||n.length>0||i||qTt(e.schema).length>0?"schema_mark":void 0}
export{DKo};
