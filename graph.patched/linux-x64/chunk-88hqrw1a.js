// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Mme}from"./chunk-qapb48jn.js";function Jz(t,e){return(r)=>t((S)=>c(S,e,S[e],r(S[e])))}function $2r(t){return(e)=>t((r)=>{let S=e(r);return Object.is(S,r)?r:{...r,...S}})}function kVo(t){return{getSnapshot:t.getSnapshot,getState:t.getState,setState:$2r(t.setState),subscribe:t.subscribe}}function $rt(t,e,r){return{get:()=>t()[r],set:Jz(e,r)}}function mJt(t,e){return(r,S)=>({get:()=>r()[t]??e,set:(a)=>S((s)=>{let n=s[t]??e;return c(s,t,n,a(n))})})}function EVo(t){let e=t;return{get:()=>e,set:(r)=>{e=r(e)}}}function os(t,e){let r=t,S=new Set,a=e&&Mme(e),s=()=>r;return{getSnapshot:s,getState:s,setState:(n)=>{let o=r,i=n(o);if(Object.is(i,o))return;r=i,a?.({newState:i,oldState:o});for(let u of S)u()},subscribe:(n)=>{let o=Mme(n);return S.add(o),()=>S.delete(o)}}}function c(t,e,r,S){return Object.is(S,r)?t:{...t,[e]:S}}
export{Jz,$2r,kVo,$rt,mJt,EVo,os};
