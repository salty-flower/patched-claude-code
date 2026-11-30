// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Ah,QI}from"./chunk-6bm6jz2w.js";import{cf}from"./chunk-bz986wm0.js";function o(e){let t=Ah(e);return t===Ah("")?"(unnamed agent)":t}function r(e,t,i){return`${o(e)} agent: ${QI(t,i)}`}function s(e,t,i){return{type:"notification",notification:{key:`agent-model-restricted-${o(e)}-${Ah(t)}`,text:r(e,t,i),priority:"medium",color:"warning",timeoutMs:1e4}}}function rro(e,t){return(i,n)=>{t?.(s(e,i,n))}}function qit(e,t){return(i,n)=>{t?.(cf(r(e,i,n),"warning"))}}
export{rro,qit};
