// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{d}from"./chunk-gxs6n6hw.js";import{sr,mc}from"./chunk-9y2jacz4.js";import{Fa,EJ}from"./chunk-rdtzmcha.js";import{oin}from"./chunk-7dha6x9p.js";function p1t(o){return mc()&&!o}async function GYn(o,e){let t=sr();if(!t)return!1;return oin("cloud_workflow_stop",()=>t.sendControlRequest({subtype:"stop_task",task_id:o})).then(()=>!0,(r)=>{let n=Fa(d(r),{maxCodeUnits:EJ});return e({key:"cloud-workflow-stop",kind:"feedback",text:`Couldn't stop the workflow: ${n}`,color:"error",priority:"immediate"}),!1})}
export{p1t,GYn};
