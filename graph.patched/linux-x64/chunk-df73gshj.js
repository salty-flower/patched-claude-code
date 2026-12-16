// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Al}from"./chunk-ydtc05rq.js";import{KTt}from"./chunk-perr0ntn.js";import{h4}from"./chunk-sxmry1ed.js";function enn(o){return o==="cache_miss"||o==="route_missing"?"policy_unread":"policy_denied"}function Otd(o){try{let e=Al(KTt);return e===null||enn(e)==="policy_unread"&&!o}catch{return!1}}function Itd(o,e){let n=Al(o);if(n!==null)return enn(n);return e()?"uploads_off":h4()}
export{enn,Otd,Itd};
