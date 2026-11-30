// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{r,v,M,O,u}from"./chunk-j7rrrdnv.js";import{p}from"./chunk-qrtx2q6a.js";var o=p(()=>u({path:r(),text:r(),chars:v().int().min(0),clipped:M().optional()}));function hno(){return{init_references:u({docs:O(o()),unavailable:O(u({path:r(),why:r()})).optional()}).optional()}}function lfr(){return{design_system:u({url:r().optional(),default:r().optional(),title:r().optional(),store:M().optional(),docs:O(o()).optional(),token_files:O(r()).optional(),unavailable:r().optional()}).optional()}}var t=p(()=>u({dir:r(),files:O(u({path:r(),bytes:v()})),skipped:O(u({path:r(),reason:r()}))})),gno=p(()=>u({type:t().optional(),system_url:r().optional(),system:t().optional(),skill_in_result:M(),capabilities_skill:M(),repl_tool:M().optional()}));
export{hno,lfr,gno};
