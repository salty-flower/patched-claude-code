// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{at}from"./chunk-23k6rn55.js";import{r}from"./chunk-3sgya0kt.js";import{lb,Ed}from"./chunk-zcwbv349.js";import{Kst,f8}from"./chunk-n8qepb3w.js";function Fya({storedAccountUuid:e,hostAccountUuid:t}){if(!t)return e?{status:"resolved",accountUuid:e,source:"stored"}:{status:"missing"};if(!e)return{status:"resolved",accountUuid:t,source:"env"};return e.trim().toLowerCase()===t.toLowerCase()?{status:"resolved",accountUuid:e,source:"env"}:{status:"mismatch"}}async function $ya(e){let t=at(r.CLAUDE_CODE_ACCOUNT_UUID)?.toLowerCase();if(t===void 0)return;try{let n=await lb(e);return n==="env"||n==="fd"?t:void 0}catch{return}}async function Q2(e){return Fya({storedAccountUuid:Uya(),hostAccountUuid:await $ya(e)})}function Uya(){try{return f8()?Kst()?.standaloneSignIn()?.accountUuid:Ed()?.accountUuid}catch{return}}
export{Fya,$ya,Q2,Uya};
