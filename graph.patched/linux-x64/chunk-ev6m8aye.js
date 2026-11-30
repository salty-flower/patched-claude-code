// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{U,$h}from"./chunk-j7rrrdnv.js";import{p}from"./chunk-qrtx2q6a.js";import{Es}from"./chunk-cybgnmg8.js";var B2=Es({kind:"mcp_elicitation",payload:p(()=>$h((t)=>typeof t==="object"&&t!==null&&("serverName"in t)&&("params"in t))),result:p(()=>$h((t)=>typeof t==="object"&&t!==null)),default:{action:"cancel"},holdsTop:!0}),Dhe=Es({kind:"mcp_elicitation_waiting",payload:p(()=>$h((t)=>typeof t==="object"&&t!==null&&("serverName"in t)&&("params"in t))),result:p(()=>U(["dismiss","retry","cancel","cancelled"])),default:"cancelled"});function Ywi(t){return t===B2.kind||t===Dhe.kind}
export{B2,Dhe,Ywi};
