// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{tJ}from"./chunk-trzr040c.js";var n=Buffer.from([0]);function THn(r,{sessionUuid:e,boundDeviceUuid:t,issuedAtMs:u,fixed:o,strings:i}){if(i.some((f)=>f.includes("\x00")))throw Error("framedPreimage: NUL in a signed field");return Buffer.concat([r,n,tJ(e),tJ(t),Ayi(u),...o,...i.flatMap((f)=>[Buffer.from(f,"utf8"),n])])}function Ayi(r){let e=Buffer.alloc(8);return e.writeBigUInt64BE(BigInt(r)),e}
export{THn,Ayi};
