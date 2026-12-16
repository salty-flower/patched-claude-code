// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{xe}from"./chunk-e54b0xqx.js";import{za,Wn}from"./chunk-jrabtc4a.js";import{r}from"./chunk-yqe5b9pc.js";function qd(){if(!xe(process.env.CLAUDE_CODE_COORDINATOR_MODE))return!1;if(za()&&!Wn()&&!r.CLAUDE_CODE_REMOTE)return!1;return!0}function Oue(e){return qd()&&e.agentId===void 0}
export{qd,Oue};
