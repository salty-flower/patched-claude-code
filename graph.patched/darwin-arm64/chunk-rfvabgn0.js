// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{s}from"./chunk-e49737k9.js";import{Oe,et}from"./chunk-namydd0b.js";import{Wh}from"./chunk-fa9bfc1w.js";function ALo(t){let n=s.CLAUDE_CODE_PROJECTS_FEATURE_FLAGS;if(!n||!s.CLAUDE_CODE_REMOTE||!Wh())return;let e=et(n,!1);return Oe(e)?e[t]:void 0}function eqe(t,n){let e=ALo(t);return e!==void 0&&e!==n}
export{ALo,eqe};
