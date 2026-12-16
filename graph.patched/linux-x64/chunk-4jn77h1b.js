// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{W}from"./chunk-085g9rp2.js";import{P8l}from"./chunk-va51efyw.js";import{o7,svd,ivd,FZr}from"./chunk-bdv2j0gp.js";var Paa=[1000,2000,3000,4000];async function Oaa(e,r,s){if(r>0)await W(e[r-1]??0,s);return!s.aborted}async function VWo(e){let{signal:r}=e,s=FZr(),o=e.retryDelaysMs??Paa,a=!1,i=null;for(let t=0;t<=o.length;t++){if(!await Oaa(o,t,r))break;try{return await ivd(e.projectId,{body:P8l(e.message,e.sourceSessionId),clientMessageId:s},r,e.credentials),{outcome:"sent"}}catch(n){if(i=n,a||=!svd(n),r.aborted||!o7(n))break}}return{outcome:a?"uncertain":"not_sent",failure:i}}
export{Paa,Oaa,VWo};
