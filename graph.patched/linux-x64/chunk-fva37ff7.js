// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{r,O,xe}from"./chunk-j7rrrdnv.js";import{p}from"./chunk-qrtx2q6a.js";import{k9e}from"./chunk-kwxcypyv.js";var t=p(()=>r().regex(/^[A-Za-z_][A-Za-z0-9_]{0,31}$/).refine((n)=>!(n in Object.prototype))),i=p(()=>O(xe({arg:t(),local:t(),ref:t()})).length(1));function Din(n){let a=i().safeParse(n?.[k9e]);if(!a.success)return;let[e]=a.data;return e!==void 0&&e.local!==e.ref?e:void 0}
export{Din};
