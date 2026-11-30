// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{fn}from"./chunk-t2dc0fpd.js";import{dz}from"./chunk-4ykx7fwt.js";import{i4}from"./chunk-p56g8r60.js";import{ESt}from"./chunk-th62xsz1.js";import{execFile as s}from"child_process";import{promisify as l}from"util";var n=!1;function o(){return n}var c=l(s);async function R9t(i){if(o())return[];let t=dz("git");if(t===null||ESt(t,process.env))return[];try{let{stdout:r}=await c(t,["-c","core.hooksPath=/dev/null","-c","core.fsmonitor=","worktree","list","--porcelain"],{cwd:i,env:{...process.env,...i4},timeout:5000,windowsHide:!0});if(!r)return[];return r.split(`
`).filter((e)=>e.startsWith("worktree ")).map((e)=>fn(e.slice(9)))}catch{return[]}}
export{R9t};
