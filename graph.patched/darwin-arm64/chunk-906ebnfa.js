// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{ee}from"./chunk-rtrpjy8e.js";import{On}from"./chunk-0dhtd7pr.js";var eKe=1024,Zte=/^[\x21-\x7e]+$/,e=128,n="...",EOt="io.modelcontextprotocol/tasks";function TUe(t){let r=t.replace(/[\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}\p{Variation_Selector}]+/gu,"");return r.length<=e?r:ee(r,e-n.length)+n}function x0l(t){return t.length===e&&t.endsWith(n)}function tKe(t){return ee(TUe(t),8)}function S5i(t){if(!Number.isFinite(t)||t<=0)return;return t<1000?`${t}ms`:On(t)}
export{eKe,Zte,EOt,TUe,x0l,tKe,S5i};
