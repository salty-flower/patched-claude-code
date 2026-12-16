// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{n,P,Le}from"./chunk-pkcz3wzh.js";import{f}from"./chunk-m2j3hc35.js";import{V1t}from"./chunk-89ywhd2t.js";var t=f(()=>n().regex(/^[A-Za-z_][A-Za-z0-9_]{0,31}$/).refine((r)=>!(r in Object.prototype))),i=f(()=>P(Le({arg:t(),local:t(),ref:t()})).length(1));function NOn(r){let a=i().safeParse(r?.[V1t]);if(!a.success)return;let[e]=a.data;return e!==void 0&&e.local!==e.ref?e:void 0}
export{NOn};
