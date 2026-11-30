// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Ho}from"./chunk-rtrpjy8e.js";import{vX,Qle}from"./chunk-c3zv5pw1.js";var e=/[\p{Cc}\p{Cf}\p{Cs}\p{Mn}\p{Me}\p{Default_Ignorable_Code_Point}\u2028\u2029]/u;function Oxe(t,n){if(typeof t!=="string")return"";let r=Ho(t).replace(/\r$/,"");if(e.test(r))return"";if(n!==void 0)return r.trim()===""?"":Qle(r,n).trim();return r.trim()===""?"":vX(r).trim()}
export{Oxe};
