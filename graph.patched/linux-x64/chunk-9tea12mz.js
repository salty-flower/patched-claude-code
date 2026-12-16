// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{d}from"./chunk-dw4qt6hy.js";import{sr,mc}from"./chunk-7tbe9gpr.js";import{Na,_J}from"./chunk-tece53qa.js";import{wsn}from"./chunk-5hjb9e14.js";function jFt(o){return mc()&&!o}async function Q9n(o,e){let t=sr();if(!t)return!1;return wsn("cloud_workflow_stop",()=>t.sendControlRequest({subtype:"stop_task",task_id:o})).then(()=>!0,(r)=>{let n=Na(d(r),{maxCodeUnits:_J});return e({key:"cloud-workflow-stop",kind:"feedback",text:`Couldn't stop the workflow: ${n}`,color:"error",priority:"immediate"}),!1})}
export{jFt,Q9n};
