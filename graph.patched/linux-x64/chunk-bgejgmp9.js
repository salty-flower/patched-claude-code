// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{OBe}from"./chunk-dp4dypfb.js";var sZt="[Cross-session delivery notice]";function DHr(e){let n=Array.isArray(e.content)?e.content[0]?.text:e.content;return e.isMeta===!0&&e.origin===void 0&&typeof n==="string"&&n.startsWith(sZt)&&OBe()}
export{sZt,DHr};
