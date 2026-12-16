// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{De}from"./chunk-qyjf3j8y.js";function L8e(e){if(!De(e))return e;if(t(e),"response"in e&&De(e.response))t(e.response);return e}function t(e){if("requestId"in e&&!("request_id"in e)){let n=rnl(e);if(delete e.requestId,n!==void 0)e.request_id=n}}function rnl(e){if("request_id"in e)return e.request_id;let n="requestId"in e?e.requestId:void 0;return typeof n==="string"&&n.toLowerCase().startsWith("late-bind-")?void 0:n}var bYd=128;
export{L8e,rnl,bYd};
