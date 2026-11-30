// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{je}from"./chunk-jy8bh45d.js";function Umt(e){if(!je(e))return e;if(t(e),"response"in e&&je(e.response))t(e.response);return e}function t(e){if("requestId"in e&&!("request_id"in e)){let n=Bta(e);if(delete e.requestId,n!==void 0)e.request_id=n}}function Bta(e){if("request_id"in e)return e.request_id;let n="requestId"in e?e.requestId:void 0;return typeof n==="string"&&n.toLowerCase().startsWith("late-bind-")?void 0:n}var p2l=128;
export{Umt,Bta,p2l};
