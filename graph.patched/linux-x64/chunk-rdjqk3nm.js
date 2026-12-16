// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{p}from"./chunk-rmwzrnq2.js";import{c}from"./chunk-dwtesng1.js";function LVs(o){let t=[];for(let r of Object.values(o.all())){if(r.type!=="local_workflow"||r.status!=="running")continue;for(let[e,s]of r.agentControllers??[]){let l=r.workflowProgress.find((n)=>n.type==="workflow_agent"&&n.agentId===e);t.push({agentId:e,controller:s,label:l?.type==="workflow_agent"?l.label:void 0,workflow:r})}}return t}function NBt(o,t){return LVs(t).find((r)=>r.agentId===o)}function a(o,t,r,e,s){let l=!1;if(e.update(o,(n)=>{if(n.status!=="running")return n;let i=n.agentControllers?.get(t);if(i&&!i.signal.aborted)i.abort(new DOMException(r,"AbortError")),l=!0;return n}),l)c(r==="user-skip"?"task_local_workflow_skip_agent":"task_local_workflow_retry_agent",{source:p(s)});return l}function Wvt(o,t,r,e="user"){return a(o,t,"user-skip",r,e)}function ixn(o,t,r){return a(o,t,"user-retry",r,"user")}
export{LVs,NBt,Wvt,ixn};
