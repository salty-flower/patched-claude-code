// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{pt}from"./chunk-3zwng69k.js";import{s}from"./chunk-e49737k9.js";import{Oy,Ic}from"./chunk-0sar3p2s.js";function xTi({storedAccountUuid:t,hostAccountUuid:e}){if(!e)return t?{status:"resolved",accountUuid:t,source:"stored"}:{status:"missing"};if(!t)return{status:"resolved",accountUuid:e,source:"env"};return t.trim().toLowerCase()===e.toLowerCase()?{status:"resolved",accountUuid:t,source:"env"}:{status:"mismatch"}}async function OTi(t){let e=pt(s.CLAUDE_CODE_ACCOUNT_UUID)?.toLowerCase();if(e===void 0)return;try{let n=await Oy(t);return n==="env"||n==="fd"?e:void 0}catch{return}}async function Xz(t){let e;try{e=Ic()?.accountUuid}catch{e=void 0}return xTi({storedAccountUuid:e,hostAccountUuid:await OTi(t)})}
export{xTi,OTi,Xz};
