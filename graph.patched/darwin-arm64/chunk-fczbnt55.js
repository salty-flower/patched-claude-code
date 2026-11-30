// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{o,v,M,P,u}from"./chunk-e8dbbm3k.js";import{p}from"./chunk-9d17dr18.js";var e=p(()=>u({path:o(),text:o(),chars:v().int().min(0),clipped:M().optional()}));function qnr(){return{init_references:u({docs:P(e()),unavailable:P(u({path:o(),why:o()})).optional()}).optional()}}function Ffo(){return{design_system:u({url:o().optional(),default:o().optional(),title:o().optional(),store:M().optional(),docs:P(e()).optional(),token_files:P(o()).optional(),unavailable:o().optional()}).optional()}}var t=p(()=>u({dir:o(),files:P(u({path:o(),bytes:v()})),skipped:P(u({path:o(),reason:o()}))})),Ynr=p(()=>u({type:t().optional(),system_url:o().optional(),system:t().optional(),skill_in_result:M(),capabilities_skill:M(),repl_tool:M().optional()}));
export{qnr,Ffo,Ynr};
