// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Dc,sm}from"./chunk-hfb00yyq.js";var n=new Set([-32002,Dc.InvalidParams]);function hLc(o){return o instanceof sm?o.code:void 0}function mga(o){return o instanceof sm&&o.code===Dc.MethodNotFound}function gLc(o){return o instanceof sm&&(o.code===Dc.MethodNotFound||o.code===Dc.InvalidParams)}function _Lc(o){return o instanceof sm&&n.has(o.code)}function yLc(o){return o instanceof sm&&o.code===Dc.InvalidParams}function SLc(o){return o instanceof sm&&o.code===Dc.UrlElicitationRequired}
export{hLc,mga,gLc,_Lc,yLc,SLc};
