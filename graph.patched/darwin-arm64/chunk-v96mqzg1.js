// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{ST}from"./chunk-zcwbv349.js";async function dUe(e,t,i,r=!0){let a=t??await ST(e,void 0,void 0,i);if(a.valid)return null;if(r){let{sendOrgValidationRefusal:n}=await import("./chunk-2788x8zk.js");await n(a)}return a}function Sxc(e){return e.reason==="org_verify_failed"||e.policyUnreadable===!0}
export{dUe,Sxc};
