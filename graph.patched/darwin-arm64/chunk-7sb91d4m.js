// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{ege}from"./chunk-k7bhtjh4.js";import{Th}from"./chunk-d0p8py08.js";import{OQe}from"./chunk-rd8rj02v.js";import{cVe}from"./chunk-jq3r9vdf.js";import{NYe,glt}from"./chunk-980t0fnt.js";import{ian}from"./chunk-6d4h7s8g.js";import{Dye}from"./chunk-12bm84bm.js";function p_o(e){if(cVe(e.client,e.name)!==void 0)return"file_reference";if(ian(e.meta)!==void 0&&OQe.some((o)=>Dye(e.client,o)))return"listed_mark";if(Th(e.client.config)===void 0&&ege(e.client)===void 0)return;let{marked:r,unfilled:n,everyCall:i}=NYe(e.schema);return r.length>0||n.length>0||i||glt(e.schema).length>0?"schema_mark":void 0}
export{p_o};
