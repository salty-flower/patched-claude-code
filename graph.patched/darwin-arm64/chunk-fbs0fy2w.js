// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Kd}from"./chunk-bhankhfx.js";import{pe}from"./chunk-55jjwvba.js";import{Re}from"./chunk-3d163xan.js";import{s}from"./chunk-e49737k9.js";import{qO}from"./chunk-2gg16mh3.js";import{q}from"./chunk-hdqga7ne.js";import{I7t,cLt}from"./chunk-z9x3w4v0.js";import{DD}from"./chunk-209068ns.js";import{zd}from"./chunk-1qnjh7x8.js";import{Os}from"./chunk-swyrkpmx.js";function M9n(e,r,t="now"){if(e<=0||e>=128)return;try{q("error","cli_exit_cause",{exit_code:e,cause:r,spawned_by_session:Boolean(s.CLAUDE_CODE_CHILD_SESSION||s.CLAUDECODE)},t)}catch{}}function cm(e){console.error(Re.red(e))}function Yn(e,r="cli_error",t="unnamed_cli_error",i=1){if(e)cm(e);if(!Kd())qO(r);M9n(i,t),process.exit(i);return}function UQ(e){if(e)process.stdout.write(e+`
`);process.exit(0);return}function DIt(e){process.exit(e);return}async function Hp(e){await new Promise((r)=>{process.stdout.write(e,()=>r())})}function P$(e){process.stderr.write(Re.yellow(Os(e))+`
`)}var n=2000,o=250;async function n4({waitForOAuthRefresh:e=!0}={}){let r=I7t();if(e&&!r)await cLt();await pe(DD(),n);try{let{flushAnalyticsSinks:t}=await import("./chunk-mcx088cx.js");await t()}catch{}if(e&&r)await cLt(),await pe(DD(),o)}async function qr(e){await n4(),process.exit(e);return}function NNo(e){let r=zd(()=>void qr(0));e.on("end",r),e.on("error",r)}async function ws(e,r,t){if(e)cm(e);return await n4(),Yn(void 0,void 0,r,t)}async function Hw(e){if(e)process.stdout.write(e+`
`);return await n4(),UQ()}
export{M9n,cm,Yn,UQ,DIt,Hp,P$,n4,qr,NNo,ws,Hw};
