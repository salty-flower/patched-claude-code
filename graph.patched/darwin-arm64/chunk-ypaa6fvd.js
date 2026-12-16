// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{oe}from"./chunk-9vf5ftvd.js";import{pE}from"./chunk-rdtzmcha.js";import{Jl}from"./chunk-0tke9r7c.js";import{See}from"./chunk-yrmeb24j.js";var r=128;function t3r(n){let e="displayName"in n?n.displayName:void 0;if(typeof e!=="string")return;if(n.scope==="claudeai")return e;if(n.scope!=="dynamic"||Jl(n))return;return oe(pE(e),r).trimEnd()||void 0}function n3r(n,e){if(n.type!=="claudeai-proxy")return e;let i=e.startsWith(See)?e.slice(See.length):n.displayName;return i?.trim()?i:e}
export{t3r,n3r};
