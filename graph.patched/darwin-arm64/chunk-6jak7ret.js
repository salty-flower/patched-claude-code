// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{qme}from"./chunk-h5r42mbr.js";function sz(t,e){return(r)=>t((S)=>c(S,e,S[e],r(S[e])))}function H6o(t){return(e)=>t((r)=>{let S=e(r);return Object.is(S,r)?r:{...r,...S}})}function IKr(t){return{getSnapshot:t.getSnapshot,getState:t.getState,setState:H6o(t.setState),subscribe:t.subscribe}}function trt(t,e,r){return{get:()=>t()[r],set:sz(e,r)}}function FJt(t,e){return(r,S)=>({get:()=>r()[t]??e,set:(a)=>S((s)=>{let n=s[t]??e;return c(s,t,n,a(n))})})}function MKr(t){let e=t;return{get:()=>e,set:(r)=>{e=r(e)}}}function rs(t,e){let r=t,S=new Set,a=e&&qme(e),s=()=>r;return{getSnapshot:s,getState:s,setState:(n)=>{let o=r,i=n(o);if(Object.is(i,o))return;r=i,a?.({newState:i,oldState:o});for(let u of S)u()},subscribe:(n)=>{let o=qme(n);return S.add(o),()=>S.delete(o)}}}function c(t,e,r,S){return Object.is(S,r)?t:{...t,[e]:S}}
export{sz,H6o,IKr,trt,FJt,MKr,rs};
