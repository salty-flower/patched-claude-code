// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{S}from"./chunk-v1kyay09.js";import{b}from"./chunk-rrfbwyvc.js";var e="copy_to_chat";function $Jn(){let o=S("tengu_violin_courier",{}),n=b(o)?o.plugins:void 0;return Array.isArray(n)&&n.every((r)=>typeof r==="string")?n:[]}function kIr(o){let n=o.mcpInfo?.pluginSource;return o.mcpInfo?.toolName===e&&n!==void 0&&$Jn().includes(n)}function tNl(){let o=S("tengu_violin_courier",{});return b(o)&&o.file_records===!0}
export{$Jn,kIr,tNl};
