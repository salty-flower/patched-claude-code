// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{f}from"./chunk-4kmw6xf3.js";import{l,Qa}from"./chunk-twrxk7nz.js";import{dM,yR}from"./chunk-e3hksk7s.js";import{fDe}from"./chunk-yr0vn01c.js";var n="tengu_org_policy_denied";function r(i,o){let e=yR(i);if(e===null||e==="unregistered")return null;return{org_policy_key:f(i),org_policy_deny_kind:f(e),org_policy_taint_named:fDe(dM()).length>0,surface:f(o)}}function UL(i,o){let e=r(i,o);if(e)l(n,e)}async function D6(i,o){let e=r(i,o);if(e)await Qa(n,e)}
export{UL,D6};
