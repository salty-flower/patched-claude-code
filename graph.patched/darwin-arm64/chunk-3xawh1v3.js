// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{G}from"./chunk-55jjwvba.js";import{vYa}from"./chunk-c64peejr.js";import{OK,CYa,AYa,Xrr}from"./chunk-b21nbg2s.js";var w_i=[1000,2000,3000,4000];async function b_i(e,r,s){if(r>0)await G(e[r-1]??0,s);return!s.aborted}async function Vpo(e){let{signal:r}=e,s=Xrr(),o=e.retryDelaysMs??w_i,a=!1,i=null;for(let t=0;t<=o.length;t++){if(!await b_i(o,t,r))break;try{return await AYa(e.projectId,{body:vYa(e.message,e.sourceSessionId),clientMessageId:s},r,e.credentials),{outcome:"sent"}}catch(n){if(i=n,a||=!CYa(n),r.aborted||!OK(n))break}}return{outcome:a?"uncertain":"not_sent",failure:i}}
export{w_i,b_i,Vpo};
