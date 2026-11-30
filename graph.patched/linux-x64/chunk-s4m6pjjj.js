// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{ee}from"./chunk-ep78artf.js";import{xn}from"./chunk-n8aejt4a.js";var jVe=1024,Bte=/^[\x21-\x7e]+$/,e=128,n="...",Qxt="io.modelcontextprotocol/tasks";function pUe(t){let r=t.replace(/[\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}\p{Variation_Selector}]+/gu,"");return r.length<=e?r:ee(r,e-n.length)+n}function gLl(t){return t.length===e&&t.endsWith(n)}function WVe(t){return ee(pUe(t),8)}function P6i(t){if(!Number.isFinite(t)||t<=0)return;return t<1000?`${t}ms`:xn(t)}
export{jVe,Bte,Qxt,pUe,gLl,WVe,P6i};
