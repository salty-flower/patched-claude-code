// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Co,qZn,it}from"./chunk-hjax8dv6.js";import{Am}from"./chunk-fn7g10bh.js";import{ib}from"./chunk-3jpq3514.js";import{basename as a,dirname as c}from"path";var XXi=6;function Uqe(e){return e.endsWith(".meta.json")?wT(e):void 0}function wT(e){let i=a(e);if(qZn(i))return;let o=Am(),t=[i],n=c(e);while(n!==o&&t.length<=XXi+1){let f=c(n);if(f===n)return;t.unshift(a(n)),n=f}if(n!==o||t.length<3)return;let[s,d,...r]=t;if(!Co(s)||!Co(d)||r.length===0||!r.every(Co))return;let u=it.sidecar(s,d,r);return ib(u)===void 0?u:void 0}function vLr(e){return typeof e==="string"?wT(e):e.key}
export{XXi,Uqe,wT,vLr};
