// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{B,vtr}from"./chunk-kpsx6rkm.js";import{S,f}from"./chunk-50aq63vs.js";import{s}from"./chunk-xc5r471z.js";import{t$e,sp,Yu,zs,Ec}from"./chunk-nqjwzxrr.js";import{a}from"./chunk-maknrb5e.js";import{c}from"./chunk-za45hsjw.js";import{Yt,HAe}from"./chunk-6bm6jz2w.js";import{mo}from"./chunk-bqhgd24a.js";import{Xcr}from"./chunk-8w58zkwk.js";import{Ce}from"./chunk-wzm0z32x.js";function p(){return s.CLAUDE_JOB_DIR}async function Keo(i,e,n){a("tengu_bg_agent_action",{action:S("stop"),source:f(i),jobSessionId:Ce(B())}),vtr(void 0);let o=p();if(Yt()&&o){let r=new Date().toISOString(),t=await zs(o,e);if(t&&!Ec(t))await sp(o,{...t,state:"stopped",detail:"stopped from session",tempo:"idle",needs:void 0,block:void 0,inFlight:void 0,updatedAt:r,firstTerminalAt:t.firstTerminalAt??r},e).catch(Yu);else await Xcr(o,e);if(HAe())process.stdout.write(t$e(n??"Session stopped."))}return c("job_stop_self"),mo(0,"prompt_input_exit",{suppressResumeHint:!0})}
export{Keo};
