// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{C,B,u}from"./chunk-sdc2yvh4.js";import{f}from"./chunk-m9cwgt3r.js";import{m_t}from"./chunk-fhg842zg.js";function lvn(n){return e().safeParse(n).success}var e=f(()=>u({max_thinking_tokens:C().refine((n)=>Number.isInteger(n)).nullable().optional(),thinking_display:B(m_t).nullable().optional()})),eDr=`set_max_thinking_tokens: max_thinking_tokens must be an integer or null and thinking_display must be ${m_t.map((n)=>`"${n}"`).join(", ")}, or null`;
export{lvn,eDr};
