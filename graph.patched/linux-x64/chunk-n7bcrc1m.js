// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{fbl,r}from"./chunk-yqe5b9pc.js";import{Zf}from"./chunk-xkemjr45.js";function fp(){return t(r.MCP_TIMEOUT)}function K6d(n){return t(fbl.parse(n))<Zf(fp)}function xue(){return Math.min(fp(),1e4)}function Yxe(){let n=r.MCP_CONNECT_TIMEOUT_MS;return n&&n>0?Math.min(n,2147483647):5000}var V6d=8000,q6d=500,Y6d=5000;function t(n){return n&&n>0?Math.min(n,2147483647):30000}
export{fp,K6d,xue,Yxe,V6d,q6d,Y6d};
