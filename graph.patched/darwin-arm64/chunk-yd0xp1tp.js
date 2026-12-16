// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{SW}from"./chunk-5k0bdsyv.js";import{r}from"./chunk-3sgya0kt.js";import{J}from"./chunk-84rxvz0x.js";import{zg}from"./chunk-76vbhvt7.js";function cqe(e){let o=J(),s=e==="session.append"&&o.appendsInFlight.size>0;return(e==="session.append"||e==="prompt.attachment")&&!s&&!r.CLAUDE_CODE_DISABLE_LONE_SEC_DEFAULT_SHORTCUT&&o.hooksRespawns.size===0&&!SW()?o.loadedModules.filter((t)=>!zg(t)):o.loadedModules}export{cqe};
