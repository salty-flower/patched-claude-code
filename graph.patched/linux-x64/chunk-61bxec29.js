// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{r,v,M,P,U,O,u,zr}from"./chunk-j7rrrdnv.js";import{kS}from"./chunk-n8aejt4a.js";import{p}from"./chunk-qrtx2q6a.js";import{Es}from"./chunk-cybgnmg8.js";var Qon=200;function L0n(e,t){return e===null?"no messages yet":`active ${kS(new Date(e),{now:t})}`}var n=p(()=>u({sends:U(["message","brief"]),newProjectName:r(),projects:O(u({id:r(),name:r(),lastMessageAtMs:v().nullable()})).max(Qon),truncated:M(),listError:r().optional()})),o=p(()=>zr("choice",[u({choice:P("new")}),u({choice:P("existing"),projectId:r()}),u({choice:P("cancel")})])),Yhi=Es({kind:"continue_in_projects_target",payload:n,result:o,default:{choice:"cancel"},hideWhile:[]});
export{Qon,L0n,Yhi};
