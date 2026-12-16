// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{n,ce,u}from"./chunk-sdc2yvh4.js";import{f}from"./chunk-m9cwgt3r.js";var F4a=new Set(`	
\v\f\r\x1C\x1D\x1E\x1F \x85\xA0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200A\u2028\u2029\u202F\u205F\u3000`);function o(e,r){while(r>0&&F4a.has(e.charAt(r-1)))r--;return r}function nIt(e){let r=o(e,e.length);if(e.charAt(r-1)==="]"){let t=e.lastIndexOf("[id:",r-1);if(t>=0&&/^[a-z0-9]{1,8}$/.test(e.slice(t+4,r-1)))r=o(e,t)}return e.slice(0,r)}function R_(e){if(typeof e==="string")return[e];return Array.isArray(e)?e.flatMap((r)=>r?.type==="text"&&typeof r.text==="string"?[r.text]:[]):[]}var s=f(()=>u({lineage:n().min(1),source:ce().optional()}));function vrr(e){let r=s().safeParse(e);if(!r.success)return;let{lineage:t,source:a}=r.data;return{lineage:t,source:a==="typed"||a==="relay"||a==="owner"?a:"unattributed"}}function p9(e){return e.type==="queued_command"&&vrr(e.forwardedIntent)!==void 0}
export{vrr,p9,F4a,nIt,R_};
