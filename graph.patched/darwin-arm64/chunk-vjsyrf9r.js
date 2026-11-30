// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Ur}from"./chunk-7f9wwz2z.js";import{ee}from"./chunk-rtrpjy8e.js";var pee=15728640,o=16384;function e5r(n,t){let e=0;while(e<n.length){let i=ee(n.slice(e),o);if(t-=Buffer.byteLength(Ur(i))-2,t<0)break;e+=i.length}return n.slice(0,e)}
export{pee,e5r};
