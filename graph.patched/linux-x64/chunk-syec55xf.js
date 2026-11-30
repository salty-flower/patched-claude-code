// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{r,M,P,u,zr}from"./chunk-j7rrrdnv.js";import{p}from"./chunk-qrtx2q6a.js";import{Es}from"./chunk-cybgnmg8.js";var ets="What should the message say?";function tts(e){return e.creates?`Sent as you to a new Claude Project, \u201C${e.projectName}\u201D, after you confirm it.`:`Sent as you to ${e.projectName}, after you confirm it.`}var o=p(()=>u({projectName:r(),creates:M()})),t=p(()=>zr("choice",[u({choice:P("send"),message:r()}),u({choice:P("cancel")})])),gdi=Es({kind:"continue_in_projects_compose",payload:o,result:t,default:{choice:"cancel"},hideWhile:[]});
export{ets,tts,gdi};
