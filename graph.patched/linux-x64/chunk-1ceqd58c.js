// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Uo}from"./chunk-625sh1p3.js";import{ee}from"./chunk-ep78artf.js";var eee=15728640,o=16384;function V6o(n,t){let e=0;while(e<n.length){let i=ee(n.slice(e),o);if(t-=Buffer.byteLength(Uo(i))-2,t<0)break;e+=i.length}return n.slice(0,e)}
export{eee,V6o};
