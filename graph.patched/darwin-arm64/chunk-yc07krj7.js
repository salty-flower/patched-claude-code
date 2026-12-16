// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{J3}from"./chunk-9wjmp5tb.js";function Iat(...e){return(t)=>{let r=e.map((n)=>n(t));return()=>r.forEach((n)=>n())}}function $q(e,t){return(r)=>e((n)=>c(n,t,n[t],r(n[t])))}function yAr(e){return(t)=>e((r)=>{let n=t(r);return Object.is(n,r)?r:{...r,...n}})}function aPs(e){return{getSnapshot:e.getSnapshot,getState:e.getState,setState:yAr(e.setState),subscribe:e.subscribe}}function kbt(e,t,r){return{get:()=>e()[r],set:$q(t,r)}}function Akn(e,t){return(r,n)=>({get:()=>r()[e]??t,set:(a)=>n((s)=>{let S=s[e]??t;return c(s,e,S,a(S))})})}function lPs(e){let t=e;return{get:()=>t,set:(r)=>{t=r(t)}}}function mr(e,t){let r=e,n=new Set,a=t&&J3(t),s=()=>r;return{getSnapshot:s,getState:s,setState:(S)=>{let o=r,i=S(o);if(Object.is(i,o))return;r=i,a?.({newState:i,oldState:o});for(let u of n)u()},subscribe:(S)=>{let o=J3(S);return n.add(o),()=>n.delete(o)}}}function c(e,t,r,n){return Object.is(n,r)?e:{...e,[t]:n}}
export{Iat,$q,yAr,aPs,kbt,Akn,lPs,mr};
