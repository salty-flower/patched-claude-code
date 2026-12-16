// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{n,C,P,x,u}from"./chunk-sdc2yvh4.js";import{f}from"./chunk-m9cwgt3r.js";var o=f(()=>u({path:n(),text:n(),chars:C().int().min(0),clipped:P().optional()}));function YUr(){return{init_references:u({docs:x(o()),unavailable:x(u({path:n(),why:n()})).optional()}).optional()}}function Hjo(){return{design_system:u({url:n().optional(),default:n().optional(),title:n().optional(),store:P().optional(),docs:x(o()).optional(),token_files:x(n()).optional(),unavailable:n().optional()}).optional()}}var t=f(()=>u({dir:n(),files:x(u({path:n(),bytes:C()})),skipped:x(u({path:n(),reason:n()}))})),XUr=f(()=>u({type:t().optional(),system_url:n().optional(),system:t().optional(),skill_in_result:P(),capabilities_skill:P(),repl_tool:P().optional()}));
export{YUr,Hjo,XUr};
