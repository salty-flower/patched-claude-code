// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Wne}from"./chunk-28jjb21f.js";import{J_}from"./chunk-h1kbdngm.js";import{Ldr,uZ}from"./chunk-aqwvmm6f.js";import{ue}from"./chunk-5yjcdzn6.js";import{randomBytes as l}from"crypto";function RRc(o,t){let e=o.mapToolResultToToolResultBlockParam(t.data,`toolu_serve_${l(12).toString("hex")}`);return mDs(e?.content??"",t.data,e?.is_error===!0)}function mDs(o,t,e=!1,r=[]){return uZ({envelope:{v:J_,outcome:"completed",target:W7n(),is_error:e,content:Ldr(o),output:t,...r.length>0&&{notes:r}},content:o})}function W7n(){return{name:Wne(),working_dir:ue()}}
export{RRc,mDs,W7n};
