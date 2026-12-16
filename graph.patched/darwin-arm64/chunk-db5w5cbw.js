// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{w,p}from"./chunk-xw6rnqhx.js";import{W,GPo}from"./chunk-fq96j556.js";import{r}from"./chunk-3sgya0kt.js";import{l}from"./chunk-8b9dd5cn.js";import{c}from"./chunk-g34f0fj3.js";import{sqe,lm,$p,Li,$u}from"./chunk-106fc3jm.js";import{Gt,AFe}from"./chunk-zcwbv349.js";import{br}from"./chunk-872997pb.js";import{Sen}from"./chunk-sqyw92jx.js";import{ve}from"./chunk-b86fe5yd.js";function m(){return r.CLAUDE_JOB_DIR}async function O$r(n,e,s){l("tengu_bg_agent_action",{action:w("stop"),source:p(n),jobSessionId:ve(W())}),GPo(void 0);let o=m();if(Gt()&&o){let i=new Date().toISOString(),t=await Li(o,e);if(t&&!$u(t))await lm(o,{...t,state:"stopped",detail:"stopped from session",tempo:"idle",needs:void 0,block:void 0,inFlight:void 0,updatedAt:i,firstTerminalAt:t.firstTerminalAt??i},e).catch($p);else await Sen(o,e);if(AFe())process.stdout.write(sqe(s??"Session stopped."))}return c("job_stop_self"),br(0,"prompt_input_exit",{suppressResumeHint:!0})}
export{O$r};
