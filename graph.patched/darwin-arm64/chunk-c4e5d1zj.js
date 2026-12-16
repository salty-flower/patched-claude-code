// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{n,C,P,H,B,x,u,Vo}from"./chunk-sdc2yvh4.js";import{Dk}from"./chunk-dewrx3y1.js";import{f}from"./chunk-m9cwgt3r.js";import{zs}from"./chunk-c0s9zzba.js";var mxn=200;function coo(e,t){return e===null?"no messages yet":`active ${Dk(new Date(e),{now:t})}`}var o=f(()=>u({sends:B(["message","brief"]),newProjectName:n(),projects:x(u({id:n(),name:n(),lastMessageAtMs:C().nullable()})).max(mxn),truncated:P(),listError:n().optional()})),r=f(()=>Vo("choice",[u({choice:H("new")}),u({choice:H("existing"),projectId:n()}),u({choice:H("cancel")})])),Ada=zs({kind:"continue_in_projects_target",payload:o,result:r,default:{choice:"cancel"},hideWhile:[]});
export{mxn,coo,Ada};
