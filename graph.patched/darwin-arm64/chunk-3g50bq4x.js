// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Rh,QI}from"./chunk-0sar3p2s.js";import{ff}from"./chunk-3x6ywn37.js";function o(e){let t=Rh(e);return t===Rh("")?"(unnamed agent)":t}function r(e,t,i){return`${o(e)} agent: ${QI(t,i)}`}function s(e,t,i){return{type:"notification",notification:{key:`agent-model-restricted-${o(e)}-${Rh(t)}`,text:r(e,t,i),priority:"medium",color:"warning",timeoutMs:1e4}}}function err(e,t){return(i,n)=>{t?.(s(e,i,n))}}function uat(e,t){return(i,n)=>{t?.(ff(r(e,i,n),"warning"))}}
export{err,uat};
