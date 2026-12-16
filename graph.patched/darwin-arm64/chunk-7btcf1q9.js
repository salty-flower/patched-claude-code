// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{ds}from"./chunk-nr4akrds.js";import{oe}from"./chunk-9vf5ftvd.js";var qle=15728640,o=16384;function KMs(n,t){let e=0;while(e<n.length){let i=oe(n.slice(e),o);if(t-=Buffer.byteLength(ds(i))-2,t<0)break;e+=i.length}return n.slice(0,e)}
export{qle,KMs};
