// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{d,b}from"./chunk-kn4g4q73.js";import{t}from"./chunk-7f9wwz2z.js";import{q}from"./chunk-hdqga7ne.js";import{s}from"./chunk-e49737k9.js";import{KP,kwe}from"./chunk-hbrwk192.js";import*as i from"fs/promises";function iLo(){let e=s.CLAUDE_CODE_ENVIRONMENT_KIND;if(e==="byoc"||e==="anthropic_cloud")return e;return null}function G6(e,r){return Boolean(e)&&(!r||r==="anthropic_cloud")}async function rWl(){if(!G6(s.CLAUDE_CODE_REMOTE_SESSION_ID,s.CLAUDE_CODE_ENVIRONMENT_KIND))return;try{let e=[KP(),kwe()];await Promise.all(e.map((r)=>i.mkdir(r).catch((o)=>{let n=b(o);if(n!=="EEXIST"&&n!=="ENOENT")q("warn","user_data_roots_mkdir_failed",{code:n??"unknown"})})))}catch(e){t(`uploads and outputs directories not created: ${d(e)}`,{level:"error"})}}
export{iLo,G6,rWl};
