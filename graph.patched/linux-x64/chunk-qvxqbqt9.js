// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{$he}from"./chunk-7mxy75gs.js";import{Eh}from"./chunk-yevs3b16.js";import{hQe}from"./chunk-jqvs1zpa.js";import{QKe}from"./chunk-7zme13am.js";import{E9e,Jat}from"./chunk-11h2rt3r.js";import{Din}from"./chunk-fva37ff7.js";import{bye}from"./chunk-26vfh9c9.js";function Egr(e){if(QKe(e.client,e.name)!==void 0)return"file_reference";if(Din(e.meta)!==void 0&&hQe.some((o)=>bye(e.client,o)))return"listed_mark";if(Eh(e.client.config)===void 0&&$he(e.client)===void 0)return;let{marked:r,unfilled:n,everyCall:i}=E9e(e.schema);return r.length>0||n.length>0||i||Jat(e.schema).length>0?"schema_mark":void 0}
export{Egr};
