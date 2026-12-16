// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{n,T,M,x,B,P,u,Ko}from"./chunk-pkcz3wzh.js";import{Mk}from"./chunk-w3qzh7b4.js";import{f}from"./chunk-m2j3hc35.js";import{Ks}from"./chunk-e6vhpy9b.js";var jxn=200;function xno(e,t){return e===null?"no messages yet":`active ${Mk(new Date(e),{now:t})}`}var o=f(()=>u({sends:B(["message","brief"]),newProjectName:n(),projects:P(u({id:n(),name:n(),lastMessageAtMs:T().nullable()})).max(jxn),truncated:M(),listError:n().optional()})),r=f(()=>Ko("choice",[u({choice:x("new")}),u({choice:x("existing"),projectId:n()}),u({choice:x("cancel")})])),tla=Ks({kind:"continue_in_projects_target",payload:o,result:r,default:{choice:"cancel"},hideWhile:[]});
export{jxn,xno,tla};
