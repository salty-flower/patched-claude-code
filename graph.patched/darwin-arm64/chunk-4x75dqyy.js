// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{V}from"./chunk-bhankhfx.js";import{N3,MGe}from"./chunk-j5wjkgmf.js";import{_R,_s}from"./chunk-tzv1r99n.js";import{Fe}from"./chunk-515c3dzf.js";var $vi="anthropic/workingToken",plt=new Fe(()=>({noLongerLive:new Set}));function Mtl(i,s){if(s.name!==_s||!V())return;let d=i.call;i.call=async(n,e,r,a,l,t)=>{let f=plt.peek(e.session),p=i.mcpInfo?.toolName??"";await f?.textTakenBack?.(p,n,e.toolUseId,e.agentId);let o=MGe(N3.peek(e.session)?.host,s)?.serverId===_R?await f?.savesSettled?.(p,n):void 0;if(o===void 0)return d(n,e,r,a,l,t);let{signal:m}=e.abortController,u=m.aborted,c=!1;try{let k=await d(n,e,r&&(async(...v)=>(await o.asking(),r(...v))),a,l,o.token===void 0?t:{...t,mcpCallMeta:{...t?.mcpCallMeta,[$vi]:o.token}});return c=!0,k}finally{o.release(c||m.aborted&&!u)}}}
export{$vi,plt,Mtl};
