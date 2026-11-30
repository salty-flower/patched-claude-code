// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{qY,eg,h0o,V5}from"./chunk-01j3g97h.js";import{ue}from"./chunk-56dj6qkp.js";import{randomBytes as l}from"crypto";function O_d(o,t){let e=o.mapToolResultToToolResultBlockParam(t.data,`toolu_serve_${l(12).toString("hex")}`);return g5r(e?.content??"",t.data,e?.is_error===!0)}function g5r(o,t,e=!1,r=[]){return V5({envelope:{v:eg,outcome:"completed",target:sOn(),is_error:e,content:h0o(o),output:t,...r.length>0&&{notes:r}},content:o})}function sOn(){return{name:qY(),working_dir:ue()}}
export{O_d,g5r,sOn};
