// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{ALe}from"./chunk-2d2w04cp.js";import{QTe}from"./chunk-vntf4gbk.js";import{x7}from"./chunk-56pe1fgt.js";function ZJ(n,e){let o={name:e.client.name,config:n};return{...e,client:x7(e.client,n),...e.tools!==void 0&&{tools:ALe(o,e.tools)},...e.commands!==void 0&&{commands:QTe(o,e.commands)}}}function A5(n,e){return n===e||n?.type==="connected"&&e?.type==="connected"&&n.client===e.client}
export{ZJ,A5};
