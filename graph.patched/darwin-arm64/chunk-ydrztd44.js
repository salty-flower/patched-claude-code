// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{N}from"./chunk-fq96j556.js";import{Zo}from"./chunk-ybt7e6zb.js";import{A6}from"./chunk-xfnwnc4z.js";import{_l}from"./chunk-zvx2pca9.js";import{j}from"./chunk-q3r3pmdc.js";var d=new j(()=>({degraded:!1}));function t(){return d.of(N().host)}function sut(n,r){if(n!==_l||Zo()!==void 0)return;let e=t();if(r===void 0){e.degraded=!1;return}let o=A6(r);if(o==="downstream_unreachable")e.degraded=!0;else if(o==="downstream_error")e.degraded=!1}function _td(){return t().degraded}
export{sut,_td};
