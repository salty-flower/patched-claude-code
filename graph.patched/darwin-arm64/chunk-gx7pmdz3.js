// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{B,ek}from"./chunk-bhankhfx.js";import{S,f}from"./chunk-4kmw6xf3.js";import{l}from"./chunk-twrxk7nz.js";import{a}from"./chunk-ggw9fgdz.js";import{_0o,bMe,$ea,y0o}from"./chunk-k8s0hk5j.js";function Wii(d,s,m,i){let e=_0o(d),r=e!==null?y0o():null,n=r?.code==="hooks_held"?null:r;if(n!==null)a("goal_set",n.code,{origin:f("restored")});let t;if(e===null||n!==null){if(s((o)=>(t=o.activeGoal,o.activeGoal===void 0?o:{...o,activeGoal:void 0})),t!==void 0)bMe(t,"resume_swap");return}if(m.add(B(),"Stop","",$ea(e)),s((o)=>(t=o.activeGoal,{...o,activeGoal:{condition:e,iterations:i?.iterations??0,setAt:i?.setAt??Date.now(),...i?.lastReason!==void 0&&{lastReason:i.lastReason},origin:"restored",tokensAtStart:ek()}})),t!==void 0)bMe(t,"resume_swap");l("tengu_goal_restored_on_resume",{promptLength:e.length}),l("tengu_stop_hook_added",{promptLength:e.length,via:S("goal"),origin:f("restored")})}
export{Wii};
