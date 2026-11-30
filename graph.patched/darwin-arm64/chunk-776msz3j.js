// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{U,Oh}from"./chunk-e8dbbm3k.js";import{p}from"./chunk-9d17dr18.js";import{bs}from"./chunk-ek5mc0ec.js";var Yz=bs({kind:"mcp_elicitation",payload:p(()=>Oh((t)=>typeof t==="object"&&t!==null&&("serverName"in t)&&("params"in t))),result:p(()=>Oh((t)=>typeof t==="object"&&t!==null)),default:{action:"cancel"},holdsTop:!0}),Yhe=bs({kind:"mcp_elicitation_waiting",payload:p(()=>Oh((t)=>typeof t==="object"&&t!==null&&("serverName"in t)&&("params"in t))),result:p(()=>U(["dismiss","retry","cancel","cancelled"])),default:"cancelled"});function nEi(t){return t===Yz.kind||t===Yhe.kind}
export{Yz,Yhe,nEi};
