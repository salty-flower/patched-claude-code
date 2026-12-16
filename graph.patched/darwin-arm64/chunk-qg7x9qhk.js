// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{FAl,r}from"./chunk-3sgya0kt.js";import{tp}from"./chunk-mkrtgw18.js";function mp(){return t(r.MCP_TIMEOUT)}function M8d(n){return t(FAl.parse(n))<tp(mp)}function jue(){return Math.min(mp(),1e4)}function fxe(){let n=r.MCP_CONNECT_TIMEOUT_MS;return n&&n>0?Math.min(n,2147483647):5000}var D8d=8000,N8d=500,F8d=5000;function t(n){return n&&n>0?Math.min(n,2147483647):30000}
export{mp,M8d,jue,fxe,D8d,N8d,F8d};
