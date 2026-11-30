// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{O,u,Vo}from"./chunk-e8dbbm3k.js";import{p}from"./chunk-9d17dr18.js";import{bs}from"./chunk-ek5mc0ec.js";var lDn="Remote Control is off, so this session can\u2019t be sent",dDn="/send-to-project needs Remote Control so a Claude Project can read this session.",qts="Turn on Remote Control and send",o=p(()=>u({})),e=p(()=>Vo("choice",[u({choice:O("turn_on")}),u({choice:O("no")})])),ici=bs({kind:"continue_in_projects_remote_control",payload:o,result:e,default:{choice:"no"},hideWhile:["panel","draft"]});
export{lDn,dDn,qts,ici};
