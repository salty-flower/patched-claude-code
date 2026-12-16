// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{mj}from"./chunk-644hw00f.js";import{r}from"./chunk-yqe5b9pc.js";import{J}from"./chunk-09r5vyfa.js";import{Wg}from"./chunk-pm6y7gz5.js";function Z6e(e){let o=J(),s=e==="session.append"&&o.appendsInFlight.size>0;return(e==="session.append"||e==="prompt.attachment")&&!s&&!r.CLAUDE_CODE_DISABLE_LONE_SEC_DEFAULT_SHORTCUT&&o.hooksRespawns.size===0&&!mj()?o.loadedModules.filter((t)=>!Wg(t)):o.loadedModules}export{Z6e};
