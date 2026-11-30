// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Kd}from"./chunk-kpsx6rkm.js";import{pe}from"./chunk-knv8t9y0.js";import{Re}from"./chunk-bpxxqpby.js";import{s}from"./chunk-xc5r471z.js";import{KP}from"./chunk-d17vf8gk.js";import{q}from"./chunk-tyd17gxs.js";import{o7t,$Lt}from"./chunk-xbqftfbr.js";import{DL}from"./chunk-bjn6cfzr.js";import{Gd}from"./chunk-zwa3rdhf.js";import{xs}from"./chunk-w5hqag5q.js";function K3n(e,r,t="now"){if(e<=0||e>=128)return;try{q("error","cli_exit_cause",{exit_code:e,cause:r,spawned_by_session:Boolean(s.CLAUDE_CODE_CHILD_SESSION||s.CLAUDECODE)},t)}catch{}}function am(e){console.error(Re.red(e))}function qn(e,r="cli_error",t="unnamed_cli_error",i=1){if(e)am(e);if(!Kd())KP(r);K3n(i,t),process.exit(i);return}function xQ(e){if(e)process.stdout.write(e+`
`);process.exit(0);return}function cIt(e){process.exit(e);return}async function Ip(e){await new Promise((r)=>{process.stdout.write(e,()=>r())})}function R$(e){process.stderr.write(Re.yellow(xs(e))+`
`)}var n=2000,o=250;async function Y4({waitForOAuthRefresh:e=!0}={}){let r=o7t();if(e&&!r)await $Lt();await pe(DL(),n);try{let{flushAnalyticsSinks:t}=await import("./chunk-6gw6mcve.js");await t()}catch{}if(e&&r)await $Lt(),await pe(DL(),o)}async function qo(e){await Y4(),process.exit(e);return}function Sta(e){let r=Gd(()=>void qo(0));e.on("end",r),e.on("error",r)}async function Ss(e,r,t){if(e)am(e);return await Y4(),qn(void 0,void 0,r,t)}async function Iw(e){if(e)process.stdout.write(e+`
`);return await Y4(),xQ()}
export{K3n,am,qn,xQ,cIt,Ip,R$,Y4,qo,Sta,Ss,Iw};
