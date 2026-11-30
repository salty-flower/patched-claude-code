// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Mr}from"./chunk-ep78artf.js";import{mX,Ule}from"./chunk-h1tys0q3.js";var e=/[\p{Cc}\p{Cf}\p{Cs}\p{Mn}\p{Me}\p{Default_Ignorable_Code_Point}\u2028\u2029]/u;function _xe(t,n){if(typeof t!=="string")return"";let r=Mr(t).replace(/\r$/,"");if(e.test(r))return"";if(n!==void 0)return r.trim()===""?"":Ule(r,n).trim();return r.trim()===""?"":mX(r).trim()}
export{_xe};
