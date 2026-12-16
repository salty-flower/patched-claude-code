// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{n,P,H,u,Vo}from"./chunk-sdc2yvh4.js";import{f}from"./chunk-m9cwgt3r.js";import{zs}from"./chunk-c0s9zzba.js";function aoo(e,t){return t?`Create the project \u201C${e}\u201D and send this message?`:`Send this message to ${e}?`}var loo="Choose Send again to confirm.",o=f(()=>u({projectName:n(),creates:P(),message:n()})),s=f(()=>Vo("choice",[u({choice:H("send")}),u({choice:H("cancel")})])),gda=zs({kind:"continue_in_projects_message",payload:o,result:s,default:{choice:"cancel"},hideWhile:[]});
export{aoo,loo,gda};
