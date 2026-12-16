// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{n,x,Me}from"./chunk-sdc2yvh4.js";import{f}from"./chunk-m9cwgt3r.js";import{kWt}from"./chunk-trk7stbq.js";var t=f(()=>n().regex(/^[A-Za-z_][A-Za-z0-9_]{0,31}$/).refine((r)=>!(r in Object.prototype))),i=f(()=>x(Me({arg:t(),local:t(),ref:t()})).length(1));function mIn(r){let a=i().safeParse(r?.[kWt]);if(!a.success)return;let[e]=a.data;return e!==void 0&&e.local!==e.ref?e:void 0}
export{mIn};
