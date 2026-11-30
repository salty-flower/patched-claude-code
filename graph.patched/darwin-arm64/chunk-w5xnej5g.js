// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{B,fno}from"./chunk-bhankhfx.js";import{S,f}from"./chunk-4kmw6xf3.js";import{s}from"./chunk-e49737k9.js";import{f$e,ap,Ju,Vs,Tc}from"./chunk-asy4ynqg.js";import{l}from"./chunk-twrxk7nz.js";import{c}from"./chunk-ggw9fgdz.js";import{Yt,XCe}from"./chunk-0sar3p2s.js";import{mr}from"./chunk-yc52gktf.js";import{Huo}from"./chunk-q3a7vd0r.js";import{Ae}from"./chunk-77n49rwz.js";function p(){return s.CLAUDE_JOB_DIR}async function Btr(i,e,n){l("tengu_bg_agent_action",{action:S("stop"),source:f(i),jobSessionId:Ae(B())}),fno(void 0);let o=p();if(Yt()&&o){let r=new Date().toISOString(),t=await Vs(o,e);if(t&&!Tc(t))await ap(o,{...t,state:"stopped",detail:"stopped from session",tempo:"idle",needs:void 0,block:void 0,inFlight:void 0,updatedAt:r,firstTerminalAt:t.firstTerminalAt??r},e).catch(Ju);else await Huo(o,e);if(XCe())process.stdout.write(f$e(n??"Session stopped."))}return c("job_stop_self"),mr(0,"prompt_input_exit",{suppressResumeHint:!0})}
export{Btr};
