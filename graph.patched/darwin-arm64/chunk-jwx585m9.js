// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Dg,S6}from"./chunk-zcwbv349.js";import{ku}from"./chunk-jt7pb5n6.js";function zaa(e,t,i){return i==="auto_mode_inherit"?`Auto mode's safety check can't cover model "${Dg(e)}" on this provider. Using ${Dg(t)} instead.`:S6(e,t)}function r(e){let t=Dg(e);return t===Dg("")?"(unnamed agent)":t}function s(e,t,i,n){return`${r(e)} agent: ${zaa(t,i,n)}`}function d(e,t,i,n){return{type:"notification",notification:{key:`agent-model-restricted-${r(e)}-${Dg(t)}`,text:s(e,t,i,n),priority:"medium",color:"warning",timeoutMs:1e4}}}function UHn(e,t){return(i,n,o)=>{t?.(d(e,i,n,o))}}function cCt(e,t){return(i,n,o)=>{t?.(ku(s(e,i,n,o),"warning"))}}
export{zaa,UHn,cCt};
