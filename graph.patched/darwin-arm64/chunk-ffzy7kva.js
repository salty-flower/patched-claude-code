// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{ee}from"./chunk-rtrpjy8e.js";var Bkt=2000,VX="[line break] ";function R8e(e,r=0){let t=Bkt+(e.startsWith(VX,r)?VX.length:0);if(e.length-r<=t)return{code:e.slice(r),truncatedChars:0};let o=e.slice(r,r+t+1),n=ee(o,t);return{code:n,truncatedChars:e.length-r-n.length}}function Wkt(e){return` \u2026 [+${e} chars]`}
export{Bkt,VX,R8e,Wkt};
