// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{THt,ies,aes,aY,Wan,jts}from"./chunk-4emvr1d8.js";import{xC}from"./chunk-z991rxc2.js";import{rne}from"./chunk-np11nbrq.js";function gno(o,n){return n.filter((i)=>Wan(i)==="builtin"||!rne(o,[i]))}function Hia(o,n){return jts.has(o)&&aY(n.hostInitiator)!==void 0||THt(n.namesOwnCommand)||ies(n.inboundOrigin)||aes(o,n.inboundOrigin)}function mct(o,n,i){return THt(n)?gno(xC(o.trim()).name,i):i}
export{gno,Hia,mct};
