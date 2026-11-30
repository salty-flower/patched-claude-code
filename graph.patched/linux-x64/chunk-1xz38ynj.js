// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{G}from"./chunk-knv8t9y0.js";import{OYa}from"./chunk-t2012s2k.js";import{kq,MYa,DYa,Zro}from"./chunk-anze62zp.js";var Ghi=[1000,2000,3000,4000];async function zhi(e,r,s){if(r>0)await G(e[r-1]??0,s);return!s.aborted}async function spr(e){let{signal:r}=e,s=Zro(),o=e.retryDelaysMs??Ghi,a=!1,i=null;for(let t=0;t<=o.length;t++){if(!await zhi(o,t,r))break;try{return await DYa(e.projectId,{body:OYa(e.message,e.sourceSessionId),clientMessageId:s},r,e.credentials),{outcome:"sent"}}catch(n){if(i=n,a||=!MYa(n),r.aborted||!kq(n))break}}return{outcome:a?"uncertain":"not_sent",failure:i}}
export{Ghi,zhi,spr};
