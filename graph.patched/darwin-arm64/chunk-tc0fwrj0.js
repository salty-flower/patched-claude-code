// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{un}from"./chunk-1c10e5ys.js";import{FAn}from"./chunk-zap51za2.js";import{TKn}from"./chunk-5het0wp7.js";var i=128;function n(o){return FAn(o)&&o.length<=i}var mlt="allow_connector_file_uploads";function nTi(o){if(!n(o))return;let{MCP_PROXY_URL:t,MCP_PROXY_PATH:r}=un(),e=r.replace("{server_id}",o);return{host:"mcp-proxy",pathPrefix:`${e.replace(/\/$/,"")}${TKn}`,mcpAddress:`${t}${e}`,policy:mlt}}var Dcs=523239424;
export{mlt,nTi,Dcs};
