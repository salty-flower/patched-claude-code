// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{E2}from"./chunk-4crffn9k.js";import{oR,nn}from"./chunk-zcwbv349.js";import{PK,JHe}from"./chunk-e6tajm8b.js";import{kM,y_t}from"./chunk-x4bx1rd9.js";import{L$r,yWo,Wto,jJe}from"./chunk-qpm0rq6f.js";async function sIc(r,t){let e=r.trim(),a=t.getAppState(),o=nn(a.mainLoopModelForSession??a.mainLoopModel??oR());if(E2.includes(e))return{type:"text",value:L$r()};let s=Wto(o);if(s!==void 0)return{type:"text",value:s};if(e==="current"||e==="status"){let{message:n}=yWo(kM(t),o,a.ultracode);return{type:"text",value:n}}if(!e)return{type:"text",value:`Usage: /effort <${JHe(o).join("|")}|auto${PK(o)?"|ultracode [on|off]":""}>`};let{message:i,isPlain:p}=await bVs(e,t,"noninteractive");return{type:"text",value:i,...p&&{form:"note_and_more"}}}async function bVs(r,t,e){return jJe(r,{effort:kM(t),ultracode:y_t(t),route:e},t.setAppState,!t.options.isNonInteractiveSession,t.storageV5)}
export{sIc,bVs};
