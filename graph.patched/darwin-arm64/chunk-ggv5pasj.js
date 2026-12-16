// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{V}from"./chunk-fq96j556.js";import{zre,OQe}from"./chunk-knhx436d.js";import{cI,zr}from"./chunk-fkyy2fbg.js";import{Re}from"./chunk-3tyvygsn.js";var NVo=new Re(()=>({}));function Crd(s,d){if(d.name!==zr||!V())return;let l=s.call;s.call=async(n,e,f,c,m,p)=>{let i=NVo.peek(e.session),u=s.mcpInfo?.toolName??"";await i?.textTakenBack?.(u,n,e.toolUseId,e.agentId);let{allowGivenBy:o,toolUseId:r}=e,t=i?.reservedPageOf?.(r,OQe(zre.peek(e.session)?.host,d)?.serverId===cI&&o!==void 0&&o.toolUseId===r&&(o.approver==="classifier"||o.approver==="auto_mode")),g=t===void 0?n:{...n,slug:t};return l(g,e,async(...v)=>{let a=await f(...v);if(a.behavior==="deny")i?.declinedInCall?.(r);return a},c,m,p)}}
export{NVo,Crd};
