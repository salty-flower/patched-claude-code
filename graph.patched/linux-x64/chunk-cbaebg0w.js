// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{fDe}from"./chunk-2h1ft64p.js";import{E9}from"./chunk-x5g101vg.js";import{UAe}from"./chunk-9jd58qsr.js";function KJ(n,e){let o={name:e.client.name,config:n};return{...e,client:E9(e.client,n),...e.tools!==void 0&&{tools:fDe(o,e.tools)},...e.commands!==void 0&&{commands:UAe(o,e.commands)}}}function mY(n,e){return n===e||n?.type==="connected"&&e?.type==="connected"&&n.client===e.client}
export{KJ,mY};
