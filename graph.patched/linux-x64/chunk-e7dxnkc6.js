// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{w,p}from"./chunk-rmwzrnq2.js";import{j,dT}from"./chunk-jrabtc4a.js";import{l}from"./chunk-xct2rwx3.js";import{a}from"./chunk-dwtesng1.js";import{JGn,FGe,n9a,Jar}from"./chunk-mns3hxfj.js";function oXi(d,s,m,i){let e=JGn(d),r=e!==null?Jar():null,n=r?.code==="hooks_held"?null:r;if(n!==null)a("goal_set",n.code,{origin:p("restored")});let t;if(e===null||n!==null){if(s((o)=>(t=o.activeGoal,o.activeGoal===void 0?o:{...o,activeGoal:void 0})),t!==void 0)FGe(t,"resume_swap");return}if(m.add(j(),"Stop","",n9a(e)),s((o)=>(t=o.activeGoal,{...o,activeGoal:{condition:e,iterations:i?.iterations??0,setAt:i?.setAt??Date.now(),...i?.lastReason!==void 0&&{lastReason:i.lastReason},origin:"restored",tokensAtStart:dT()}})),t!==void 0)FGe(t,"resume_swap");l("tengu_goal_restored_on_resume",{promptLength:e.length}),l("tengu_stop_hook_added",{promptLength:e.length,via:w("goal"),origin:p("restored")})}
export{oXi};
