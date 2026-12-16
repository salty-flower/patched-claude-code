// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{ZRt,SQr,wQr,e7,Jin,ses}from"./chunk-bdv2j0gp.js";import{RT}from"./chunk-9zy7jqa4.js";import{Yte}from"./chunk-gq2tfswy.js";function wto(o,n){return n.filter((i)=>Jin(i)==="builtin"||!Yte(o,[i]))}function Boa(o,n){return ses.has(o)&&e7(n.hostInitiator)!==void 0||ZRt(n.namesOwnCommand)||SQr(n.inboundOrigin)||wQr(o,n.inboundOrigin)}function Jdt(o,n,i){return ZRt(n)?wto(RT(o.trim()).name,i):i}
export{wto,Boa,Jdt};
