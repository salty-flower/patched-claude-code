// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Od,Cf}from"./chunk-2ea38qz4.js";var n=new Set([-32002,Od.InvalidParams]);function tEd(o){return o instanceof Cf?o.code:void 0}function oEi(o){return o instanceof Cf&&o.code===Od.MethodNotFound}function nEd(o){return o instanceof Cf&&(o.code===Od.MethodNotFound||o.code===Od.InvalidParams)}function oEd(o){return o instanceof Cf&&n.has(o.code)}function rEd(o){return o instanceof Cf&&o.code===Od.InvalidParams}function sEd(o){return o instanceof Cf&&o.code===Od.UrlElicitationRequired}
export{tEd,oEi,nEd,oEd,rEd,sEd};
