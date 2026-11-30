// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{ACe,ig,ts}from"./chunk-rkap53dk.js";import{me}from"./chunk-xygbzv11.js";function id(n){let t=me("policySettings")?.strictPluginOnlyCustomization;if(t===!0)return!0;if(Array.isArray(t))return t.includes(n);return!1}var e=new Set(["plugin","policySettings","built-in","builtin","bundled"]);function T$(n){return n!==void 0&&e.has(n)}function rae(n,{source:t,plugin:i}){if(t==="plugin")return ts(i??"")===ig&&ACe.some(id);return!(T$(t)||t==="flagSettings"||t==="mcp")&&id(n)}
export{id,T$,rae};
