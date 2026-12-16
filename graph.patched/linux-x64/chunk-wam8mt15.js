// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{K}from"./chunk-jrabtc4a.js";import{Nre,wQe}from"./chunk-afbzhbet.js";import{iI,zr}from"./chunk-73xzgksk.js";import{Re}from"./chunk-zc52keft.js";var CKo=new Re(()=>({}));function rtd(s,d){if(d.name!==zr||!K())return;let l=s.call;s.call=async(n,e,f,c,m,p)=>{let i=CKo.peek(e.session),u=s.mcpInfo?.toolName??"";await i?.textTakenBack?.(u,n,e.toolUseId,e.agentId);let{allowGivenBy:o,toolUseId:r}=e,t=i?.reservedPageOf?.(r,wQe(Nre.peek(e.session)?.host,d)?.serverId===iI&&o!==void 0&&o.toolUseId===r&&(o.approver==="classifier"||o.approver==="auto_mode")),g=t===void 0?n:{...n,slug:t};return l(g,e,async(...v)=>{let a=await f(...v);if(a.behavior==="deny")i?.declinedInCall?.(r);return a},c,m,p)}}
export{CKo,rtd};
