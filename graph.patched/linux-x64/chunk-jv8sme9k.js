// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Pe}from"./chunk-42ndaqnr.js";function _ie(e,n){let t=e?.[n.argument],{entryKey:r}=n;if(r===void 0)return[{entry:void 0,value:t}];if(!Array.isArray(t))return[];let u=[];for(let[o,i]of t.entries())if(Pe(i))u.push({entry:o,value:Object.hasOwn(i,r)?i[r]:void 0});return u}function Ymn(e,n,t){let{entryKey:r}=n;if(r===void 0){let o=t.get(void 0);return o===void 0?{...e}:{...e,[n.argument]:o}}let u=e[n.argument];if(!Array.isArray(u))return{...e};return{...e,[n.argument]:u.map((o,i)=>{let s=t.get(i);return s===void 0||!Pe(o)?o:{...o,[r]:s}})}}function $zi(e,n){let t=e[n.argument];if(n.entryKey===void 0||!Array.isArray(t))return{...e};return{...e,[n.argument]:t.map((r)=>Pe(r)?{...r}:r)}}function wVt(e){return typeof e==="string"&&e.startsWith("sha256:")}function yKn(e,n){return e.wrongArgumentsHoldText===!0?typeof n==="string"&&/^sha256:[0-9a-f]{64}:/.test(n):wVt(n)}
export{_ie,Ymn,$zi,wVt,yKn};
