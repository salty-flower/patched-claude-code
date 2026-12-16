// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{H,u,Vo}from"./chunk-sdc2yvh4.js";import{f}from"./chunk-m9cwgt3r.js";import{zs}from"./chunk-c0s9zzba.js";var tto="Remote Control is off, so this session can\u2019t be sent",nto="/send-to-project needs Remote Control so a Claude Project can read this session.",P6s="Turn on Remote Control and send",o=f(()=>u({})),e=f(()=>Vo("choice",[u({choice:H("turn_on")}),u({choice:H("no")})])),Fta=zs({kind:"continue_in_projects_remote_control",payload:o,result:e,default:{choice:"no"},hideWhile:["panel","draft"]});
export{tto,nto,P6s,Fta};
