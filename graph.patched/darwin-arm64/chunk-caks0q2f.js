// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{PO}from"./chunk-0sar3p2s.js";async function o8e(e,t,i,r=!0){let a=t??await PO(e,void 0,void 0,i);if(a.valid)return null;if(r){let{sendOrgValidationRefusal:n}=await import("./chunk-4r7taawj.js");await n(a)}return a}function lSd(e){return e.reason==="org_verify_failed"||e.policyUnreadable===!0}
export{o8e,lSd};
