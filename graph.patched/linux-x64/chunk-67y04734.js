// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{it}from"./chunk-hjax8dv6.js";import{ib}from"./chunk-3jpq3514.js";import{gTl}from"./chunk-j4k181gr.js";import{XXi}from"./chunk-nvv5gs1v.js";function Nfr(a,t){return gTl(a,(e)=>e.replace(/\.jsonl$/,t),(e)=>{if(e.namespace!=="transcript"||e.agentId===void 0)return;let n=["subagents",...e.agentRelPath??[],`agent-${e.agentId}${t}`],r=it.sidecar(e.projectKey,e.sessionId,n);return n.length<=XXi&&ib(r)===void 0?r:void 0})}
export{Nfr};
