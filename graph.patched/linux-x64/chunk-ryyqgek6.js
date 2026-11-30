// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{B,Zb}from"./chunk-kpsx6rkm.js";import{S,f}from"./chunk-50aq63vs.js";import{a}from"./chunk-maknrb5e.js";import{l}from"./chunk-za45hsjw.js";import{v0r,cMe,YQi,T0r}from"./chunk-p618frk2.js";function qsi(d,s,m,i){let e=v0r(d),r=e!==null?T0r():null,n=r?.code==="hooks_held"?null:r;if(n!==null)l("goal_set",n.code,{origin:f("restored")});let t;if(e===null||n!==null){if(s((o)=>(t=o.activeGoal,o.activeGoal===void 0?o:{...o,activeGoal:void 0})),t!==void 0)cMe(t,"resume_swap");return}if(m.add(B(),"Stop","",YQi(e)),s((o)=>(t=o.activeGoal,{...o,activeGoal:{condition:e,iterations:i?.iterations??0,setAt:i?.setAt??Date.now(),...i?.lastReason!==void 0&&{lastReason:i.lastReason},origin:"restored",tokensAtStart:Zb()}})),t!==void 0)cMe(t,"resume_swap");a("tengu_goal_restored_on_resume",{promptLength:e.length}),a("tengu_stop_hook_added",{promptLength:e.length,via:S("goal"),origin:f("restored")})}
export{qsi};
