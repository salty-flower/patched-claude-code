// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{$a}from"./chunk-14sqc5qa.js";import{Yat}from"./chunk-etjrr36w.js";import{lG}from"./chunk-fg6nwke9.js";function bjt(o){return o==="cache_miss"||o==="route_missing"?"policy_unread":"policy_denied"}function WZa(o){try{let e=$a(Yat);return e===null||bjt(e)==="policy_unread"&&!o}catch{return!1}}function GZa(o,e){let n=$a(o);if(n!==null)return bjt(n);return e()?"uploads_off":lG()}
export{bjt,WZa,GZa};
