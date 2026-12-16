// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{d,k}from"./chunk-gxs6n6hw.js";import{t}from"./chunk-nr4akrds.js";import{Q}from"./chunk-hy32pez9.js";import{r}from"./chunk-3sgya0kt.js";import{HP,nCe}from"./chunk-0tke9r7c.js";import*as n from"fs/promises";function Bsr(){let e=r.CLAUDE_CODE_ENVIRONMENT_KIND;if(e==="byoc"||e==="anthropic_cloud")return e;return null}function S9(e,i){return Boolean(e)&&(!i||i==="anthropic_cloud")}async function _Gd(){if(!S9(r.CLAUDE_CODE_REMOTE_SESSION_ID,r.CLAUDE_CODE_ENVIRONMENT_KIND))return;try{let e=[HP(),nCe()];await Promise.all(e.map((i)=>n.mkdir(i).catch((s)=>{let o=k(s);if(o!=="EEXIST"&&o!=="ENOENT")Q("warn","user_data_roots_mkdir_failed",{code:o??"unknown"})})))}catch(e){t(`uploads and outputs directories not created: ${d(e)}`,{level:"error"})}}
export{Bsr,S9,_Gd};
