// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{HAt}from"./chunk-p6zm32gz.js";import{_e,CWe,lt,q}from"./chunk-1h3emvay.js";q();function Sd(l,{isTyping:t=!1,isEmptyList:o=!1}={}){let e=_e(HAt),n=CWe(),i=e&&l;lt(()=>{if(i){let{chain:s,declared:a}=e;a.set(n,{hints:i,chain:s,isTyping:t,isEmptyList:o})}else e?.declared.delete(n)},[e,n,i,t,o]),lt(()=>()=>e?.declared.delete(n),[e,n])}function Ox({hints:l,isTyping:t,isEmptyList:o}){return Sd(l.filter((e)=>e!==!1),{isTyping:t,isEmptyList:o}),null}
export{Sd,Ox};
