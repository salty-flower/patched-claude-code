// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{G}from"./chunk-kznr7yj4.js";import{QYl}from"./chunk-gk5kd8rn.js";import{cY,mvd,hvd,kts}from"./chunk-4emvr1d8.js";var yda=[1000,2000,3000,4000];async function Sda(e,r,s){if(r>0)await G(e[r-1]??0,s);return!s.aborted}async function Y2o(e){let{signal:r}=e,s=kts(),o=e.retryDelaysMs??yda,a=!1,i=null;for(let t=0;t<=o.length;t++){if(!await Sda(o,t,r))break;try{return await hvd(e.projectId,{body:QYl(e.message,e.sourceSessionId),clientMessageId:s},r,e.credentials),{outcome:"sent"}}catch(n){if(i=n,a||=!mvd(n),r.aborted||!cY(n))break}}return{outcome:a?"uncertain":"not_sent",failure:i}}
export{yda,Sda,Y2o};
