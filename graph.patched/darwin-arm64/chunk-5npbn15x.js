// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{sn}from"./chunk-gjwxd6ta.js";import{Wq}from"./chunk-pcggvcc8.js";import{JX}from"./chunk-8p81tbn3.js";import{vOe}from"./chunk-z4vvxjk1.js";import{execFile as s}from"child_process";import{promisify as l}from"util";var n=!1;function o(){return n}var c=l(s);async function DSn(i){if(o())return[];let t=Wq("git");if(t===null||vOe(t,process.env))return[];try{let{stdout:r}=await c(t,["-c","core.hooksPath=/dev/null","-c","core.fsmonitor=","worktree","list","--porcelain"],{cwd:i,env:{...process.env,...JX},timeout:5000,windowsHide:!0});if(!r)return[];return r.split(`
`).filter((e)=>e.startsWith("worktree ")).map((e)=>sn(e.slice(9)))}catch{return[]}}
export{DSn};
