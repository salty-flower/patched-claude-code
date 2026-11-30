// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{N}from"./chunk-kpsx6rkm.js";import{SV}from"./chunk-kg1zgs1k.js";import{Wd}from"./chunk-gdrbqp6n.js";import{j}from"./chunk-0e40zycy.js";var d=new j(()=>({degraded:!1}));function t(){return d.of(N().host)}function x9e(n,r){if(n!==Wd)return;let e=t();if(r===void 0){e.degraded=!1;return}let o=SV(r);if(o==="downstream_unreachable")e.degraded=!0;else if(o==="downstream_error")e.degraded=!1}function Vel(){return t().degraded}
export{x9e,Vel};
