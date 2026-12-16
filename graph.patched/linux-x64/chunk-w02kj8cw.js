// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{N}from"./chunk-jrabtc4a.js";import{Re}from"./chunk-zc52keft.js";import{randomUUID as e}from"crypto";var r=new Re(()=>new Map);function tGd(t){let n=`${t}_l${e().slice(0,8)}`;return r.of(N()).set(n,t),n}function Kus(t,n){return typeof t==="string"&&t.startsWith(`${n}_l`)}function EN(t){return r.peek(N())?.get(t)??t}function Vus(t){r.peek(N())?.delete(t)}
export{tGd,Kus,EN,Vus};
