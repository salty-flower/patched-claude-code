// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{xP}from"./chunk-6bm6jz2w.js";async function WYe(e,t,i,r=!0){let a=t??await xP(e,void 0,void 0,i);if(a.valid)return null;if(r){let{sendOrgValidationRefusal:n}=await import("./chunk-5jsr37py.js");await n(a)}return a}function Ggd(e){return e.reason==="org_verify_failed"||e.policyUnreadable===!0}
export{WYe,Ggd};
