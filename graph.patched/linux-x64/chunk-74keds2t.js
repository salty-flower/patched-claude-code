// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{at}from"./chunk-8j8rfzrq.js";import{r}from"./chunk-yqe5b9pc.js";import{ab,Rd}from"./chunk-v1kyay09.js";import{Ist,o8}from"./chunk-crkfqaak.js";function dga({storedAccountUuid:e,hostAccountUuid:t}){if(!t)return e?{status:"resolved",accountUuid:e,source:"stored"}:{status:"missing"};if(!e)return{status:"resolved",accountUuid:t,source:"env"};return e.trim().toLowerCase()===t.toLowerCase()?{status:"resolved",accountUuid:e,source:"env"}:{status:"mismatch"}}async function cga(e){let t=at(r.CLAUDE_CODE_ACCOUNT_UUID)?.toLowerCase();if(t===void 0)return;try{let n=await ab(e);return n==="env"||n==="fd"?t:void 0}catch{return}}async function KG(e){return dga({storedAccountUuid:uga(),hostAccountUuid:await cga(e)})}function uga(){try{return o8()?Ist()?.standaloneSignIn()?.accountUuid:Rd()?.accountUuid}catch{return}}
export{dga,cga,KG,uga};
