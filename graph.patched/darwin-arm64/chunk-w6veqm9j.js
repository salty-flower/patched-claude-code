// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{o,M,O,u,Vo}from"./chunk-e8dbbm3k.js";import{p}from"./chunk-9d17dr18.js";import{bs}from"./chunk-ek5mc0ec.js";var Vts="What should the message say?";function Kts(e){return e.creates?`Sent as you to a new Claude Project, \u201C${e.projectName}\u201D, after you confirm it.`:`Sent as you to ${e.projectName}, after you confirm it.`}var t=p(()=>u({projectName:o(),creates:M()})),c=p(()=>Vo("choice",[u({choice:O("send"),message:o()}),u({choice:O("cancel")})])),sci=bs({kind:"continue_in_projects_compose",payload:t,result:c,default:{choice:"cancel"},hideWhile:[]});
export{Vts,Kts,sci};
