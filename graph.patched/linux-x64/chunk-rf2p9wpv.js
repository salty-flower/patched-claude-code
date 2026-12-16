// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{r}from"./chunk-yqe5b9pc.js";import{C8a}from"./chunk-szy1fd8c.js";function _ue(e=1){let t=r.CLAUDE_CODE_JIT_POLICY_AFTER_STARTUP??e;if(typeof Bun<"u"&&typeof Bun.unsafe.setJITPolicy==="function")C8a({scale:t,set:Bun.unsafe.setJITPolicy});return t}
export{_ue};
