// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{n,M,u}from"./chunk-pkcz3wzh.js";import{r}from"./chunk-yqe5b9pc.js";import{qe}from"./chunk-0x0p1dj0.js";import{f}from"./chunk-m2j3hc35.js";var t=f(()=>u({server:n().min(1),tool:n().min(1),askHost:M().optional()}));function Bte(){let e=r.CLAUDE_CODE_WEBFETCH_MCP_TOOL;if(!e)return;return t().safeParse(qe(e,!1)).data??"unreadable"}function Mts(){let e=Bte();if(typeof e!=="object")return[];return["web_fetch_mcp_tool_v1",...e.askHost?["web_fetch_mcp_tool_ask_host_v1"]:[]]}
export{Bte,Mts};
