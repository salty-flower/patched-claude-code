// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{njt}from"./chunk-bc86aqbx.js";var y1t="[Cross-session delivery notice]";function AZo(e){let n=Array.isArray(e.content)?e.content[0]?.text:e.content;return e.isMeta===!0&&e.origin===void 0&&typeof n==="string"&&n.startsWith(y1t)&&njt()}
export{y1t,AZo};
