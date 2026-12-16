// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{S}from"./chunk-zcwbv349.js";import{b}from"./chunk-qyjf3j8y.js";var e="copy_to_chat";function CQn(){let o=S("tengu_violin_courier",{}),n=b(o)?o.plugins:void 0;return Array.isArray(n)&&n.every((r)=>typeof r==="string")?n:[]}function HPr(o){let n=o.mcpInfo?.pluginSource;return o.mcpInfo?.toolName===e&&n!==void 0&&CQn().includes(n)}function S1l(){let o=S("tengu_violin_courier",{});return b(o)&&o.file_records===!0}
export{CQn,HPr,S1l};
