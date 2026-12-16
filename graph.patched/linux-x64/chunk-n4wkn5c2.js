// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{_A}from"./chunk-v1kyay09.js";async function qUe(e,t,i,r=!0){let a=t??await _A(e,void 0,void 0,i);if(a.valid)return null;if(r){let{sendOrgValidationRefusal:n}=await import("./chunk-ksaws0rb.js");await n(a)}return a}function yCc(e){return e.reason==="org_verify_failed"||e.policyUnreadable===!0}
export{qUe,yCc};
