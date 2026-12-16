// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{c,a}from"./chunk-dwtesng1.js";import{S}from"./chunk-v1kyay09.js";import{r}from"./chunk-yqe5b9pc.js";import{i}from"./chunk-j9mjsar2.js";import{Bhs}from"./chunk-jp2vspmm.js";import{kFo}from"./chunk-f34cgxsr.js";import{$Ke}from"./chunk-942w3q9z.js";function nMr(){return r.CLAUDE_CODE_RELOAD_LOCAL_NETWORK_RULES??(($Ke()??0)>=Bhs&&S("tengu_streamed_pond",!1)===!0)}var t=2000,e={at:void 0};function oMr(){return e.at??=performance.now(),performance.now()-e.at<t}function rMr(){kFo().then((o)=>{if(o==="ok")c("bg_local_network_reload");else if(o!==void 0)a("bg_local_network_reload",o)}).catch(i)}
export{nMr,oMr,rMr};
