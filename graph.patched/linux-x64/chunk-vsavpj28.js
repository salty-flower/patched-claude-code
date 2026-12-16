// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{B,xm}from"./chunk-pkcz3wzh.js";import{f}from"./chunk-m2j3hc35.js";import{Ks}from"./chunk-e6vhpy9b.js";var hY=Ks({kind:"mcp_elicitation",payload:f(()=>xm((t)=>typeof t==="object"&&t!==null&&("serverName"in t)&&("params"in t))),result:f(()=>xm((t)=>typeof t==="object"&&t!==null)),default:{action:"cancel"},holdsTop:!0}),NAe=Ks({kind:"mcp_elicitation_waiting",payload:f(()=>xm((t)=>typeof t==="object"&&t!==null&&("serverName"in t)&&("params"in t))),result:f(()=>B(["dismiss","retry","cancel","cancelled"])),default:"cancelled"});function mma(t){return t===hY.kind||t===NAe.kind}
export{hY,NAe,mma};
