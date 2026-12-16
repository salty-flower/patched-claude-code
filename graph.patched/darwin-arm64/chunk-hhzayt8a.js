// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{ns}from"./chunk-j3jy9b9g.js";import{b}from"./chunk-qyjf3j8y.js";var rms=["ldr"];function _pn(n){if(typeof n.accountUuid!=="string"||n.accountUuid==="")return;let e=Array.isArray(n.restricted)?n.restricted:[],i=rms.filter((t)=>e.includes(t));return{accountUuid:n.accountUuid,organizationUuid:typeof n.organizationUuid==="string"?n.organizationUuid:void 0,...i.length>0&&{restricted:i},...(n.via==="login"||n.via==="console")&&{via:n.via}}}function $8a(n){if(!b(n)||n.type!=="session-owner")return;let e=_pn(n);return e&&{owner:e,sessionId:n.sessionId}}function hot(n){if(!n.includes('"restricted"'))return;for(let e of n.split(`
`))if(e.includes('"restricted"')&&/"type"\s*:\s*"session-owner"/.test(e))try{let i=$8a(JSON.parse(ns(e)))?.owner;if(i?.restricted)return i}catch{}return}function jAi(n,e){if(!n?.restricted)return e;return(n.organizationUuid?n.organizationUuid.toLowerCase()===e.organizationUuid?.toLowerCase():!e.organizationUuid&&n.accountUuid===e.accountUuid)?{...e,restricted:e.restricted??n.restricted}:n}
export{rms,_pn,$8a,hot,jAi};
