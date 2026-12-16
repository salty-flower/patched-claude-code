// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{HPt}from"./chunk-kncwt8ak.js";import{Re}from"./chunk-3tyvygsn.js";var t=new Re(()=>({byToolUse:new Map}));function q_a(n,e,i){t.of(n).byToolUse.set(e,i),HPt(n,e,()=>{s3r(n,e)})}function s3r(n,e){t.peek(n)?.byToolUse.delete(e)}function Y_a(n,e){return e!==void 0&&t.peek(n)?.byToolUse.has(e)===!0}function X_a(n,e){if(e===void 0)return;let i=t.peek(n)?.byToolUse.get(e);return s3r(n,e),i}
export{q_a,s3r,Y_a,X_a};
