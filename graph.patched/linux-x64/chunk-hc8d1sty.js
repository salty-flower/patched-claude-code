// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{dEt}from"./chunk-3nf7dc3a.js";import{_e,lje,lt,q}from"./chunk-bg0pb9w3.js";q();function yd(l,{isTyping:t=!1,isEmptyList:o=!1}={}){let e=_e(dEt),n=lje(),i=e&&l;lt(()=>{if(i){let{chain:s,declared:a}=e;a.set(n,{hints:i,chain:s,isTyping:t,isEmptyList:o})}else e?.declared.delete(n)},[e,n,i,t,o]),lt(()=>()=>e?.declared.delete(n),[e,n])}function CP({hints:l,isTyping:t,isEmptyList:o}){return yd(l.filter((e)=>e!==!1),{isTyping:t,isEmptyList:o}),null}
export{yd,CP};
