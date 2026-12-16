// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{oe}from"./chunk-s91452mx.js";var Xtt=1024,Lce=/^[\x21-\x7e]+$/;var e=128,r="...",sVt="io.modelcontextprotocol/tasks";function SYe(t){let o=t.replace(/[\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}\p{Variation_Selector}]+/gu,"");return o.length<=e?o:oe(o,e-r.length)+r}function GNd(t){return t.length===e&&t.endsWith(r)}function Jtt(t){return oe(SYe(t),8)}
export{Xtt,Lce,sVt,SYe,GNd,Jtt};
