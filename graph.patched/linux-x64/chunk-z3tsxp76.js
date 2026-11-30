// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{P,u,zr}from"./chunk-j7rrrdnv.js";import{p}from"./chunk-qrtx2q6a.js";import{Es}from"./chunk-cybgnmg8.js";var BDn="Remote Control is off, so this session can\u2019t be sent",jDn="/send-to-project needs Remote Control so a Claude Project can read this session.",nts="Turn on Remote Control and send",o=p(()=>u({})),e=p(()=>zr("choice",[u({choice:P("turn_on")}),u({choice:P("no")})])),_di=Es({kind:"continue_in_projects_remote_control",payload:o,result:e,default:{choice:"no"},hideWhile:["panel","draft"]});
export{BDn,jDn,nts,_di};
