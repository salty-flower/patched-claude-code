// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{n,P,H,u,Vo}from"./chunk-sdc2yvh4.js";import{f}from"./chunk-m9cwgt3r.js";import{zs}from"./chunk-c0s9zzba.js";var O6s="What should the message say?";function I6s(e){return e.creates?`Sent as you to a new Claude Project, \u201C${e.projectName}\u201D, after you confirm it.`:`Sent as you to ${e.projectName}, after you confirm it.`}var o=f(()=>u({projectName:n(),creates:P()})),t=f(()=>Vo("choice",[u({choice:H("send"),message:n()}),u({choice:H("cancel")})])),Nta=zs({kind:"continue_in_projects_compose",payload:o,result:t,default:{choice:"cancel"},hideWhile:[]});
export{O6s,I6s,Nta};
