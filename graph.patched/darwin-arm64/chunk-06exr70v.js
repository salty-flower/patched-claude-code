// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{wn}from"./chunk-hg98pbfq.js";import{tyo}from"./chunk-sfmpcm79.js";import{P5n}from"./chunk-0tke9r7c.js";var i=128;function n(o){return P5n(o)&&o.length<=i}var pTt="allow_connector_file_uploads";function H_a(o){if(!n(o))return;let{MCP_PROXY_URL:t,MCP_PROXY_PATH:r}=wn(),e=r.replace("{server_id}",o);return{host:"mcp-proxy",pathPrefix:`${e.replace(/\/$/,"")}${tyo}`,mcpAddress:`${t}${e}`,policy:pTt}}var A7s=523239424;
export{pTt,H_a,A7s};
