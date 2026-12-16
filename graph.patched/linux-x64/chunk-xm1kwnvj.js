// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{p}from"./chunk-rmwzrnq2.js";import{l,Rl}from"./chunk-xct2rwx3.js";import{iP,aP}from"./chunk-crkfqaak.js";import{c2e}from"./chunk-zcj5fj5y.js";var n="tengu_org_policy_denied";function r(i,o){let e=aP(i);if(e===null||e==="unregistered")return null;return{org_policy_key:p(i),org_policy_deny_kind:p(e),org_policy_taint_named:c2e(iP()).length>0,surface:p(o)}}function NU(i,o){let e=r(i,o);if(e)l(n,e)}async function YY(i,o){let e=r(i,o);if(e)await Rl(n,e)}
export{NU,YY};
