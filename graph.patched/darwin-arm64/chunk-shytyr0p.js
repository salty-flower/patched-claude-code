// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{We}from"./chunk-vp0h7dqq.js";function rht(e){if(!We(e))return e;if(t(e),"response"in e&&We(e.response))t(e.response);return e}function t(e){if("requestId"in e&&!("request_id"in e)){let n=Ooa(e);if(delete e.requestId,n!==void 0)e.request_id=n}}function Ooa(e){if("request_id"in e)return e.request_id;let n="requestId"in e?e.requestId:void 0;return typeof n==="string"&&n.toLowerCase().startsWith("late-bind-")?void 0:n}var AVl=128;
export{rht,Ooa,AVl};
