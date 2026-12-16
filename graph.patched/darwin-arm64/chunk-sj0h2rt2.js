// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{WOs}from"./chunk-jc2hmmtn.js";import{p9}from"./chunk-za85w680.js";import{T1}from"./chunk-sb0wg4hp.js";function i(n){return typeof n==="string"&&/^[\w.@:-]{1,40}$/.test(n)?n:"unnamed"}function JHn(n,r=i){let{prompt:e,origin:o}=n;return o?.kind==="plugin"&&o.asUser!==!0&&typeof e==="string"?WOs(r(o.name),e):e}function pCt(n,r){if(p9(n))return;return{uuid:typeof n.source_uuid==="string"&&n.source_uuid?n.source_uuid:r,content:n.prompt,isMeta:Boolean(n.isMeta),origin:T1(n.origin,n.commandMode,n.runId)}}
export{JHn,pCt};
