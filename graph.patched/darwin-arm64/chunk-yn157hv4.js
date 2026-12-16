// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{B,_m}from"./chunk-sdc2yvh4.js";import{f}from"./chunk-m9cwgt3r.js";import{zs}from"./chunk-c0s9zzba.js";var E5=zs({kind:"mcp_elicitation",payload:f(()=>_m((t)=>typeof t==="object"&&t!==null&&("serverName"in t)&&("params"in t))),result:f(()=>_m((t)=>typeof t==="object"&&t!==null)),default:{action:"cancel"},holdsTop:!0}),YTe=zs({kind:"mcp_elicitation_waiting",payload:f(()=>_m((t)=>typeof t==="object"&&t!==null&&("serverName"in t)&&("params"in t))),result:f(()=>B(["dismiss","retry","cancel","cancelled"])),default:"cancelled"});function pga(t){return t===E5.kind||t===YTe.kind}
export{E5,YTe,pga};
