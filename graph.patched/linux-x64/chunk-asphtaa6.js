// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{n,T,M,P,u}from"./chunk-pkcz3wzh.js";import{f}from"./chunk-m2j3hc35.js";var o=f(()=>u({path:n(),text:n(),chars:T().int().min(0),clipped:M().optional()}));function QUr(){return{init_references:u({docs:P(o()),unavailable:P(u({path:n(),why:n()})).optional()}).optional()}}function Hjo(){return{design_system:u({url:n().optional(),default:n().optional(),title:n().optional(),store:M().optional(),docs:P(o()).optional(),token_files:P(n()).optional(),unavailable:n().optional()}).optional()}}var t=f(()=>u({dir:n(),files:P(u({path:n(),bytes:T()})),skipped:P(u({path:n(),reason:n()}))})),ZUr=f(()=>u({type:t().optional(),system_url:n().optional(),system:t().optional(),skill_in_result:M(),capabilities_skill:M(),repl_tool:M().optional()}));
export{QUr,Hjo,ZUr};
