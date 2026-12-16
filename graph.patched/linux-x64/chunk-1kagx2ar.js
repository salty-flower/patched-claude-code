// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{xe,Bs}from"./chunk-e54b0xqx.js";var Ken=(n)=>xe(n)?!0:Bs(n)?!1:void 0;var Y4s=(n)=>n===!0||n==="true";function Jno(n,e){let i=n.trim(),t=Number(i);return i!==""&&Number.isFinite(t)&&(e.min===void 0||t>=e.min)&&(e.max===void 0||t<=e.max)?t:void 0}function Qno(n){return`It takes a number${n.min!==void 0||n.max!==void 0?` between ${n.min??"-\u221E"} and ${n.max??"\u221E"}`:""}.`}
export{Ken,Y4s,Jno,Qno};
