// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{iva,s}from"./chunk-xc5r471z.js";import{t_}from"./chunk-8p4yj9pj.js";function dp(){return t(s.MCP_TIMEOUT)}function _zl(n){return t(iva.parse(n))<t_(dp)}function h4e(){return Math.min(dp(),1e4)}function vye(){let n=s.MCP_CONNECT_TIMEOUT_MS;return n&&n>0?Math.min(n,2147483647):5000}var Tye=2000,yzl=8000,Szl=500;function t(n){return n&&n>0?Math.min(n,2147483647):30000}
export{dp,_zl,h4e,vye,Tye,yzl,Szl};
