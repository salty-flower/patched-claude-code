// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{ns}from"./chunk-j3jy9b9g.js";import{b}from"./chunk-rrfbwyvc.js";var vus=["ldr"];function mfn(n){if(typeof n.accountUuid!=="string"||n.accountUuid==="")return;let e=Array.isArray(n.restricted)?n.restricted:[],i=vus.filter((t)=>e.includes(t));return{accountUuid:n.accountUuid,organizationUuid:typeof n.organizationUuid==="string"?n.organizationUuid:void 0,...i.length>0&&{restricted:i},...(n.via==="login"||n.via==="console")&&{via:n.via}}}function M4a(n){if(!b(n)||n.type!=="session-owner")return;let e=mfn(n);return e&&{owner:e,sessionId:n.sessionId}}function Vnt(n){if(!n.includes('"restricted"'))return;for(let e of n.split(`
`))if(e.includes('"restricted"')&&/"type"\s*:\s*"session-owner"/.test(e))try{let i=M4a(JSON.parse(ns(e)))?.owner;if(i?.restricted)return i}catch{}return}function Fwi(n,e){if(!n?.restricted)return e;return(n.organizationUuid?n.organizationUuid.toLowerCase()===e.organizationUuid?.toLowerCase():!e.organizationUuid&&n.accountUuid===e.accountUuid)?{...e,restricted:e.restricted??n.restricted}:n}
export{vus,mfn,M4a,Vnt,Fwi};
