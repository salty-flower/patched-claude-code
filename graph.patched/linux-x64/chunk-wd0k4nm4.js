// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{N}from"./chunk-jrabtc4a.js";import{Zo}from"./chunk-8sz47e77.js";import{_2}from"./chunk-t738fjqw.js";import{gl}from"./chunk-at7pzr81.js";import{G}from"./chunk-8fptgj7w.js";var d=new G(()=>({degraded:!1}));function t(){return d.of(N().host)}function Bct(n,r){if(n!==gl||Zo()!==void 0)return;let e=t();if(r===void 0){e.degraded=!1;return}let o=_2(r);if(o==="downstream_unreachable")e.degraded=!0;else if(o==="downstream_error")e.degraded=!1}function FQl(){return t().degraded}
export{Bct,FQl};
