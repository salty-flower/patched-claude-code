// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{rU}from"./chunk-vmea3pdz.js";import{Fv,Jt}from"./chunk-0sar3p2s.js";import{Z6,GTe}from"./chunk-fvcpr3mh.js";import{k_,xet}from"./chunk-p6f7y84z.js";import{ztr,juo,U2e}from"./chunk-vhd4rbv7.js";async function Ywd(r,t){let e=r.trim(),o=t.getAppState(),a=Jt(o.mainLoopModelForSession??o.mainLoopModel??Fv());if(rU.includes(e))return{type:"text",value:ztr()};if(e==="current"||e==="status"){let{message:s}=juo(k_(t),a,o.ultracode);return{type:"text",value:s}}if(!e)return{type:"text",value:`Usage: /effort <${GTe(a).join("|")}|auto${Z6(a)?"|ultracode [on|off]":""}>`};return{type:"text",value:await xos(e,t,"noninteractive")}}async function xos(r,t,e){return(await U2e(r,{effort:k_(t),ultracode:xet(t),route:e},t.setAppState,!t.options.isNonInteractiveSession,t.storageV5)).message}
export{Ywd,xos};
