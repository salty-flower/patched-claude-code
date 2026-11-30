// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{o,v,M,O,U,P,u,Vo}from"./chunk-e8dbbm3k.js";import{ES}from"./chunk-0dhtd7pr.js";import{p}from"./chunk-9d17dr18.js";import{bs}from"./chunk-ek5mc0ec.js";var ysn=200;function c0n(e,t){return e===null?"no messages yet":`active ${ES(new Date(e),{now:t})}`}var n=p(()=>u({sends:U(["message","brief"]),newProjectName:o(),projects:P(u({id:o(),name:o(),lastMessageAtMs:v().nullable()})).max(ysn),truncated:M(),listError:o().optional()})),r=p(()=>Vo("choice",[u({choice:O("new")}),u({choice:O("existing"),projectId:o()}),u({choice:O("cancel")})])),T_i=bs({kind:"continue_in_projects_target",payload:n,result:r,default:{choice:"cancel"},hideWhile:[]});
export{ysn,c0n,T_i};
