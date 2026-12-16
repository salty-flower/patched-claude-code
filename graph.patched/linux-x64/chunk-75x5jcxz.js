// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Io}from"./chunk-s91452mx.js";import{Ple,VUi,H5}from"./chunk-4xg7wryp.js";var i=/[\p{Cc}\p{Cf}\p{Cs}\p{Mn}\p{Me}\p{Default_Ignorable_Code_Point}\u2028\u2029]/u;function pje(t,n){if(typeof t!=="string")return"";let r=Io(t).replace(/\r$/,"");if(i.test(r))return"";if(n!==void 0)return r.trim()===""?"":H5(r,n).trim();try{return r.trim()===""?"":VUi(r).trim()}catch(e){return Ple(e),""}}
export{pje};
