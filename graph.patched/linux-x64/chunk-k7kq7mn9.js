// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Fre}from"./chunk-60xzvfv0.js";var n=Buffer.from([0]);function Eoo(r,{sessionUuid:e,boundDeviceUuid:t,issuedAtMs:u,fixed:o,strings:i}){if(i.some((f)=>f.includes("\x00")))throw Error("framedPreimage: NUL in a signed field");return Buffer.concat([r,n,Fre(e),Fre(t),kca(u),...o,...i.flatMap((f)=>[Buffer.from(f,"utf8"),n])])}function kca(r){let e=Buffer.alloc(8);return e.writeBigUInt64BE(BigInt(r)),e}
export{Eoo,kca};
