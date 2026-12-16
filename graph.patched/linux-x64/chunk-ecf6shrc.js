// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{os,_Oo,ft}from"./chunk-9sean2jj.js";import{Op}from"./chunk-xebb1s39.js";import{WE}from"./chunk-wr2gymw5.js";import{basename as a,dirname as c}from"path";var sqa=6;function Lnt(e){return e.endsWith(".meta.json")?KR(e):void 0}function KR(e){let d=a(e);if(_Oo(d))return;let s=Op(),t=[d],n=c(e);while(n!==s&&t.length<=sqa+1){let f=c(n);if(f===n)return;t.unshift(a(n)),n=f}let[r,i,...o]=t;if(n!==s||r===void 0||i===void 0||!os(r)||!os(i)||o.length===0||!o.every(os))return;let u=ft.sidecar(r,i,o);return WE(u)===void 0?u:void 0}function yrr(e){return typeof e==="string"?KR(e):e.key}
export{sqa,Lnt,KR,yrr};
