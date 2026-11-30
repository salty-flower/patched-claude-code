// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{r,M,u}from"./chunk-j7rrrdnv.js";import{s}from"./chunk-xc5r471z.js";import{et}from"./chunk-42ndaqnr.js";import{p}from"./chunk-qrtx2q6a.js";var t=p(()=>u({server:r().min(1),tool:r().min(1),askHost:M().optional()}));function YJ(){let e=s.CLAUDE_CODE_WEBFETCH_MCP_TOOL;if(!e)return;return t().safeParse(et(e,!1)).data??"unreadable"}function uxo(){let e=YJ();if(typeof e!=="object")return[];return["web_fetch_mcp_tool_v1",...e.askHost?["web_fetch_mcp_tool_ask_host_v1"]:[]]}
export{YJ,uxo};
