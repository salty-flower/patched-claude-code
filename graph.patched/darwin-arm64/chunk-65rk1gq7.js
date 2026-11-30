// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{QTa,s}from"./chunk-e49737k9.js";import{o_}from"./chunk-spf14ywm.js";function up(){return t(s.MCP_TIMEOUT)}function H6l(n){return t(QTa.parse(n))<o_(up)}function Aqe(){return Math.min(up(),1e4)}function Fye(){let n=s.MCP_CONNECT_TIMEOUT_MS;return n&&n>0?Math.min(n,2147483647):5000}var $ye=2000,D6l=8000,L6l=500;function t(n){return n&&n>0?Math.min(n,2147483647):30000}
export{up,H6l,Aqe,Fye,$ye,D6l,L6l};
