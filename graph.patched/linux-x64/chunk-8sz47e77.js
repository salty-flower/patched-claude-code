// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{alc}from"./chunk-0m9erb5r.js";import{AsyncLocalStorage as t}from"async_hooks";var nwn="x-comparison-fork-ticket",e=new t;alc(()=>e.getStore()?.copies);function Zo(){return e.getStore()?.scope}function j_(){return e.getStore()!==void 0}function y5n(){return Zo()?.ticketId}function ile(o){return e.exit(o)}function slc(o,r){let n=e.getStore();return n===void 0?r():e.run({...n,captionFor:o},r)}function ilc(){let o=Zo();return o===void 0?{}:{endComparisonFork:()=>o.end("tool_not_runnable")}}
export{nwn,Zo,j_,y5n,ile,slc,ilc};
