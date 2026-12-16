// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{T,B,u}from"./chunk-pkcz3wzh.js";import{f}from"./chunk-m2j3hc35.js";import{L_t}from"./chunk-23hcwkkt.js";function FAn(n){return e().safeParse(n).success}var e=f(()=>u({max_thinking_tokens:T().refine((n)=>Number.isInteger(n)).nullable().optional(),thinking_display:B(L_t).nullable().optional()})),JDr=`set_max_thinking_tokens: max_thinking_tokens must be an integer or null and thinking_display must be ${L_t.map((n)=>`"${n}"`).join(", ")}, or null`;
export{FAn,JDr};
