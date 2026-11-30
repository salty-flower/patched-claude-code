// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{t}from"./chunk-7f9wwz2z.js";function $F(r,n,o){let s=n.safeParse(o);if(s.success)return s.data;let e=s.error.issues[0];return t(`[thin-client] ${r} reply did not match its schema (${s.error.issues.length} issue(s); first: ${e?`${e.path.join(".")||"<root>"}: ${e.message}`:"unknown"})`,{level:"warn"}),null}
export{$F};
