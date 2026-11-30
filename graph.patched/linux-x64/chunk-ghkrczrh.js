// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{s}from"./chunk-xc5r471z.js";import{Pe,et}from"./chunk-42ndaqnr.js";import{Fh}from"./chunk-r1abt1gf.js";function LLr(t){let n=s.CLAUDE_CODE_PROJECTS_FEATURE_FLAGS;if(!n||!s.CLAUDE_CODE_REMOTE||!Fh())return;let e=et(n,!1);return Pe(e)?e[t]:void 0}function jqe(t,n){let e=LLr(t);return e!==void 0&&e!==n}
export{LLr,jqe};
