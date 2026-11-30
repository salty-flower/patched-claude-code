// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{r,de,u}from"./chunk-j7rrrdnv.js";import{p}from"./chunk-qrtx2q6a.js";var a=p(()=>u({lineage:r().min(1),source:de().optional()}));function KOr(e){let o=a().safeParse(e);if(!o.success)return;let{lineage:t,source:n}=o.data;return{lineage:t,source:n==="typed"||n==="relay"||n==="owner"?n:"unattributed"}}function _9(e){return e.type==="queued_command"&&KOr(e.forwardedIntent)!==void 0}
export{KOr,_9};
