// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{sn}from"./chunk-a47n0g33.js";import{M5}from"./chunk-eqen992q.js";import{WX}from"./chunk-rerze67d.js";import{hOe}from"./chunk-azxyjxd4.js";import{execFile as s}from"child_process";import{promisify as l}from"util";var n=!1;function o(){return n}var c=l(s);async function Uyn(i){if(o())return[];let t=M5("git");if(t===null||hOe(t,process.env))return[];try{let{stdout:r}=await c(t,["-c","core.hooksPath=/dev/null","-c","core.fsmonitor=","worktree","list","--porcelain"],{cwd:i,env:{...process.env,...WX},timeout:5000,windowsHide:!0});if(!r)return[];return r.split(`
`).filter((e)=>e.startsWith("worktree ")).map((e)=>sn(e.slice(9)))}catch{return[]}}
export{Uyn};
