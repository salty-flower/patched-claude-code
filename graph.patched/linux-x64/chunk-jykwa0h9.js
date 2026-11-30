// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{N}from"./chunk-kpsx6rkm.js";import{Fe}from"./chunk-qr777a8f.js";import{randomUUID as e}from"crypto";var r=new Fe(()=>new Map);function DHl(t){let n=`${t}_l${e().slice(0,8)}`;return r.of(N()).set(n,t),n}function LHl(t,n){return typeof t==="string"&&t.startsWith(`${n}_l`)}function aB(t){return r.peek(N())?.get(t)??t}function WPo(t){r.peek(N())?.delete(t)}
export{DHl,LHl,aB,WPo};
