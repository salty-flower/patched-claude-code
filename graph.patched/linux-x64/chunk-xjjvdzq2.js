// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{f}from"./chunk-50aq63vs.js";import{a,Qa}from"./chunk-maknrb5e.js";import{dM,$O}from"./chunk-v3w532z1.js";import{nLe}from"./chunk-ahs9tvdm.js";var n="tengu_org_policy_denied";function r(i,o){let e=$O(i);if(e===null||e==="unregistered")return null;return{org_policy_key:f(i),org_policy_deny_kind:f(e),org_policy_taint_named:nLe(dM()).length>0,surface:f(o)}}function $0(i,o){let e=r(i,o);if(e)a(n,e)}async function CK(i,o){let e=r(i,o);if(e)await Qa(n,e)}
export{$0,CK};
