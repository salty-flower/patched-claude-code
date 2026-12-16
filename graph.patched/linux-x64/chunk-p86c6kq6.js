// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{ft}from"./chunk-9sean2jj.js";import{WE}from"./chunk-wr2gymw5.js";import{mCd}from"./chunk-z147j0ra.js";import{sqa}from"./chunk-ecf6shrc.js";function hWo(a,t){return mCd(a,(e)=>e.replace(/\.jsonl$/,t),(e)=>{if(e.namespace!=="transcript"||e.agentId===void 0)return;let n=["subagents",...e.agentRelPath??[],`agent-${e.agentId}${t}`],r=ft.sidecar(e.projectKey,e.sessionId,n);return n.length<=sqa&&WE(r)===void 0?r:void 0})}
export{hWo};
