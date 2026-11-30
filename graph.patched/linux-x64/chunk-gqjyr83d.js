// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{ee}from"./chunk-ep78artf.js";import{bE}from"./chunk-ahbn20h1.js";import{Ml}from"./chunk-46gfqyds.js";import{LZ}from"./chunk-zhypw3dk.js";var r=128;function ndo(n){let e="displayName"in n?n.displayName:void 0;if(typeof e!=="string")return;if(n.scope==="claudeai")return e;if(n.scope!=="dynamic"||Ml(n))return;return ee(bE(e),r).trimEnd()||void 0}function rdo(n,e){if(n.type!=="claudeai-proxy")return e;let i=e.startsWith(LZ)?e.slice(LZ.length):n.displayName;return i?.trim()?i:e}
export{ndo,rdo};
