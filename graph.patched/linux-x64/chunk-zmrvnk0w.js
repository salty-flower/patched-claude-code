// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{pPs}from"./chunk-xebb1s39.js";import{o3}from"./chunk-n4w554wr.js";import{k$}from"./chunk-vp18zr8r.js";function i(n){return typeof n==="string"&&/^[\w.@:-]{1,40}$/.test(n)?n:"unnamed"}function kxn(n,r=i){let{prompt:e,origin:o}=n;return o?.kind==="plugin"&&o.asUser!==!0&&typeof e==="string"?pPs(r(o.name),e):e}function Vvt(n,r){if(o3(n))return;return{uuid:typeof n.source_uuid==="string"&&n.source_uuid?n.source_uuid:r,content:n.prompt,isMeta:Boolean(n.isMeta),origin:k$(n.origin,n.commandMode,n.runId)}}
export{kxn,Vvt};
