// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
function u6(e){return e.type==="local_agent"&&e.status==="completed"&&"agentType"in e&&e.agentType!=="main-session"&&"isBackgrounded"in e&&e.isBackgrounded===!0&&!(("isObserver"in e)&&e.isObserver===!0)&&!(("evictAfter"in e)&&e.evictAfter===0)&&"chatEngaged"in e&&e.chatEngaged===!0&&!(("chatPinForfeited"in e)&&e.chatPinForfeited===!0)}
export{u6};
