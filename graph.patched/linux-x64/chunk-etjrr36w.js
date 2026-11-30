// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{un}from"./chunk-amfm7m8v.js";import{cCn}from"./chunk-46gfqyds.js";import{IVn}from"./chunk-1ex37dk6.js";var i=128;function n(o){return cCn(o)&&o.length<=i}var Yat="allow_connector_file_uploads";function lEi(o){if(!n(o))return;let{MCP_PROXY_URL:t,MCP_PROXY_PATH:r}=un(),e=r.replace("{server_id}",o);return{host:"mcp-proxy",pathPrefix:`${e.replace(/\/$/,"")}${IVn}`,mcpAddress:`${t}${e}`,policy:Yat}}var mds=523239424;
export{Yat,lEi,mds};
