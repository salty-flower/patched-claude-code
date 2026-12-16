// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{p}from"./chunk-xw6rnqhx.js";import{l,Hl}from"./chunk-8b9dd5cn.js";import{cx,ux}from"./chunk-n8qepb3w.js";import{k6e}from"./chunk-dfftgt4c.js";var n="tengu_org_policy_denied";function r(i,o){let e=ux(i);if(e===null||e==="unregistered")return null;return{org_policy_key:p(i),org_policy_deny_kind:p(e),org_policy_taint_named:k6e(cx()).length>0,surface:p(o)}}function B$(i,o){let e=r(i,o);if(e)l(n,e)}async function i9(i,o){let e=r(i,o);if(e)await Hl(n,e)}
export{B$,i9};
