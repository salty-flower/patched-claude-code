// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{fn}from"./chunk-1pzcrk77.js";import{n2}from"./chunk-nchvnd6f.js";import{Z4}from"./chunk-12hv2h4m.js";import{rSt}from"./chunk-8nhhwdm6.js";import{execFile as s}from"child_process";import{promisify as l}from"util";var n=!1;function o(){return n}var c=l(s);async function eYt(i){if(o())return[];let t=n2("git");if(t===null||rSt(t,process.env))return[];try{let{stdout:r}=await c(t,["-c","core.hooksPath=/dev/null","-c","core.fsmonitor=","worktree","list","--porcelain"],{cwd:i,env:{...process.env,...Z4},timeout:5000,windowsHide:!0});if(!r)return[];return r.split(`
`).filter((e)=>e.startsWith("worktree ")).map((e)=>fn(e.slice(9)))}catch{return[]}}
export{eYt};
