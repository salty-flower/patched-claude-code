// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{n,M,x,u,Ko}from"./chunk-pkcz3wzh.js";import{f}from"./chunk-m2j3hc35.js";import{Ks}from"./chunk-e6vhpy9b.js";function wno(e,t){return t?`Create the project \u201C${e}\u201D and send this message?`:`Send this message to ${e}?`}var bno="Choose Send again to confirm.",o=f(()=>u({projectName:n(),creates:M(),message:n()})),s=f(()=>Ko("choice",[u({choice:x("send")}),u({choice:x("cancel")})])),Raa=Ks({kind:"continue_in_projects_message",payload:o,result:s,default:{choice:"cancel"},hideWhile:[]});
export{wno,bno,Raa};
