// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{vl}from"./chunk-3nvd5yhw.js";import{pTt}from"./chunk-06exr70v.js";import{C4}from"./chunk-jwrqz2vn.js";function vnn(o){return o==="cache_miss"||o==="route_missing"?"policy_unread":"policy_denied"}function mrd(o){try{let e=vl(pTt);return e===null||vnn(e)==="policy_unread"&&!o}catch{return!1}}function hrd(o,e){let n=vl(o);if(n!==null)return vnn(n);return e()?"uploads_off":C4()}
export{vnn,mrd,hrd};
