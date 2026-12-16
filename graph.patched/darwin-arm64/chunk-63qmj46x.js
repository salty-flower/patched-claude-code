// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Bm}from"./chunk-vy4zwfnr.js";var e=60000,t=3600000;function Tqa(r){let n=Bm(r["retry-after"]);return n?Math.min(n,t):void 0}function gGd(r){return Tqa(r)??e}
export{Tqa,gGd};
