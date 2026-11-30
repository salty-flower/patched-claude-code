// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{N}from"./chunk-bhankhfx.js";import{AV}from"./chunk-1dfnqnpb.js";import{Gd}from"./chunk-y1egswwb.js";import{W}from"./chunk-acvdgrxm.js";var d=new W(()=>({degraded:!1}));function t(){return d.of(N().host)}function zYe(n,r){if(n!==Gd)return;let e=t();if(r===void 0){e.degraded=!1;return}let o=AV(r);if(o==="downstream_unreachable")e.degraded=!0;else if(o==="downstream_error")e.degraded=!1}function iol(){return t().degraded}
export{zYe,iol};
