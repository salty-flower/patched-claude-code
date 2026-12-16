// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{d,k}from"./chunk-dw4qt6hy.js";import{t}from"./chunk-6h7haswc.js";import{Q}from"./chunk-w3wc579h.js";import{r}from"./chunk-yqe5b9pc.js";import{AM,jve}from"./chunk-e87mrgwm.js";import*as n from"fs/promises";function mrr(){let e=r.CLAUDE_CODE_ENVIRONMENT_KIND;if(e==="byoc"||e==="anthropic_cloud")return e;return null}function d3(e,i){return Boolean(e)&&(!i||i==="anthropic_cloud")}async function cjd(){if(!d3(r.CLAUDE_CODE_REMOTE_SESSION_ID,r.CLAUDE_CODE_ENVIRONMENT_KIND))return;try{let e=[AM(),jve()];await Promise.all(e.map((i)=>n.mkdir(i).catch((s)=>{let o=k(s);if(o!=="EEXIST"&&o!=="ENOENT")Q("warn","user_data_roots_mkdir_failed",{code:o??"unknown"})})))}catch(e){t(`uploads and outputs directories not created: ${d(e)}`,{level:"error"})}}
export{mrr,d3,cjd};
