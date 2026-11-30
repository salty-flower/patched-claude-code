// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{tU}from"./chunk-dak9ecaw.js";import{Nv,Jt}from"./chunk-6bm6jz2w.js";import{zK,PTe}from"./chunk-zqsqk5py.js";import{w_,pet}from"./chunk-vcrhhta4.js";import{Yeo,eur,xGe}from"./chunk-q58y0vz0.js";async function $yd(r,t){let e=r.trim(),o=t.getAppState(),a=Jt(o.mainLoopModelForSession??o.mainLoopModel??Nv());if(tU.includes(e))return{type:"text",value:Yeo()};if(e==="current"||e==="status"){let{message:s}=eur(w_(t),a,o.ultracode);return{type:"text",value:s}}if(!e)return{type:"text",value:`Usage: /effort <${PTe(a).join("|")}|auto${zK(a)?"|ultracode [on|off]":""}>`};return{type:"text",value:await bns(e,t,"noninteractive")}}async function bns(r,t,e){return(await xGe(r,{effort:w_(t),ultracode:pet(t),route:e},t.setAppState,!t.options.isNonInteractiveSession,t.storageV5)).message}
export{$yd,bns};
