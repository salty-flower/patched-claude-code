// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{xd,vf}from"./chunk-da92ez44.js";var n=new Set([-32002,xd.InvalidParams]);function Lwd(o){return o instanceof vf?o.code:void 0}function Xwi(o){return o instanceof vf&&o.code===xd.MethodNotFound}function Hwd(o){return o instanceof vf&&(o.code===xd.MethodNotFound||o.code===xd.InvalidParams)}function Nwd(o){return o instanceof vf&&n.has(o.code)}function Fwd(o){return o instanceof vf&&o.code===xd.InvalidParams}function $wd(o){return o instanceof vf&&o.code===xd.UrlElicitationRequired}
export{Lwd,Xwi,Hwd,Nwd,Fwd,$wd};
