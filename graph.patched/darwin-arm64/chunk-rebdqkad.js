// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{w,p}from"./chunk-xw6rnqhx.js";import{W,cC}from"./chunk-fq96j556.js";import{l}from"./chunk-8b9dd5cn.js";import{a}from"./chunk-g34f0fj3.js";import{t6n,nGe,bJa,Fdr}from"./chunk-n05smamy.js";function RJi(d,s,m,i){let e=t6n(d),r=e!==null?Fdr():null,n=r?.code==="hooks_held"?null:r;if(n!==null)a("goal_set",n.code,{origin:p("restored")});let t;if(e===null||n!==null){if(s((o)=>(t=o.activeGoal,o.activeGoal===void 0?o:{...o,activeGoal:void 0})),t!==void 0)nGe(t,"resume_swap");return}if(m.add(W(),"Stop","",bJa(e)),s((o)=>(t=o.activeGoal,{...o,activeGoal:{condition:e,iterations:i?.iterations??0,setAt:i?.setAt??Date.now(),...i?.lastReason!==void 0&&{lastReason:i.lastReason},origin:"restored",tokensAtStart:cC()}})),t!==void 0)nGe(t,"resume_swap");l("tengu_goal_restored_on_resume",{promptLength:e.length}),l("tengu_stop_hook_added",{promptLength:e.length,via:w("goal"),origin:p("restored")})}
export{RJi};
