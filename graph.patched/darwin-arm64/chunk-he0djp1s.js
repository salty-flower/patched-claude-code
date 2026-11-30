// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Ar,Leo,it}from"./chunk-dym8vc70.js";import{Cm}from"./chunk-4267p1at.js";import{lb}from"./chunk-2nxxkka9.js";import{basename as a,dirname as c}from"path";var BQi=6;function QKe(e){return e.endsWith(".meta.json")?bT(e):void 0}function bT(e){let i=a(e);if(Leo(i))return;let o=Cm(),t=[i],n=c(e);while(n!==o&&t.length<=BQi+1){let f=c(n);if(f===n)return;t.unshift(a(n)),n=f}if(n!==o||t.length<3)return;let[s,d,...r]=t;if(!Ar(s)||!Ar(d)||r.length===0||!r.every(Ar))return;let u=it.sidecar(s,d,r);return lb(u)===void 0?u:void 0}function gLo(e){return typeof e==="string"?bT(e):e.key}
export{BQi,QKe,bT,gLo};
