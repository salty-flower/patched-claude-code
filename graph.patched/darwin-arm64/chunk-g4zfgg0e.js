// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{o,M,O,u,Vo}from"./chunk-e8dbbm3k.js";import{p}from"./chunk-9d17dr18.js";import{bs}from"./chunk-ek5mc0ec.js";function i0n(e,t){return t?`Create the project \u201C${e}\u201D and send this message?`:`Send this message to ${e}?`}var a0n="Choose Send again to confirm.",s=p(()=>u({projectName:o(),creates:M(),message:o()})),n=p(()=>Vo("choice",[u({choice:O("send")}),u({choice:O("cancel")})])),y_i=bs({kind:"continue_in_projects_message",payload:s,result:n,default:{choice:"cancel"},hideWhile:[]});
export{i0n,a0n,y_i};
