// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{o,de,u}from"./chunk-e8dbbm3k.js";import{p}from"./chunk-9d17dr18.js";var a=p(()=>u({lineage:o().min(1),source:de().optional()}));function FIo(e){let r=a().safeParse(e);if(!r.success)return;let{lineage:t,source:n}=r.data;return{lineage:t,source:n==="typed"||n==="relay"||n==="owner"?n:"unattributed"}}function AY(e){return e.type==="queued_command"&&FIo(e.forwardedIntent)!==void 0}
export{FIo,AY};
