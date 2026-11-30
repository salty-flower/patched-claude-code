// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{N}from"./chunk-bhankhfx.js";import{Fe}from"./chunk-515c3dzf.js";import{randomUUID as e}from"crypto";var r=new Fe(()=>new Map);function qFl(t){let n=`${t}_l${e().slice(0,8)}`;return r.of(N()).set(n,t),n}function YFl(t,n){return typeof t==="string"&&t.startsWith(`${n}_l`)}function f1(t){return r.peek(N())?.get(t)??t}function XPr(t){r.peek(N())?.delete(t)}
export{qFl,YFl,f1,XPr};
