// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{x,u,Ko}from"./chunk-pkcz3wzh.js";import{f}from"./chunk-m2j3hc35.js";import{Ks}from"./chunk-e6vhpy9b.js";var Eeo="Remote Control is off, so this session can\u2019t be sent",veo="/send-to-project needs Remote Control so a Claude Project can read this session.",Lzs="Turn on Remote Control and send",o=f(()=>u({})),e=f(()=>Ko("choice",[u({choice:x("turn_on")}),u({choice:x("no")})])),kea=Ks({kind:"continue_in_projects_remote_control",payload:o,result:e,default:{choice:"no"},hideWhile:["panel","draft"]});
export{Eeo,veo,Lzs,kea};
