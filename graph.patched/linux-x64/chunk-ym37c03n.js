// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Bq}from"./chunk-e54b0xqx.js";function aat(...e){return(t)=>{let r=e.map((n)=>n(t));return()=>r.forEach((n)=>n())}}function A5(e,t){return(r)=>e((n)=>c(n,t,n[t],r(n[t])))}function $br(e){return(t)=>e((r)=>{let n=t(r);return Object.is(n,r)?r:{...r,...n}})}function HPs(e){return{getSnapshot:e.getSnapshot,getState:e.getState,setState:$br(e.setState),subscribe:e.subscribe}}function Uwt(e,t,r){return{get:()=>e()[r],set:A5(t,r)}}function ybn(e,t){return(r,n)=>({get:()=>r()[e]??t,set:(a)=>n((s)=>{let S=s[e]??t;return c(s,e,S,a(S))})})}function NPs(e){let t=e;return{get:()=>t,set:(r)=>{t=r(t)}}}function mr(e,t){let r=e,n=new Set,a=t&&Bq(t),s=()=>r;return{getSnapshot:s,getState:s,setState:(S)=>{let o=r,i=S(o);if(Object.is(i,o))return;r=i,a?.({newState:i,oldState:o});for(let u of n)u()},subscribe:(S)=>{let o=Bq(S);return n.add(o),()=>n.delete(o)}}}function c(e,t,r,n){return Object.is(n,r)?e:{...e,[t]:n}}
export{aat,A5,$br,HPs,Uwt,ybn,NPs,mr};
