// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{r,M,P,u,zr}from"./chunk-j7rrrdnv.js";import{p}from"./chunk-qrtx2q6a.js";import{Es}from"./chunk-cybgnmg8.js";function O0n(e,t){return t?`Create the project \u201C${e}\u201D and send this message?`:`Send this message to ${e}?`}var I0n="Choose Send again to confirm.",o=p(()=>u({projectName:r(),creates:M(),message:r()})),s=p(()=>zr("choice",[u({choice:P("send")}),u({choice:P("cancel")})])),jhi=Es({kind:"continue_in_projects_message",payload:o,result:s,default:{choice:"cancel"},hideWhile:[]});
export{O0n,I0n,jhi};
