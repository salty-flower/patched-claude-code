// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{ft}from"./chunk-f7mq22yc.js";import{GA}from"./chunk-3j7e5m2d.js";import{QHd}from"./chunk-93zhfgjd.js";import{Rqa}from"./chunk-qcntct1a.js";function h2o(a,t){return QHd(a,(e)=>e.replace(/\.jsonl$/,t),(e)=>{if(e.namespace!=="transcript"||e.agentId===void 0)return;let n=["subagents",...e.agentRelPath??[],`agent-${e.agentId}${t}`],r=ft.sidecar(e.projectKey,e.sessionId,n);return n.length<=Rqa&&GA(r)===void 0?r:void 0})}
export{h2o};
