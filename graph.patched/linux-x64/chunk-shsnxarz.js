// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{r}from"./chunk-yqe5b9pc.js";import{Oe,qe}from"./chunk-0x0p1dj0.js";import{Ad}from"./chunk-w3whry2t.js";function Xir(t){let n=r.CLAUDE_CODE_PROJECTS_FEATURE_FLAGS;if(!n||!r.CLAUDE_CODE_REMOTE||!Ad())return;let e=qe(n,!1);return Oe(e)?e[t]:void 0}function cot(t,n){let e=Xir(t);return e!==void 0&&e!==n}
export{Xir,cot};
