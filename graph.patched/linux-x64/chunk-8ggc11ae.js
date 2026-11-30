// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{K}from"./chunk-kpsx6rkm.js";import{P5,kze}from"./chunk-wc2vcex5.js";import{mR,gs}from"./chunk-v334rs6j.js";import{Fe}from"./chunk-qr777a8f.js";var zki="anthropic/workingToken",qat=new Fe(()=>({noLongerLive:new Set}));function bZa(i,s){if(s.name!==gs||!K())return;let d=i.call;i.call=async(n,e,r,a,l,t)=>{let f=qat.peek(e.session),p=i.mcpInfo?.toolName??"";await f?.textTakenBack?.(p,n,e.toolUseId,e.agentId);let o=kze(P5.peek(e.session)?.host,s)?.serverId===mR?await f?.savesSettled?.(p,n):void 0;if(o===void 0)return d(n,e,r,a,l,t);let{signal:m}=e.abortController,u=m.aborted,c=!1;try{let k=await d(n,e,r&&(async(...v)=>(await o.asking(),r(...v))),a,l,o.token===void 0?t:{...t,mcpCallMeta:{...t?.mcpCallMeta,[zki]:o.token}});return c=!0,k}finally{o.release(c||m.aborted&&!u)}}}
export{zki,qat,bZa};
