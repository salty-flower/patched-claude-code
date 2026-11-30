// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{PL}from"./chunk-v334rs6j.js";import{s}from"./chunk-xc5r471z.js";var Kqi="no_reply_needed",oIe=`__${Kqi}`,l=`mcp__${PL}${oIe}`,Vqi=["__message_coordinator","__message_thread"];function qqi(e){return!Vqi.some((r)=>e.endsWith(r))}function sIe(){return new Set((s.CLAUDE_CODE_TERMINAL_MCP_TOOLS||"").split(",").map((e)=>e.trim()).filter(Boolean))}function wVn(){return sIe().values().some((e)=>e.endsWith(oIe)&&e!==l)}function Cxt(e){let r=sIe();if(r.size===0)return!1;let _=new Set;for(let n=e.length-1;n>=0;n--){let o=e[n];if(o.type==="user"){if(o.isMeta)continue;let t=o.message.content;if(!Array.isArray(t))return!1;let a=!1;for(let i of t)if(i.type==="tool_result"){if(a=!0,!i.is_error)_.add(i.tool_use_id)}if(!a)return!1}else if(o.type==="assistant"){for(let t of o.message.content)if(t.type==="tool_use"&&_.has(t.id)&&r.has(t.name))return!0}}return!1}
export{Kqi,oIe,Vqi,qqi,sIe,wVn,Cxt};
