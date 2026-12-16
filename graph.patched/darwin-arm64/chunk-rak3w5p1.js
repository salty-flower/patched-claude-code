// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{dx}from"./chunk-fkyy2fbg.js";import{r}from"./chunk-3sgya0kt.js";import{D}from"./chunk-pr6csj8w.js";var S6a="no_reply_needed",jje=`__${S6a}`,l=`mcp__${dx}${jje}`,w6a=["__message_coordinator","__message_thread"];function b6a(e){return!w6a.some((s)=>e.endsWith(s))}function Gje(){return new Set((r.CLAUDE_CODE_TERMINAL_MCP_TOOLS||"").split(",").map((e)=>e.trim()).filter(Boolean))}function Nht(){return Gje().values().some((e)=>e.endsWith(jje)&&e!==l)}function MVt(e){let s=Gje();if(s.size===0)return!1;let _=new Set;for(let n=e.length-1;n>=0;n--){let o=D(e,n);if(o.type==="user"){if(o.isMeta)continue;let t=o.message.content;if(!Array.isArray(t))return!1;let a=!1;for(let i of t)if(i.type==="tool_result"){if(a=!0,!i.is_error)_.add(i.tool_use_id)}if(!a)return!1}else if(o.type==="assistant"){for(let t of o.message.content)if(t.type==="tool_use"&&_.has(t.id)&&s.has(t.name))return!0}}return!1}
export{S6a,jje,w6a,b6a,Gje,Nht,MVt};
