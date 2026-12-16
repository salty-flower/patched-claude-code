// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{F1e,Lh,ur}from"./chunk-0tke9r7c.js";import{fe}from"./chunk-whq6dad7.js";function pd(n){let t=fe("policySettings")?.strictPluginOnlyCustomization;if(t===!0)return!0;if(Array.isArray(t))return t.includes(n);return!1}var e=new Set(["plugin","policySettings","built-in","builtin","bundled"]);function BB(n){return n!==void 0&&e.has(n)}function Uge(n,{source:t,plugin:i}){if(t==="plugin")return ur(i??"")===Lh&&F1e.some(pd);return!(BB(t)||t==="flagSettings"||t==="mcp")&&pd(n)}
export{pd,BB,Uge};
