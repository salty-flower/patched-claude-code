// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Io}from"./chunk-9vf5ftvd.js";import{Ule,jBi,zq}from"./chunk-59vr3p8v.js";var i=/[\p{Cc}\p{Cf}\p{Cs}\p{Mn}\p{Me}\p{Default_Ignorable_Code_Point}\u2028\u2029]/u;function RWe(t,n){if(typeof t!=="string")return"";let r=Io(t).replace(/\r$/,"");if(i.test(r))return"";if(n!==void 0)return r.trim()===""?"":zq(r,n).trim();try{return r.trim()===""?"":jBi(r).trim()}catch(e){return Ule(e),""}}
export{RWe};
