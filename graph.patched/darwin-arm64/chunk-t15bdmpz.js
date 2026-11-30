// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{E}from"./chunk-vp0h7dqq.js";var lxr=["ldr"];function dxr(n){if(typeof n.accountUuid!=="string"||n.accountUuid==="")return;let i=Array.isArray(n.restricted)?n.restricted:[],t=lxr.filter((e)=>i.includes(e));return{accountUuid:n.accountUuid,organizationUuid:typeof n.organizationUuid==="string"?n.organizationUuid:void 0,...t.length>0&&{restricted:t}}}function NKi(n){if(!E(n)||n.type!=="session-owner")return;let i=dxr(n);return i&&{owner:i,sessionId:n.sessionId}}function oPs(n,i){if(!n?.restricted)return i;return(n.organizationUuid?n.organizationUuid.toLowerCase()===i.organizationUuid?.toLowerCase():!i.organizationUuid&&n.accountUuid===i.accountUuid)?{...i,restricted:i.restricted??n.restricted}:n}
export{lxr,dxr,NKi,oPs};
