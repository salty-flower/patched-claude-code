// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{$m}from"./chunk-peeh2c28.js";var e=60000,t=3600000;function oqa(r){let n=$m(r["retry-after"]);return n?Math.min(n,t):void 0}function djd(r){return oqa(r)??e}
export{oqa,djd};
