// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{GUe}from"./chunk-k52xftbs.js";var LZt="[Cross-session delivery notice]";function JNr(e){let n=Array.isArray(e.content)?e.content[0]?.text:e.content;return e.isMeta===!0&&e.origin===void 0&&typeof n==="string"&&n.startsWith(LZt)&&GUe()}
export{LZt,JNr};
