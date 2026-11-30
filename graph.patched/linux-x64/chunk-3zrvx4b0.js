// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{pt}from"./chunk-9khvbj98.js";import{s}from"./chunk-xc5r471z.js";import{Ry,xc}from"./chunk-6bm6jz2w.js";function dvi({storedAccountUuid:t,hostAccountUuid:e}){if(!e)return t?{status:"resolved",accountUuid:t,source:"stored"}:{status:"missing"};if(!t)return{status:"resolved",accountUuid:e,source:"env"};return t.trim().toLowerCase()===e.toLowerCase()?{status:"resolved",accountUuid:t,source:"env"}:{status:"mismatch"}}async function cvi(t){let e=pt(s.CLAUDE_CODE_ACCOUNT_UUID)?.toLowerCase();if(e===void 0)return;try{let n=await Ry(t);return n==="env"||n==="fd"?e:void 0}catch{return}}async function W2(t){let e;try{e=xc()?.accountUuid}catch{e=void 0}return dvi({storedAccountUuid:e,hostAccountUuid:await cvi(t)})}
export{dvi,cvi,W2};
