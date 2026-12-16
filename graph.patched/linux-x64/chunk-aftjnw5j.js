// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{w,p}from"./chunk-rmwzrnq2.js";import{j,UIo}from"./chunk-jrabtc4a.js";import{r}from"./chunk-yqe5b9pc.js";import{l}from"./chunk-xct2rwx3.js";import{c}from"./chunk-dwtesng1.js";import{q6e,am,$p,Ii,Nu}from"./chunk-y32mf5k1.js";import{Gt,cFe}from"./chunk-v1kyay09.js";import{br}from"./chunk-e7v5b1rc.js";import{BZt}from"./chunk-0rbs86rb.js";import{Ce}from"./chunk-pv6s0rjh.js";function m(){return r.CLAUDE_JOB_DIR}async function g$r(n,e,s){l("tengu_bg_agent_action",{action:w("stop"),source:p(n),jobSessionId:Ce(j())}),UIo(void 0);let o=m();if(Gt()&&o){let i=new Date().toISOString(),t=await Ii(o,e);if(t&&!Nu(t))await am(o,{...t,state:"stopped",detail:"stopped from session",tempo:"idle",needs:void 0,block:void 0,inFlight:void 0,updatedAt:i,firstTerminalAt:t.firstTerminalAt??i},e).catch($p);else await BZt(o,e);if(cFe())process.stdout.write(q6e(s??"Session stopped."))}return c("job_stop_self"),br(0,"prompt_input_exit",{suppressResumeHint:!0})}
export{g$r};
