// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{oe}from"./chunk-s91452mx.js";import{_l}from"./chunk-9fdfdass.js";function Rdt(n){return n.replace(/[\r\n\u2028\u2029]+/g," ")}function WUo(n,r){let e=_l(n);if(e.length<=r)return e;let t=oe(e,r),o=Array.from(e.slice(t.length)).length;return`${t} \u2026 (${o} more characters follow that are NOT shown in this message)`}
export{Rdt,WUo};
