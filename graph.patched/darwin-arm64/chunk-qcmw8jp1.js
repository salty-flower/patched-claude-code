// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{it}from"./chunk-dym8vc70.js";import{lb}from"./chunk-2nxxkka9.js";import{SAl}from"./chunk-nd1c0sa6.js";import{BQi}from"./chunk-he0djp1s.js";function vpo(a,t){return SAl(a,(e)=>e.replace(/\.jsonl$/,t),(e)=>{if(e.namespace!=="transcript"||e.agentId===void 0)return;let n=["subagents",...e.agentRelPath??[],`agent-${e.agentId}${t}`],r=it.sidecar(e.projectKey,e.sessionId,n);return n.length<=BQi&&lb(r)===void 0?r:void 0})}
export{vpo};
