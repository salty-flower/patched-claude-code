// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Ie,Ws}from"./chunk-9wjmp5tb.js";var _tn=(n)=>Ie(n)?!0:Ws(n)?!1:void 0;var pqs=(n)=>n===!0||n==="true";function Ioo(n,e){let i=n.trim(),t=Number(i);return i!==""&&Number.isFinite(t)&&(e.min===void 0||t>=e.min)&&(e.max===void 0||t<=e.max)?t:void 0}function Poo(n){return`It takes a number${n.min!==void 0||n.max!==void 0?` between ${n.min??"-\u221E"} and ${n.max??"\u221E"}`:""}.`}
export{_tn,pqs,Ioo,Poo};
