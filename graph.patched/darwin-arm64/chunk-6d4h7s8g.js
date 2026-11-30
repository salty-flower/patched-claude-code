// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{o,P,xe}from"./chunk-e8dbbm3k.js";import{p}from"./chunk-9d17dr18.js";import{LYe}from"./chunk-jrgc4haw.js";var n=p(()=>o().regex(/^[A-Za-z_][A-Za-z0-9_]{0,31}$/).refine((r)=>!(r in Object.prototype))),a=p(()=>P(xe({arg:n(),local:n(),ref:n()})).length(1));function ian(r){let t=a().safeParse(r?.[LYe]);if(!t.success)return;let[e]=t.data;return e!==void 0&&e.local!==e.ref?e:void 0}
export{ian};
