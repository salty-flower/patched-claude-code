// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{UAe,dg,ts}from"./chunk-hbrwk192.js";import{he}from"./chunk-bvxf13mq.js";function zl(n){let t=he("policySettings")?.strictPluginOnlyCustomization;if(t===!0)return!0;if(Array.isArray(t))return t.includes(n);return!1}var e=new Set(["plugin","policySettings","built-in","builtin","bundled"]);function A$(n){return n!==void 0&&e.has(n)}function hae(n,{source:t,plugin:i}){if(t==="plugin")return ts(i??"")===dg&&UAe.some(zl);return!(A$(t)||t==="flagSettings"||t==="mcp")&&zl(n)}
export{zl,A$,hae};
