// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{PD}from"./chunk-tzv1r99n.js";import{s}from"./chunk-e49737k9.js";var D4i="no_reply_needed",hIe=`__${D4i}`,l=`mcp__${PD}${hIe}`,L4i=["__message_coordinator","__message_thread"];function N4i(e){return!L4i.some((r)=>e.endsWith(r))}function gIe(){return new Set((s.CLAUDE_CODE_TERMINAL_MCP_TOOLS||"").split(",").map((e)=>e.trim()).filter(Boolean))}function iKn(){return gIe().values().some((e)=>e.endsWith(hIe)&&e!==l)}function Qxt(e){let r=gIe();if(r.size===0)return!1;let _=new Set;for(let n=e.length-1;n>=0;n--){let o=e[n];if(o.type==="user"){if(o.isMeta)continue;let t=o.message.content;if(!Array.isArray(t))return!1;let a=!1;for(let i of t)if(i.type==="tool_result"){if(a=!0,!i.is_error)_.add(i.tool_use_id)}if(!a)return!1}else if(o.type==="assistant"){for(let t of o.message.content)if(t.type==="tool_use"&&_.has(t.id)&&r.has(t.name))return!0}}return!1}
export{D4i,hIe,L4i,N4i,gIe,iKn,Qxt};
