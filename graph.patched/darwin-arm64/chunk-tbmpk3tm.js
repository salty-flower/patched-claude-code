// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{$a}from"./chunk-5phkdm2a.js";import{mlt}from"./chunk-tc0fwrj0.js";import{g2}from"./chunk-5ra34d7j.js";function qWt(o){return o==="cache_miss"||o==="route_missing"?"policy_unread":"policy_denied"}function tnl(o){try{let e=$a(mlt);return e===null||qWt(e)==="policy_unread"&&!o}catch{return!1}}function nnl(o,e){let n=$a(o);if(n!==null)return qWt(n);return e()?"uploads_off":g2()}
export{qWt,tnl,nnl};
