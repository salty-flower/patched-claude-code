// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{ee}from"./chunk-ep78artf.js";import{na}from"./chunk-xv20h9sv.js";function c8e(n){return n.replace(/[\r\n\u2028\u2029]+/g," ")}function Mdr(n,r){let e=na(n);if(e.length<=r)return e;let t=ee(e,r),o=Array.from(e.slice(t.length)).length;return`${t} \u2026 (${o} more characters follow that are NOT shown in this message)`}
export{c8e,Mdr};
