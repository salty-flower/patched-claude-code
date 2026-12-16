// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{wn}from"./chunk-4t2nq8nb.js";import{i_o}from"./chunk-2n3jvyyk.js";import{z5n}from"./chunk-e87mrgwm.js";var i=128;function n(o){return z5n(o)&&o.length<=i}var KTt="allow_connector_file_uploads";function Aha(o){if(!n(o))return;let{MCP_PROXY_URL:t,MCP_PROXY_PATH:r}=wn(),e=r.replace("{server_id}",o);return{host:"mcp-proxy",pathPrefix:`${e.replace(/\/$/,"")}${i_o}`,mcpAddress:`${t}${e}`,policy:KTt}}var F3s=523239424;
export{KTt,Aha,F3s};
