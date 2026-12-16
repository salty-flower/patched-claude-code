// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Hc,rm}from"./chunk-40nd8vzk.js";var n=new Set([-32002,Hc.InvalidParams]);function MOc(o){return o instanceof rm?o.code:void 0}function hma(o){return o instanceof rm&&o.code===Hc.MethodNotFound}function DOc(o){return o instanceof rm&&(o.code===Hc.MethodNotFound||o.code===Hc.InvalidParams)}function LOc(o){return o instanceof rm&&n.has(o.code)}function HOc(o){return o instanceof rm&&o.code===Hc.InvalidParams}function NOc(o){return o instanceof rm&&o.code===Hc.UrlElicitationRequired}
export{MOc,hma,DOc,LOc,HOc,NOc};
