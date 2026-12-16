// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{r}from"./chunk-3sgya0kt.js";import{Nn}from"./chunk-4dsexsyv.js";function bzt(n){let e=n.sessionRefsGate;if(e.ccrSessionID()===void 0){let s=r.CLAUDE_CODE_SESSION_ID;if(s&&Nn(s)!==s)e.latchCcrSessionID(s)}return e.ccrSessionID()}function o(n){return bzt(n)!==void 0}function nL(n){let e=n.sessionRefsGate.syncEnabled();if(e!==void 0)return e;return n.sessionRefsGate.latchSyncEnabled(!!r.CLAUDE_CODE_SYNC_SESSION_REFS&&o(n))}
export{bzt,nL};
