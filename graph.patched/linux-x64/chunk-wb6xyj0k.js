// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{sP}from"./chunk-73xzgksk.js";import{r}from"./chunk-yqe5b9pc.js";import{H}from"./chunk-z0nc8eya.js";var ZWa="no_reply_needed",xWe=`__${ZWa}`,l=`mcp__${sP}${xWe}`,eGa=["__message_coordinator","__message_thread"];function tGa(e){return!eGa.some((s)=>e.endsWith(s))}function PWe(){return new Set((r.CLAUDE_CODE_TERMINAL_MCP_TOOLS||"").split(",").map((e)=>e.trim()).filter(Boolean))}function yht(){return PWe().values().some((e)=>e.endsWith(xWe)&&e!==l)}function tVt(e){let s=PWe();if(s.size===0)return!1;let _=new Set;for(let n=e.length-1;n>=0;n--){let o=H(e,n);if(o.type==="user"){if(o.isMeta)continue;let t=o.message.content;if(!Array.isArray(t))return!1;let a=!1;for(let i of t)if(i.type==="tool_result"){if(a=!0,!i.is_error)_.add(i.tool_use_id)}if(!a)return!1}else if(o.type==="assistant"){for(let t of o.message.content)if(t.type==="tool_use"&&_.has(t.id)&&s.has(t.name))return!0}}return!1}
export{ZWa,xWe,eGa,tGa,PWe,yht,tVt};
