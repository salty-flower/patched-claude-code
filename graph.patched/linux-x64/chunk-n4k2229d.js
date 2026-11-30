// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Cjt}from"./chunk-3h0zzvf8.js";var VUt="[Cross-session delivery notice]";function IQr(e){let n=Array.isArray(e.content)?e.content[0]?.text:e.content;return e.isMeta===!0&&e.origin===void 0&&typeof n==="string"&&n.startsWith(VUt)&&Cjt()}
export{VUt,IQr};
