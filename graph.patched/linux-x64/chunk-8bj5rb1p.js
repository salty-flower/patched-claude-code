// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{F9,Jh,k0r,F3}from"./chunk-hmchy9vb.js";import{ue}from"./chunk-z28tqp6m.js";import{randomBytes as l}from"crypto";function vhd(o,t){let e=o.mapToolResultToToolResultBlockParam(t.data,`toolu_serve_${l(12).toString("hex")}`);return l5o(e?.content??"",t.data,e?.is_error===!0)}function l5o(o,t,e=!1,r=[]){return F3({envelope:{v:Jh,outcome:"completed",target:Ixn(),is_error:e,content:k0r(o),output:t,...r.length>0&&{notes:r}},content:o})}function Ixn(){return{name:F9(),working_dir:ue()}}
export{vhd,l5o,Ixn};
