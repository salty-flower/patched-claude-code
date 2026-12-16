// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{n,P,u}from"./chunk-sdc2yvh4.js";import{r}from"./chunk-3sgya0kt.js";import{qe}from"./chunk-6wy1rb4n.js";import{f}from"./chunk-m9cwgt3r.js";var t=f(()=>u({server:n().min(1),tool:n().min(1),askHost:P().optional()}));function Xte(){let e=r.CLAUDE_CODE_WEBFETCH_MCP_TOOL;if(!e)return;return t().safeParse(qe(e,!1)).data??"unreadable"}function yos(){let e=Xte();if(typeof e!=="object")return[];return["web_fetch_mcp_tool_v1",...e.askHost?["web_fetch_mcp_tool_ask_host_v1"]:[]]}
export{Xte,yos};
