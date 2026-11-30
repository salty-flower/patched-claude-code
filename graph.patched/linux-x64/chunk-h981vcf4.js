// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{d,b}from"./chunk-8wjf2a0h.js";import{t}from"./chunk-625sh1p3.js";import{q}from"./chunk-tyd17gxs.js";import{s}from"./chunk-xc5r471z.js";import{VO,lwe}from"./chunk-rkap53dk.js";import*as i from"fs/promises";function mLr(){let e=s.CLAUDE_CODE_ENVIRONMENT_KIND;if(e==="byoc"||e==="anthropic_cloud")return e;return null}function HK(e,r){return Boolean(e)&&(!r||r==="anthropic_cloud")}async function GUl(){if(!HK(s.CLAUDE_CODE_REMOTE_SESSION_ID,s.CLAUDE_CODE_ENVIRONMENT_KIND))return;try{let e=[VO(),lwe()];await Promise.all(e.map((r)=>i.mkdir(r).catch((o)=>{let n=b(o);if(n!=="EEXIST"&&n!=="ENOENT")q("warn","user_data_roots_mkdir_failed",{code:n??"unknown"})})))}catch(e){t(`uploads and outputs directories not created: ${d(e)}`,{level:"error"})}}
export{mLr,HK,GUl};
