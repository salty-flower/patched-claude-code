// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Ie}from"./chunk-9wjmp5tb.js";import{Va,jn}from"./chunk-fq96j556.js";import{r}from"./chunk-3sgya0kt.js";function qd(){if(!Ie(process.env.CLAUDE_CODE_COORDINATOR_MODE))return!1;if(Va()&&!jn()&&!r.CLAUDE_CODE_REMOTE)return!1;return!0}function zue(e){return qd()&&e.agentId===void 0}
export{qd,zue};
