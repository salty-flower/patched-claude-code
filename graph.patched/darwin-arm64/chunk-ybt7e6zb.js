// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{euc}from"./chunk-t9w11v8v.js";import{AsyncLocalStorage as t}from"async_hooks";var Pwn="x-comparison-fork-ticket",e=new t;euc(()=>e.getStore()?.copies);function Zo(){return e.getStore()?.scope}function G_(){return e.getStore()!==void 0}function s5n(){return Zo()?.ticketId}function hle(o){return e.exit(o)}function Qcc(o,r){let n=e.getStore();return n===void 0?r():e.run({...n,captionFor:o},r)}function Zcc(){let o=Zo();return o===void 0?{}:{endComparisonFork:()=>o.end("tool_not_runnable")}}
export{Pwn,Zo,G_,s5n,hle,Qcc,Zcc};
