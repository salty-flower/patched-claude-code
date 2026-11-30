// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{ee}from"./chunk-rtrpjy8e.js";import{kE}from"./chunk-b1veg6gh.js";import{Ml}from"./chunk-zap51za2.js";import{KZ}from"./chunk-2dea0szb.js";var r=128;function dcr(n){let e="displayName"in n?n.displayName:void 0;if(typeof e!=="string")return;if(n.scope==="claudeai")return e;if(n.scope!=="dynamic"||Ml(n))return;return ee(kE(e),r).trimEnd()||void 0}function ccr(n,e){if(n.type!=="claudeai-proxy")return e;let i=e.startsWith(KZ)?e.slice(KZ.length):n.displayName;return i?.trim()?i:e}
export{dcr,ccr};
