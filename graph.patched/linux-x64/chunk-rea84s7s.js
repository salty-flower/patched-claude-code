// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{KIt}from"./chunk-6q7q1ef8.js";import{Re}from"./chunk-zc52keft.js";var t=new Re(()=>({byToolUse:new Map}));function fha(n,e,i){t.of(n).byToolUse.set(e,i),KIt(n,e,()=>{AKr(n,e)})}function AKr(n,e){t.peek(n)?.byToolUse.delete(e)}function pha(n,e){return e!==void 0&&t.peek(n)?.byToolUse.has(e)===!0}function mha(n,e){if(e===void 0)return;let i=t.peek(n)?.byToolUse.get(e);return AKr(n,e),i}
export{fha,AKr,pha,mha};
