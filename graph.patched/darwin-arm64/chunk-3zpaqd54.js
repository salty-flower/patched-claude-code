// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{c,a}from"./chunk-g34f0fj3.js";import{S}from"./chunk-zcwbv349.js";import{r}from"./chunk-3sgya0kt.js";import{i}from"./chunk-9yd6jbks.js";import{V_s}from"./chunk-8j7bv9nj.js";import{F1o}from"./chunk-jkg8c5rr.js";import{Qze}from"./chunk-sqsdnyej.js";function oMr(){return r.CLAUDE_CODE_RELOAD_LOCAL_NETWORK_RULES??((Qze()??0)>=V_s&&S("tengu_streamed_pond",!1)===!0)}var t=2000,e={at:void 0};function rMr(){return e.at??=performance.now(),performance.now()-e.at<t}function sMr(){F1o().then((o)=>{if(o==="ok")c("bg_local_network_reload");else if(o!==void 0)a("bg_local_network_reload",o)}).catch(i)}
export{oMr,rMr,sMr};
