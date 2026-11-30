// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{hmt}from"./chunk-1ap64ez1.js";import{Fe}from"./chunk-515c3dzf.js";var t=new Fe(()=>({byToolUse:new Map}));function Wvi(n,e,i){t.of(n).byToolUse.set(e,i),hmt(n,e,()=>{rcr(n,e)})}function rcr(n,e){t.peek(n)?.byToolUse.delete(e)}function jvi(n,e){return e!==void 0&&t.peek(n)?.byToolUse.has(e)===!0}function Gvi(n,e){if(e===void 0)return;let i=t.peek(n)?.byToolUse.get(e);return rcr(n,e),i}
export{Wvi,rcr,jvi,Gvi};
