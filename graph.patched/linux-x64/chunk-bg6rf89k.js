// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Xpt}from"./chunk-3t6577ew.js";import{Fe}from"./chunk-qr777a8f.js";var t=new Fe(()=>({byToolUse:new Map}));function qki(n,e,i){t.of(n).byToolUse.set(e,i),Xpt(n,e,()=>{Jlo(n,e)})}function Jlo(n,e){t.peek(n)?.byToolUse.delete(e)}function Yki(n,e){return e!==void 0&&t.peek(n)?.byToolUse.has(e)===!0}function Xki(n,e){if(e===void 0)return;let i=t.peek(n)?.byToolUse.get(e);return Jlo(n,e),i}
export{qki,Jlo,Yki,Xki};
