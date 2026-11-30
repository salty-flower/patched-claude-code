// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{o,M,u}from"./chunk-e8dbbm3k.js";import{s}from"./chunk-e49737k9.js";import{et}from"./chunk-namydd0b.js";import{p}from"./chunk-9d17dr18.js";var t=p(()=>u({server:o().min(1),tool:o().min(1),askHost:M().optional()}));function iQ(){let e=s.CLAUDE_CODE_WEBFETCH_MCP_TOOL;if(!e)return;return t().safeParse(et(e,!1)).data??"unreadable"}function yOr(){let e=iQ();if(typeof e!=="object")return[];return["web_fetch_mcp_tool_v1",...e.askHost?["web_fetch_mcp_tool_ask_host_v1"]:[]]}
export{iQ,yOr};
