// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{ee}from"./chunk-ep78artf.js";var kkt=2000,HX="[line break] ";function m8e(e,r=0){let t=kkt+(e.startsWith(HX,r)?HX.length:0);if(e.length-r<=t)return{code:e.slice(r),truncatedChars:0};let o=e.slice(r,r+t+1),n=ee(o,t);return{code:n,truncatedChars:e.length-r-n.length}}function Ekt(e){return` \u2026 [+${e} chars]`}
export{kkt,HX,m8e,Ekt};
