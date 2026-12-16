// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{oe}from"./chunk-s91452mx.js";import{fv}from"./chunk-tece53qa.js";import{Jl}from"./chunk-e87mrgwm.js";import{cee}from"./chunk-1amggpwc.js";var r=128;function OKr(n){let e="displayName"in n?n.displayName:void 0;if(typeof e!=="string")return;if(n.scope==="claudeai")return e;if(n.scope!=="dynamic"||Jl(n))return;return oe(fv(e),r).trimEnd()||void 0}function IKr(n,e){if(n.type!=="claudeai-proxy")return e;let i=e.startsWith(cee)?e.slice(cee.length):n.displayName;return i?.trim()?i:e}
export{OKr,IKr};
