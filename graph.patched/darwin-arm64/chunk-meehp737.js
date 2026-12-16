// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{r}from"./chunk-3sgya0kt.js";import{xe,qe}from"./chunk-6wy1rb4n.js";import{Rd}from"./chunk-r404fkn8.js";function Slr(t){let n=r.CLAUDE_CODE_PROJECTS_FEATURE_FLAGS;if(!n||!r.CLAUDE_CODE_REMOTE||!Rd())return;let e=qe(n,!1);return xe(e)?e[t]:void 0}function vot(t,n){let e=Slr(t);return e!==void 0&&e!==n}
export{Slr,vot};
