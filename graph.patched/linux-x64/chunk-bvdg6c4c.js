// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{E$e,Oh,ur}from"./chunk-e87mrgwm.js";import{fe}from"./chunk-qzxj00db.js";function Hd(n){let t=fe("policySettings")?.strictPluginOnlyCustomization;if(t===!0)return!0;if(Array.isArray(t))return t.includes(n);return!1}var e=new Set(["plugin","policySettings","built-in","builtin","bundled"]);function H1(n){return n!==void 0&&e.has(n)}function Pge(n,{source:t,plugin:i}){if(t==="plugin")return ur(i??"")===Oh&&E$e.some(Hd);return!(H1(t)||t==="flagSettings"||t==="mcp")&&Hd(n)}
export{Hd,H1,Pge};
